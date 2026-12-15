// NextPass: billing (Supabase Edge Function)
// Coaches and club admins pay for the teams they choose (one subscription per person, one unit per
// team); families pay for Full Access. Starts Stripe Checkout, opens Stripe's billing page and keeps
// every subscription in a club on the right number of teams and the right price.
// Secrets it needs (Supabase -> Edge Functions -> Secrets): STRIPE_SECRET_KEY, SITE_URL.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import Stripe from "npm:stripe@18.0.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

// Managed Payments (Stripe as merchant of record) needs API version 2025-03-31.basil or later
const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2025-03-31.basil", httpClient: Stripe.createFetchHttpClient() });
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

// prices in cents, per team or per player (Full Access). Coaches and admins pay the Team price for the
// teams they choose. A club with 10 (or 30) teams can move every team onto one subscription in the club
// admin's name at the Club Limited (or Club Unlimited) price, billed for at least 10 (or 30) teams.
// Yearly is 10% off twelve months; Full Access is $44.99 a year.
const CATALOG: Record<string, { name: string; month: number; year: number; min: number }> = {
  team:      { name: "NextPass Team (per team)",                           month: 1499, year: 16188, min: 1 },
  t20:       { name: "NextPass Club Limited (per team, minimum 10)",       month: 1299, year: 14029, min: 10 },
  t50:       { name: "NextPass Club Unlimited (per team, minimum 30)",     month: 999,  year: 10789, min: 30 },
  full:      { name: "NextPass Full Access (per player)",                  month: 499,  year: 4499,  min: 1 },
};
const TIER_FOR = (n: number) => n >= 30 ? "t50" : n >= 10 ? "t20" : "";
const LIVE = ["active", "trialing", "past_due"];
// Stripe Managed Payments needs an eligible tax code on every product:
// team plans are software as a service for business use, Full Access for personal (family) use
const TAX_CODE: Record<string, string> = { team: "txcd_10103001", t20: "txcd_10103001", t50: "txcd_10103001", full: "txcd_10103000" };
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
class Oops extends Error {}

// Launch offer: a plan started by March 31, 2027 (New York time) gets its first month free.
// Checkout still takes a card, but nothing is charged until the free month ends. One offer per
// person: a Stripe customer that has had a subscription before doesn't get it again.
const OFFER_ENDS = Date.parse("2027-04-01T00:00:00-04:00");
const OFFER_MONTHS = 1;
// Club Unlimited (30+ teams): the first three months free instead, once per admin, also when an admin
// who already pays per team switches the club onto it
const CLUB30_MONTHS = 3;
async function club30OfferOpen(customer: string): Promise<boolean> {
  if (Date.now() >= OFFER_ENDS) return false;
  const l = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
  return !l.data.some((x) => x.metadata?.club_plan === "t50");
}
function monthsFromNow(n: number): number {
  const d = new Date(); d.setUTCMonth(d.getUTCMonth() + n); return Math.floor(d.getTime() / 1000);
}
async function hadPlanBefore(customer: string): Promise<boolean> {
  const l = await stripe.subscriptions.list({ customer, status: "all", limit: 1 });
  return l.data.length > 0;
}

// one product per plan (fixed id) and one price per plan, billing period and amount (lookup key),
// created the first time they're needed, so nothing has to be set up by hand in Stripe.
async function ensureProduct(plan: string): Promise<string> {
  const productId = `nextpass_${plan}`;
  let product: Stripe.Product | null = null;
  try { product = await stripe.products.retrieve(productId); } catch { product = null; }
  if (!product) await stripe.products.create({ id: productId, name: CATALOG[plan].name, tax_code: TAX_CODE[plan], metadata: { nextpass_plan: plan } });
  else if ((typeof product.tax_code === "string" ? product.tax_code : product.tax_code?.id) !== TAX_CODE[plan] || product.name !== CATALOG[plan].name)
    await stripe.products.update(productId, { tax_code: TAX_CODE[plan], name: CATALOG[plan].name });
  return productId;
}
async function priceFor(plan: string, interval: "month" | "year"): Promise<string> {
  const key = `nextpass_${plan}_${interval}_${CATALOG[plan][interval]}_pu`;
  await ensureProduct(plan);
  const found = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const price = await stripe.prices.create({
    product: `nextpass_${plan}`, currency: "usd", unit_amount: CATALOG[plan][interval], recurring: { interval },
    lookup_key: key, metadata: { nextpass_plan: plan, interval, per_unit: "1" },
  });
  return price.id;
}

