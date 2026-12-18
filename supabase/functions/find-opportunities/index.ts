// NextPass: find-opportunities (Supabase Edge Function)
// Finds upcoming tryouts, combines, ID camps and showcases on the web, one topic per call.
// The database queues the week's topics every Monday morning and wakes this function (migration 055).
// It only works through scans queued there, so a call from anywhere else does nothing.
// "Verify JWT" is OFF.
//
// Secrets (Supabase -> Edge Functions -> Secrets):
//   ANTHROPIC_API_KEY   an API key from console.anthropic.com (web search must be on for the organization)
//   WEB_SCAN_MODEL      optional: the Claude model to use (default claude-haiku-5-5)
// GET ?check returns whether the key is set (true/false only, never the key).
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
const KEY = () => (Deno.env.get("ANTHROPIC_API_KEY") ?? "").trim();
const MODEL = () => (Deno.env.get("WEB_SCAN_MODEL") ?? "").trim() || "claude-haiku-5-5";
const MAX_SEARCHES = 6;
const MAX_EVENTS = 15;

type Topic = { section: "pro" | "college" | "youth"; kinds: string[]; ask: string; until?: string; searches?: number; events?: number };
const TOPICS: Record<string, Topic> = {
  "pro-major": { section: "pro", kinds: ["tryout", "combine", "showcase"],
    ask: "open tryouts, combines and pro ID events run by US professional clubs and leagues: MLS, NWSL, USL Championship, USL League One, MLS NEXT Pro, USL Super League, and independent pro combines that pro scouts attend. For players aged 16 and over." },
  "pro-semipro": { section: "pro", kinds: ["tryout", "combine"],
    ask: "open tryouts for US semi-pro and pre-professional adult teams: USL League Two, USL W League, NPSL, UPSL, WPSL and similar leagues. For players aged 16 and over." },
  "college-men": { section: "college", kinds: ["id_camp", "camp", "showcase"],
    ask: "men's college soccer ID camps run by US college programs (NCAA Division I, II and III, NAIA and NJCAA), for high-school players who want to be recruited." },
  "college-women": { section: "college", kinds: ["id_camp", "camp", "showcase"],
    ask: "women's college soccer ID camps run by US college programs (NCAA Division I, II and III, NAIA and NJCAA), for high-school players who want to be recruited." },
  "college-showcase": { section: "college", kinds: ["showcase", "id_camp"],
    ask: "college recruiting showcases and multi-college ID events in the US where college coaches watch high-school players (run by clubs, leagues or event organizers)." },
  "youth-mlsnext": { section: "youth", kinds: ["tryout"],
    ask: "tryouts for MLS NEXT academy clubs in the US (boys' youth teams)." },
  "youth-ecnl": { section: "youth", kinds: ["tryout"],
    ask: "tryouts for ECNL and ECNL Regional League clubs in the US (boys' and girls' youth teams)." },
  "youth-ga-npl": { section: "youth", kinds: ["tryout"],
    ask: "tryouts for Girls Academy clubs and for NPL or US Youth Soccer National League clubs in the US." },
};
const KINDS = ["tryout", "combine", "showcase", "id_camp", "camp", "tournament", "other"];

