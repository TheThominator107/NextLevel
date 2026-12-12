// NextPass: stripe-webhook (Supabase Edge Function)
// Stripe calls this whenever a subscription starts, changes, renews, fails or ends.
// It is the only thing that turns paid access on and off.
// Turn OFF "Verify JWT" for this function (Stripe doesn't send a Supabase login).
// Secrets it needs: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { httpClient: Stripe.createFetchHttpClient() });
const crypto = Stripe.createSubtleCryptoProvider();
const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
const LIVE = ["active", "trialing", "past_due"];
const PLANS = ["team", "t20", "t50", "unlimited"];
// club plans are charged per team, with a minimum number of teams on the bigger plans (the
// minimum is on the price as min_units); the old flat Club 20 / 50 / Unlimited prices aren't per unit
const perUnitPrice = (price: Stripe.Price) => {
  const plan = price?.metadata?.nextpass_plan || "";
  return plan === "team" || plan === "full" || price?.metadata?.per_unit === "1";
};

async function teamCount(clubId: string): Promise<number> {
  const { count } = await db.from("teams").select("id", { count: "exact", head: true }).eq("club_id", clubId);
  return count ?? 0;
}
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

async function applySubscription(sub: Stripe.Subscription) {
  const item = sub.items.data[0];
  const plan = (item?.price?.metadata?.nextpass_plan) || sub.metadata?.plan || "";
  const interval = item?.price?.recurring?.interval === "year" ? "year" : "month";
  const endTs = (sub as any).current_period_end ?? (item as any)?.current_period_end ?? null;
  const end = endTs ? new Date(endTs * 1000).toISOString() : null;
  const live = LIVE.includes(sub.status);

  if (sub.metadata?.kind === "club" && sub.metadata.club_id) {
    const { data: club } = await db.from("clubs").select("id, stripe_subscription_id").eq("id", sub.metadata.club_id).maybeSingle();
    if (!club) return;
    // an old subscription ending must not switch off a newer one
    if (!live && club.stripe_subscription_id && club.stripe_subscription_id !== sub.id) return;
    const { error } = await db.from("clubs").update({
      billing_status: sub.status, billing_interval: interval, current_period_end: end,
      cancel_at_period_end: !!sub.cancel_at_period_end, stripe_subscription_id: sub.id,
      stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    }).eq("id", club.id);
    if (error) throw error;
    if (live && PLANS.includes(plan)) {
      const r = await db.from("clubs").update({ plan }).eq("id", club.id);
      if (r.error) console.error("plan not changed:", r.error.message);   // e.g. more teams than the plan allows
    }
    return;
  }
  // a coach or club admin paying for their teams (billing update 051)
  if (sub.metadata?.kind === "payer" && sub.metadata.member_id) {
    const { data: m } = await db.from("members").select("id, team_sub_id").eq("id", sub.metadata.member_id).maybeSingle();
    if (!m) return;
    if (!live && m.team_sub_id && m.team_sub_id !== sub.id) return;
    const { error } = await db.from("members").update({
      team_sub_id: sub.id, team_billing_status: sub.status, team_interval: interval, team_period_end: end,
      team_cancel_at_period_end: !!sub.cancel_at_period_end,
      stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    }).eq("id", m.id);
    if (error) throw error;
    // the club admin moved the club onto a club plan: they pay for every team, the coaches' own subscriptions end
    const cp = sub.metadata?.club_plan || "";
    if (live && (cp === "t20" || cp === "t50") && sub.metadata.club_id) {
      const { data: club } = await db.from("clubs").select("id, plan, club_payer").eq("id", sub.metadata.club_id).maybeSingle();
      if (club && (club.club_payer !== m.id || club.plan !== cp)) {
        await db.from("clubs").update({ plan: cp, club_payer: m.id }).eq("id", club.id);
        await db.from("teams").update({ paid_by: m.id }).eq("club_id", club.id);
        const { data: others } = await db.from("members").select("id, team_sub_id").eq("club_id", club.id).neq("id", m.id).not("team_sub_id", "is", null);
        for (const o of others ?? []) {
          try { const os = await stripe.subscriptions.retrieve(o.team_sub_id); if (LIVE.includes(os.status)) await stripe.subscriptions.cancel(os.id, { prorate: true }); }
          catch (e) { console.error("cancel coach subscription", o.id, e); }
        }
      }
    }
    return;
  }
  if (sub.metadata?.kind === "family" && sub.metadata.member_id) {
    const { data: m } = await db.from("members").select("id, stripe_subscription_id").eq("id", sub.metadata.member_id).maybeSingle();
    if (!m) return;
    if (!live && m.stripe_subscription_id && m.stripe_subscription_id !== sub.id) return;
    const { error } = await db.from("members").update({
      family_plan: live ? "full" : null, family_billing_status: sub.status, family_interval: interval,
      family_period_end: end, family_cancel_at_period_end: !!sub.cancel_at_period_end, stripe_subscription_id: sub.id,
      stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    }).eq("id", m.id);
    if (error) throw error;
  }
}

// a few days before each renewal: bill for the teams (or players) there are now
async function syncQuantity(subId: string) {
  const sub = await stripe.subscriptions.retrieve(subId);
  if (!LIVE.includes(sub.status)) return;
  const item = sub.items.data[0], plan = item?.price?.metadata?.nextpass_plan || "";
  if (!plan || !perUnitPrice(item.price)) return;
  let q = 1;
  if (sub.metadata?.kind === "club" && sub.metadata.club_id) q = Math.max(Number(item.price.metadata?.min_units || 1), await teamCount(sub.metadata.club_id), 1);
  else if (sub.metadata?.kind === "family" && sub.metadata.member_id) q = Math.max(1, await familyPlayers(sub.metadata.member_id));
  else if (sub.metadata?.kind === "payer" && sub.metadata.member_id) {
    const { count } = await db.from("teams").select("id", { count: "exact", head: true }).eq("paid_by", sub.metadata.member_id);
    q = count ?? 0;
    if (q === 0) return;   // the billing function stops a subscription with no teams at the end of its period
    const cp = sub.metadata?.club_plan || "";
    if (cp === "t20") q = Math.max(q, 10); else if (cp === "t50") q = Math.max(q, 30);
  }
  if (q !== item.quantity) await stripe.subscriptions.update(sub.id, { items: [{ id: item.id, quantity: q }], proration_behavior: "none" });
}

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("Missing signature", { status: 400 });
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig, Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "", undefined, crypto);
  } catch (e) {
    return new Response(`Signature check failed: ${(e as Error).message}`, { status: 400 });
  }
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode === "subscription" && s.subscription) {
          await applySubscription(await stripe.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        // always read the latest copy: Stripe doesn't promise events arrive in order
        await applySubscription(await stripe.subscriptions.retrieve((event.data.object as Stripe.Subscription).id));
        break;
      case "invoice.upcoming": {
        // older and newer Stripe API versions put the subscription in different places
        const inv = event.data.object as any;
        const ref = inv.subscription ?? inv.parent?.subscription_details?.subscription ?? null;
        const subId = typeof ref === "string" ? ref : ref?.id;
        if (subId) await syncQuantity(subId);
        break;
      }
      default: break;
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(event.type, e);
    return new Response("Webhook handler failed", { status: 500 });   // Stripe retries later
  }
});
