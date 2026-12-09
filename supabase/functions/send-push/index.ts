// NextPass: send-push (Supabase Edge Function)
// Sends phone notifications for the NextPass apps: iPhone through Apple (APNs), Android through Google (FCM).
// The database adds events to push_queue and wakes this function (migration 046). It only sends what is
// waiting in that queue, so a call from anywhere else can't make it send anything new. "Verify JWT" is OFF.
//
// Secrets (Supabase -> Edge Functions -> Secrets). A phone type is skipped until its secrets are set.
//   iPhone:  APNS_KEY      the whole .p8 file from Apple (Keys -> Apple Push Notifications service)
//            APNS_KEY_ID   the key's 10-character ID
//            APNS_TEAM_ID  your Apple team ID
//            APNS_SANDBOX  optional: "1" only while testing a build run straight from Xcode
//   Android: FCM_SERVICE_ACCOUNT  the whole service-account JSON file from Firebase
//            (Project settings -> Service accounts -> Generate new private key)
// GET ?check returns which phone types are set up (true/false only, never the secrets).
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
const BUNDLE = Deno.env.get("APNS_BUNDLE_ID") || "com.nextpasssoccer.app";
const APNS_HOST = Deno.env.get("APNS_SANDBOX") === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
const MAX_AGE_MS = 60 * 60 * 1000;   // an event that waited over an hour is old news: skip it

type Tok = { token: string; platform: "ios" | "android"; lang: "en" | "es" };
type Payload = { users: string[]; en: { t: string; b: string }; es: { t: string; b: string }; data: Record<string, unknown> };

const env = (k: string) => (Deno.env.get(k) ?? "").replace(/\\n/g, "\n").trim();
const iosReady = () => !!(env("APNS_KEY") && env("APNS_KEY_ID") && env("APNS_TEAM_ID"));
const androidReady = () => { try { const s = JSON.parse(env("FCM_SERVICE_ACCOUNT") || "{}"); return !!(s.client_email && s.private_key && s.project_id); } catch { return false; } };

const b64url = (buf: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof buf === "string" ? new TextEncoder().encode(buf) : buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const pemBytes = (pem: string) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), c => c.charCodeAt(0));
async function signJwt(header: object, claims: object, key: CryptoKey, alg: AlgorithmIdentifier | EcdsaParams) {
  const input = b64url(JSON.stringify(header)) + "." + b64url(JSON.stringify(claims));
  const sig = await crypto.subtle.sign(alg, key, new TextEncoder().encode(input));
  return input + "." + b64url(sig);
}