/* deep scans, queued by hand: "deep|<category>|<region>|<last date>", e.g. deep|youth-camps|midwest|2027-06-30 */
const DEEP: Record<string, Omit<Topic, "ask"> & { what: string }> = {
  "youth-tryouts": { section: "youth", kinds: ["tryout"], what: "youth club tryouts and ID sessions (ECNL, ECNL Regional League, MLS NEXT, Girls Academy, NPL, US Youth Soccer National League and strong local clubs)" },
  "youth-camps": { section: "youth", kinds: ["camp", "id_camp"], what: "youth soccer camps and clinics kids can sign up for (school-break, spring break and early summer camps, residential and day camps, club and college-run youth camps)" },
  "youth-tournaments": { section: "youth", kinds: ["tournament", "showcase"], what: "youth soccer tournaments and showcases that teams or players can register for" },
  "college-id": { section: "college", kinds: ["id_camp", "camp"], what: "college soccer ID camps for high-school boys and girls run by college programs (NCAA Division I, II and III, NAIA and NJCAA)" },
  "college-showcase": { section: "college", kinds: ["showcase", "id_camp"], what: "college recruiting showcases and multi-college ID events where college coaches watch high-school players" },
};
const REGIONS: Record<string, string> = {
  "northeast": "the Northeast (Maine, New Hampshire, Vermont, Massachusetts, Rhode Island, Connecticut, New York, New Jersey, Pennsylvania)",
  "southeast": "the Southeast and Mid-Atlantic (Delaware, Maryland, DC, Virginia, West Virginia, North Carolina, South Carolina, Georgia, Florida, Alabama, Mississippi, Tennessee, Kentucky)",
  "midwest": "the Midwest (Ohio, Indiana, Illinois, Michigan, Wisconsin, Minnesota, Iowa, Missouri, Kansas, Nebraska, the Dakotas)",
  "southcentral": "Texas, Oklahoma, Arkansas, Louisiana, New Mexico and Arizona",
  "west": "the West (California, Oregon, Washington, Nevada, Utah, Colorado, Idaho, Montana, Wyoming, Alaska, Hawaii)",
  "cincinnati": "the Cincinnati area (southwest Ohio, northern Kentucky and southeast Indiana), within about two hours' drive of Cincinnati",
};
function topicFor(key: string): Topic | null {
  if (TOPICS[key]) return TOPICS[key];
  const [tag, cat, region, until] = key.split("|");
  const d = DEEP[cat], r = REGIONS[region];
  if (tag !== "deep" || !d || !r || !/^\d{4}-\d{2}-\d{2}$/.test(until ?? "")) return null;
  return { section: d.section, kinds: d.kinds, ask: `${d.what} in ${r}.`, until, searches: 10, events: 20 };
}

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const clip = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

async function finish(id: string, status: "done" | "failed", found: number, added: number, note: string) {
  await db.from("web_scans").update({ status, found, added, note: clip(note, 500), finished_at: new Date().toISOString() }).eq("id", id);
}

/* ask Claude, with web search, for events on one topic */
async function askClaude(topic: Topic, today: string, skip: string[]) {
  const until = topic.until ?? iso(new Date(Date.now() + 270 * 86400000));
  const prompt = `Today is ${today}. Search the web for upcoming ${topic.ask}

Only include an event if all of these are true:
- It starts between ${today} and ${until}, and its date is stated on the page.
- Players can still sign up or register.
- You have the URL of the official sign-up, registration or event page (the host's own site or its registration platform, such as GotSport, SportsEngine, TeamSnap, Ryzer or a college camp site). Never a news article, a forum, a social media post or a listing aggregator.
- Everything you report is on that page. Never guess a date, place, age group or price: leave a field empty if the page doesn't say.

Skip these sign-up pages, which are already listed:
${skip.length ? skip.map(u => "- " + u).join("\n") : "- (none yet)"}

Find up to ${topic.events ?? MAX_EVENTS} events, spread across different hosts and places. Then answer with only a JSON array, no other text, where each item is:
{"kind": one of ${JSON.stringify(topic.kinds)}, "title": "event name", "host": "club, college or organizer", "starts_on": "YYYY-MM-DD", "ends_on": "YYYY-MM-DD or empty", "location": "city, state (venue if given)", "ages": "e.g. U15-U17, Class of 2028, 16+", "gender": "Boys" | "Girls" | "Any", "cost": "e.g. $150, Free, or empty", "link": "sign-up URL", "details": "one short sentence in your own words, under 200 characters"}
If you find nothing that meets every rule, answer [].`;
  const messages: unknown[] = [{ role: "user", content: prompt }];
  let searches = 0, tokensIn = 0, tokensOut = 0, text = "";
  for (let turn = 0; turn < 5; turn++) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": KEY(), "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL(), max_tokens: 16000, messages,
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: topic.searches ?? MAX_SEARCHES, user_location: { type: "approximate", country: "US" } }],
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Claude API ${res.status}: ${clip(body?.error?.message ?? JSON.stringify(body), 300)}`);
    tokensIn += body.usage?.input_tokens ?? 0; tokensOut += body.usage?.output_tokens ?? 0;
    searches += body.usage?.server_tool_use?.web_search_requests ?? 0;
    // the answer is the text after the last search
    text = "";
    for (const b of body.content ?? []) text = b.type === "text" ? text + b.text : "";
    if (body.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: body.content });   // a long search turn: let it carry on
  }
  // read the JSON array; if the answer was cut off, keep every complete item
  const raw = text.replace(/```(?:json)?/g, "");
  const start = raw.indexOf("[");
  let items: unknown[] = [], unread = false;
  if (start >= 0) {
    const tail = raw.slice(start), end = tail.lastIndexOf("]");
    try { items = JSON.parse(end > 0 ? tail.slice(0, end + 1) : "x"); }
    catch {
      const cut = tail.lastIndexOf("}");
      try { items = cut > 0 ? JSON.parse(tail.slice(0, cut + 1) + "]") : []; } catch { items = []; unread = true; }
    }
  } else unread = text.trim().length > 0;
  return { items: Array.isArray(items) ? items : [], searches, tokensIn, tokensOut, unread };
}