function siteUrl(req: Request): string {
  const set = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
  if (set) return set;
  const o = req.headers.get("origin") ?? "";
  if (/^https:\/\/[a-z0-9.-]+$/i.test(o) || /^http:\/\/localhost(:\d+)?$/.test(o)) return o;
  throw new Oops("SITE_URL isn't set for the billing function.");
}

// Full Access is per player: the family's players who aren't on a paid team
async function familyPlayers(memberId: string): Promise<number> {
  const { data: links } = await db.from("family_links").select("player_id").eq("member_id", memberId);
  const ids = (links ?? []).map((l: { player_id: string }) => l.player_id);
  if (!ids.length) return 0;
  const { data: pl } = await db.from("players").select("id, team_id").in("id", ids);
  // players on a paid team (its own plan, the club's plan or trial) already have Full Access (update 054)
  let n = 0;
  for (const p of (pl ?? []) as { id: string; team_id: string | null }[]) {
    if (!p.team_id) { n++; continue; }
    const { data: paid } = await db.rpc("team_paid", { tid: p.team_id });
    if (!paid) n++;
  }
  return n;
}

async function signedIn(req: Request): Promise<{ user: any; member: any }> {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) throw new Oops("Please sign in again.");
  const { data: member } = await db.from("members").select("*").eq("id", user.id).maybeSingle();
  if (!member) throw new Oops("Finish setting up your account first.");
  return { user, member };
}
// coaches and club admins, in an approved club
async function staff(req: Request) {
  const { user, member } = await signedIn(req);
  if (member.role !== "admin" && member.role !== "coach") throw new Oops("Only coaches and club admins pay for teams.");
  const { data: club } = await db.from("clubs").select("*").eq("id", member.club_id).single();
  if (!club || club.status !== "approved") throw new Oops("Your club is waiting for approval. You can pay for teams once it's approved.");
  return { member, club, email: user.email ?? "" };
}

// a saved customer id only counts if it exists in the Stripe mode in use now
async function usable(id: string | null): Promise<boolean> {
  if (!id) return false;
  try { const c = await stripe.customers.retrieve(id); return !(c as { deleted?: boolean }).deleted; } catch { return false; }
}
async function memberCustomer(member: any, email: string): Promise<string> {
  if (await usable(member.stripe_customer_id)) return member.stripe_customer_id;
  const c = await stripe.customers.create({ email: email || undefined, name: member.name || undefined, metadata: { member_id: member.id } });
  await db.from("members").update({ stripe_customer_id: c.id }).eq("id", member.id);
  return c.id;
}

async function liveSub(id: string | null): Promise<Stripe.Subscription | null> {
  if (!id) return null;
  try { const s = await stripe.subscriptions.retrieve(id); return LIVE.includes(s.status) ? s : null; } catch { return null; }
}

// the same bookkeeping the webhook does, so the app shows a change straight away
async function applySub(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const interval = item?.price?.recurring?.interval === "year" ? "year" : "month";
  const endTs = (sub as any).current_period_end ?? (item as any)?.current_period_end ?? null;
  const end = endTs ? new Date(endTs * 1000).toISOString() : null;
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  if (sub.metadata?.kind === "payer" && sub.metadata.member_id) {
    await db.from("members").update({
      team_sub_id: sub.id, team_billing_status: sub.status, team_interval: interval, team_period_end: end,
      team_cancel_at_period_end: !!sub.cancel_at_period_end, stripe_customer_id: customer,
    }).eq("id", sub.metadata.member_id);
  } else if (sub.metadata?.kind === "family" && sub.metadata.member_id) {
    await db.from("members").update({
      family_plan: LIVE.includes(sub.status) ? "full" : null, family_billing_status: sub.status, family_interval: interval,
      family_period_end: end, family_cancel_at_period_end: !!sub.cancel_at_period_end, stripe_subscription_id: sub.id,
    }).eq("id", sub.metadata.member_id);
  }
}