/* ---------- Apple ---------- */
let apnsJwt = { value: "", at: 0 };
async function apnsToken() {
  const now = Math.floor(Date.now() / 1000);
  if (apnsJwt.value && now - apnsJwt.at < 45 * 60) return apnsJwt.value;   // Apple wants a fresh one every 20-60 minutes
  const key = await crypto.subtle.importKey("pkcs8", pemBytes(env("APNS_KEY")), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  apnsJwt = { value: await signJwt({ alg: "ES256", kid: env("APNS_KEY_ID") }, { iss: env("APNS_TEAM_ID"), iat: now }, key, { name: "ECDSA", hash: "SHA-256" }), at: now };
  return apnsJwt.value;
}
async function sendIos(t: Tok, p: Payload): Promise<"ok" | "gone" | "fail"> {
  const msg = p[t.lang] || p.en;
  const res = await fetch(`${APNS_HOST}/3/device/${t.token}`, {
    method: "POST",
    headers: { authorization: "bearer " + await apnsToken(), "apns-topic": BUNDLE, "apns-push-type": "alert", "apns-priority": "10", "content-type": "application/json" },
    body: JSON.stringify({ aps: { alert: { title: msg.t, body: msg.b }, sound: "default", "thread-id": threadOf(p) }, np: p.data }),
  });
  if (res.ok) return "ok";
  const why = await res.text().catch(() => "");
  if (res.status === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(why)) return "gone";
  console.error("apns", res.status, why.slice(0, 200));
  return "fail";
}

/* ---------- Google ---------- */
let fcmAuth = { value: "", until: 0 };
async function fcmToken() {
  if (fcmAuth.value && Date.now() < fcmAuth.until) return fcmAuth.value;
  const sa = JSON.parse(env("FCM_SERVICE_ACCOUNT"));
  const key = await crypto.subtle.importKey("pkcs8", pemBytes(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000), aud = sa.token_uri || "https://oauth2.googleapis.com/token";
  const assertion = await signJwt({ alg: "RS256", typ: "JWT" }, { iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud, iat: now, exp: now + 3600 }, key, { name: "RSASSA-PKCS1-v1_5" });
  const res = await fetch(aud, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error("Google sign-in for notifications failed: " + (j.error_description || j.error || res.status));
  fcmAuth = { value: j.access_token, until: Date.now() + (Number(j.expires_in || 3600) - 300) * 1000 };
  return fcmAuth.value;
}
async function sendAndroid(t: Tok, p: Payload): Promise<"ok" | "gone" | "fail"> {
  const msg = p[t.lang] || p.en, sa = JSON.parse(env("FCM_SERVICE_ACCOUNT"));
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { authorization: "Bearer " + await fcmToken(), "content-type": "application/json" },
    body: JSON.stringify({ message: {
      token: t.token,
      notification: { title: msg.t, body: msg.b },
      data: { np: JSON.stringify(p.data) },   // FCM data values must be text
      android: { priority: "high", notification: { channel_id: "nextpass", sound: "default", color: "#2BD576", tag: threadOf(p) } },
    } }),
  });
  if (res.ok) return "ok";
  const why = await res.text().catch(() => "");
  if (res.status === 404 || /UNREGISTERED|registration token is not a valid/i.test(why)) return "gone";
  console.error("fcm", res.status, why.slice(0, 200));
  return "fail";
}

// notifications from the same chat or thread stack together on the phone
const threadOf = (p: Payload) => { const d = p.data as Record<string, string>; return [d.v, d.team || d.player || d.who || d.opp || ""].join(":"); };

Deno.serve(async (req) => {
  if (req.method === "GET" && new URL(req.url).searchParams.has("check"))
    return Response.json({ ios: iosReady(), android: androidReady() });
  if (req.method !== "POST") return new Response("Not found", { status: 404 });
  let sent = 0, gone = 0, failed = 0;
  const canIos = iosReady(), canAndroid = androidReady();
  for (let round = 0; round < 5; round++) {
    const { data: rows, error } = await db.rpc("push_claim", { lim: 50 });
    if (error) { console.error("claim", error.message); break; }
    if (!rows || !rows.length) break;
    for (const r of rows as { id: number; created_at: string }[]) {
      if (Date.now() - new Date(r.created_at).getTime() > MAX_AGE_MS) continue;
      const { data: p, error: pe } = await db.rpc("push_payload", { qid: r.id });
      if (pe) { console.error("payload", r.id, pe.message); continue; }
      if (!p || !(p as Payload).users?.length) continue;
      const { data: toks } = await db.from("push_tokens").select("token, platform, lang").in("user_id", (p as Payload).users);
      const results = await Promise.all(((toks || []) as Tok[]).map(async t => {
        try {
          if (t.platform === "ios" && canIos) return { t, r: await sendIos(t, p as Payload) };
          if (t.platform === "android" && canAndroid) return { t, r: await sendAndroid(t, p as Payload) };
        } catch (e) { console.error("send", t.platform, String(e).slice(0, 200)); return { t, r: "fail" as const }; }
        return { t, r: "skip" as const };
      }));
      const dead = results.filter(x => x.r === "gone").map(x => x.t.token);
      if (dead.length) await db.from("push_tokens").delete().in("token", dead);
      sent += results.filter(x => x.r === "ok").length; gone += dead.length; failed += results.filter(x => x.r === "fail").length;
    }
  }
  if (Math.random() < 0.05) await db.rpc("push_tidy");
  return Response.json({ sent, gone, failed });
});