/* is the sign-up page there? Sites that block robots (403, 429, 503) get the benefit of the doubt. */
async function linkOk(url: string) {
  try {
    const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(10000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; NextPassBot/1.0; +https://nextpasssoccer.com)", accept: "text/html,*/*" } });
    await r.body?.cancel().catch(() => {});
    return r.status < 400 || [401, 403, 405, 429, 503].includes(r.status);
  } catch { return false; }
}

function clean(x: any, topic: Topic, today: string) {
  const date = (s: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? "")) && !isNaN(Date.parse(String(s))) ? String(s) : "";
  const starts = date(x?.starts_on), ends = date(x?.ends_on);
  let link = clip(x?.link, 500);
  try { const u = new URL(link); if (!/^https?:$/.test(u.protocol)) return null; u.hash = ""; link = u.toString(); } catch { return null; }
  const latest = topic.until ?? iso(new Date(Date.now() + 300 * 86400000));
  if (!starts || starts < today || starts > latest) return null;
  const kind = KINDS.includes(String(x?.kind)) ? String(x.kind) : topic.kinds[0];
  const gender = ["Boys", "Girls", "Any"].includes(String(x?.gender)) ? String(x.gender) : "Any";
  const title = clip(x?.title, 140);
  if (!title) return null;
  return {
    section: topic.section, kind, title, host: clip(x?.host, 160), starts_on: starts,
    ends_on: ends && ends >= starts ? ends : null, location: clip(x?.location, 160), ages: clip(x?.ages, 60),
    gender, cost: clip(x?.cost, 60), link, details: clip(x?.details, 400), last_seen: new Date().toISOString(),
  };
}

async function run(scan: { id: string; topic: string }) {
  const topic = topicFor(scan.topic);
  if (!topic) return finish(scan.id, "failed", 0, 0, "Unknown topic");
  if (!KEY()) return finish(scan.id, "failed", 0, 0, "ANTHROPIC_API_KEY is not set");
  const today = iso(new Date());
  try {
    const { data: known } = await db.from("web_opportunities").select("link").eq("section", topic.section)
      .gte("starts_on", today).order("last_seen", { ascending: false }).limit(80);
    const skip: string[] = [...new Set<string>((known ?? []).map((r: { link: string }) => String(r.link)))];
    const got = await askClaude(topic, today, skip);
    const rows = got.items.map(x => clean(x, topic, today)).filter(Boolean) as ReturnType<typeof clean>[];
    const unique = [...new Map(rows.map(r => [r!.link + "|" + r!.starts_on, r])).values()];
    const checked = (await Promise.all(unique.map(async r => (await linkOk(r!.link)) ? r : null))).filter(Boolean);
    let added = 0;
    if (checked.length) {
      const { data: had } = await db.from("web_opportunities").select("link,starts_on").in("link", checked.map(r => r!.link));
      const seen = new Set((had ?? []).map(r => r.link + "|" + r.starts_on));
      added = checked.filter(r => !seen.has(r!.link + "|" + r!.starts_on)).length;
      const { error } = await db.from("web_opportunities").upsert(checked, { onConflict: "link,starts_on" });
      if (error) throw new Error("Saving: " + error.message);
    }
    const dropped = unique.length - checked.length;
    await finish(scan.id, "done", checked.length, added,
      `${got.searches} searches, ${got.tokensIn} tokens in, ${got.tokensOut} out` + (dropped ? `; ${dropped} with a broken link left out` : "")
      + (rows.length < got.items.length ? `; ${got.items.length - rows.length} without a usable date or link` : "") + (got.unread ? "; answer could not be read" : "") + ` (${MODEL()})`);
  } catch (e) {
    console.error(scan.topic, e);
    await finish(scan.id, "failed", 0, 0, String((e as Error)?.message ?? e));
  }
}

Deno.serve(async req => {
  if (new URL(req.url).searchParams.has("check")) return json({ ready: !!KEY(), model: MODEL() });
  const { data, error } = await db.rpc("claim_web_scan");
  if (error) return json({ error: error.message }, 500);
  if (!data || !data.id) return json({ ok: true, queued: 0 });
  // answer at once (the database only waits 5 seconds); the search carries on in the background
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(run(data)); else await run(data);
  return json({ ok: true, topic: data.topic });
});
