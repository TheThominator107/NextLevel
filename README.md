# NextPass

Player development app for soccer clubs: coach reviews, home drills, player profiles and team chat.

## How it's built
- Plain HTML + JavaScript, no build step. Cloudflare Pages serves the files in this folder as-is.
- Data, logins, file storage and live chat: Supabase (settings in `config.js`; only the public publishable key lives here).
- Database tables and privacy rules: `supabase/setup.sql`.

## Deploying
Cloudflare Pages is connected to this repo: every push to `main` goes live; other branches get a preview link.
Build command: (none). Output directory: `/`.

## Database updates
New database: run `supabase/setup.sql`, then every file in `supabase/migrations/` in number order.

**Recruiting has three sections** (update 016): College and Pro for players 16 and over, Youth clubs for any age. Pro scouts and college coaches (update 026) can't see players until a NextPass owner approves them in the app. To make yourself an owner, run this once in the SQL Editor with the email you sign in to NextPass with:

```sql
insert into public.platform_admins (user_id) select id from auth.users where lower(email) = lower('you@example.com') on conflict do nothing;
```

**Training sessions** (update 018): coaches plan team practices under Training → Team Drills from the team drill library in `teamdrills.js`. Saved sessions are visible only to coaches and admins in the same club.

**Tactics** (updates 032 to 037): Training → Tactics is a soccer field. The top bar picks the team, format (7v7, 9v9, 11v11), formation, opposition (None or one of the format's formations, in blue; with it on, both teams line up in their own half, and coaches can drag the blue jerseys too) and squad level. The arrow tools sit on the board card above the field: add runs (arrows) and passes (dotted arrows), Erase (click an arrow to remove it), Undo line and Clear lines. Clicking a jersey fades the others, outlines it in black and opens that position's objective, tasks with and without the ball, and movements on the right; Coaches can move jerseys to make their own formation, give a position its own level or player, edit its instructions (for one board, or saved as the team's standard for that position and level with Save as the team's standard; update 034, table `team_instructions`), and save it all to the team's Saved tactics. A saved tactic is seen only by the club admin and that team's coaches until a coach clicks Share with team (in Saved tactics, or the box in the save dialog; update 035, column `shared`). Shared tactics show on a read-only Tactics page for that team's players and parents; Stop sharing takes one back off. Formations: 7 for 7v7, 8 for 9v9, 15 for 11v11 (`FORMATIONS` in `tactics.js`).
**Formations for your squad** scores every formation for the chosen format against the team's players: positions from each player's profile (main position first), else the coach's position, and a keeper review marks a keeper; each formation gets its best lineup (a small exact search, every player in at most one spot), nudged by the skills that spot needs in the player's latest review. The top three show a fit %, how many spots go to players who play there, who fills in where, and a suggested lineup that **Use with this lineup** puts on the board with names.
**Training for this tactic** turns the formation (wingers, a back three, one or two strikers, the midfield), the runs and passes on the board, the opposition and the squad level, plus the skills the players' reviews flagged, into a focus and drill bonuses (e.g. rondos for the midfield, overload attacks for wingers, pressing against an opposition). **Recommend a training session** builds a full practice with the session planner's own builder and opens Team Drills with it (asking first if a plan is in progress).
**Slideshow**: **Download PDF** prints every slide on its own page (the browser's print window, Save as PDF). **Add as slide** stores a picture of the board (jerseys, names, opposition, runs and passes) with a title and a note; slides can be shown on the board, updated from the board, edited, reordered and deleted, and **Present** plays them full screen (Previous / Next, arrow keys). Up to 20 slides are saved with the tactic in `board.slides` (update 037 raised the board size limit), and players and parents can play the slideshow of a shared tactic.
Content lives in `tactics.js` (`ROLE_TASKS`, `TASK_DEMOS`, `TASK_PHASES`).

**Recommended positions** (player page, Development tab, for coaches and families): from the traits in the coach's latest review (`POS_TRAITS` in `app.js`). Full back / Wingback (RB, LB, RWB, LWB): sprint speed, stamina, defending, passing. Center Defensive Mid: positional awareness, vision, first touch, defending. Center Mid: first touch, passing, vision, stamina, handling speed, separation speed. Center Attacking Mid: passing, shooting, dribbling, vision, weak foot. Winger (RW, LW): sprint speed, dribbling, passing, separation speed. Wide Mid (RM, LM), a mix of full back and winger: sprint speed, stamina, defending, passing, dribbling, separation speed. Center Forward (CF), a mix of attacking mid and striker: passing, shooting, dribbling, vision, weak foot, physicality, decision making. Striker: physicality, shooting, decision making. Center Back: physicality, positional awareness, tactical understanding, communication, defending. Each position's score is the average of its traits (at least half must be rated); the top one is the recommended primary position and the next two are the recommended secondary positions, each with the strong traits and those to work on. The team table's Recommended positions column shows the primary and the two secondary positions. A keeper review recommends Goalkeeper; a left-footed player sees the left-side spots first. Formation picks on Tactics use the same traits, and use a player's recommended positions when no other position is set.

**Team Highlights** (update 038): on a team's page, under Invite people, the team's coaches and the club admin post soccer content for the team: photos (resized to 2000 px JPEG), videos (MP4, WebM, MOV) and PDFs up to 50 MB each, up to 10 at a time, or a link (YouTube and Vimeo play inside NextPass; Hudl, Veo and other links open on their site), with an optional title and caption. Files go in the private storage bucket `team-media`, in a folder named by team id, and are shown through signed links that last an hour; table `team_highlights`. The team's coaches, the club admin and the team's players and parents can see them (players and parents on their home and player pages); only the team's coaches and the admin can post or delete. Players and parents get a notice under the bell for new highlights (posts within ten minutes count as one) and for tactics a coach shares, along with the meeting notices. Mind the Supabase plan's storage: the free plan has 1 GB in total.

**Spanish** (`i18n.js`, `i18n/`): the Español / English button in the menu switches language for that browser. The app still writes pages in English; `i18n.js` swaps in Spanish from `i18n/es.json` as each page draws, so names, notes and messages people type are never changed. To update translations:
1. `python3 tools/i18n_extract.py` collects new English text into `i18n/en.json` (numbered).
2. Add the Spanish in `i18n/es/*.tsv` as `number|Spanish`. Sentences the app assembles at run time go in `i18n/es/runtime.pairs` as `English<TAB>Spanish`; `{0}` is a value and `{0|one|many}` picks singular or plural.
3. `python3 tools/i18n_build.py` writes `i18n/es.json`. Bump `data-i18nv` in `index.html` so browsers fetch the new file.
Anything marked `translate="no"` (like the NextPass logo) is never translated.

**Opportunities page tools**: a **Filter by** button opens Location (US state, read from the listing's location like "Cincinnati, OH"), Age group (U8 to U19 or Adult, read from text like "U15-U17", "16+", "Grades 9-12", "Class of 2028" or "Born 2010-2012"; listings that don't say stay in), Gender, Date range (next 7 days, 30 days, 3 months or picked dates), Listed by and Type. Filters that are on show as chips that remove them. Next to it, **Sort by** (date soonest or latest, recently added, name A to Z or Z to A, location) and a search box that filters as you type. Parsing lives in `oppStates` and `oppAgeSpan` in `app.js`; no database update needed.

**Invite links** (update 020): coaches copy a coach invite link (`#coach-join-<club code>`) or a team's family invite link (`#team-<team id>`) from the box under the club code. The family link fills in the team; a coach still approves each request.

**Review baseline** (update 019): every review records what the ratings are measured against (age group, league, team, or for U16 and up, ability to play at a higher level). Field reviews now cover 19 skills, including weak foot, skill moves, sprint speed, stamina, vision and attitude.

**Ratings in words**: reviews still store 1 to 5, but the app shows them as Getting started, Developing, Solid, Strong and Standout.

**Updates 021 to 026**: meeting notifications (021), emoji reactions in chats (022), email changes kept in sync for college coaches and scouts (023), recruiting opportunities listed by coaches (024), Home Drills and Recruiting included in every club plan with Full Access for families without a club (025), the per-team, Club 20, Club 50 and Club Unlimited plans with their team limits and college coach approval (026).

**New clubs need approval** (update 027): a club created after this update waits until a NextPass owner approves it under Club → Approvals (next to college coaches and pro scouts). Until then its coaches only see a waiting page and families can't find it. Clubs that existed before the update stay approved, and clubs created by a NextPass owner are approved straight away.

**Home Drills (update 028)**: 60 solo drills, edited in `tools/drills.py` and built with `python3 tools/build_drills.py` (writes the list in app.js and update 028). Every drill shows what it helps improve; drills with a ball are done with both feet, keeper drills on both sides. The old animated demos were removed (anim.js is gone); retired drill ids open the closest current drill.

**Calendar (update 029)**: a calendar icon left of the envelope. Coaches see their teams' sessions (a saved Team Drills session with a date, plus its new start time and place) and scheduled meetings; a session can be kept off the team calendar. Families see their team's calendar sessions (date, time, place, length and focus only, never the coach's notes or drills), meetings, and the home sessions they schedule (drills, length, repeat weekly, mark done). Run update 029 to switch it on. Update 030 lets players and parents open "View session" to see the drill plan (read-only; session notes stay private to coaches).

**Not sure which database updates you've run?** Run `supabase/all_updates.sql` once in the SQL Editor. It contains every update (002 to 034), is safe whatever state your database is in, and can be run again any time. If Supabase warns about a "destructive operation", click "Run this query": it only removes old, unused parts.
Existing database: run any migration you haven't run yet. They're all safe to run more than once.

## NextPass staff (approvals)
New clubs, college coaches and pro scouts wait for NextPass staff. Staff are the logins listed in the `platform_admins` table; they see an Approvals list (on the Club page or Account page, or, for a login with no club or family account, on its own NextPass staff page). To add one, run in the Supabase SQL editor:
`insert into platform_admins (user_id) select id from auth.users where email = 'name@example.com';`

## Security check-up (update 040)
Database functions are callable only by signed-in users, except `get_public_profile`, `team_invite_info` and `find_clubs`, which the signed-out site needs. Trigger functions and internal helpers can't be called from the app at all, and new functions aren't callable by signed-out visitors unless a migration grants it (so a future migration that adds a public function must `grant execute ... to anon`). Privacy rules use `(select auth.uid())`, and every foreign key has an index.

## Club colors (update 039)
A club admin picks a main color (instead of orange) and a second color (instead of blue) in Club settings, from a list of common team colors or any color. Everyone signed in to that club sees the app in them; signed-out pages keep the NextPass colors. The shades are worked out in `clubVars` (app.js) so text keeps enough contrast: a light color such as yellow or white keeps its fill and gets a darker shade for text and edges. The darker of the two colors fills the header and the title band under it (kept dark enough for white text; two light colors fall back to near-black), the other one makes the line under the header and the buttons on the title band, and the page background is the main color itself (darkened in dark mode). Text that sits straight on the page switches to white or navy (`--on-paper`), and cards and panels take the second color (`--c-*` variables), with text worked out to read on it; buttons and links on a card use the main color, and buttons straight on the page use the second color (`html.club-bg` rules in index.html). The colors are applied as CSS variables (`--accent-fill`, `--accent-edge`, `--accent-hover`, `--accent-ink`, `--brand-rule`, `--blue`, `--blue-deep`, `--blue-soft`, `--blue-fill`, `--chip`, `--input-line`, `--kit-navy`, `--kit-band`, `--paper`, ...) in a `<style id="club-colors">` tag. Status colors (done, needs action), the tactics board and drill diagrams keep their own colors. Needs database update 039 (`clubs.color_primary`, `clubs.color_secondary`, and `family_clubs()` returns them).

## Demos on the public pages
Before someone signs in, the feature pages show one or two screens from the app filled with example data (the `demo*` functions in app.js): How it works (a coach review and the family's week), Home Drills (two free drills and drills picked from a review), Team Drills (two sample drills and the session planner), Clubs & Teams (the team page and Tactics) and Recruiting (what a college coach sees and the family's switches). The buttons work on screen but save nothing. The full drill libraries only show once someone is signed in.

## Paywall
Drill instructions live in the `drill_steps` table (migration 005). Coaches, families on a club's team (every club plan includes Home Drills and Recruiting)
and families with Full Access ($4.99/month) can read them. Two free sample drills keep their steps in `app.js`.

## Payments (Stripe) — update 031
- **Clubs** get a 30-day free trial that starts when NextPass staff approve the club. After that the club admin picks a plan
  (all priced per team, per month: Club $14.99, Club Limited $12.99 with a minimum of 10 teams, Club Unlimited $9.99 with a
  minimum of 30; a club below a plan's minimum is billed for the minimum; update 036 removed the old maximums; plan keys
  `team`, `t20` (Club Limited), `t50` (Club Unlimited); the old key `unlimited` is billed like Club Unlimited),
  billed monthly or yearly (yearly saves 10%). A club that hasn't paid is
  **read-only**: everyone can still see everything, but nothing new can be added. While Stripe retries a failed payment the club keeps working.
- **Families without a club** pay for Full Access: $4.99 per player a month, or $44.99 a year.
- Only Stripe's webhook can turn paid access on or off. NextPass staff can make a club free in Approvals → Club plans and payments.
- Code: `supabase/functions/billing` (checkout, billing page, plan changes, team count) and `supabase/functions/stripe-webhook`.
  Stripe products and prices are created automatically the first time they're needed; nothing has to be set up in Stripe by hand.

### Setting it up (test mode first)
1. Create a Stripe account at stripe.com and leave it in **Test mode**.
2. In Supabase, run `supabase/all_updates.sql` (or just `031_billing.sql`).
3. Supabase → **Edge Functions** → *Deploy a new function* → *Via editor*. Name it `billing`, paste
   `supabase/functions/billing/index.ts`, deploy. Do the same for `stripe-webhook` with `supabase/functions/stripe-webhook/index.ts`,
   then open `stripe-webhook`'s settings and turn **off** *Verify JWT* (Stripe doesn't sign in to Supabase).
4. Stripe → **Developers → Webhooks** → *Add endpoint*:
   - URL: `https://acooqawdftsqbdrxgepc.supabase.co/functions/v1/stripe-webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
     `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.upcoming`
5. Supabase → **Edge Functions → Secrets**, add three secrets (never put these in the code or send them to anyone):
   - `STRIPE_SECRET_KEY`: Stripe → Developers → API keys → *Secret key* (starts `sk_test_`)
   - `STRIPE_WEBHOOK_SECRET`: the webhook endpoint's *Signing secret* (starts `whsec_`)
   - `SITE_URL`: the site's address, e.g. `https://www.yoursite.com` (Stripe sends people back here)
6. Test: sign in as a club admin → Pricing → *Choose …*, pay with card `4242 4242 4242 4242`, any future date and any CVC.
   Card `4000 0000 0000 0341` is accepted at checkout but fails later, to test "payment failed".
7. Going live: switch Stripe to live mode, make a live webhook endpoint (step 4), and replace `STRIPE_SECRET_KEY` and
   `STRIPE_WEBHOOK_SECRET` with the live ones. Live products and prices are created automatically on the first checkout.
