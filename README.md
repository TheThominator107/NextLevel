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

**Tactics** (update 032): Training → Tactics is a tactical board for 7v7, 9v9 and 11v11. Coaches pick a formation for their team (orange) and the opponent (blue), drag jerseys, draw runs and passes, put player names on jerseys and choose a game plan with and without the ball. Coaches set a player level (Beginner, Intermediate, Advanced) for the board or for one position, and can switch on tactical concepts (overloads, offside trap, counter-pressing, position rotations, third-man runs). Tapping a jersey shows that position's objective, tasks with and without the ball, movements and its job in the chosen game plan; tapping any of those moves both teams to where they'd be for it (building out and defending in your own half, attacking and pressing in the opponent's half; the opponent takes the matching shape: pressing, defending deep, building out or attacking; `TASK_PHASES`, `JOB_PHASES` and `phaseScene` in `tactics.js`) and plays a short animation on the board with only the players involved (plus, when there's an opponent, the opponents the task is about) (players run, the ball travels along each pass, lines appear step by step; Replay plays it again), worked out from where the players stand (`TASK_DEMOS`, `JOB_DEMOS` and the drawing code explained above `demoShapes` in `tactics.js`; `ROLE_TASKS`, `ATTACK_STYLES`, `DEFEND_STYLES` and `CONCEPTS` in `tactics.js`). Saved tactics are visible only to coaches and admins in the club.

**Spanish** (`i18n.js`, `i18n/`): the Español / English button in the menu switches language for that browser. The app still writes pages in English; `i18n.js` swaps in Spanish from `i18n/es.json` as each page draws, so names, notes and messages people type are never changed. To update translations:
1. `python3 tools/i18n_extract.py` collects new English text into `i18n/en.json` (numbered).
2. Add the Spanish in `i18n/es/*.tsv` as `number|Spanish`. Sentences the app assembles at run time go in `i18n/es/runtime.pairs` as `English<TAB>Spanish`; `{0}` is a value and `{0|one|many}` picks singular or plural.
3. `python3 tools/i18n_build.py` writes `i18n/es.json`. Bump `data-i18nv` in `index.html` so browsers fetch the new file.
Anything marked `translate="no"` (like the NextPass logo) is never translated.

**Invite links** (update 020): coaches copy a coach invite link (`#coach-join-<club code>`) or a team's family invite link (`#team-<team id>`) from the box under the club code. The family link fills in the team; a coach still approves each request.

**Review baseline** (update 019): every review records what the ratings are measured against (age group, league, team, or for U16 and up, ability to play at a higher level). Field reviews now cover 19 skills, including weak foot, skill moves, sprint speed, stamina, vision and attitude.

**Ratings in words**: reviews still store 1 to 5, but the app shows them as Getting started, Developing, Solid, Strong and Standout.

**Updates 021 to 026**: meeting notifications (021), emoji reactions in chats (022), email changes kept in sync for college coaches and scouts (023), recruiting opportunities listed by coaches (024), Home Drills and Recruiting included in every club plan with Full Access for families without a club (025), the per-team, Club 20, Club 50 and Club Unlimited plans with their team limits and college coach approval (026).

**New clubs need approval** (update 027): a club created after this update waits until a NextPass owner approves it under Club → Approvals (next to college coaches and pro scouts). Until then its coaches only see a waiting page and families can't find it. Clubs that existed before the update stay approved, and clubs created by a NextPass owner are approved straight away.

**Home Drills (update 028)**: 60 solo drills, edited in `tools/drills.py` and built with `python3 tools/build_drills.py` (writes the list in app.js and update 028). Every drill shows what it helps improve; drills with a ball are done with both feet, keeper drills on both sides. The old animated demos were removed (anim.js is gone); retired drill ids open the closest current drill.

**Calendar (update 029)**: a calendar icon left of the envelope. Coaches see their teams' sessions (a saved Team Drills session with a date, plus its new start time and place) and scheduled meetings; a session can be kept off the team calendar. Families see their team's calendar sessions (date, time, place, length and focus only, never the coach's notes or drills), meetings, and the home sessions they schedule (drills, length, repeat weekly, mark done). Run update 029 to switch it on. Update 030 lets players and parents open "View session" to see the drill plan (read-only; session notes stay private to coaches).

**Not sure which database updates you've run?** Run `supabase/all_updates.sql` once in the SQL Editor. It contains every update (002 to 032), is safe whatever state your database is in, and can be run again any time. If Supabase warns about a "destructive operation", click "Run this query": it only removes old, unused parts.
Existing database: run any migration you haven't run yet. They're all safe to run more than once.

## Paywall
Drill instructions live in the `drill_steps` table (migration 005). Coaches, families on a club's team (every club plan includes Home Drills and Recruiting)
and families with Full Access ($4.99/month) can read them. Two free sample drills keep their steps in `app.js`.

## Payments (Stripe) — update 031
- **Clubs** get a 30-day free trial that starts when NextPass staff approve the club. After that the club admin picks a plan
  (Club $14.99 per team, Club 20 $199.99 for up to 20 teams, Club 50 $449.99 for up to 50 teams, or Club Unlimited $749.99,
  all per month), billed monthly or yearly (yearly saves 10%). A club that hasn't paid is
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