// the admin on a club plan pays for every team: the coaches' own subscriptions end now
// (Stripe credits the unused part of a paid period to their Stripe balance)
async function takeOver(clubId: string, adminId: string) {
  await db.from("teams").update({ paid_by: adminId }).eq("club_id", clubId);
  const { data: others } = await db.from("members").select("id, team_sub_id").eq("club_id", clubId).neq("id", adminId).not("team_sub_id", "is", null);
  for (const m of others ?? []) {
    const sub = await liveSub(m.team_sub_id);
    if (sub) await applySub(await stripe.subscriptions.cancel(sub.id, { prorate: true }));
  }
}

// every payer in the club: bill for the teams they pay for. Everyone pays the Team price, except the
// admin who moved the club onto a club plan (club_payer), who pays the club price for at least its minimum.
async function syncClub(clubId: string): Promise<{ tier: string; paid: number }> {
  const { data: club } = await db.from("clubs").select("id, plan, club_payer").eq("id", clubId).single();
  const { data: teams } = await db.from("teams").select("id, paid_by").eq("club_id", clubId);
  const payerIds = [...new Set((teams ?? []).map((t: any) => t.paid_by).filter(Boolean))];
  const { data: inClub } = await db.from("members").select("id").eq("club_id", clubId).not("team_sub_id", "is", null);
  const ids = [...new Set([...payerIds, ...(inClub ?? []).map((m: any) => m.id)])];
  if (!ids.length) return { tier: "team", paid: 0 };
  const { data: payers } = await db.from("members").select("id, team_sub_id, team_billing_status").in("id", ids);
  const live = new Set((payers ?? []).filter((m: any) => m.team_sub_id && LIVE.includes(m.team_billing_status)).map((m: any) => m.id));
  const count = (mid: string) => (teams ?? []).filter((t: any) => t.paid_by === mid).length;
  const paid = (teams ?? []).filter((t: any) => live.has(t.paid_by)).length;
  const clubTier = club?.club_payer && ["t20", "t50"].includes(club.plan) ? club.plan : "team";
  for (const m of (payers ?? []) as any[]) {
    if (!live.has(m.id)) continue;
    const sub = await liveSub(m.team_sub_id);
    if (!sub) continue;
    const tier = m.id === club?.club_payer ? clubTier : "team";
    const item = sub.items.data[0], n = count(m.id), q = n ? Math.max(n, CATALOG[tier].min) : 0;
    const interval = item.price.recurring?.interval === "year" ? "year" : "month";
    let updated: Stripe.Subscription | null = null;
    if (q === 0) {
      // no teams left: stop at the end of the period already paid for
      if (!sub.cancel_at_period_end) updated = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    } else {
      const want = await priceFor(tier, interval);
      if (item.price.id !== want || item.quantity !== q || sub.cancel_at_period_end)
        updated = await stripe.subscriptions.update(sub.id, {
          items: [{ id: item.id, price: want, quantity: q }], proration_behavior: "create_prorations", cancel_at_period_end: false,
        });
    }
    if (updated) await applySub(updated);
  }
  return { tier: clubTier, paid };
}

