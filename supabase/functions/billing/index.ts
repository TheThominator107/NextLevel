// NextPass: billing (Supabase Edge Function)
// Starts Stripe Checkout, opens Stripe's billing page, changes a club's plan and keeps the
// number of teams (or players) on a subscription up to date.
// Secrets it needs (Supabase -> Edge Functions -> Secrets): STRIPE_SECRET_KEY, SITE_URL.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import Stripe from "npm:stripe@18.0.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

// Managed Payments (Stripe as merchant of record) needs API version 2025-03-31.basil or later
const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2025-03-31.basil", httpClient: Stripe.createFetchHttpClient() });
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

// prices in cents, per team (club plans) or per player (Full Access).
// Bigger club plans have a lower price per team and a minimum number of teams: a club with
// fewer teams than the minimum is billed for the minimum. Yearly is 10% off twelve months;
// Full Access is $44.99 a year. The plan keys stay the same as before (the database checks them).
const CATALOG: Record<string, { name: string; month: number; year: number; min: number }> = {
  team:      { name: "NextPass Club (per team)",                          month: 1499, year: 16188, min: 1 },
  t20:       { name: "NextPass Club Limited (per team, minimum 10)",      month: 1299, year: 14029, min: 10 },
  t50:       { name: "NextPass Club Unlimited (per team, minimum 30)",    month: 999,  year: 10789, min: 30 },
  // no longer offered: a club still on this key is billed like Club Unlimited
  unlimited: { name: "NextPass Club Unlimited (per team, minimum 30)",    month: 999,  year: 10789, min: 30 },
  full:      { name: "NextPass Full Access (per player)",           month: 499,  year: 4499,  min: 1 },
};
const billedTeams = (plan: string, n: number) => Math.max(CATALOG[plan]?.min ?? 1, n, 1);
// a subscription price is charged per unit unless it's one of the old flat Club 20 / 50 / Unlimited prices
const perUnitPrice = (price: Stripe.Price) => {
  const plan = price.metadata?.nextpass_plan || "";
  return plan === "team" || plan === "full" || price.metadata?.per_unit === "1";
};
const LIVE = ["active", "trialing", "past_due"];
// Stripe Managed Payments needs an eligible tax code on every product:
// club plans are software as a service for business use, Full Access for personal (family) use
const TAX_CODE: Record<string, string> = { team: "txcd_10103001", t20: "txcd_10103001", t50: "txcd_10103001", unlimited: "txcd_10103001", full: "txcd_10103000" };
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
class Oops extends Error {}

