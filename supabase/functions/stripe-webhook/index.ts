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
  const { data: pl } = await db.from("players").select("id, club_id").in("id", ids);
  return (pl ?? []).filter((p: { club_id: string | null }) => !p.club_id).length;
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