// a club reaching 10 or 30 teams: tell the admin once, by email (when RESEND_API_KEY is set) and in NextPass
async function discountCheck(clubId: string, site: string) {
  const { data: club } = await db.from("clubs").select("id, name, plan, club_payer, discount_notified").eq("id", clubId).single();
  if (!club) return;
  const { count } = await db.from("teams").select("id", { count: "exact", head: true }).eq("club_id", clubId);
  const n = count ?? 0, at = n >= 30 ? 30 : n >= 10 ? 10 : 0;
  if (!at || at <= (club.discount_notified ?? 0)) return;
  if (club.club_payer && (club.plan === "t50" || (club.plan === "t20" && at === 10))) return;
  await db.from("clubs").update({ discount_notified: at }).eq("id", clubId);   // the in-app notice reads this too
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return;
  const tier = TIER_FOR(n), P = CATALOG[tier];
  const { data: admins } = await db.from("members").select("id, name").eq("club_id", clubId).eq("role", "admin");
  for (const a of admins ?? []) {
    const { data: u } = await db.auth.admin.getUserById(a.id);
    const to = u?.user?.email;
    if (!to) continue;
    const plan = tier === "t50" ? "Club Unlimited" : "Club Limited", price = (P.month / 100).toFixed(2);
    const save = Math.round((1 - P.month / CATALOG.team.month) * 100);
    const text = `Hi ${a.name || "there"},\n\n${club.name} now has ${n} teams on NextPass, so your club can switch to ${plan}: $${price} per team a month instead of $14.99 (${save}% less per team).\n\nIf you switch, every team moves onto one subscription in your name, and your coaches' own team subscriptions end. Nothing changes until you choose to.\n\nSee the offer: ${site}/#billing=club\n(or open NextPass, tap the gear, then Billing)\n\nQuestions? Reply to this email.\n\nThe NextPass team`;
    await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "NextPass <staff@mail.nextpasssoccer.com>", reply_to: "staff@mail.nextpasssoccer.com", to: [to],
        subject: `${club.name} qualifies for ${plan}: save ${save}% per team`, text }),
    }).catch((e) => console.error("discount email", e));
  }
}