// Launch offer: a plan started before January 1, 2027 (New York time) gets its first three months free.
// Checkout still takes a card, but nothing is charged until the free months end. One offer per club or
// family: a Stripe customer that has had a subscription before doesn't get it again.
const OFFER_ENDS = Date.parse("2027-01-01T00:00:00-05:00");
const OFFER_MONTHS = 3;
function monthsFromNow(n: number): number {
  const d = new Date(); d.setUTCMonth(d.getUTCMonth() + n); return Math.floor(d.getTime() / 1000);
}
async function hadPlanBefore(customer: string): Promise<boolean> {
  const l = await stripe.subscriptions.list({ customer, status: "all", limit: 1 });
  return l.data.length > 0;
}
const longDate = (sec: number) => new Date(sec * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

// one product per plan (fixed id) and one price per plan, billing period and amount (lookup key),
// created the first time they're needed, so nothing has to be set up by hand in Stripe.
// Changing an amount or a minimum in CATALOG makes a new price; existing subscribers stay on their old price.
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
  // the minimum is part of the key, so changing a plan's minimum makes a new price too
  const min = CATALOG[plan].min, key = `nextpass_${plan}_${interval}_${CATALOG[plan][interval]}${min > 1 ? `_m${min}` : ""}`;
  await ensureProduct(plan);   // also adds the tax code to products made before it was needed
  const found = await stripe.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const productId = `nextpass_${plan}`;
  const price = await stripe.prices.create({
    product: productId, currency: "usd", unit_amount: CATALOG[plan][interval], recurring: { interval },
    lookup_key: key, metadata: { nextpass_plan: plan, interval, per_unit: "1", min_units: String(CATALOG[plan].min) },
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

async function teamCount(clubId: string): Promise<number> {
  const { count } = await db.from("teams").select("id", { count: "exact", head: true }).eq("club_id", clubId);
  return count ?? 0;
}
// Full Access is per player: the family's players who aren't on a club's team
async function familyPlayers(memberId: string): Promise<number> {
  const { data: links } = await db.from("family_links").select("player_id").eq("member_id", memberId);
  const ids = (links ?? []).map((l: { player_id: string }) => l.player_id);
  if (!ids.length) return 0;
  const { data: pl } = await db.from("players").select("id, club_id").in("id", ids);
  return (pl ?? []).filter((p: { club_id: string | null }) => !p.club_id).length;
}

type Who = { kind: "club"; member: any; club: any } | { kind: "family"; member: any };
async function who(req: Request, want: "club" | "family" | "any"): Promise<Who & { email: string }> {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) throw new Oops("Please sign in again.");
  const { data: member } = await db.from("members").select("*").eq("id", user.id).maybeSingle();
  if (!member) throw new Oops("Finish setting up your account first.");
  if (member.role === "admin" || member.role === "coach") {
    if (want === "family") throw new Oops("Full Access is for families. Club plans are on the Pricing page.");
    if (member.role !== "admin") throw new Oops("Only your club admin can change the club's plan or payment.");
    const { data: club } = await db.from("clubs").select("*").eq("id", member.club_id).single();
    if (club.status !== "approved") throw new Oops("Your club is waiting for approval. You can choose a plan once it's approved.");
    return { kind: "club", member, club, email: user.email ?? "" };
  }
  if (member.role !== "family") throw new Oops("This account doesn't pay for a plan.");
  if (want === "club") throw new Oops("Only a club admin can do that.");
  return { kind: "family", member, email: user.email ?? "" };
}

// a saved customer id only counts if it exists in the Stripe mode in use now: ids made with the
// test key don't exist in live mode (and the other way round), so those are replaced with a new customer
async function usable(id: string | null): Promise<boolean> {
  if (!id) return false;
  try { const c = await stripe.customers.retrieve(id); return !(c as { deleted?: boolean }).deleted; } catch { return false; }
}
async function customerFor(w: Who & { email: string }): Promise<string> {
  if (w.kind === "club") {
    if (await usable(w.club.stripe_customer_id)) return w.club.stripe_customer_id;
    const c = await stripe.customers.create({ email: w.email || undefined, name: w.club.name, metadata: { club_id: w.club.id } });
    await db.from("clubs").update({ stripe_customer_id: c.id }).eq("id", w.club.id);
    return c.id;
  }
  if (await usable(w.member.stripe_customer_id)) return w.member.stripe_customer_id;
  const c = await stripe.customers.create({ email: w.email || undefined, name: w.member.name || undefined, metadata: { member_id: w.member.id } });
  await db.from("members").update({ stripe_customer_id: c.id }).eq("id", w.member.id);
  return c.id;
}

// the same bookkeeping the webhook does, so the app shows a change straight away
async function applySubscription(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const plan = (item?.price?.metadata?.nextpass_plan) || sub.metadata?.plan || "";
  const interval = item?.price?.recurring?.interval === "year" ? "year" : "month";
  const end = (sub as any).current_period_end ?? (item as any)?.current_period_end ?? null;
  const fields = {
    status: sub.status, interval, end: end ? new Date(end * 1000).toISOString() : null, cancel: !!sub.cancel_at_period_end,
  };
  if (sub.metadata?.kind === "club" && sub.metadata.club_id) {
    await db.from("clubs").update({
      billing_status: fields.status, billing_interval: fields.interval, current_period_end: fields.end,
      cancel_at_period_end: fields.cancel, stripe_subscription_id: sub.id,
    }).eq("id", sub.metadata.club_id);
    if (LIVE.includes(sub.status) && CATALOG[plan] && plan !== "full") await db.from("clubs").update({ plan }).eq("id", sub.metadata.club_id);
  } else if (sub.metadata?.kind === "family" && sub.metadata.member_id) {
    await db.from("members").update({
      family_plan: LIVE.includes(sub.status) ? "full" : null, family_billing_status: fields.status, family_interval: fields.interval,
      family_period_end: fields.end, family_cancel_at_period_end: fields.cancel, stripe_subscription_id: sub.id,
    }).eq("id", sub.metadata.member_id);
  }
}

async function currentSub(id: string | null): Promise<Stripe.Subscription | null> {
  if (!id) return null;
  try { const s = await stripe.subscriptions.retrieve(id); return LIVE.includes(s.status) ? s : null; } catch { return null; }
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
    const site = siteUrl(req);

    if (action === "checkout") {
      const w = await who(req, body.kind === "family" ? "family" : body.kind === "club" ? "club" : "any");
      const plan = w.kind === "family" ? "full" : String(body.plan || "");
      if (!CATALOG[plan] || (w.kind === "club" && plan === "full")) throw new Oops("Pick a plan.");
      const subId = w.kind === "club" ? w.club.stripe_subscription_id : w.member.stripe_subscription_id;
      if (await currentSub(subId)) throw new Oops(w.kind === "club" ? "Your club already has a plan. Use Switch plan to change it." : "Full Access is already on. Use Manage billing to change it.");
      let quantity = 1;
      if (w.kind === "club") quantity = billedTeams(plan, await teamCount(w.club.id));
      else quantity = Math.max(1, await familyPlayers(w.member.id));
      const meta = w.kind === "club" ? { kind: "club", club_id: w.club.id, plan } : { kind: "family", member_id: w.member.id, plan };
      const subscription_data: Stripe.Checkout.SessionCreateParams.SubscriptionData = { metadata: meta };
      const customer = await customerFor(w);
      // nothing is charged until the free time ends: a club's own free trial, or the launch offer's three months
      let trialEnd = 0;
      if (w.kind === "club" && w.club.trial_ends_at) trialEnd = Math.floor(new Date(w.club.trial_ends_at).getTime() / 1000);
      if (Date.now() < OFFER_ENDS && !(await hadPlanBefore(customer))) trialEnd = Math.max(trialEnd, monthsFromNow(OFFER_MONTHS));
      const trial = trialEnd > Math.floor(Date.now() / 1000) + 49 * 3600;
      if (trial) {
        subscription_data.trial_end = trialEnd;
        // if the card is removed during the free months, the plan just stops instead of charging nothing
        subscription_data.trial_settings = { end_behavior: { missing_payment_method: "cancel" } };
        subscription_data.metadata = { ...meta, free_until: new Date(trialEnd * 1000).toISOString() };
      }
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer,
        payment_method_collection: "always",
        ...(trial ? { custom_text: { submit: { message: `You won't be charged today. Your first payment is on ${longDate(trialEnd)}. Cancel before then and you pay nothing.` } } } : {}),
        line_items: [{ price: await priceFor(plan, interval), quantity }],
        subscription_data, metadata: meta,
        client_reference_id: w.kind === "club" ? w.club.id : w.member.id,
        allow_promotion_codes: true,
        success_url: `${site}/#billing=done`,
        cancel_url: `${site}/#billing=cancel`,
      });
      return reply({ url: session.url });
    }

    if (action === "portal") {
      const w = await who(req, "any");
      const customer = w.kind === "club" ? w.club.stripe_customer_id : w.member.stripe_customer_id;
      if (!(await usable(customer))) throw new Oops("There's no payment set up yet.");
      const s = await stripe.billingPortal.sessions.create({ customer, configuration: await portalConfig(), return_url: `${site}/#billing=back` });
      return reply({ url: s.url });
    }

    if (action === "change") {
      const w = await who(req, "club");
      if (w.kind !== "club") throw new Oops("Only a club admin can do that.");
      const plan = String(body.plan || "");
      if (!CATALOG[plan] || plan === "full") throw new Oops("Pick a plan.");
      const sub = await currentSub(w.club.stripe_subscription_id);
      if (!sub) throw new Oops("Your club doesn't have a plan yet. Choose one to start.");
      const n = await teamCount(w.club.id);
      const updated = await stripe.subscriptions.update(sub.id, {
        items: [{ id: sub.items.data[0].id, price: await priceFor(plan, interval), quantity: billedTeams(plan, n) }],
        proration_behavior: "create_prorations",
        metadata: { ...sub.metadata, plan },
      });
      await applySubscription(updated);
      return reply({ ok: true });
    }

    if (action === "sync") {
      // after a team (or a player without a club) is added or removed
      const w = await who(req, "any");
      const sub = await currentSub(w.kind === "club" ? w.club.stripe_subscription_id : w.member.stripe_subscription_id);
      if (!sub) return reply({ ok: true, skipped: true });
      const item = sub.items.data[0], plan = item.price.metadata?.nextpass_plan || "";
      if (!CATALOG[plan] || !perUnitPrice(item.price)) return reply({ ok: true, skipped: true });
      const q = w.kind === "club" ? billedTeams(plan, await teamCount(w.club.id)) : Math.max(1, await familyPlayers(w.member.id));
      if (q !== item.quantity) await stripe.subscriptions.update(sub.id, { items: [{ id: item.id, quantity: q }], proration_behavior: "create_prorations" });
      return reply({ ok: true, quantity: q });
    }

    return reply({ error: "Unknown action." }, 400);
  } catch (e) {
    if (e instanceof Oops) return reply({ error: e.message }, 400);
    console.error(e);
    return reply({ error: "Payments are having a problem right now. Please try again in a minute." }, 500);
  }
});
