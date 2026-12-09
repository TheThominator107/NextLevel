/* The public pages that have their own web address (nextpasssoccer.com/pricing and so on).
   Used by the app (page title and description in the browser) and by functions/_middleware.js,
   which puts the right title and description in the page before it's sent, for Google and link previews.
   Add a page here and to PUBLIC_PAGES / FOOTER_PAGES in app.js, then to sitemap.xml. */
export const SITE = "https://nextpasssoccer.com";
export const PAGE_SEO = {
  "how-it-works": {title:"How it works", desc:"How NextPass works for clubs, coaches, players, parents, college coaches and scouts: coach reviews, at-home drills, team tools and recruiting in one place."},
  "drills": {title:"Solo soccer drills for ages 10 to 18", desc:"Step-by-step soccer drills players can do at home: ball mastery, first touch, passing, dribbling, finishing, speed and goalkeeping, with coaching points for every drill."},
  "team-drills": {title:"Team soccer drills for practice", desc:"Team soccer drills with animated diagrams, set-up, coaching points and progressions, plus a session planner for youth coaches."},
  "clubs": {title:"For clubs, leagues and trainers", desc:"Run your youth soccer club on NextPass: player reviews, progress timelines, team drills, tactics, team chat and recruiting for every player, priced per team."},
  "recruiting": {title:"Recruiting: college, pro and youth clubs", desc:"Players build one Recruitment Profile and choose who can find it: approved college coaches, pro scouts and youth club coaches. Plus tryouts, camps and showcases to apply to."},
  "pricing": {title:"Pricing", desc:"NextPass pricing for youth soccer clubs, priced per team per month, and Full Access for players without a club. Free for college coaches and approved scouts."},
  "contact": {title:"Contact us", desc:"Questions about NextPass, a demo for your club, privacy requests or support: get in touch with the NextPass team."},
  "safety": {title:"How we keep players safe", desc:"Most NextPass players are children. Who can see what, how recruiting works for minors, and the safety rules built into NextPass."},
  "privacy": {title:"Privacy Policy", desc:"What information NextPass collects, why, who can see it and the choices families, players and coaches have."},
  "terms": {title:"Terms of Use", desc:"The terms for using NextPass, including accounts, acceptable use, plans, automatic renewal, cancelling and refunds."},
  "accessibility": {title:"Accessibility", desc:"How NextPass works with keyboards, screen readers and other assistive technology, and how to report a problem."}
};