async function portalConfig(): Promise<string> {
  const list = await stripe.billingPortal.configurations.list({ active: true, limit: 20 });
  const mine = list.data.find(c => c.metadata?.nextpass === "1");
  if (mine) return mine.id;
  const c = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "NextPass: manage your payment method, invoices and plan" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "address", "name"] },
      subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "unused", "switched_service", "other"] } },
    },
    metadata: { nextpass: "1" },
  });
  return c.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Use POST." }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const interval: "month" | "year" = body.interval === "year" ? "year" : "month";

    // a coach or club admin pays for teams: added to their subscription straight away, or Checkout the first time
    if (action === "teams_pay") {
      const w = await staff(req);
      const want = (Array.isArray(body.teams) ? body.teams : [body.team]).map(String).filter(Boolean);
      if (!want.length) throw new Oops("Pick a team to pay for.");
      const { data: teams } = await db.from("teams").select("id, name, paid_by").eq("club_id", w.club.id).in("id", want);
      if (!teams || teams.length !== want.length) throw new Oops("That team isn't in your club.");
      for (const t of teams as any[]) {
        if (t.paid_by && t.paid_by !== w.member.id) {
          const { data: other } = await db.from("members").select("name, team_billing_status").eq("id", t.paid_by).maybeSingle();
          if (other && LIVE.includes(other.team_billing_status)) throw new Oops(`${t.name} is already paid for by ${other.name || "another coach"}.`);
        }
      }
      await db.from("teams").update({ paid_by: w.member.id }).in("id", want);
      const mine = await liveSub(w.member.team_sub_id);
      if (mine) {
        const r = await syncClub(w.club.id);
        return reply({ ok: true, ...r });
      }
      // first payment: Stripe Checkout for every team this person pays for, at the Team price
      const { data: all } = await db.from("teams").select("id, paid_by").eq("club_id", w.club.id);
      const quantity = (all ?? []).filter((t: any) => t.paid_by === w.member.id).length;
      const meta = { kind: "payer", member_id: w.member.id, club_id: w.club.id };
      const subscription_data: Stripe.Checkout.SessionCreateParams.SubscriptionData = { metadata: meta };
      const customer = await memberCustomer(w.member, w.email);
      // nothing is charged until the free time ends: the club's free trial, or the launch offer's free month
      let trialEnd = 0;
      if (w.club.trial_ends_at) trialEnd = Math.floor(new Date(w.club.trial_ends_at).getTime() / 1000);
      if (Date.now() < OFFER_ENDS && !(await hadPlanBefore(customer))) trialEnd = Math.max(trialEnd, monthsFromNow(OFFER_MONTHS));
      if (trialEnd > Math.floor(Date.now() / 1000) + 49 * 3600) {
        subscription_data.trial_end = trialEnd;
        subscription_data.trial_settings = { end_behavior: { missing_payment_method: "cancel" } };
        subscription_data.metadata = { ...meta, free_until: new Date(trialEnd * 1000).toISOString() };
      }
      const site = siteUrl(req);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription", customer, payment_method_collection: "always",
        line_items: [{ price: await priceFor("team", interval), quantity }],
        subscription_data, metadata: meta, client_reference_id: w.member.id, allow_promotion_codes: true,
        success_url: `${site}/#billing=done`, cancel_url: `${site}/#billing=cancel`,
      });
      return reply({ url: session.url });
    }

    // the club admin moves every team onto one subscription at the club price (10+ or 30+ teams)
    if (action === "consolidate") {
      const w = await staff(req);
      if (w.member.role !== "admin") throw new Oops("Only the club admin can move the club onto a club plan.");
      const { data: all } = await db.from("teams").select("id").eq("club_id", w.club.id);
      const n = (all ?? []).length, tier = String(body.plan || TIER_FOR(n));
      if (!["t20", "t50"].includes(tier)) throw new Oops("Club plans start at 10 teams.");
      if (n < CATALOG[tier].min) throw new Oops(`${tier === "t50" ? "Club Unlimited" : "Club Limited"} needs at least ${CATALOG[tier].min} teams. Your club has ${n}.`);
      const mine = await liveSub(w.member.team_sub_id);
      if (mine) {
        // already paying: switch the subscription now, then take over every team
        await db.from("clubs").update({ plan: tier, club_payer: w.member.id }).eq("id", w.club.id);
        await takeOver(w.club.id, w.member.id);
        const item = mine.items.data[0];
        const mineCustomer = typeof mine.customer === "string" ? mine.customer : mine.customer.id;
        const free30 = tier === "t50" && await club30OfferOpen(mineCustomer);
        const updated = await stripe.subscriptions.update(mine.id, {
          items: [{ id: item.id, price: await priceFor(tier, interval), quantity: Math.max(n, CATALOG[tier].min) }],
          proration_behavior: "create_prorations", cancel_at_period_end: false, metadata: { ...mine.metadata, club_plan: tier },
          ...(free30 ? { trial_end: monthsFromNow(CLUB30_MONTHS) } : {}),
        });
        await applySub(updated);
        return reply({ ok: true });
      }
      // first payment: Checkout; the webhook takes over the teams once it's paid
      const meta = { kind: "payer", member_id: w.member.id, club_id: w.club.id, club_plan: tier };
      const subscription_data: Stripe.Checkout.SessionCreateParams.SubscriptionData = { metadata: meta };
      const customer = await memberCustomer(w.member, w.email);
      let trialEnd = 0;
      if (w.club.trial_ends_at) trialEnd = Math.floor(new Date(w.club.trial_ends_at).getTime() / 1000);
      if (Date.now() < OFFER_ENDS && !(await hadPlanBefore(customer))) trialEnd = Math.max(trialEnd, monthsFromNow(OFFER_MONTHS));
      if (tier === "t50" && await club30OfferOpen(customer)) trialEnd = Math.max(trialEnd, monthsFromNow(CLUB30_MONTHS));
      if (trialEnd > Math.floor(Date.now() / 1000) + 49 * 3600) {
        subscription_data.trial_end = trialEnd;
        subscription_data.trial_settings = { end_behavior: { missing_payment_method: "cancel" } };
      }
      const site = siteUrl(req);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription", customer, payment_method_collection: "always",
        line_items: [{ price: await priceFor(tier, interval), quantity: Math.max(n, CATALOG[tier].min) }],
        subscription_data, metadata: meta, client_reference_id: w.member.id, allow_promotion_codes: true,
        success_url: `${site}/#billing=done`, cancel_url: `${site}/#billing=cancel`,
      });
      return reply({ url: session.url });
    }

    // stop paying for a team (the payer, or the club admin)
    if (action === "team_unpay") {
      const w = await staff(req);
      const { data: t } = await db.from("teams").select("id, paid_by").eq("club_id", w.club.id).eq("id", String(body.team || "")).maybeSingle();
      if (!t) throw new Oops("That team isn't in your club.");
      if (t.paid_by !== w.member.id && w.member.role !== "admin") throw new Oops("Only the person paying for this team or your club admin can do that.");
      await db.from("teams").update({ paid_by: null }).eq("id", t.id);
      return reply({ ok: true, ...(await syncClub(w.club.id)) });
    }

    // after teams are added or deleted, or back from Checkout: everyone's subscription in step
    if (action === "sync") {
      const { member } = await signedIn(req);
      if ((member.role === "admin" || member.role === "coach") && member.club_id) {
        const r = await syncClub(member.club_id);
        await discountCheck(member.club_id, (() => { try { return siteUrl(req); } catch { return "https://nextpasssoccer.com"; } })());
        return reply({ ok: true, ...r });
      }
      if (member.role === "family") {
        const sub = await liveSub(member.stripe_subscription_id);
        if (!sub) return reply({ ok: true, skipped: true });
        const item = sub.items.data[0], q = Math.max(1, await familyPlayers(member.id));
        if (q !== item.quantity) await stripe.subscriptions.update(sub.id, { items: [{ id: item.id, quantity: q }], proration_behavior: "create_prorations" });
        return reply({ ok: true, quantity: q });
      }
      return reply({ ok: true, skipped: true });
    }

    // Full Access for families
    if (action === "checkout") {
      const { user, member } = await signedIn(req);
      if (member.role !== "family") throw new Oops("Coaches pay per team: pick your teams on the Pricing page.");
      if (await liveSub(member.stripe_subscription_id)) throw new Oops("Full Access is already on. Use Manage billing to change it.");
      const quantity = Math.max(1, await familyPlayers(member.id));
      const meta = { kind: "family", member_id: member.id, plan: "full" };
      const subscription_data: Stripe.Checkout.SessionCreateParams.SubscriptionData = { metadata: meta };
      const customer = await memberCustomer(member, user.email ?? "");
      if (Date.now() < OFFER_ENDS && !(await hadPlanBefore(customer))) {
        const te = monthsFromNow(OFFER_MONTHS);
        subscription_data.trial_end = te;
        subscription_data.trial_settings = { end_behavior: { missing_payment_method: "cancel" } };
        subscription_data.metadata = { ...meta, free_until: new Date(te * 1000).toISOString() };
      }
      const site = siteUrl(req);
      const session = await stripe.checkout.sessions.create({
        mode: "subscription", customer, payment_method_collection: "always",
        line_items: [{ price: await priceFor("full", interval), quantity }],
        subscription_data, metadata: meta, client_reference_id: member.id, allow_promotion_codes: true,
        success_url: `${site}/#billing=done`, cancel_url: `${site}/#billing=cancel`,
      });
      return reply({ url: session.url });
    }

    // Stripe's own page: card, invoices, cancel
    if (action === "portal") {
      const { member } = await signedIn(req);
      let customer = member.stripe_customer_id;
      if (!(await usable(customer)) && member.role === "admin") {
        const { data: club } = await db.from("clubs").select("stripe_customer_id").eq("id", member.club_id).maybeSingle();
        customer = club?.stripe_customer_id ?? null;
      }
      if (!(await usable(customer))) throw new Oops("There's no payment set up yet.");
      const s = await stripe.billingPortal.sessions.create({ customer, configuration: await portalConfig(), return_url: `${siteUrl(req)}/#billing=back` });
      return reply({ url: s.url });
    }

    return reply({ error: "Unknown action." }, 400);
  } catch (e) {
    if (e instanceof Oops) return reply({ error: e.message }, 400);
    console.error(e);
    return reply({ error: "Payments are having a problem right now. Please try again in a minute." }, 500);
  }
});
