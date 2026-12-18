import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { LANG, LOC, langToggle, setLang } from "./i18n.js";
import { introHtml, introMount } from "./intro.js";
import { PAGE_SEO, SITE } from "./seo-pages.js";
import { FORMATS, FORMATIONS, DEFAULT_FORMATION, LEVELS as TAC_LEVELS, ROLE_OF, roleTasks, formationPlayers, boardSvg, boardPoint, toPx } from "./tactics.js";
import { SET_JOBS, SET_TYPES, SET_NAMES, setLabel, setIsAtt, setPieceBoard } from "./setpieces.js";
import { TEAM_DRILLS, teamDrillById, METHODS, PHASES, PHASE_NOTE, TIPS_LABEL, diagramSvg, DIAGRAM_KEY, playersText, LEVELS as TD_LEVELS, LEVEL_NOTE as TD_LEVEL_NOTE } from "./teamdrills.js";
"use strict";
const APP_NAME = "NextPass";

const FIELD_SKILLS = [
  {k:"first_touch",label:"First Touch",group:"Technical"},
  {k:"passing",label:"Passing",group:"Technical"},
  {k:"shooting",label:"Shooting",group:"Technical"},
  {k:"dribbling",label:"Dribbling",group:"Technical"},
  {k:"weak_foot",label:"Weak Foot",group:"Technical"},
  {k:"skill_moves",label:"Skill Moves",group:"Technical"},
  {k:"physicality",label:"Physicality",group:"Speed & physical"},
  {k:"sprint_speed",label:"Sprint Speed",group:"Speed & physical"},
  {k:"handling_speed",label:"Handling Speed",group:"Speed & physical"},
  {k:"separation_speed",label:"Separation Speed",group:"Speed & physical"},
  {k:"stamina",label:"Stamina",group:"Speed & physical"},
  {k:"positional_awareness",label:"Positional Awareness",group:"Tactical"},
  {k:"vision",label:"Vision",group:"Tactical"},
  {k:"decision_making",label:"Decision Making",group:"Tactical"},
  {k:"defending",label:"Defending",group:"Tactical"},
  {k:"tactical_understanding",label:"Tactical Understanding",group:"Tactical"},
  {k:"communication",label:"Communication",group:"Mindset"},
  {k:"attitude",label:"Attitude",group:"Mindset"},
  {k:"coachability",label:"Coachability",group:"Mindset"}
];
/* the traits each position needs; a player's recommended positions come from these traits in their coach's latest review */
const POS_TRAITS = [
  {k:"fb", label:"Full back / Wingback", codes:["RB", "LB", "RWB", "LWB"], skills:["sprint_speed", "stamina", "defending", "passing"]},
  {k:"cdm", label:"Center Defensive Mid", codes:["CDM"], skills:["positional_awareness", "vision", "first_touch", "defending"]},
  {k:"cm", label:"Center Mid", codes:["CM"], skills:["first_touch", "passing", "vision", "stamina", "handling_speed", "separation_speed"]},
  {k:"cam", label:"Center Attacking Mid", codes:["CAM"], skills:["passing", "shooting", "dribbling", "vision", "weak_foot"]},
  {k:"w", label:"Winger", codes:["RW", "LW"], skills:["sprint_speed", "dribbling", "passing", "separation_speed"]},
  /* wide mid: a mix of full back and winger; center forward: a mix of attacking mid and striker */
  {k:"wm", label:"Wide Mid", codes:["RM", "LM"], skills:["sprint_speed", "stamina", "defending", "passing", "dribbling", "separation_speed"]},
  {k:"cf", label:"Center Forward", codes:["CF"], skills:["passing", "shooting", "dribbling", "vision", "weak_foot", "physicality", "decision_making"]},
  {k:"st", label:"Striker", codes:["ST"], skills:["physicality", "shooting", "decision_making"]},
  {k:"cb", label:"Center Back", codes:["CB"], skills:["physicality", "positional_awareness", "tactical_understanding", "communication", "defending"]}];
/* mindset skills that no drill trains, so they never drive drill picks */
const MINDSET_ONLY = ["coachability", "attitude"];
/* What a review's ratings are measured against. The coach picks one for every review. */
const BASELINES = [
  {k:"age", label:"Age group", help:"Compared with players of the same age"},
  {k:"league", label:"League", help:"Compared with players in the league they play in"},
  {k:"team", label:"Team", help:"Compared with their own teammates"},
  {k:"higher", label:"Higher level", help:"Ready to play at a higher level (U16 and up)", minU:16}
];
const baselineOf = r => BASELINES.find(b => b.k === (r && r.baseline)) || null;
/* the player's age group (U-number): the team's age group, or the birth year for the current season (Aug to Jul) */
function uGroupOf(p){
  if(!p) return null;
  if(p.uGroup) return p.uGroup;
  const t = S.teams.find(x => x.id === p.teamId);
  const m = String((t && t.ageGroup) || (t && t.name) || "").match(/U-?\s?(\d{1,2})\b/i);
  if(m) return Number(m[1]);
  const by = p.birthDate ? Number(String(p.birthDate).slice(0, 4)) : Number(p.birthYear) || null;
  if(!by) return null;
  const n = new Date(), seasonEnd = n.getMonth() >= 7 ? n.getFullYear() + 1 : n.getFullYear();
  return seasonEnd - by;
}
function baselineText(r, p){
  const b = baselineOf(r); if(!b) return "";
  if(b.k === "age"){ const u = uGroupOf(p); return u ? `their age group (U${u})` : "their age group"; }
  if(b.k === "team"){ const t = p && S.teams.find(x => x.id === p.teamId); return t ? `their team (${t.name})` : "their team"; }
  if(b.k === "league") return "their league";
  return "the next level up";
}
const baselinePill = (r, p) => baselineOf(r) ? `<span class="pill plain bl-pill" title="${esc(baselineOf(r).help)}">Rated against ${esc(baselineText(r, p))}</span>` : "";
const GK_SKILLS = [
  {k:"gk_shot_stopping",label:"Shot Stopping",group:"Shot stopping"},
  {k:"gk_diving",label:"Diving",group:"Shot stopping"},
  {k:"gk_positioning",label:"Positioning",group:"Shot stopping"},
  {k:"gk_ball_handling",label:"Ball Handling",group:"With the ball"},
  {k:"gk_distribution",label:"Distribution",group:"With the ball"},
  {k:"gk_decision_making",label:"Decision Making",group:"Mindset"},
  {k:"gk_communication",label:"Communication",group:"Mindset"}
];
/* ratings are stored 1-5; people see words. Encouraging on purpose: every level says where a player is, not what's wrong */
const SCALE = {1:"Getting started", 2:"Developing", 3:"Solid", 4:"Strong", 5:"Standout"};
const SCALE_LINE = "Getting started → Developing → Solid → Strong → Standout";
const levelWord = v => v == null || isNaN(v) || !v ? "–" : SCALE[Math.min(5, Math.max(1, Math.round(v)))];
const lvlHtml = (v, cls = "") => `<span class="lvl lvl-${v ? Math.min(5, Math.max(1, Math.round(v))) : 0}${cls ? " " + cls : ""}">${levelWord(v)}</span>`;
const reviewForm = r => (r && r.ratings && Object.keys(r.ratings).some(k => k.startsWith("gk_"))) ? "gk" : "field";
const skillsFor = form => form === "gk" ? GK_SKILLS : FIELD_SKILLS;
const formLabel = form => form === "gk" ? "Goalkeeper review" : "Field player review";
const validRating = v => { const n = Number(v); return n >= 1 && n <= 5 ? n : null; };
function changesBetween(prev, cur){
  if(!prev || !cur || reviewForm(prev) !== reviewForm(cur)) return [];
  return skillsFor(reviewForm(cur)).map(s => ({label:s.label, from:validRating(prev.ratings[s.k]), to:validRating(cur.ratings[s.k])}))
    .filter(c => c.from != null && c.to != null && c.from !== c.to);
}
const changeChip = c => `<span class="chip ${c.to>c.from?"up":"down"}"><span>${esc(c.label)}</span>: <span>${SCALE[c.from] || c.from}</span> → <span>${SCALE[c.to] || c.to}</span> ${c.to>c.from?"▲":"▼"}</span>`;
function progressSummary(rs){
  if(rs.length < 2) return "";
  const first = rs[0], last = rs[rs.length-1];
  const o1 = overall(first), o2 = overall(last);
  const ch = changesBetween(first, last).sort((a,b) => (b.to-b.from) - (a.to-a.from));
  const gains = ch.filter(c => c.to > c.from).slice(0,3), drops = ch.filter(c => c.to < c.from).slice(-2);
  const days = Math.max(0, daysSince(first.date) - daysSince(last.date));
  const span = days === 0 ? "on the same day" : days >= 60 ? "over " + Math.round(days/30) + " months" : "over " + days + (days === 1 ? " day" : " days");
  return `<div class="progress-sum stack" style="gap:8px">
    <div class="row between"><b>Since the first review</b><span class="small muted">${rs.length} reviews ${span}</span></div>
    ${o1!=null&&o2!=null ? `<div class="overall"><span class="score-word" style="font-size:1.4rem">${levelWord(o1)} → ${levelWord(o2)}</span><span class="muted">overall</span>${deltaHtml(o2-o1)}</div>` : ""}
    ${gains.length ? `<div class="stack" style="gap:4px"><span class="small muted">Biggest improvements</span><div class="chips">${gains.map(changeChip).join("")}</div></div>` : ""}
    ${drops.length ? `<div class="stack" style="gap:4px"><span class="small muted">Dipped since the first review</span><div class="chips">${drops.map(changeChip).join("")}</div></div>` : ""}
    ${reviewForm(first) !== reviewForm(last) ? `<p class="small muted">The first and latest reviews use different forms (field player and goalkeeper), so only the overall score is compared.</p>` : ""}
  </div>`;
}
/* discuss and admin-delete buttons for one review */
function reviewActions(r, opts={}){
  const admin = S.me && S.me.role === "admin" && opts.staff;
  const discuss = opts.discuss && S.me && canMessage(S.players.find(x => x.id === r.playerId));
  if(!discuss && !admin) return "";
  return `<div class="row" style="gap:6px">${discuss ? `<button class="btn sm" data-act="discussReview" data-player="${esc(r.playerId)}" data-review="${esc(r.id)}">💬 Discuss this review</button>` : ""}${admin ? `<button class="btn ghost sm" data-act="delReview" data-id="${esc(r.id)}" aria-label="Delete review from ${esc(fmtDate(r.date))}">Delete (admin)</button>` : ""}</div>`;
}
/* every review newest first; opts.skipLast leaves out the latest (it is shown above), opts.player adds the baseline */
function timelineHtml(rs, opts={}){
  if(!rs.length) return '<p class="muted">No reviews yet.</p>';
  const items = rs.map((r,i) => ({r, prev: rs[i-1], i}));
  const shown = (opts.skipLast ? items.slice(0, -1) : items).reverse();
  if(!shown.length) return "";
  return `<div class="tl">${shown.map(({r, prev, i}) => {
    const o = overall(r), po = overall(prev), ch = changesBetween(prev, r);
    const str = r.strengths || [], imp = r.improve || [];
    return `<div class="tl-item">
      <div class="row between"><div><b>${fmtDate(r.date)}</b> <span class="small muted">${esc(r.coachName||"Coach")}${i === 0 ? " · first review" : ""}${reviewForm(r)==="gk"?" · goalkeeper":""}</span></div>
        <div class="row">${lvlHtml(o, "score-word")}${o!=null&&po!=null?deltaHtml(o-po):""}</div></div>
      ${r.summary ? `<p class="tl-sum">“${esc(r.summary)}”</p>` : ""}
      ${ch.length ? `<div class="chips">${ch.map(changeChip).join("")}</div>` : (prev && reviewForm(prev)===reviewForm(r) ? `<span class="small muted">No rating changes</span>` : "")}
      ${str.length || imp.length ? `<div class="chips">${str.map(t=>`<span class="chip str">${esc(t)}</span>`).join("")}${imp.map(t=>`<span class="chip imp">Work on: ${esc(t)}</span>`).join("")}</div>` : ""}
      <details class="tl-more"><summary class="small">Ratings${r.note ? " and coach's note" : ""}</summary><div class="stack" style="gap:10px;margin-top:8px">${ratingsHtml(r, prev, opts.player)}${r.note ? `<div class="note small">${esc(r.note)}</div>` : ""}</div></details>
      ${reviewActions(r, opts)}
    </div>`; }).join("")}</div>`;
}
/* "Show review history" under the latest review */
function reviewHistoryHtml(rs, opts={}){
  if(rs.length < 2) return "";
  const n = rs.length - 1;
  return `<details class="rv-hist"><summary><span class="rh-show">Show review history</span><span class="rh-hide">Hide review history</span> <span class="small muted">${n} earlier review${n===1?"":"s"}</span></summary>${timelineHtml(rs, {...opts, skipLast:true})}</details>`;
}
const TAGS = ["First touch","Weak foot","Passing range","Scanning","1v1 attacking","1v1 defending","Finishing","Crossing","Heading","Shielding","Positioning","Decision making","Speed","Work rate","Communication","Confidence on the ball","Leadership","Composure"];
const POSITIONS = ["Goalkeeper","Defender","Midfielder","Forward","Not set"];
const CATS = ["Ball mastery","First touch","Passing","Dribbling","Finishing","Speed & agility","Defending","Fitness","Goalkeeping"];

/* skills: review attributes a drill trains (used for recommendations); tags: matching "Work on" tags; gk: goalkeeper drill.
   Step-by-step instructions live in Supabase (drill_steps) behind Full Access (or a club plan); only the free samples carry steps here. */
const BUILTIN_DRILLS = [
  /* Home Drills: 96 solo drills for ages 10 to 18 with a ball, a few cones and a wall. Built from tools/drills.py; edit that file, not this list. */
  {free:true,id:"b-toe-taps",title:"Toe taps",category:"Ball mastery",minutes:6,equipment:"Ball",level:"Beginner",skills:["first_touch", "handling_speed"],tags:["Confidence on the ball"],goal:"Quick, light feet and a feel for the ball with the sole: the base for every other touch.",improves:["Quick feet", "Touch on the ball", "Balance"],feet:"both",setup:"A ball and 2 yards of flat space.",steps:["Stand behind the ball with your knees soft and weight on the balls of your feet.", "Tap the top of the ball with the sole of your right foot, then your left, in a steady rhythm.", "Only the front of the foot touches the ball. Don't push it away.", "Keep your arms relaxed and your eyes up between touches."],reps:"4 × 30 seconds, 30 seconds rest. Count your touches each round.",points:["Light touches: the ball shouldn't move.", "Stay on your toes; your heels never touch the ground.", "Eyes up: glance at the ball, then look ahead."],easier:"Go slower and look down. Hold onto a wall with one hand for balance.",harder:"Move around the ball in a full circle while tapping, then change direction."},
  {id:"b-tick-tock",title:"Tick-tocks",category:"Ball mastery",minutes:6,equipment:"Ball",level:"Beginner",skills:["first_touch", "dribbling", "handling_speed"],tags:["Confidence on the ball", "Weak foot"],goal:"Fast, soft touches with the inside of both feet: close control in tight spaces.",improves:["Close control", "Quick feet", "Weak foot"],feet:"both"},
  {id:"b-sole-roll",title:"Sole rolls across the body",category:"Ball mastery",minutes:6,equipment:"Ball",level:"Beginner",skills:["first_touch", "dribbling"],tags:["Confidence on the ball"],goal:"Control the ball with the sole so it stays glued to you when you move sideways.",improves:["Close control", "Moving sideways with the ball", "Balance"],feet:"both"},
  {id:"b-inside-outside",title:"Inside-outside touches",category:"Ball mastery",minutes:6,equipment:"Ball",level:"Beginner",skills:["first_touch", "dribbling"],tags:["Confidence on the ball", "Weak foot"],goal:"Use the inside and outside of the same foot to move the ball and keep it close.",improves:["Close control", "Change of direction", "Coordination"],feet:"both"},
  {id:"b-cushion",title:"Throw, cushion and control",category:"First touch",minutes:8,equipment:"Ball",level:"Beginner",skills:["first_touch"],tags:["First touch", "Composure"],goal:"Take the pace off a dropping ball so it stays within a step of you.",improves:["First touch", "Softening the ball", "Coordination"],feet:"both"},
  {free:true,id:"b-wall-pass",title:"Two-touch wall passes",category:"Passing",minutes:10,equipment:"Ball, wall",level:"Beginner",skills:["passing", "first_touch"],tags:["Weak foot"],goal:"Clean, firm passes with the inside of the foot and a controlled first touch.",improves:["Passing accuracy", "First touch", "Weak foot"],feet:"both",setup:"Stand 5 yards from a solid wall.",steps:["Pass the ball against the wall with the inside of your right foot.", "Control the return with one touch, setting it for your next pass.", "Pass with the left foot next time.", "Keep the ball on the ground all the time."],reps:"4 × 1 minute, 30 seconds rest. Count your passes.",points:["Plant foot beside the ball, pointing at the wall.", "Ankle locked and toe up when you pass.", "Strike through the middle of the ball so it stays down."],easier:"Stand closer (3 yards) and stop the ball before each pass.",harder:"Move back to 8 yards, or pass with your weaker foot only."},
  {id:"b-pass-gate",title:"Wall passes through a gate",category:"Passing",minutes:10,equipment:"Ball, wall, 2 cones",level:"Beginner",skills:["passing"],tags:["Weak foot", "Passing range"],goal:"Accurate passing: put the ball through a small gate on its way to the wall.",improves:["Passing accuracy", "Pass weight", "Weak foot"],feet:"both"},
  {id:"b-wall-control",title:"Control with every surface",category:"First touch",minutes:10,equipment:"Ball, wall",level:"Beginner",skills:["first_touch"],tags:["First touch"],goal:"Comfortable receiving with the inside, outside and sole of both feet.",improves:["First touch", "Using every surface", "Composure"],feet:"both"},
  {id:"b-cone-weave",title:"Cone weave dribble",category:"Dribbling",minutes:10,equipment:"Ball, 6 cones",level:"Beginner",skills:["dribbling", "handling_speed"],tags:["Confidence on the ball"],goal:"Close control through tight gaps using both feet.",improves:["Close control", "Dribbling", "Coordination"],feet:"both"},
  {id:"b-push-stop",title:"Push and stop",category:"Dribbling",minutes:8,equipment:"Ball, 2 cones",level:"Beginner",skills:["dribbling", "first_touch"],tags:["Confidence on the ball"],goal:"Change from running with the ball to a full stop and back: a key dribbling skill.",improves:["Change of pace", "Close control", "Stopping the ball"],feet:"both"},
  {id:"b-basic-turns",title:"Hook turns",category:"Dribbling",minutes:10,equipment:"Ball, 2 cones",level:"Beginner",skills:["dribbling", "first_touch"],tags:["Confidence on the ball"],goal:"Turn away from trouble with the inside and outside hook.",improves:["Turning", "Close control", "Changing direction"],feet:"both"},
  {id:"b-laces",title:"Laces strike at a wall target",category:"Finishing",minutes:10,equipment:"Ball, wall, 2 cones",level:"Beginner",skills:["shooting"],tags:["Finishing"],goal:"A clean, low, powerful strike with the laces.",improves:["Striking technique", "Shot power", "Shooting accuracy"],feet:"both"},
  {id:"b-quick-feet",title:"Cone quick feet",category:"Speed & agility",minutes:8,equipment:"6 cones",level:"Beginner",skills:["handling_speed", "separation_speed"],tags:["Speed"],goal:"Fast, light footwork and coordination.",improves:["Quick feet", "Coordination", "Agility"]},
  {id:"b-balance",title:"Balance and reach",category:"Fitness",minutes:8,equipment:"3 cones",level:"Beginner",skills:["physicality"],tags:["Work rate"],goal:"Strong ankles, knees and hips that protect against injury.",improves:["Balance", "Leg strength", "Injury prevention"]},
  {id:"g-w-catch",title:"W-catch, basket and scoop",category:"Goalkeeping",minutes:8,equipment:"Ball, wall",level:"Beginner",skills:["gk_ball_handling", "gk_shot_stopping"],tags:["First touch"],goal:"Safe catching technique at head height, chest height and on the ground.",improves:["Handling", "Catching technique", "Getting behind the ball"],feet:"sides",gk:true},
  {id:"g-shuffle",title:"Shuffle and set",category:"Goalkeeping",minutes:8,equipment:"Ball, wall, 2 cones",level:"Beginner",skills:["gk_positioning", "gk_shot_stopping"],tags:["Positioning"],goal:"Move across the goal without crossing your feet and be set before the shot.",improves:["Footwork in goal", "Set position", "Positioning"],feet:"sides",gk:true},
  {id:"b-v-pull",title:"V pull-backs",category:"Ball mastery",minutes:8,equipment:"Ball",level:"Intermediate",skills:["first_touch", "dribbling"],tags:["Confidence on the ball"],goal:"Change direction with the sole and inside of the same foot.",improves:["Changing direction", "Protecting the ball", "Close control"],feet:"both"},
  {id:"b-juggle",title:"Juggling ladder",category:"First touch",minutes:10,equipment:"Ball",level:"Intermediate",skills:["first_touch"],tags:["First touch", "Composure"],goal:"Soft touch and control with every surface.",improves:["Juggling", "Touch on the ball", "Coordination"],feet:"both"},
  {id:"b-first-touch",title:"Open-body first touch",category:"First touch",minutes:10,equipment:"Ball, wall, 2 cones",level:"Intermediate",skills:["first_touch", "positional_awareness", "decision_making"],tags:["First touch", "Composure", "Scanning"],goal:"Receive side-on and take your first touch into space to play forward.",improves:["Receiving on the half-turn", "First touch", "Playing forward"],feet:"both"},
  {id:"b-receive-turn",title:"Receive and turn off the wall",category:"First touch",minutes:10,equipment:"Ball, wall, 1 cone",level:"Intermediate",skills:["first_touch", "positional_awareness", "decision_making"],tags:["Scanning", "Composure"],goal:"Turn with your first touch, like a midfielder checking away from a defender.",improves:["Turning", "First touch", "Playing forward"],feet:"both"},
  {id:"b-scan",title:"Shoulder checks",category:"First touch",minutes:8,equipment:"Ball, wall, 4 cones",level:"Intermediate",skills:["positional_awareness", "decision_making", "first_touch"],tags:["Scanning"],goal:"Build the habit of looking over both shoulders before every touch.",improves:["Scanning", "Awareness", "First touch"],feet:"both"},
  {free:true,id:"b-wall-one-touch",title:"One-touch wall passing",category:"Passing",minutes:10,equipment:"Ball, wall",level:"Intermediate",skills:["passing", "first_touch", "handling_speed"],tags:["Weak foot"],goal:"Quick, accurate one-touch passing with both feet.",improves:["One-touch passing", "Quick feet", "Passing accuracy"],feet:"both",setup:"Stand 4 yards from a wall.",steps:["Pass against the wall with your right foot.", "Pass the rebound back first time with your left foot.", "Keep alternating feet without stopping the ball.", "Stay on your toes, ready to move to the ball."],reps:"4 × 45 seconds, 30 seconds rest. Count passes.",points:["Body faces the wall.", "Small steps to get in line.", "Pass with the inside of the foot every time."],easier:"Two touches: control, then pass.",harder:"Move back to 6 yards, or move sideways along the wall as you pass."},
  {id:"b-one-two",title:"One-two off the wall and go",category:"Passing",minutes:10,equipment:"Ball, wall, 2 cones",level:"Intermediate",skills:["passing", "separation_speed", "decision_making"],tags:["1v1 attacking"],goal:"Beat a defender with a give-and-go.",improves:["Combination play", "Passing accuracy", "Acceleration"],feet:"both"},
  {id:"b-four-turns",title:"Four turns",category:"Dribbling",minutes:12,equipment:"Ball, 2 cones",level:"Intermediate",skills:["dribbling", "first_touch"],tags:["Confidence on the ball"],goal:"Four turns that get you out of tight spaces.",improves:["Turning", "Changing direction", "Weak foot"],feet:"both"},
  {id:"b-skill-moves",title:"Skill move ladder",category:"Dribbling",minutes:12,equipment:"Ball, 3 cones",level:"Intermediate",skills:["dribbling", "separation_speed"],tags:["1v1 attacking"],goal:"Use a move to beat a defender, then speed away.",improves:["1v1 moves", "Close control", "Confidence on the ball"],feet:"both"},
  {id:"b-change-pace",title:"Change of pace and direction",category:"Dribbling",minutes:10,equipment:"Ball, 4 cones",level:"Intermediate",skills:["dribbling", "separation_speed"],tags:["1v1 attacking", "Speed"],goal:"Slow down to set up the defender, then accelerate away.",improves:["Change of pace", "Changing direction", "1v1 moves"],feet:"both"},
  {id:"b-dribble-shoot",title:"Dribble, set and shoot",category:"Finishing",minutes:12,equipment:"Ball, wall, 5 cones",level:"Intermediate",skills:["shooting", "dribbling"],tags:["Finishing"],goal:"Combine dribbling and finishing at game speed.",improves:["Shooting accuracy", "Setting the ball", "Striking technique"],feet:"both"},
  {id:"b-wall-return-finish",title:"Wall return, set and finish",category:"Finishing",minutes:12,equipment:"Ball, wall, 4 cones",level:"Intermediate",skills:["shooting", "first_touch"],tags:["Finishing", "Composure"],goal:"Score after receiving: control, set and strike.",improves:["Finishing", "First touch", "Shooting accuracy"],feet:"both"},
  {id:"b-5-10-5",title:"5-10-5 shuttle",category:"Speed & agility",minutes:10,equipment:"3 cones",level:"Intermediate",skills:["separation_speed", "physicality"],tags:["Speed"],goal:"Quick change of direction.",improves:["Agility", "Changing direction", "Acceleration"]},
  {id:"b-jockey",title:"Jockey footwork",category:"Defending",minutes:8,equipment:"2 cones",level:"Intermediate",skills:["defending", "physicality"],tags:["1v1 defending"],goal:"Defend side-on and keep up with an attacker.",improves:["Defensive footwork", "Balance", "Patience in 1v1s"]},
  {id:"b-jump-land",title:"Cone hops: jump and land",category:"Fitness",minutes:10,equipment:"4 cones",level:"Intermediate",skills:["physicality"],tags:["Work rate"],goal:"Power and safe landings that protect your knees.",improves:["Landing control", "Leg power", "Injury prevention"]},
  {id:"g-collapse",title:"Collapse saves off the wall",category:"Goalkeeping",minutes:12,equipment:"Ball, wall",level:"Intermediate",skills:["gk_diving", "gk_shot_stopping"],tags:["Composure"],goal:"Save shots close to your body by falling sideways.",improves:["Diving", "Handling", "Getting up quickly"],feet:"sides",gk:true},
  {id:"g-reaction",title:"Reaction saves off the wall",category:"Goalkeeping",minutes:8,equipment:"Ball, wall",level:"Intermediate",skills:["gk_shot_stopping", "gk_ball_handling"],tags:["Composure"],goal:"Fast hands and quick feet on rebounds.",improves:["Reaction speed", "Handling", "Set position"],feet:"sides",gk:true},
  {id:"b-combo-moves",title:"Combination moves at speed",category:"Dribbling",minutes:12,equipment:"Ball, 5 cones",level:"Advanced",skills:["dribbling", "separation_speed", "handling_speed"],tags:["1v1 attacking"],goal:"Link two moves together at game speed to beat a defender who doesn't buy the first one.",improves:["1v1 moves", "Dribbling at speed", "Composure"],feet:"both"},
  {id:"b-aerial",title:"Aerial control off the wall",category:"First touch",minutes:12,equipment:"Ball, wall",level:"Advanced",skills:["first_touch", "decision_making"],tags:["First touch", "Composure"],goal:"Bring a high, dropping ball under control with chest, thigh or foot.",improves:["Aerial control", "First touch", "Composure"],feet:"both"},
  {id:"b-volley",title:"Volleys and half-volleys",category:"Finishing",minutes:10,equipment:"Ball, wall, 2 cones",level:"Advanced",skills:["shooting", "first_touch"],tags:["Finishing", "Composure"],goal:"Strike a dropping ball cleanly and keep it down.",improves:["Volleying", "Striking technique", "Composure"],feet:"both"},
  {id:"b-driven-pass",title:"Driven passes at a wall target",category:"Passing",minutes:12,equipment:"Ball, wall, 2 cones",level:"Advanced",skills:["passing"],tags:["Passing range"],goal:"Low, fast passes over distance that a teammate can control.",improves:["Long passing", "Striking technique", "Passing accuracy"],feet:"both"},
  {id:"b-curl",title:"Curl round the wall",category:"Finishing",minutes:15,equipment:"Ball, wall, 5 cones",level:"Advanced",skills:["shooting"],tags:["Finishing"],goal:"Bend the ball round a defensive wall into the corner.",improves:["Curling the ball", "Shooting accuracy", "Striking technique"],feet:"both"},
  {id:"b-first-time",title:"First-time finishing",category:"Finishing",minutes:12,equipment:"Ball, wall, 4 cones",level:"Advanced",skills:["shooting", "first_touch"],tags:["Finishing", "Composure"],goal:"Finish without a controlling touch: the fastest way to score.",improves:["Finishing first time", "Shooting accuracy", "Composure"],feet:"both"},
  {id:"b-accel-decel",title:"Acceleration and deceleration",category:"Speed & agility",minutes:12,equipment:"4 cones",level:"Advanced",skills:["separation_speed", "physicality"],tags:["Speed"],goal:"Sprint, brake under control and go again: how you get away from defenders.",improves:["Acceleration", "Deceleration", "Injury prevention"]},
  {id:"b-arrowhead",title:"Arrowhead agility with the ball",category:"Speed & agility",minutes:12,equipment:"Ball, 4 cones",level:"Advanced",skills:["dribbling", "separation_speed", "handling_speed"],tags:["Speed", "Confidence on the ball"],goal:"Sharp cuts with the ball at full speed.",improves:["Agility", "Dribbling at speed", "Changing direction"],feet:"both"},
  {id:"b-recovery",title:"Recovery runs",category:"Defending",minutes:10,equipment:"3 cones",level:"Advanced",skills:["defending", "separation_speed"],tags:["1v1 defending", "Work rate"],goal:"Sprint back goal-side when your team loses the ball.",improves:["Recovery runs", "Acceleration", "Reading the game"]},
  {id:"b-defend-approach",title:"Approach, break down and block",category:"Defending",minutes:10,equipment:"Ball, wall",level:"Advanced",skills:["defending", "physicality"],tags:["1v1 defending"],goal:"Close an attacker down fast, slow down, and win the ball.",improves:["Closing down", "Tackling timing", "Defensive footwork"],feet:"both"},
  {id:"b-dribble-intervals",title:"Dribble intervals",category:"Fitness",minutes:15,equipment:"Ball, 2 cones",level:"Advanced",skills:["physicality", "dribbling"],tags:["Work rate", "Speed"],goal:"Keep your touch when you're tired, like late in a game.",improves:["Stamina", "Dribbling at speed", "Recovery between sprints"],feet:"both"},
  {id:"g-low-dive",title:"Low diving saves off the wall",category:"Goalkeeping",minutes:12,equipment:"Ball, wall",level:"Advanced",skills:["gk_diving", "gk_shot_stopping"],tags:["Composure"],goal:"Dive to save low shots near the post.",improves:["Diving", "Handling", "Getting up quickly"],feet:"sides",gk:true},
  {id:"g-angles",title:"Narrow the angle",category:"Goalkeeping",minutes:10,equipment:"6 cones",level:"Advanced",skills:["gk_positioning", "gk_decision_making"],tags:["Positioning"],goal:"Stand in the right place to cover the most goal on every shot.",improves:["Positioning", "Narrowing the angle", "Decision making"],feet:"sides",gk:true},
  {id:"g-goal-kicks",title:"Goal kicks and drop kicks",category:"Goalkeeping",minutes:15,equipment:"Ball, 4 cones",level:"Advanced",skills:["gk_distribution"],tags:["Passing range"],goal:"Long, accurate kicks to start attacks.",improves:["Distribution", "Kicking range", "Weak foot"],feet:"sides",gk:true},
  {id:"b-box-escape",title:"Box escape",category:"Ball mastery",minutes:8,equipment:"Ball, 4 cones",level:"Intermediate",skills:["first_touch", "dribbling", "handling_speed"],tags:["Confidence on the ball", "Shielding"],goal:"Keep the ball alive in a tiny space, then explode out of it.",improves:["Close control", "Protecting the ball", "Acceleration"],feet:"both"},
  {id:"b-juggle-sequence",title:"Juggling surfaces sequence",category:"Ball mastery",minutes:10,equipment:"Ball",level:"Advanced",skills:["first_touch", "handling_speed"],tags:["Confidence on the ball", "First touch"],goal:"Control the ball in the air with every surface in a set order.",improves:["Juggling", "Touch on the ball", "Coordination"],feet:"both"},
  {id:"b-gate-touch",title:"Directional first touch through gates",category:"First touch",minutes:10,equipment:"Ball, wall, 6 cones",level:"Advanced",skills:["first_touch", "decision_making", "positional_awareness"],tags:["First touch", "Scanning"],goal:"Take the first touch into the space you choose, not wherever the ball goes.",improves:["First touch", "Scanning", "Decision making"],feet:"both"},
  {id:"b-wall-targets",title:"Wall targets on a clock",category:"Passing",minutes:10,equipment:"Ball, wall, 2 cones",level:"Intermediate",skills:["passing"],tags:["Passing range", "Composure"],goal:"Hit a small target with the right pace and the right foot, again and again.",improves:["Passing accuracy", "Pass weight", "Weak foot"],feet:"both"},
  {id:"b-bend-pass",title:"Bent pass around a cone",category:"Passing",minutes:10,equipment:"Ball, wall, 2 cones",level:"Advanced",skills:["passing", "decision_making"],tags:["Passing range"],goal:"Curve a pass around a defender onto a target.",improves:["Curling the ball", "Passing accuracy", "Passing range"],feet:"both"},
  {id:"b-shadow-defender",title:"Shadow defender",category:"Dribbling",minutes:10,equipment:"Ball, 5 cones",level:"Advanced",skills:["dribbling", "separation_speed", "decision_making"],tags:["1v1 attacking", "Speed"],goal:"Beat a defender at speed with a move, then accelerate away.",improves:["1v1 moves", "Change of pace", "Dribbling at speed"],feet:"both"},
  {id:"b-corner-targets",title:"Corner-target finishing",category:"Finishing",minutes:10,equipment:"Ball, wall, 4 cones",level:"Intermediate",skills:["shooting"],tags:["Finishing", "Composure"],goal:"Place shots into the corners instead of hitting them at the middle.",improves:["Shooting accuracy", "Striking technique", "Composure"],feet:"both"},
  {id:"b-cutback",title:"Cutback finish",category:"Finishing",minutes:10,equipment:"Ball, wall, 3 cones",level:"Advanced",skills:["shooting", "dribbling", "first_touch"],tags:["Finishing", "Speed"],goal:"Drive to the byline, cut the ball back and finish in one smooth move.",improves:["Finishing", "Dribbling at speed", "Shooting accuracy"],feet:"both"},
  {id:"b-curved-runs",title:"Curved runs",category:"Speed & agility",minutes:8,equipment:"Ball, 5 cones",level:"Intermediate",skills:["separation_speed", "positional_awareness"],tags:["Speed"],goal:"Run a curved line at full speed, the way strikers run in behind a defender.",improves:["Acceleration", "Agility", "Timing your runs"],feet:"both"},
  {id:"b-intercept",title:"Intercept the wall pass",category:"Defending",minutes:10,equipment:"Ball, wall, 2 cones",level:"Intermediate",skills:["defending", "decision_making", "positional_awareness"],tags:["1v1 defending", "Positioning"],goal:"Read the angle of a pass and step in front to win the ball.",improves:["Reading the game", "Defensive footwork", "Winning the ball"],feet:"both"},
  {id:"b-clearance",title:"Clearances: height, distance, width",category:"Defending",minutes:8,equipment:"Ball, 2 cones",level:"Intermediate",skills:["defending", "physicality"],tags:["Composure"],goal:"Clear the ball out of danger high, far and wide.",improves:["Clearing the ball", "Heading", "Striking technique"],feet:"both"},
  {id:"b-single-leg",title:"Single-leg strength with the ball",category:"Fitness",minutes:10,equipment:"Ball",level:"Intermediate",skills:["physicality", "first_touch"],tags:["Work rate"],goal:"Build strong, stable legs that protect knees and ankles.",improves:["Leg strength", "Balance", "Injury prevention"],feet:"both"},
  {id:"g-high-ball",title:"High-ball claim",category:"Goalkeeping",minutes:8,equipment:"Ball",level:"Advanced",skills:["gk_ball_handling", "gk_decision_making"],tags:["Positioning"],goal:"Attack a high ball and catch it at the highest point.",improves:["Catching high balls", "Handling", "Decision making"],feet:"sides",gk:true},
  {id:"b-stepover-spot",title:"Step-overs on the spot",category:"Ball mastery",minutes:6,equipment:"Ball",level:"Beginner",skills:["dribbling", "handling_speed"],tags:["Confidence on the ball", "1v1 attacking"],goal:"Learn the step-over slowly and cleanly before you ever use it against a defender.",improves:["1v1 moves", "Footwork", "Balance"],feet:"both"},
  {id:"b-around-cone",title:"Inside and outside around a cone",category:"Ball mastery",minutes:6,equipment:"Ball, 1 cone",level:"Beginner",skills:["dribbling", "first_touch"],tags:["Confidence on the ball", "Weak foot"],goal:"Steer the ball in a tight circle with small touches from both sides of the foot.",improves:["Close control", "Weak foot", "Turning"],feet:"both"},
  {id:"b-bounce-juggle",title:"Bounce juggling",category:"First touch",minutes:8,equipment:"Ball",level:"Beginner",skills:["first_touch"],tags:["First touch", "Confidence on the ball"],goal:"A first step into juggling: let the ball bounce once between each touch.",improves:["Juggling", "Touch on the ball", "Coordination"],feet:"both"},
  {id:"b-thigh-catch",title:"Drop, touch and catch",category:"First touch",minutes:6,equipment:"Ball",level:"Beginner",skills:["first_touch"],tags:["First touch"],goal:"Learn to cushion the ball with your thigh and foot, one surface at a time.",improves:["Juggling", "Softening the ball", "Coordination"],feet:"both"},
  {id:"b-receive-across",title:"Receive across your body",category:"First touch",minutes:10,equipment:"Ball, wall, 2 cones",level:"Beginner",skills:["first_touch", "positional_awareness"],tags:["First touch", "Scanning"],goal:"Take the ball with your back foot so your first touch moves it across you and forward.",improves:["Receiving on the half-turn", "First touch", "Playing forward"],feet:"both"},
  {id:"b-pass-move",title:"Pass and move along the wall",category:"Passing",minutes:8,equipment:"Ball, wall, 2 cones",level:"Beginner",skills:["passing", "first_touch"],tags:["Passing range", "Weak foot"],goal:"Pass, then move to a new spot to receive: never stand still after a pass.",improves:["Moving after the pass", "Passing accuracy", "Weak foot"],feet:"both"},
  {id:"b-throw-in",title:"Throw-in technique",category:"Passing",minutes:8,equipment:"Ball, 2 cones",level:"Beginner",skills:["passing"],tags:["Passing range"],goal:"Take a legal throw-in that lands where you aim it.",improves:["Throw-ins", "Passing accuracy", "Upper-body strength"],feet:"both"},
  {id:"b-square-dribble",title:"Dribble the square",category:"Dribbling",minutes:8,equipment:"Ball, 4 cones",level:"Beginner",skills:["dribbling", "first_touch"],tags:["Confidence on the ball", "Weak foot"],goal:"Dribble around a square and use a different part of the foot on each lap.",improves:["Close control", "Weak foot", "Changing direction"],feet:"both"},
  {id:"b-zigzag",title:"Zigzag cuts",category:"Dribbling",minutes:8,equipment:"Ball, 6 cones",level:"Beginner",skills:["dribbling", "separation_speed"],tags:["Confidence on the ball"],goal:"Cut the ball sharply left and right at each cone, like dodging defenders.",improves:["Changing direction", "Close control", "Agility"],feet:"both"},
  {id:"b-side-foot-finish",title:"Side-foot finish into the corners",category:"Finishing",minutes:10,equipment:"Ball, wall, 4 cones",level:"Beginner",skills:["shooting"],tags:["Finishing", "Composure"],goal:"Pass the ball into the corner of the goal instead of blasting it.",improves:["Shooting accuracy", "Composure", "Weak foot"],feet:"both"},
  {id:"b-run-form",title:"Running form: skips and high knees",category:"Speed & agility",minutes:8,equipment:"2 cones",level:"Beginner",skills:["separation_speed", "physicality"],tags:["Speed"],goal:"Better running technique so you get faster with every stride.",improves:["Running technique", "Acceleration", "Coordination"]},
  {id:"b-reaction-starts",title:"Reaction starts",category:"Speed & agility",minutes:8,equipment:"2 cones",level:"Beginner",skills:["separation_speed"],tags:["Speed"],goal:"Get up and go faster from any position, like reacting to a loose ball.",improves:["Reaction speed", "Acceleration", "Getting up quickly"]},
  {id:"b-core-ball",title:"Core strength with the ball",category:"Fitness",minutes:8,equipment:"Ball",level:"Beginner",skills:["physicality"],tags:["Work rate"],goal:"A strong middle helps you shield the ball, balance and shoot harder.",improves:["Core strength", "Balance", "Injury prevention"],feet:"both"},
  {id:"b-defend-stance",title:"Defensive stance and backpedal",category:"Defending",minutes:8,equipment:"3 cones",level:"Beginner",skills:["defending", "physicality"],tags:["1v1 defending"],goal:"Get into a low, side-on position that's hard for an attacker to get past.",improves:["Defensive footwork", "Balance", "Patience in 1v1s"]},
  {id:"g-handling-warmup",title:"Keeper ball-handling warm-up",category:"Goalkeeping",minutes:8,equipment:"Ball",level:"Beginner",skills:["gk_ball_handling"],tags:["Confidence on the ball"],goal:"Soft, quick hands before every training or game.",improves:["Handling", "Hand speed", "Catching technique"],feet:"sides",gk:true},
  {id:"b-croqueta",title:"La Croqueta",category:"Ball mastery",minutes:8,equipment:"Ball, 2 cones",level:"Intermediate",skills:["dribbling", "handling_speed"],tags:["1v1 attacking", "Confidence on the ball"],goal:"Shift the ball quickly from one foot to the other to slip past a defender's lunge.",improves:["1v1 moves", "Close control", "Quick feet"],feet:"both"},
  {id:"b-roll-stepover",title:"Roll and step-over",category:"Ball mastery",minutes:8,equipment:"Ball, 2 cones",level:"Intermediate",skills:["dribbling", "handling_speed"],tags:["1v1 attacking"],goal:"Link a sole roll and a step-over, then push away in the other direction.",improves:["1v1 moves", "Close control", "Coordination"],feet:"both"},
  {id:"b-juggle-alt",title:"Alternate-foot juggling",category:"First touch",minutes:10,equipment:"Ball",level:"Intermediate",skills:["first_touch", "weak_foot"],tags:["First touch", "Weak foot"],goal:"Juggle right, left, right, left: it makes the weaker foot as soft as the strong one.",improves:["Juggling", "Weak foot", "Touch on the ball"],feet:"both"},
  {id:"b-wall-volley",title:"Volley passes off the wall",category:"Passing",minutes:10,equipment:"Ball, wall",level:"Intermediate",skills:["passing", "first_touch"],tags:["First touch", "Weak foot"],goal:"Pass a dropping ball back to the wall before it bounces.",improves:["Volleying", "Passing accuracy", "Weak foot"],feet:"both"},
  {id:"b-lofted-zone",title:"Lofted pass into a landing zone",category:"Passing",minutes:12,equipment:"Ball, 4 cones",level:"Intermediate",skills:["passing", "vision"],tags:["Passing range"],goal:"Lift the ball over an imaginary defender so it drops into space for a teammate.",improves:["Long passing", "Passing range", "Striking technique"],feet:"both"},
  {id:"b-shield-spin",title:"Shield and spin",category:"Dribbling",minutes:10,equipment:"Ball, 3 cones",level:"Intermediate",skills:["dribbling", "physicality"],tags:["Shielding", "Confidence on the ball"],goal:"Protect the ball with your back to a defender, then spin away from them.",improves:["Shielding", "Turning", "Strength on the ball"],feet:"both"},
  {id:"b-weak-foot-circuit",title:"Weak-foot dribble circuit",category:"Dribbling",minutes:10,equipment:"Ball, 6 cones",level:"Intermediate",skills:["dribbling", "weak_foot"],tags:["Weak foot", "Confidence on the ball"],goal:"Use only your weaker foot through a full dribbling course.",improves:["Weak foot", "Close control", "Dribbling"],feet:"both"},
  {id:"b-rebound-finish",title:"Shoot and follow the rebound",category:"Finishing",minutes:10,equipment:"Ball, wall, 4 cones",level:"Intermediate",skills:["shooting", "first_touch"],tags:["Finishing", "Work rate"],goal:"Always follow your shot: strikers score lots of goals from rebounds.",improves:["Finishing", "Reaction speed", "Work rate"],feet:"both"},
  {id:"b-turn-shoot",title:"Turn and shoot",category:"Finishing",minutes:12,equipment:"Ball, wall, 3 cones",level:"Intermediate",skills:["shooting", "first_touch", "dribbling"],tags:["Finishing", "Composure"],goal:"Receive with your back to goal, turn quickly and get a shot away.",improves:["Turning", "Finishing", "Composure"],feet:"both"},
  {id:"b-heading",title:"Heading technique",category:"Finishing",minutes:8,equipment:"Ball, wall",level:"Intermediate",skills:["shooting", "physicality"],tags:["Heading"],goal:"Head the ball with your forehead, eyes open and neck firm.",improves:["Heading", "Timing", "Composure"],feet:"both"},
  {id:"b-t-drill",title:"T-drill",category:"Speed & agility",minutes:8,equipment:"4 cones",level:"Intermediate",skills:["separation_speed", "physicality"],tags:["Speed"],goal:"Sprint forward, shuffle side to side and backpedal: every movement you use in a game.",improves:["Agility", "Changing direction", "Acceleration"]},
  {id:"b-lateral-bounds",title:"Lateral bounds and stick",category:"Fitness",minutes:8,equipment:"2 cones",level:"Intermediate",skills:["physicality"],tags:["Work rate"],goal:"Jump side to side and land still to build power and protect your knees.",improves:["Leg power", "Landing control", "Injury prevention"]},
  {id:"b-pyramid",title:"Pyramid shuttles",category:"Fitness",minutes:12,equipment:"5 cones",level:"Intermediate",skills:["stamina", "separation_speed"],tags:["Work rate", "Speed"],goal:"Build the stamina to keep sprinting late in games.",improves:["Stamina", "Recovery between sprints", "Changing direction"]},
  {id:"b-steer",title:"Steer the attacker",category:"Defending",minutes:8,equipment:"6 cones",level:"Intermediate",skills:["defending", "positional_awareness"],tags:["1v1 defending", "Positioning"],goal:"Use your body angle to push an attacker toward the sideline, away from goal.",improves:["Defensive footwork", "Body shape", "Patience in 1v1s"]},
  {id:"g-getup",title:"Down, up and set",category:"Goalkeeping",minutes:10,equipment:"Ball, wall",level:"Intermediate",skills:["gk_shot_stopping", "gk_diving"],tags:["Composure"],goal:"Get back on your feet and set quickly after a save, ready for the next shot.",improves:["Getting up quickly", "Set position", "Reaction speed"],feet:"sides",gk:true},
  {id:"g-throws",title:"Keeper throws: roll, sidearm and overarm",category:"Goalkeeping",minutes:10,equipment:"Ball, 6 cones",level:"Intermediate",skills:["gk_distribution"],tags:["Passing range"],goal:"Start attacks quickly and accurately with your hands.",improves:["Distribution", "Throwing accuracy", "Decision making"],feet:"sides",gk:true},
  {id:"b-elastico",title:"Elastico and flip-flap",category:"Ball mastery",minutes:10,equipment:"Ball, 2 cones",level:"Advanced",skills:["dribbling", "handling_speed"],tags:["1v1 attacking", "Confidence on the ball"],goal:"Push the ball out with the outside of your foot and snap it back inside with the same foot.",improves:["1v1 moves", "Close control", "Quick feet"],feet:"both"},
  {id:"b-long-short",title:"Short-short-long",category:"Passing",minutes:12,equipment:"Ball, wall, 4 cones",level:"Advanced",skills:["passing", "vision", "first_touch"],tags:["Passing range", "Scanning"],goal:"Mix short combinations with a long switch, like a midfielder.",improves:["Long passing", "Combination play", "Vision"],feet:"both"},
  {id:"b-chip-finish",title:"Chip finish over the keeper",category:"Finishing",minutes:10,equipment:"Ball, wall, 3 cones",level:"Advanced",skills:["shooting", "decision_making"],tags:["Finishing", "Composure"],goal:"Lift the ball over a keeper who comes off the line.",improves:["Chipping", "Finishing", "Composure"],feet:"both"},
  {id:"b-shuffle-sprint",title:"Shuffle, turn and sprint",category:"Speed & agility",minutes:10,equipment:"3 cones",level:"Advanced",skills:["separation_speed", "defending"],tags:["Speed", "1v1 defending"],goal:"Shuffle side to side like a defender, then turn and sprint when the attacker breaks.",improves:["Acceleration", "Changing direction", "Recovery runs"]},
  {id:"g-smother",title:"Smother the 1v1",category:"Goalkeeping",minutes:10,equipment:"Ball, 1 cone",level:"Advanced",skills:["gk_decision_making", "gk_diving"],tags:["Composure", "Positioning"],goal:"Win the ball at the feet of an attacker who gets in behind.",improves:["1v1 saves", "Decision making", "Bravery"],feet:"sides",gk:true}
];
/* drills that were retired: old assignments open the closest current drill */
const LEGACY_DRILLS = {"b-targets": "b-laces", "b-shield": "b-receive-turn", "b-1v1-line": "b-change-pace", "b-first-step": "b-accel-decel", "b-strength": "b-balance", "b-stance": "b-defend-approach", "b-block-tackle": "b-defend-approach", "b-press-cover": "b-recovery", "b-defend-2v1": "b-jockey", "b-scan-switch": "b-scan", "b-color-gates": "b-scan", "b-talk": "b-wall-pass", "b-call-ball": "b-wall-pass", "b-crossing": "b-driven-pass", "b-angle-finish": "b-first-time", "b-1v1-recover": "b-dribble-shoot", "g-set-catch": "g-w-catch", "g-scoop": "g-w-catch", "g-cross-catch": "g-w-catch", "g-come-stay": "g-angles", "g-breakaway": "g-low-dive", "g-penalties": "g-low-dive", "g-top-corner": "g-low-dive", "g-back-pass": "g-goal-kicks", "b-pull-push": "b-v-pull", "b-juggle-basics": "b-juggle", "b-weak-foot": "b-wall-pass", "b-tight-space": "b-receive-turn", "b-switch-play": "b-scan", "b-long-pass": "b-driven-pass", "b-box-dribble": "b-cone-weave", "b-speed-dribble": "b-push-stop", "b-chip": "b-curl", "b-weak-finish": "b-laces", "b-game-sim": "b-first-time", "g-roll-out": "g-goal-kicks", "g-distribution": "g-goal-kicks"};

const S = {ticks:{}, 
  db:null, user:null, uid:null, canWrite:true, me:undefined, club:null, billInt:"year",
  teams:[], players:[], reviews:[], assignments:[], drills:[], members:[],
  view:null, playerId:null, childId:null, teamFilter:"all", catFilter:"All",
  chartSkill:"overall", preview:false, loading:true, noDb:false, notice:null, subClubId:undefined,
  profiles:[], comments:[], ptab:"dev", assets:null, publicSlug:null, pub:null,
  sessions:[], homeSessions:[], teamCal:[], calMonth:null, calDay:null, calTeam:"all", calKid:"all", sessTab:"plan", sessTeam:null, draft:null, tdPhase:"All", tdSkill:"", tdSearch:"", tdAllAges:false,
  messages:[], chatTeam:null, pmessages:[], reactions:[], reactFor:null, opps:[], found:[], oppFilt:{}, oppFiltOpen:false, oppSort:"soon", oppQ:"", meetings:[], teamCoaches:[], pmPlayer:null, pmTab:"chat", meetingId:null
};
const APP_URL = location.origin + "/";
/* Inside the NextPass iPhone and Android apps (mobile/ wraps this site): the stores don't allow buying plans
   outside their own payment systems, so the apps show no prices, plans, checkout or billing links.
   People buy on nextpasssoccer.com, and everything they paid for works in the app. */
const IN_APP = /NextPassApp/.test(navigator.userAgent) || !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if(IN_APP) document.documentElement.classList.add("in-app");
/* Prices, plans and checkout: on the website, and in the iPhone app on the US App Store only. Apple allows links to
   website checkout there (guideline 3.1.1(a)); other countries and Google Play don't, so the apps show no prices there.
   The iPhone app's Storefront plugin (mobile/scripts/ios-storefront.py) says which App Store it came from. */
let NO_PRICES = IN_APP;
if(NO_PRICES) document.documentElement.classList.add("no-prices");
(async () => {
  try { const C = window.Capacitor;
    if(!IN_APP || !C || !C.getPlatform || C.getPlatform() !== "ios" || !C.isPluginAvailable || !C.isPluginAvailable("Storefront")) return;
    const P = (C.Plugins && C.Plugins.Storefront) || (C.registerPlugin ? C.registerPlugin("Storefront") : null); if(!P) return;
    const r = await P.get();
    if(r && r.countryCode === "USA"){ NO_PRICES = false; document.documentElement.classList.remove("no-prices"); setTimeout(() => { try { render(); } catch(_){} }, 0); }
  } catch(_){}
})();
/* checkout and the billing portal open in Safari from the iPhone app: pick up the new plan on the way back */
let payAway = false;
const goPay = url => { if(IN_APP) payAway = true; location.href = url; };
function payReturn(){
  try { if(document.getElementById("modal").innerHTML) closeModal(); } catch(_){}
  document.querySelectorAll("button[data-label]").forEach(b => { b.disabled = false; b.textContent = b.dataset.label; delete b.dataset.label; });
}
document.addEventListener("visibilitychange", () => {
  if(document.hidden || !payAway || !S.me) return; payAway = false;
  payReturn();
  if(isStaff()) billSync(); else loadMe().then(render).catch(() => {});
});
/* the browser's Back button from Stripe can bring back this page exactly as it was left */
window.addEventListener("pageshow", e => { if(e.persisted){ payReturn(); try { render(); } catch(_){} } });
/* invite links: coaches get #coach-join-<club code>, families get #team-<team id> */
const coachInviteUrl = team => APP_URL + "#coach-join-" + S.club.code + (team ? "-" + team.id : "");
/* a team holds at most 25 players and 3 coaches (update 051 checks it too) */
const TEAM_MAX = 25, COACH_MAX = 3;
const teamInviteUrl = t => APP_URL + "#team-" + t.id;
function saveInvite(v){ S.invite = v || null; try { v ? localStorage.setItem("np-invite", JSON.stringify(v)) : localStorage.removeItem("np-invite"); } catch(_){} }
function readInviteHash(h){
  let m = /^coach-join-([A-Za-z0-9]{4,12})(?:-([0-9a-fA-F-]{36}))?$/.exec(h || "");
  if(m){ saveInvite({kind:"coach", code:m[1].toUpperCase(), teamId:m[2] ? m[2].toLowerCase() : null}); savePortal("coach"); return true; }
  m = /^team-([0-9a-fA-F-]{36})$/.exec(h || "");
  if(m){ saveInvite({kind:"team", teamId:m[1].toLowerCase()}); savePortal("family"); return true; }
  return false;
}
const FIELD_POSITIONS = [["GK","Goalkeeper"],["RB","Right Back"],["LB","Left Back"],["CB","Center Back"],["RWB","Right Wingback"],["LWB","Left Wingback"],["CDM","Center Defensive Mid"],["CM","Center Mid"],["CAM","Attacking Mid"],["LM","Left Mid"],["RM","Right Mid"],["RW","Right Wing"],["LW","Left Wing"],["CF","Center Forward"],["ST","Striker"]];
const OLD_POSITIONS = {WB:"Wingback"}; /* positions saved before the list changed */
const positionLabel = k => (FIELD_POSITIONS.find(x => x[0] === k) || [k, OLD_POSITIONS[k] || k])[1];
const posChip = (k, main) => `<span class="chip${main?" str":""}" title="${esc(positionLabel(k))}">${esc(k)}${main?" · main":""}</span>`;
const VIS = {
  public:{label:"Public",cls:"good",icon:"🌐",help:"Anyone with the link sees the Recruitment Profile: photo, positions, academics, recruiting details, career highlights, stats, highlight videos, club history and coach references. Made for college coaches."},
  private:{label:"Private",cls:"plain",icon:"🔒",help:"Anyone with the link only sees the player's name, club and age. Everything else stays with your family and coaches."}
};
const visOf = pr => (pr && pr.visibility === "public") ? "public" : "private";
const ageOf = by => by ? new Date().getFullYear() - Number(by) : null;
/* exact age from the date of birth when there is one */
function playerAge(p){
  if(!p) return null;
  if(p.age != null) return p.age;
  if(p.birthDate){ const b = new Date(p.birthDate + "T00:00:00"), n = new Date(); let a = n.getFullYear() - b.getFullYear();
    if(n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a; }
  return p.birthYear ? ageOf(p.birthYear) : null;
}
const fmtDob = d => d ? new Date(d + "T00:00:00").toLocaleDateString(LOC, {year:"numeric", month:"short", day:"numeric"}) : "";
const profileFor = pid => S.profiles.find(x => x.playerId === pid) || null;
const blobUrl = id => sb ? sb.storage.from("media").getPublicUrl(id).data.publicUrl : "";
const canEditProfile = p => !!(S.me && !isStaff() && (S.me.playerIds||[]).includes(p.id));
async function saveProfile(p, changes, ok){
  const cur = profileFor(p.id);
  const base = cur ? Object.fromEntries(Object.entries(cur).filter(([k]) => k !== "id"))
    : {playerId:p.id, visibility:"private", slug:"p" + makeCode(9).toLowerCase(), positions:[], strengths:[], history:[], videos:[], createdAt:Date.now()};
  return save(() => S.db.doc("profiles/" + p.id).set({...base, ...changes, updatedAt:Date.now()}), ok);
}
function assetErr(e){
  const c = e && e.code;
  if(c === "too_large") return "That file is over 50 MB. Trim the clip or add it as a YouTube or Hudl link instead.";
  if(c === "unsupported_type") return "That file type isn't supported. Use JPG, PNG or WebP for photos and MP4 or WebM for video.";
  if(c === "quota_or_state") return "Storage is full for now. Remove an old video or use a link instead.";
  if(c === "rate_limited") return "Too many uploads at once. Wait a moment and try again.";
  return "The upload didn't go through. Try again, or use a link for videos.";
}
async function shrinkImage(file, max = 640){
  try{
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width*s); c.height = Math.round(bmp.height*s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), "image/jpeg", 0.86));
  } catch(_){ return file; }
}

/* ---------- helpers ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toLocaleDateString("en-CA");
const weekStart = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString("en-CA"); };
const daysSince = iso => Math.floor((Date.now() - new Date(iso + "T12:00:00").getTime()) / 864e5);
const fmtDate = iso => iso ? new Date(iso + "T12:00:00").toLocaleDateString(LOC,{month:"short",day:"numeric",year:"numeric"}) : "";
const shortDate = iso => new Date(iso + "T12:00:00").toLocaleDateString(LOC,{month:"short",day:"numeric"});
const initials = n => String(n||"?").trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode = n => Array.from({length:n},()=>ALPH[Math.floor(Math.random()*ALPH.length)]).join("");
const isStaff = () => S.me && (S.me.role === "coach" || S.me.role === "admin");
const fix1 = n => (Math.round(n*10)/10).toFixed(1);

function reviewsFor(pid){
  return S.reviews.filter(r => r.playerId === pid)
    .sort((a,b) => String(a.date).localeCompare(String(b.date)) || (a.createdAt||0) - (b.createdAt||0));
}
function overall(r){
  if(!r || !r.ratings) return null;
  const v = skillsFor(reviewForm(r)).map(s => Number(r.ratings[s.k])).filter(x => x >= 1 && x <= 5);
  return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null;
}
const allDrills = () => BUILTIN_DRILLS.concat(S.drills.map(d => ({...d, category:d.category === "Shooting" ? "Finishing" : d.category, custom:true, steps:Array.isArray(d.steps)?d.steps:[]})));
const drillById = id => allDrills().find(d => d.id === id) || (LEGACY_DRILLS[id] ? allDrills().find(d => d.id === LEGACY_DRILLS[id]) : undefined);
const SKILL_LABEL = Object.fromEntries(FIELD_SKILLS.concat(GK_SKILLS).map(s => [s.k, s.label]));
/* coach "Work on" tags -> review attributes */
const TAG_SKILLS = {
  "First touch":["first_touch","gk_ball_handling"], "Weak foot":["weak_foot","passing","shooting"], "Passing range":["passing","vision","gk_distribution"],
  "Scanning":["vision","positional_awareness","decision_making"], "1v1 attacking":["dribbling","separation_speed"], "1v1 defending":["defending"],
  "Finishing":["shooting"], "Crossing":["passing"], "Heading":["physicality"], "Shielding":["physicality","dribbling"],
  "Positioning":["positional_awareness","gk_positioning"], "Decision making":["decision_making","gk_decision_making"],
  "Speed":["sprint_speed","separation_speed","handling_speed"], "Work rate":["stamina","attitude"],
  "Communication":["communication","gk_communication"], "Confidence on the ball":["skill_moves","dribbling","first_touch"],
  "Leadership":["communication","gk_communication"], "Composure":["decision_making","first_touch"]
};
/* The six newer review skills (weak foot, skill moves, sprint speed, stamina, vision) are matched to drills from what each drill already trains. */
function addDerivedSkills(d){
  const sk = new Set(d.skills || []), tags = d.tags || [], txt = ((d.title || "") + " " + (d.summary || d.goal || "")).toLowerCase();
  if(sk.has("weak_foot") || tags.includes("Weak foot") || /weak(er)? foot|both feet|either foot/.test(txt)) sk.add("weak_foot");
  if(sk.has("dribbling") && (["Dribbling","Ball mastery"].includes(d.category) || /1v1|turn|feint|move|beat/.test(txt))) sk.add("skill_moves");
  if(sk.has("separation_speed") || d.category === "Speed & agility" || /sprint/.test(txt)) sk.add("sprint_speed");
  if(d.category === "Fitness" || tags.includes("Work rate") || ["conditioning","pressing","wave"].includes(d.method) || (sk.has("physicality") && sk.has("separation_speed"))) sk.add("stamina");
  if(tags.includes("Scanning") || tags.includes("Passing range") || /scan|switch|between the lines|third man/.test(txt) || (sk.has("passing") && sk.has("positional_awareness"))) sk.add("vision");
  if(d.gk) ["weak_foot","skill_moves","sprint_speed","stamina","vision"].forEach(k => sk.delete(k));
  d.skills = Array.from(sk);
}
BUILTIN_DRILLS.forEach(addDerivedSkills); TEAM_DRILLS.forEach(addDerivedSkills);
/* Pick home drills from the latest review: low ratings, ratings that dropped, and the coach's "Work on" tags count most. */
function recommendFor(pid, n = 3){
  const rs = reviewsFor(pid), last = rs[rs.length-1];
  if(!last) return null;
  const prev = rs[rs.length-2], form = reviewForm(last), skills = skillsFor(form);
  const improve = last.improve || [];
  const need = {}, why = {};
  for(const sk of skills){
    const v = validRating(last.ratings[sk.k]); if(v == null) continue;
    need[sk.k] = (5 - v) * 2; why[sk.k] = [`rated ${SCALE[v]}`];
    const pv = prev && reviewForm(prev) === form ? validRating(prev.ratings[sk.k]) : null;
    if(pv != null && v < pv){ need[sk.k] += 2; why[sk.k].push(`down from ${SCALE[pv]}`); }
  }
  for(const t of improve) for(const k of (TAG_SKILLS[t] || [])) if(k in need){ need[k] += 3; if(!why[k].some(w => w.startsWith("coach"))) why[k].push(`coach's work-on: ${t}`); }
  const focus = Object.keys(need).filter(k => need[k] > 0).sort((a,b) => need[b] - need[a]).slice(0, 3)
    .map(k => ({k, label:SKILL_LABEL[k], why:why[k]}));
  const assigned = new Set(assignmentsFor(pid).map(a => a.drillId));
  const pool = BUILTIN_DRILLS.filter(d => (form === "gk") === !!d.gk && !assigned.has(d.id));
  const scored = pool.map(d => {
    const hits = (d.skills || []).filter(k => need[k] > 0).sort((a,b) => need[b] - need[a]);
    const tagHits = (d.tags || []).filter(t => improve.includes(t));
    const score = hits.reduce((s,k) => s + need[k], 0) / Math.sqrt((d.skills||[]).length || 1) + tagHits.length * 4;
    const reasons = hits.slice(0, 2).map(k => `${SKILL_LABEL[k]} (${why[k][0]})`);
    if(tagHits.length) reasons.push(`your coach's work-on: ${tagHits.join(", ")}`);
    return {drill:d, score, reasons};
  }).filter(x => x.score > 0).sort((a,b) => b.score - a.score);
  /* spread picks across different focus skills */
  const picks = [], covered = new Set();
  for(const x of scored){ const main = (x.drill.skills||[]).find(k => need[k] > 0); if(picks.length < n && !covered.has(main)){ picks.push(x); covered.add(main); } }
  for(const x of scored){ if(picks.length >= n) break; if(!picks.includes(x)) picks.push(x); }
  return {last, focus, picks};
}
function recommendCard(p, opts = {}){
  const R = recommendFor(p.id);
  const head = `<div class="row between rec-head"><h2>${opts.title || "Recommended home drills"}</h2>${opts.picker || ""}<span class="pill good">Based on the coach's review</span></div>`;
  if(!R) return `<div class="card stack rec-card">${head}<p class="muted">Recommendations appear after the coach's first review.</p></div>`;
  if(opts.locked) return `<div class="locked">${head}<p>${R.picks.length} drills picked for ${esc(p.name)} from the latest review, focusing on ${R.focus.map(f => esc(f.label)).join(", ")}.</p>${NO_PRICES ? `<p class="small muted">Not included in your account.</p>` : `${unlockBtn()}`}</div>`;
  return `<div class="card stack rec-card">${head}
    <p class="small muted">From ${esc(R.last.coachName || "the coach")}'s review on ${fmtDate(R.last.date)}.${R.focus.length ? " Focus areas:" : ""}</p>
    ${R.focus.length ? `<div class="chips">${R.focus.map(f => `<span class="chip imp" title="${esc(f.why.join(", "))}">${esc(f.label)} · ${esc(f.why[0])}</span>`).join("")}</div>` : ""}
    ${R.picks.length ? `<div class="dgrid">${R.picks.map(x => drillCard(x.drill, {rec:x, recFor:p, staff:opts.staff, family:opts.family, preview:opts.preview})).join("")}</div>`
      : `<p class="muted small">Every matching drill is already in this week's plan.</p>`}
  </div>`;
}
const teamName = id => (S.teams.find(t => t.id === id) || {}).name || "No team";
const assignmentsFor = pid => S.assignments.filter(a => a.playerId === pid && a.active !== false);
const doneThisWeek = a => (Array.isArray(a.done) ? a.done : []).filter(x => x >= weekStart()).length;
function familyHasHome(){
  /* Full Access: the family's own plan, or a player on a team that's paid for (its own plan, the club's plan or trial) */
  if(isStaff()) return !!S.club;
  if(S.me && S.me.familyPlan) return true;
  /* a player on a paid team (update 054); until that check answers, any club counts */
  return S.famTeam === undefined ? (S.clubs || []).length > 0 : S.famTeam;
}
/* the club a player is on right now (families can have players at different clubs) */
const clubOf = p => !p || !p.clubId ? null : isStaff() ? (S.club && S.club.id === p.clubId ? S.club : null) : (S.clubs || []).find(c => c.id === p.clubId) || null;
const clubNameOf = p => (clubOf(p) || {}).name || "";
/* a current club that isn't on NextPass, from the profile's club history */
const outsideClub = pr => ((pr && pr.history || []).find(h => h.to === "Present") || {}).club || "";
/* the coach's position, or the family's main position */
const posText = p => p.position && p.position !== "Not set" ? p.position : (((profileFor(p.id) || {}).positions || [])[0] ? positionLabel(profileFor(p.id).positions[0]) : "");
const pendingFor = pid => (S.requests || []).find(r => r.playerId === pid && r.status === "pending");
const pendingRequests = () => (S.requests || []).filter(r => r.status === "pending");
const isCollege = () => !!(S.me && S.me.role === "college");
const isPro = () => !!(S.me && S.me.role === "pro");
const isScout = () => isCollege() || isPro();                 // accounts that only recruit
/* the recruiting section someone searches in: college coaches, pro scouts, or club coaches (youth) */
const mySection = () => isCollege() ? "college" : isPro() ? "pro" : isStaff() ? "youth" : null;
const SECTIONS = {
  college:{label:"College", age:"16 and over", who:"college coaches", search:"College coach search", by:"College coaches with a school .edu email, each approved by " + APP_NAME + " staff"},
  pro:{label:"Pro", age:"16 and over", who:"pro scouts", search:"Pro scout search", by:"Pro scouts and academy staff that " + APP_NAME + " has approved one by one"},
  youth:{label:"Youth clubs", age:"All ages", who:"club coaches", search:"Youth club search", by:"Coaches and admins of clubs on " + APP_NAME}};
const SECTION_KEYS = ["college","pro","youth"];
const PRO_LEVELS = ["MLS","MLS NEXT Pro","USL Championship","USL League One","NWSL","USL Super League","Pro academy","Abroad"];
const PRO_STATUS = ["Amateur","Free agent","Under contract"];
const ORG_TYPES = ["Professional club","Academy","Agency","National federation","Other"];
const YOUTH_LEVELS = ["Recreational","Travel / Select","Premier / Elite"];
const YOUTH_LOOKING = ["New club","Tryouts","Guest player"];
const secOf = i => SECTION_KEYS.includes(i.section) ? i.section : "college";
const newInterest = sec => isStaff() || isScout() ? [] : (S.interest || []).filter(i => i.status === "new" && (!sec || secOf(i) === sec));
const pendingScouts = () => (S.scouts || []).filter(x => x.status === "pending");
const RECRUIT_AGE = 16;
const DIVISIONS = ["NCAA D1","NCAA D2","NCAA D3","NAIA","NJCAA"];
const LEAGUES = ["MLS NEXT","ECNL","ECNL Regional League","Girls Academy","USYS National League","NPL","US Club Soccer","High school only","Other"];
function reviewStatus(pid){
  const rs = reviewsFor(pid);
  if(!rs.length) return {cls:"bad",txt:"Not reviewed"};
  const d = daysSince(rs[rs.length-1].date);
  if(d > 30) return {cls:"warn",txt:"Review due"};
  return {cls:"good",txt:"Up to date"};
}
function relDays(iso){
  const d = daysSince(iso);
  if(d <= 0) return "Today"; if(d === 1) return "Yesterday";
  if(d < 30) return d + " days ago";
  return fmtDate(iso);
}

/* ---------- toast ---------- */
let toastT;
function toast(msg, err){
  const el = document.getElementById("toast");
  el.innerHTML = `<div class="toast${err?" err":""}" role="${err ? "alert" : "status"}">${esc(msg)}</div>`;
  clearTimeout(toastT); toastT = setTimeout(()=>{el.innerHTML="";}, 3200);
}
function errMsg(e){
  const c = e && e.code;
  if(e && e.userMessage) return e.userMessage;
  if(c === "invalid_argument") return "You don't have permission to do that.";
  if(c === "quota_exceeded") return "Storage is full. Remove old items and try again.";
  if(c === "resource_exhausted") return "Too many changes at once. Wait a moment and try again.";
  return "Couldn't save right now. Check your connection and try again.";
}
async function save(fn, ok){
  try { await fn(); if(ok) toast(ok); return true; }
  catch(e){ console.error(e); toast(errMsg(e), true); render(); return false; }
}

/* ---------- data (Supabase) ---------- */
let sb = null, channel = null, loadTimer;
const TABLE = {clubs:"clubs", teams:"teams", players:"players", reviews:"reviews", assignments:"assignments", drills:"drills",
  members:"members", profiles:"player_profiles", comments:"comments", messages:"messages",
  pmessages:"private_messages", meetings:"meetings", requests:"join_requests", interest:"recruit_interest", shortlist:"college_shortlist", college:"college_coaches", sessions:"team_sessions", tactics:"team_tactics", teamInstr:"team_instructions", highlights:"team_highlights", reactions:"message_reactions", opps:"opportunities", homeSessions:"home_sessions", apps:"opportunity_applications", net:"network_messages", blocks:"user_blocks", reports:"content_reports"};
const PK = {profiles:"player_id"};
const TABLE_TO_KEY = Object.fromEntries(Object.entries(TABLE).map(([k,v]) => [v,k]));
TABLE_TO_KEY.clubs = "club"; TABLE_TO_KEY.family_links = "links"; TABLE_TO_KEY.team_coaches = "teamCoaches";

const toCamel = k => k.replace(/_([a-z])/g, (_,c) => c.toUpperCase());
const toSnake = k => k.replace(/[A-Z]/g, c => "_" + c.toLowerCase());
function camel(row){
  if(!row) return row;
  const o = {};
  for(const [k,v] of Object.entries(row)){
    const ck = toCamel(k);
    o[ck] = (/_at$/.test(k) && typeof v === "string") ? new Date(v).getTime() : v;
  }
  return o;
}
function snake(obj){
  const o = {};
  for(const [k,v] of Object.entries(obj)){
    if(k === "id" || k === "playerIds") continue;
    o[toSnake(k)] = (/At$/.test(k) && typeof v === "number") ? new Date(v).toISOString() : v;
  }
  return o;
}
function dbErr(error){
  const e = new Error(error.message || "Database error");
  e.code = (error.code === "42501" || /row-level security|permission denied/i.test(error.message||"")) ? "invalid_argument" : "unavailable";
  if(error.code === "P0001" && error.message) e.userMessage = error.message;
  return e;
}

/* small adapter so the screens can keep using doc()/collection() */
function docRef(key, id){
  const table = TABLE[key], pk = PK[key] || "id";
  if(!table) throw new Error("Unknown collection " + key);
  const after = () => { if(key === "members") loadMe(); schedule(key); };
  return {
    id,
    async set(data){
      const row = {...snake(data), [pk]: id};
      const {error} = await sb.from(table).upsert(row, {onConflict: pk});
      if(error) throw dbErr(error); after();
    },
    async update(data){
      const {error} = await sb.from(table).update(snake(data)).eq(pk, id);
      if(error) throw dbErr(error); after();
    },
    async delete(){
      const {error} = await sb.from(table).delete().eq(pk, id);
      if(error) throw dbErr(error); after();
    }
  };
}
const DB = {
  doc: path => { const [k, id] = path.split("/"); return docRef(k, id); },
  collection: key => ({ doc: id => docRef(key, id || crypto.randomUUID()) })
};

/* file storage for photos and videos */
const ASSETS = {
  async upload(file, {type, folder}){
    const ext = ({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","video/mp4":"mp4","video/webm":"webm"})[type] || "bin";
    const path = folder + "/" + crypto.randomUUID() + "." + ext;
    const {error} = await sb.storage.from("media").upload(path, file, {contentType:type, upsert:false, cacheControl:"31536000"});
    if(error){
      const m = error.message || "";
      const e = new Error(m);
      e.code = /exceed|too large|size/i.test(m) ? "too_large" : /mime|type/i.test(m) ? "unsupported_type" : "upstream_error";
      throw e;
    }
    return {id: path};
  },
  async delete(id){ await sb.storage.from("media").remove([id]); }
};

/* drill instructions (club plan or Full Access) */
/* families: is one of my players on a paid team? (update 054) */
function famTeamCheck(){
  if(!sb || !S.uid || isStaff()) return;
  try { sb.rpc("family_team_access").then(({data, error}) => {
    if(error) return;
    const v = !!data; if(v === S.famTeam) return;
    S.famTeam = v; loadSteps(); render();
  }); } catch(_){}
}
async function loadSteps(){
  if(!sb || !S.uid){ S.drillSteps = {}; S.stepsLoaded = false; return; }
  /* update 017 adds setup, reps, coaching points and easier / harder; older databases only have the steps */
  let {data, error} = await sb.from("drill_steps").select("drill_id,steps,setup,reps,points,easier,harder");
  if(error) ({data, error} = await sb.from("drill_steps").select("drill_id,steps"));
  if(error){ console.warn("drill_steps", error.message); S.drillSteps = {}; S.stepsError = true; S.stepsLoaded = true; render(); return; }
  S.drillSteps = Object.fromEntries((data||[]).map(r => [r.drill_id, {steps:r.steps || [], setup:r.setup || "", reps:r.reps || "", points:r.points || [], easier:r.easier || "", harder:r.harder || ""}]));
  S.stepsError = false; S.stepsLoaded = true; render();
}

/* loading */
async function loadMe(){
  if(!S.uid){ S.me = undefined; return; }
  const [{data:m, error}, {data:links}] = await Promise.all([
    sb.from("members").select("*").eq("id", S.uid).maybeSingle(),
    sb.from("family_links").select("player_id").eq("member_id", S.uid)
  ]);
  if(error){ S.notice = "Your account couldn't load. Reload the page to try again."; S.loading = false; render(); return; }
  S.me = m ? {...camel(m), playerIds:(links||[]).map(l => l.player_id)} : null;
  S.loading = false; clearTimeout(loadTimer); S.notice = null;
  /* coaches load their club; parent / player accounts load whatever their own players can see */
  let cid = S.me ? (S.me.role === "family" ? "fam:" + S.uid : S.me.role === "college" ? "college:" + S.uid : S.me.role === "pro" ? "pro:" + S.uid : S.me.clubId) : null;
  /* NextPass staff without a club or family account: load the approvals list */
  if(!S.me){ const {data:pa} = await sb.from("platform_admins").select("user_id").eq("user_id", S.uid); if((pa || []).length){ S.owner = true; cid = "staff:" + S.uid; } }
  const staff = S.owner && String(cid || "").startsWith("staff:");
  if(cid !== S.subClubId) subscribeClub(cid);
  if(staff) S.owner = true;   /* subscribeClub clears it; staff keep the approvals page */
  fixView(); render();
  if(S.billingBack){ const b = S.billingBack; S.billingBack = null; billingReturn(b); }
  loadSteps();
  /* the apps: set up phone notifications once per account, then open a notification that was tapped */
  if(IN_APP && S.me && S.pushUid !== S.uid){ S.pushUid = S.uid; await pushInit(); }
  if(IN_APP && S.me) pushOpenNow();
}

const timers = {};
function schedule(key){
  if(!key) return;
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => loadKey(key), 150);
}
async function loadKey(key){
  const cid = S.subClubId; if(!cid) return;
  const fam = cid.startsWith("fam:"), col = cid.startsWith("college:"), pro = cid.startsWith("pro:"), staffOnly = cid.startsWith("staff:");
  /* a NextPass staff login with no club or family account only loads the approvals */
  if(staffOnly && !["owner","scouts","clubBilling","reports","blocks"].includes(key)) return;
  if(key === "reports" && !S.owner) return;
  /* college coaches and pro scouts only load their own details, shortlist and messages */
  if(col && !["college","shortlist","interest","opps","found","apps","net","blocks"].includes(key)) return;
  if(pro && !["pro","shortlist","interest","opps","found","apps","net","blocks"].includes(key)) return;
  if(key === "net" && fam) return;
  if((key === "college" && !col) || (key === "pro" && !pro) || (key === "shortlist" && fam) || (key === "sessions" && fam) || (key === "homeSessions" && !fam)) return;
  const byClub = t => fam ? sb.from(t).select("*") : sb.from(t).select("*").eq("club_id", cid);
  let q;
  if(key === "club") q = fam ? sb.rpc("family_clubs") : sb.from("clubs").select("*").eq("id", cid).maybeSingle();
  else if(key === "messages") q = byClub("messages").order("created_at", {ascending:false}).limit(600);
  else if(key === "pmessages") q = byClub("private_messages").order("created_at", {ascending:false}).limit(1500);
  else if(key === "opps") q = sb.from("opportunities").select("*").gte("starts_on", new Date(Date.now() - 60*86400000).toLocaleDateString("en-CA")).order("starts_on", {ascending:true}).limit(1000);
  /* tryouts, combines and ID camps NextPass finds on the web every week (update 055) */
  else if(key === "found"){ q = sb.from("web_opportunities").select("*").gte("starts_on", new Date().toLocaleDateString("en-CA")).order("starts_on", {ascending:true}).limit(1500); }
  else if(key === "reactions") q = byClub("message_reactions").order("created_at", {ascending:false}).limit(5000);
  else if(key === "requests") q = byClub("join_requests").order("created_at", {ascending:false}).limit(300);
  else if(key === "blocks") q = sb.from("user_blocks").select("*").eq("blocker", S.uid);
  else if(key === "reports") q = sb.from("content_reports").select("*").order("created_at", {ascending:false}).limit(300);
  else if(key === "apps") q = sb.from("opportunity_applications").select("*").order("created_at", {ascending:false}).limit(2000);
  else if(key === "net") q = sb.from("network_messages").select("*").order("created_at", {ascending:false}).limit(3000);
  else if(key === "interest") q = sb.from("recruit_interest").select("*").order("created_at", {ascending:false}).limit(300);
  else if(key === "pro") q = sb.from("pro_scouts").select("*").eq("id", S.uid).maybeSingle();
  else if(key === "owner") q = sb.from("platform_admins").select("user_id");
  else if(key === "scouts") q = sb.rpc("scout_requests");
  else if(key === "shortlist") q = sb.rpc("college_shortlist_view");
  else if(key === "college") q = sb.from("college_coaches").select("*").eq("id", S.uid).maybeSingle();
  else if(key === "links") q = sb.from("family_links").select("*");
  else if(key === "teamCoaches") q = sb.from("team_coaches").select("*");
  else if(key === "teamCal") q = sb.rpc("team_calendar");
  else if(key === "clubBilling"){ if(!S.owner) return; q = sb.rpc("platform_club_billing"); }
  else if(key === "homeSessions") q = sb.from("home_sessions").select("*").order("starts_at", {ascending:true}).limit(2000);
  /* the database's privacy rules pick the rows: profiles and family drills follow the player, not a club */
  else if(TABLE[key] && (fam || key === "members" || key === "profiles" || key === "assignments")) q = sb.from(TABLE[key]).select("*");
  else if(TABLE[key]) q = byClub(TABLE[key]);
  else return;
  const {data, error} = await q;
  if(cid !== S.subClubId) return;
  if(error){ console.error(key, error); if(key === "owner" || key === "scouts") return; /* not there until database update 016 is run */
    if(key === "sessions"){ S.sessionsMissing = true; render(); return; } /* not there until database update 018 is run */
    if(key === "tactics"){ S.tacticsMissing = isStaff(); render(); return; } /* not there until database update 032 is run */
    if(key === "teamInstr"){ S.teamInstr = []; S.instrMissing = isStaff(); render(); return; } /* not there until database update 034 is run */
    if(key === "highlights"){ S.highlights = []; S.hlMissing = isStaff(); render(); return; } /* not there until database update 038 is run */
    if(key === "reactions"){ S.reactionsMissing = true; render(); return; } /* not there until database update 022 is run */
    if(key === "opps"){ S.oppsMissing = true; render(); return; } /* not there until database update 024 is run */
    if(key === "found"){ S.found = []; return; } /* not there until database update 055 is run */
    if(key === "apps" || key === "net" || key === "blocks" || key === "reports"){ S[key] = []; return; } /* not there until database updates 044 and 045 are run */
    if(key === "teamCal" || key === "homeSessions"){ S.calMissing = true; render(); return; } /* not there until database update 029 is run */
    if(key === "clubBilling"){ S.clubBilling = []; return; } /* not there until database update 031 is run */
    S.notice = "Some data couldn't load. Reload the page to try again."; render(); return; }
  if(key === "club" && fam){ const before = JSON.stringify(S.clubs); S.clubs = (Array.isArray(data) ? data : []).map(camel); S.club = null; S.clubLoaded = true; if(before !== JSON.stringify(S.clubs)) loadSteps(); famTeamCheck(); }
  else if(key === "club"){ const before = S.club && S.club.familyAccess, wasWaiting = clubWaiting(); S.club = data ? camel(data) : null; S.clubLoaded = true; if(S.club && before !== undefined && before !== S.club.familyAccess) loadSteps();
    if(wasWaiting && S.club && !clubWaiting()){ toast("Your club is approved"); setTimeout(loadMe, 0); } }
  else if(key === "messages" || key === "pmessages" || key === "net"){ S[key] = data.map(camel).reverse(); if(key === "net") netNames(); }
  else if(key === "links") S.links = data;
  else if(key === "shortlist") S.shortlist = (Array.isArray(data) ? data : []).map(camel);
  else if(key === "college") S.college = data ? camel(data) : null;
  else if(key === "pro"){ S.pro = data ? camel(data) : null; S.proLoaded = true; }
  else if(key === "owner"){ S.owner = (data || []).length > 0; if(S.owner){ loadKey("clubBilling"); loadKey("reports"); } }
  else if(key === "scouts") S.scouts = (Array.isArray(data) ? data : []).map(camel);
  else if(key === "teamCoaches") S.teamCoaches = data || [];
  else if(key === "teamCal"){ S.teamCal = (Array.isArray(data) ? data : []).map(camel); S.calMissing = false; S.calReady = true; }
  else if(key === "clubBilling") S.clubBilling = (Array.isArray(data) ? data : []).map(camel);
  else { if(key === "sessions") S.sessionsMissing = false; if(key === "tactics") S.tacticsMissing = false; if(key === "teamInstr") S.instrMissing = false; if(key === "highlights") S.hlMissing = false; if(key === "reactions") S.reactionsMissing = false; if(key === "opps") S.oppsMissing = false; S[key] = data.map(camel); }
  if(key === "members" || key === "links"){
    const links = S.links || [];
    S.members = S.members.map(m => ({...m, playerIds: links.filter(l => l.member_id === m.id).map(l => l.player_id)}));
  }
  render();
}
function subscribeClub(cid){
  if(channel){ sb.removeChannel(channel); channel = null; }
  S.subClubId = cid; S.clubLoaded = false;
  S.club = null; S.teams = []; S.players = []; S.reviews = []; S.assignments = []; S.drills = []; S.members = []; S.links = [];
  S.homeSessions = []; S.teamCal = []; S.highlights = []; S.hlAll = null;
  S.tac = null; S.tacSel = null; S.tacEdit = false; S.tacView = null; S.sp = null; S.spSel = null; S.spView = null;
  S.profiles = []; S.comments = []; S.messages = []; S.pmessages = []; S.reactions = []; S.reactFor = null; S.opps = []; S.found = []; S.apps = []; S.net = []; S.netWith = null; S.blocks = []; S.reports = []; S.meetings = []; S.teamCoaches = []; S.clubs = []; S.famTeam = undefined; S.requests = []; S.interest = []; S.shortlist = []; S.scout = null; S.college = null; S.pro = null; S.proLoaded = false; S.scouts = []; S.owner = false; S.sessions = []; S.tactics = []; S.teamInstr = []; S.sessionsMissing = false; S.draft = null;
  if(!cid) return;
  ALL_KEYS.forEach(k => loadKey(k));
  channel = sb.channel("club-" + cid)
    .on("postgres_changes", {event:"*", schema:"public"}, payload => {
      const key = TABLE_TO_KEY[payload.table];
      if(payload.table === "members" || payload.table === "family_links") loadMe();
      if(payload.table === "family_links") schedule("members");
      /* a player joining or leaving a club changes what else is visible */
      if(payload.table === "players" || payload.table === "join_requests" || payload.table === "recruit_interest") ["club","teams","players","messages","members","drills","profiles","assignments","reviews","comments","requests","interest"].forEach(schedule);
      if(payload.table === "pro_scouts"){ schedule("pro"); schedule("scouts"); }
      if(payload.table === "team_sessions") schedule("teamCal");
      schedule(key);
    })
    .subscribe();
}
const ALL_KEYS = ["club","teams","players","reviews","assignments","drills","links","members","profiles","comments","messages","pmessages","reactions","opps","found","apps","net","blocks","meetings","teamCoaches","requests","interest","shortlist","college","pro","owner","scouts","sessions","tactics","teamInstr","teamCal","homeSessions","highlights"];
function refreshAll(){ ALL_KEYS.forEach(schedule); }
function fixView(){
  const staffViews = ["dash","roster","player","sessions","tactics","chat","messages","calendar","drills","recruit","opps","network","plans","club","settings"], famViews = ["dash","home","chat","messages","calendar","training","drills","tactics","recruit","opps","plans","settings"];
  if(!S.me) { S.view = null; return; }
  if(S.view === "account") S.view = "settings";   /* the old Account tab */
  if(isScout()){ if(!["dash","scout","shortlist","opps","network","settings"].includes(S.view)) S.view = "dash"; return; }
  const ok = isStaff() ? staffViews : famViews;
  if(!ok.includes(S.view) || (S.view === "club" && !isAdmin())) S.view = "dash";   /* Club: the club admin only */
}

/* ---------- views ---------- */
/* NextPass wordmark (words only; the standalone mark lives in /brand) */
const logoHtml = () => `<img class="logo-mark" src="/brand/mark.svg" alt="" width="36" height="36"><span class="wordmark" translate="no"><span class="wm-word">Next</span><span class="wm-word wm-pass">Pass</span></span>`;
const brandSvg = "";

/* the signed-in menu: plain links and dropdown groups ({g, l, items}) */
const curSec = () => SECTION_KEYS.includes(S.rsec) ? S.rsec : isStaff() ? "youth" : "college";
function navItems(){
  if(isScout()) return [{v:"dash", l:"Home"}, {v:"scout", l:"Find players"}, {v:"shortlist", l:"Shortlist"}, {v:"opps", l:"Opportunities", n:hostPending()}, {v:"network", l:"Messages", n:netUnread()}];
  const recruit = {g:"recruit", l:"Recruiting", n:newInterest().length + hostPending() + netUnread(), items:[["pro","Pro"],["college","College"],["youth","Youth"]].map(([k,l]) => ({v:"recruit", sec:k, l, n:newInterest(k).length}))
    .concat([{v:"opps", l:"Opportunities", n:hostPending()}, {v:"network", l:"Coaches and scouts", n:netUnread()}])};
  if(isStaff() && clubWaiting()) return [];
  if(isStaff()){
    const all = S.teams.slice().sort((a,b) => String(a.name).localeCompare(String(b.name)));
    const coached = myCoachTeamIds(), mine = all.filter(t => coached.includes(t.id));
    const list = !isAdmin() && mine.length ? mine : all;
    const req = pendingRequests().length;
    /* the club's own name heads the menu: Club, My Teams and each team */
    const ps = pendingScouts().length;
    const club = {g:"club", l:S.club.name, brand:true, n:req + (isAdmin() ? ps : 0), items:(isAdmin() ? [{v:"club", l:"Club", n:ps}] : []).concat([{v:"roster", team:"all", l:"My Teams", n:req}])
      .concat(list.map(t => ({v:"roster", team:t.id, l:t.name, sub:true})))};
    return [{v:"dash", l:"Home"}, club, {g:"training", l:"Training", items:[{v:"sessions", l:"Team Drills"}, {v:"tactics", l:"Tactics"}, {v:"drills", l:"Home Drills"}]}, recruit].concat(NO_PRICES ? [] : [{v:"plans", l:"Pricing"}]);
  }
  /* families: Recruiting is one page, with a "what are you looking for" filter on it */
  return [{v:"dash", l:"Home"}, {v:"home", l:"My player"}, {g:"training", l:"Training", items:[{v:"training", l:"Team Training"}, {v:"tactics", l:"Tactics"}, {v:"drills", l:"Home Drills"}]}, {v:"recruit", l:"Recruiting", n:newInterest().length + appNews()}].concat(NO_PRICES ? [] : [{v:"plans", l:"Pricing"}]);
}
function navCurrent(it){
  if(S.publicPage) return false;
  if(it.team) return (S.view === "roster" || S.view === "player") && (S.teamFilter || "all") === it.team;
  if(it.sec) return S.view === "recruit" && curSec() === it.sec;
  return S.view === it.v;
}
const navBadge = (n, label) => n ? `<span class="badge" aria-label="${n} ${label || "new"}">${n > 99 ? "99+" : n}</span>` : "";
function navBtn(it){
  return `<button data-act="go" data-view="${it.v}"${it.sub ? ` class="dd-sub" translate="no"` : ""}${it.team ? ` data-team="${esc(it.team)}"` : ""}${it.sec ? ` data-sec="${it.sec}"` : ""} ${navCurrent(it) ? 'aria-current="page"' : ""}>${esc(it.l)}${navBadge(it.n)}</button>`;
}
function navGroup(gr){
  const open = S.navOpen === gr.g, cur = gr.items.some(navCurrent);
  return `<div class="nav-dd${open ? " open" : ""}">
    <button type="button" class="nav-dd-btn${cur ? " cur" : ""}" data-act="navDd" data-g="${gr.g}" aria-expanded="${open}" aria-controls="dd-${gr.g}"${gr.brand ? ` title="${esc(gr.l)}"` : ""}>${gr.brand ? `<span class="dd-club" translate="no">${esc(gr.l)}</span>` : esc(gr.l)}${open ? "" : navBadge(gr.n)}<span class="dd-chev" aria-hidden="true"></span></button>
    <div class="nav-dd-menu" id="dd-${gr.g}" ${open ? "" : "hidden"}>${gr.items.map(navBtn).join("")}</div>
  </div>`;
}
/* the sub-menu bar: the items of the menu group you're in, one click away */
function subnavHtml(){
  if(!S.me || S.publicPage || S.publicSlug || isScout() || (isStaff() && (!S.club || clubWaiting()))) return "";
  const gr = navItems().find(it => it.g && it.items.some(navCurrent));
  if(!gr) return "";
  return `<nav class="subnav" aria-label="${esc(gr.l)}"><div class="subnav-in"><span class="subnav-l"${gr.brand ? ' translate="no"' : ""}>${esc(gr.l)}</span>${gr.items.map(navBtn).join("")}</div></nav>`;
}
function topbar(){
  let tabs = "";
  if(S.me && !S.needTerms && (S.club || !isStaff())){
    const items = navItems();
    const menuN = items.reduce((n, it) => n + (it.n || 0), 0);
    tabs = `<div class="top-icons">${calHtml()}${mailHtml()}${bellHtml()}${gearHtml()}</div><button type="button" class="menu-btn app-menu-btn" data-act="menu" aria-expanded="${!!S.menuOpen}" aria-controls="app-nav">${S.menuOpen ? "Close" : "Menu"}${!S.menuOpen && menuN ? `<span class="badge">${menuN>99?"99+":menuN}</span>` : ""}</button>
    <nav id="app-nav" class="tabs app-tabs${S.menuOpen ? " open" : ""}${S.navQuiet ? " dd-quiet" : ""}" aria-label="Main">${items.map(it => it.g ? navGroup(it) : navBtn(it)).join("")}<a href="/contact" class="signout-link" ${S.publicPage==="contact"?'aria-current="page"':""}>Contact</a>${langToggle("nav-lang")}<button class="signout-link" data-act="signOut">Sign out</button></nav>`;
  }
  return `<header class="top"><div class="top-in">
    <a href="#" class="brand" data-act="home" aria-label="${APP_NAME} home">${logoHtml()}</a>

    ${!S.uid && !S.noConfig ? (S.prelaunch ? preNav() : publicNav()) : (tabs || (S.uid ? `<nav class="tabs"><a href="/contact" class="signout-link">Contact</a>${langToggle("nav-lang")}<button class="signout-link" data-act="signOut">Sign out</button></nav>` : ""))}
  </div></header>${subnavHtml()}`;
}
function render(){
  applyClubColors(S.colorPreview || themeClub());
  if(S.me && !S.loading) setTimeout(checkNotices, 0);
  if(S.invite && S.me && !S.loading && !S.inviteBusy) setTimeout(applyInvite, 0);
  const app = document.getElementById("app");
  let body;
  if(S.loading) body = `<div class="card"><p>Loading your club…</p>${S.notice?`<p class="muted small" style="margin-top:8px">${esc(S.notice)}</p>`:""}</div>`;
  else if(S.noConfig) body = setupView();
  else if(prelaunchGate()) body = comingSoonView();
  else if(S.publicSlug) body = publicView();
  else if(S.publicPage && !(S.uid && S.loading)) body = publicPage();
  else if(S.recovery && S.uid) body = newPasswordView();
  else if(S.uid && S.needTerms) body = termsGateView();
  else if(!S.uid) body = authView();
  else if(S.me === null && S.owner) body = staffHome();
  else if(S.me === null) body = onboarding();
  else if(S.me && isScout()) body = scoutBody();
  else if(S.me && isStaff() && !S.club) body = S.clubLoaded ? clubMissing() : `<div class="card"><p>Loading your club…</p></div>`;
  else if(S.me && isStaff() && clubWaiting()) body = clubPending();
  else body = viewBody();
  const banners = (S.notice && !S.loading ? `<div class="banner">${esc(S.notice)}</div>` : "");
  const strip = S.loading || S.publicPage || !S.me ? "" : billBanner() + pushBanner();
  const ci = document.getElementById("chat-input");
  const keep = ci ? {v:ci.value, f:document.activeElement===ci, s:ci.selectionStart, e:ci.selectionEnd, ann:(document.getElementById("chat-ann")||{}).checked} : null;
  const th = document.getElementById("thread");
  const atBottom = !th || (th.scrollHeight - th.scrollTop - th.clientHeight < 60);
  const prevScroll = th ? th.scrollTop : 0, prevTeam = S._renderedChatTeam;
  const pi = document.getElementById("pm-input"), pt = document.getElementById("pm-thread");
  const pkeep = pi ? {v:pi.value, f:document.activeElement===pi, s:pi.selectionStart, e:pi.selectionEnd, key:pt ? pt.dataset.key : ""} : null;
  const pAtBottom = !pt || (pt.scrollHeight - pt.scrollTop - pt.clientHeight < 60), pPrevScroll = pt ? pt.scrollTop : 0, pPrevKey = pt ? pt.dataset.key : null;
  /* the header (and its sub-menu) stays as it is when nothing in it changed: rebuilding a pinned header while
     the page scrolls makes it jump and flicker, above all in the iPhone app */
  const skip = `<a class="skip" href="#main-content" data-act="skipMain">Skip to content</a>`, top = topbar();
  const rest = (strip ? `<div class="bill-strip">${strip}</div>` : "") + `<main id="main-content" tabindex="-1">${banners}${body}</main>` + (!S.uid && S.prelaunch ? preFooter() : !S.uid || S.publicPage ? siteFooter() : S.me ? appFooter() : "");
  const hdr = app._top === top ? [...app.children].find(n => n.matches("header.top")) : null;
  if(hdr){
    const keep = [hdr]; let nx = hdr.nextElementSibling;
    for(let i = 1; i < (app._topCount || 1) && nx; i++){ keep.push(nx); nx = nx.nextElementSibling; }
    [...app.childNodes].forEach(n => { if(!keep.includes(n)) n.remove(); });
    hdr.insertAdjacentHTML("beforebegin", skip); keep[keep.length - 1].insertAdjacentHTML("afterend", rest);
  } else {
    app.innerHTML = skip + top + rest;
    const t = document.createElement("template"); t.innerHTML = top; app._topCount = t.content.children.length;
  }
  app._top = top;
  setTitle();
  introMount(app);
  const ci2 = document.getElementById("chat-input");
  if(ci2 && keep && prevTeam === S.chatTeam){ ci2.value = keep.v; const a = document.getElementById("chat-ann"); if(a) a.checked = !!keep.ann; if(keep.f){ ci2.focus(); try{ ci2.setSelectionRange(keep.s, keep.e); }catch(_){} } }
  const th2 = document.getElementById("thread");
  if(th2){ th2.scrollTop = (atBottom || prevTeam !== S.chatTeam) ? th2.scrollHeight : prevScroll; }
  const onTeamChat = S.view === "messages" && S.msgKind === "team";
  S._renderedChatTeam = onTeamChat ? S.chatTeam : null;
  if(onTeamChat) markRead();
  const pt2 = document.getElementById("pm-thread"), pi2 = document.getElementById("pm-input");
  if(pi2 && pkeep && pt2 && pkeep.key === pt2.dataset.key){ pi2.value = pkeep.v; if(pkeep.f){ pi2.focus(); try{ pi2.setSelectionRange(pkeep.s, pkeep.e); }catch(_){} } }
  if(pt2){ pt2.scrollTop = (pAtBottom || pPrevKey !== pt2.dataset.key) ? pt2.scrollHeight : pPrevScroll; }
  if(S.view === "messages" && S.msgKind === "pm") markPmRead();
  syncPath();
  if(S.view === "network" && S.netWith) netMarkRead(S.netWith);
  if(S.view === "recruit" && !isStaff() && appNews()) lsSet("apps-seen", Date.now());
  fitSoon();
}

/* Same-size boxes: boxes that sit side by side in a grid all get the same height, and any long
   paragraph inside one is cut to a few lines with a "Show more" button in the box itself.
   Runs after every page is drawn, and again when sections open, the window resizes or the
   language changes the text. Boxes with form fields (Account settings) keep their own height. */
const FIT_GRIDS = ".grid2,.grid3,.dgrid,.vgrid,.scout-grid,.aud-grid,.home-grid,.hl-grid,.prog-list,.pair-grid,.iv-hl-grid";
const FIT_LINES = 3;
const MORE_OPEN = new Set();
let fitQueued = false;
function fitSoon(){ if(fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; try{ fitBoxes(); }catch(_){} }); }
const fitBoxy = k => { if(!k.offsetParent || k.getBoundingClientRect().height < 30) return false;
  const s = getComputedStyle(k);
  return (s.borderTopWidth !== "0px" || s.boxShadow !== "none" || s.backgroundColor !== "rgba(0, 0, 0, 0)") && k.innerText.trim().length > 20; };
const fitKey = (box, i) => ((box.querySelector("h1,h2,h3,h4,b,strong") || box).textContent || "").trim().slice(0, 80) + "#" + i;
function fitBoxes(){
  document.querySelectorAll(`#app main :is(${FIT_GRIDS}), #modal :is(${FIT_GRIDS})`).forEach(g => {
    if(!g.offsetParent || getComputedStyle(g).display !== "grid") return;
    const boxes = [...g.children].filter(fitBoxy);
    if(boxes.length < 2) return;
    const cols = getComputedStyle(g).gridTemplateColumns.split(" ").filter(Boolean).length;
    const forms = boxes.some(b => b.querySelector("input:not([type=checkbox]):not([type=radio]):not([type=hidden]),select,textarea"));
    g.classList.toggle("eq-grid", cols > 1 && !forms);
    boxes.forEach((box, i) => {
      if(box.dataset.fit) return;
      box.dataset.fit = "1";
      const texts = [...box.querySelectorAll("p,div,blockquote")].filter(el => {
        if(el.closest(".more-btn,details:not([open]),[aria-hidden=true]") || el.querySelector("p,div,ul,ol,table,button,input,select,textarea,details,svg,img,canvas")) return false;
        if(!el.offsetParent) return false;
        const cs = getComputedStyle(el);
        /* text the page already cuts short (two or three lines) only needs the button */
        if(cs.webkitLineClamp && cs.webkitLineClamp !== "none"){ if(el.scrollHeight > el.clientHeight + 2){ el.dataset.ownClamp = "1"; return true; } return false; }
        if(cs.display !== "block") return false;
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.45;
        const r = document.createRange(); r.selectNodeContents(el);   /* the text itself, not the box's min-height */
        return r.getBoundingClientRect().height > lh * (FIT_LINES + .6);
      });
      if(!texts.length) return;
      texts.forEach(el => el.classList.add(el.dataset.ownClamp ? "clampx" : "clampt"));
      const key = fitKey(box, i), open = MORE_OPEN.has(key);
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "more-btn"; btn.dataset.key = key;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "Show less" : "Show more";
      texts[texts.length - 1].insertAdjacentElement("afterend", btn);
      box.classList.add("has-more");
      if(open) fitOpen(box, true);
    });
  });
}
/* while a box is open its row grows and the other rows keep the shared height */
function fitOpen(box, open){
  const g = box.parentElement;
  if(open && g && g.classList.contains("eq-grid") && !g.style.gridAutoRows) g.style.gridAutoRows = `minmax(${Math.round(box.getBoundingClientRect().height)}px, auto)`;
  box.classList.toggle("box-open", open);
  if(!open && g && !g.querySelector(":scope > .box-open")) g.style.gridAutoRows = "";
}
function fitReset(){
  document.querySelectorAll("[data-fit]").forEach(b => { delete b.dataset.fit; b.classList.remove("has-more", "box-open"); });
  document.querySelectorAll(".more-btn").forEach(b => b.remove());
  document.querySelectorAll(".clampt,.clampx").forEach(e => { e.classList.remove("clampt", "clampx"); delete e.dataset.ownClamp; });
  document.querySelectorAll(".eq-grid").forEach(g => { g.style.gridAutoRows = ""; });
  fitBoxes();
}
document.addEventListener("click", ev => {
  const b = ev.target.closest(".more-btn");
  if(!b){ setTimeout(fitSoon, 60); return; }
  ev.preventDefault();
  const box = b.closest(".has-more");
  if(!box) return;
  const open = !box.classList.contains("box-open");
  fitOpen(box, open);
  if(open) MORE_OPEN.add(b.dataset.key); else MORE_OPEN.delete(b.dataset.key);
  b.setAttribute("aria-expanded", open ? "true" : "false");
  b.textContent = open ? "Show less" : "Show more";
});
document.addEventListener("toggle", () => fitSoon(), true);
/* pages that finish laying out after they're drawn (fonts, the intro, pictures) */
if(window.ResizeObserver) new ResizeObserver(() => fitSoon()).observe(document.body);
document.addEventListener("input", () => setTimeout(fitSoon, 60));
let fitW = window.innerWidth, fitT = 0;
window.addEventListener("resize", () => { if(window.innerWidth === fitW) return; fitW = window.innerWidth; clearTimeout(fitT); fitT = setTimeout(fitReset, 150); });

function viewBody(){
  if(isStaff()){
    switch(S.view){
      case "player": return playerView();
      case "drills": return drillsView();
      case "sessions": return sessionsView();
      case "tactics": return tacticsView();
      case "plans": return NO_PRICES ? dashView() : plansView();
      case "club": return isAdmin() ? clubView() : coachHome();
      case "recruit": return staffRecruit();
      case "opps": return oppsView();
      case "network": return networkView();
      case "chat": case "messages": return inboxView();
      case "calendar": return calendarView();
      case "dash": return dashView();
      case "settings": return settingsView();
      default: return rosterView();
    }
  }
  switch(S.view){
    case "drills": return drillsView();
    case "tactics": return tacticsView();
    case "plans": return NO_PRICES ? familyHome() : famPlansView();
    case "settings": return settingsView();
    case "recruit": return recruitView();
    case "opps": return oppsView();
    case "chat": case "messages": return inboxView();
    case "calendar": return calendarView();
    case "training": return trainingView();
    case "dash": return dashView();
    default: return familyHome();
  }
}

function noAccess(){
  return `<div class="card stack" style="max-width:640px">
    <h1>Sign in to use ${APP_NAME}</h1>
    <p>This app saves reviews and drills for your club, so it needs you signed in. Open it from the link you were sent while signed in to Claude.</p>
    <p class="muted small">If you are signed in and still see this, ask the person who shared it to give you Contributor access.</p>
  </div>`;
}

/* new clubs wait for NextPass staff (update 027); clubs from before then have no status or "approved" */
const clubWaiting = () => !!(S.club && S.club.status && S.club.status !== "approved");
function clubPending(){
  const c = S.club, dec = c.status === "declined", first = ((S.me && S.me.name) || "").split(" ")[0];
  return `<div class="card stack" style="max-width:640px">
    <span class="pill ${dec ? "bad" : "warn"}" style="align-self:flex-start">${dec ? "Not approved" : "Waiting for approval"}</span>
    <h1>${dec ? `<span translate="no">${esc(c.name)}</span> wasn't approved` : `Thanks${first ? ", " + esc(first) : ""}. We're checking your club`}</h1>
    <p>${dec ? `${APP_NAME} staff couldn't confirm this club. If you think that's a mistake, contact us and we'll take another look.`
      : `${APP_NAME} staff check every new club before it opens, because families and players' profiles are shared with club coaches. We'll look at <b translate="no">${esc(c.name)}</b> and may email you if we have questions.`}</p>
    <p class="small muted">${dec ? "You can also leave this club and set up your account again." : `Until then you can't add teams or players, search for players or list opportunities. Coaches who join with your club code wait with you. This page updates by itself once you're approved.`}</p>
    ${dec ? "" : `<p class="small">Your club code: <b translate="no">${esc(c.code || "")}</b></p>`}
    <div class="row"><a class="btn" href="/contact">Contact us</a>${dec ? `<button class="btn ghost" data-act="leave">Set up again</button>` : `<button class="btn ghost" data-act="clubRecheck">Check again</button>`}</div>
  </div>`;
}
function clubMissing(){
  return `<div class="card stack" style="max-width:640px">
    <h2>Your club can't be found</h2>
    <p>It may have been removed. You can leave it and set up your account again.</p>
    <div><button class="btn" data-act="leave">Set up again</button></div>
  </div>`;
}

/* a NextPass staff login that has no club or family account of its own */
function staffHome(){
  return `<div class="row between"><div class="stack" style="gap:4px"><h1>${APP_NAME} staff</h1><p class="muted small">Approve new clubs, college coaches and pro scouts.</p></div></div>
  <div class="grid2">${scoutApprovals()}${waitlistCard()}${newsletterCard()}</div>`;
}
function onboarding(){
  const portal = S.portal;
  if(!portal) return `<div class="stack" style="gap:6px"><h1>Welcome to ${APP_NAME}</h1><p class="muted">You're signed in. Which best describes you?</p></div>${portalCards("setPortal")}`;
  if(portal === "pro") return `<section class="hero">
    <div class="stack">
      <span class="pill plain" style="align-self:flex-start">Pro scout</span>
      <h1>Tell us who you scout for</h1>
      <p style="max-width:52ch">${APP_NAME} approves every pro scout by hand before they can see any players. Tell us where you work and we'll check it. Pro recruiting on ${APP_NAME} is free.</p>
      <button type="button" class="btn ghost sm" data-act="setPortal" data-id="" style="align-self:flex-start">I'm not a pro scout</button>
    </div>
    <div class="stack"><form class="card stack auth-coach" data-form="proStart"><h2>Your details</h2>${proFields({})}
      <p class="small muted">You're signed in as <b>${esc(S.email || "")}</b>. A club or agency email address makes approval quicker.</p>
      <div><button class="btn primary" type="submit">Ask for access</button></div></form></div>
  </section>`;
  if(portal === "college"){
    const edu = /\.edu$/i.test(S.email || "");
    return `<section class="hero">
    <div class="stack">
      <span class="pill plain" style="align-self:flex-start">College coach</span>
      <h1>Set up your program</h1>
      <p style="max-width:52ch">Tell families who you are. They'll see this with every message you send. College recruiting on ${APP_NAME} is free; our staff approve every college coach before they can search for players.</p>
      <button type="button" class="btn ghost sm" data-act="setPortal" data-id="" style="align-self:flex-start">I'm not a college coach</button>
    </div>
    <div class="stack">${edu ? `<form class="card stack auth-coach" data-form="collegeStart"><h2>Your program</h2>${collegeFields()}<div><button class="btn primary" type="submit">Ask for access</button></div></form>`
      : `<div class="card stack"><h2>Use your school email</h2><p>College coach accounts need an email address ending in <b>.edu</b>. You're signed in as <b>${esc(S.email || "")}</b>.</p><p class="small muted">Sign out and create a new account with your school email.</p><div><button class="btn primary" data-act="signOut">Sign out</button></div></div>`}</div>
  </section>`;
  }
  const switcher = `<button type="button" class="btn ghost sm" data-act="setPortal" data-id="${portal==="coach"?"family":"coach"}">${portal==="coach"?"I'm actually a parent or player":"I'm actually a coach"}</button>`;
  if(portal === "family") return `<section class="hero">
    <div class="stack">
      <span class="pill good" style="align-self:flex-start">Parent / Player</span>
      <h1>Set up your player</h1>
      <p style="max-width:52ch">Create your player's profile and find your club. Pick your team and the coach gets a request to add you. Once they approve, you'll see their reviews, home drills and team chat.</p>
      <p class="small muted">The profile belongs to your family. It stays with you if you change teams or clubs. Have more than one child? Add the others later in Account settings (the gear at the top).</p>
    </div>
    <div class="stack">
      <form class="card stack auth-family" data-form="familyStart">
        <h2>About you and your player</h2>
        <label class="f" for="jf-name">Your name<input type="text" id="jf-name" name="name" required maxlength="60" autocomplete="name" placeholder="e.g. Sarah Brandt (Leo's mom)"></label>
        ${playerSetupFields("jf")}
        <div><button class="btn primary" type="submit">Create profile</button></div>
      </form>
      <div>${switcher}</div>
    </div>
  </section>`;
  return `<section class="hero">
    <div class="stack">
      <span class="pill warn" style="align-self:flex-start">Coach</span>
      <h1>Set up your coaching account</h1>
      <p style="max-width:52ch">Starting fresh? Create your club and you become its admin. ${APP_NAME} staff check every new club before it opens. Joining an existing club? Ask your club admin for the 6-letter club code.</p>
    </div>
    <div class="stack">
      ${S.invite && S.invite.kind === "coach" ? inviteBanner() + joinCoachForm() : ""}
      <form class="card stack" data-form="createClub">
        <h2>Start a club</h2>
        <p class="small muted">For club directors setting up ${APP_NAME} for the first time. We check every new club before families can join.</p>
        <label class="f" for="cc-name">Your name<input type="text" id="cc-name" name="name" required maxlength="60" autocomplete="name"></label>
        <label class="f" for="cc-club">Club or team name<input type="text" id="cc-club" name="club" required maxlength="80"></label>
        <fieldset class="f cc-coach"><legend>Will you also coach a team?</legend>
          <label class="check" for="cc-coach-y"><input type="radio" id="cc-coach-y" name="coaches" value="yes" checked> Yes, I coach a team</label>
          <label class="check" for="cc-coach-n"><input type="radio" id="cc-coach-n" name="coaches" value="no"> No, I run the club (director or admin)</label>
          <span class="small muted">You can change this later in Settings.</span></fieldset>
        <div><button class="btn primary" type="submit">Create club</button></div>
      </form>
      ${S.invite && S.invite.kind === "coach" ? "" : joinCoachForm()}
      <div>${switcher}</div>
    </div>
  </section>`;
}

function joinCoachForm(){
  const code = S.invite && S.invite.kind === "coach" ? S.invite.code : "";
  return `<form class="card stack" data-form="joinCoach">
        <h2>Join your club</h2>
        <label class="f" for="jc-name">Your name<input type="text" id="jc-name" name="name" required maxlength="60" autocomplete="name"></label>
        <label class="f" for="jc-code">Club code<input type="text" id="jc-code" name="code" required maxlength="12" placeholder="6-letter code" autocapitalize="characters" value="${esc(code)}"></label>
        <div><button class="btn primary" type="submit">Join club</button></div>
      </form>`;
}
const coachIcon = `<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="9" width="30" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M11 25 l5-6 4 3 7-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27" cy="14" r="2" fill="currentColor"/></svg>`;
const familyIcon = `<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="14" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="27" cy="16" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M5 33c0-6 4-10 9-10s9 4 9 10M21 33c0-4 2.6-7 6-7s6 3 6 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
function portalCards(act){
  return `<div class="portals">
    <button type="button" class="portal coach" data-act="${act}" data-id="coach">
      <span class="picon">${coachIcon}</span>
      <span class="ptitle">Coach</span>
      <span class="pdesc">Review players, assign home drills, write references and run your team chats.</span>
      <span class="pgo">Continue as a coach →</span>
    </button>
    <button type="button" class="portal family" data-act="${act}" data-id="family">
      <span class="picon">${familyIcon}</span>
      <span class="ptitle">Parent / Player</span>
      <span class="pdesc">See your coach's feedback, do your home drills, build your player profile and chat with the team.</span>
      <span class="pgo">Continue as a parent or player →</span>
    </button>
  </div>
  <p class="college-link">College coach? <button type="button" class="linkbtn" data-act="${act}" data-id="college">Find players aged ${RECRUIT_AGE}+, free →</button>
    <span class="sep" aria-hidden="true"> · </span>Pro scout? <button type="button" class="linkbtn" data-act="${act}" data-id="pro">Ask for a scout account →</button></p>`;
}

/* roster */
/* invite box: club code, then links ready to copy and paste */
function inviteCard(team){
  if(!isStaff() || !S.club) return "";
  const teams = S.teams.slice().sort((a,b) => String(a.name).localeCompare(String(b.name)));
  const ft = team || teams.find(t => t.id === S.invTeam) || teams[0];
  const linkRow = (id, label, url, extra) => `<div class="invite-row"><label class="f" for="${id}">${label}${extra || ""}<input type="text" readonly id="${id}" value="${esc(url)}" data-select-all aria-describedby="${id}-h"></label><button type="button" class="btn sm primary" data-act="copyField" data-for="${id}" data-label="${esc(label)}">Copy link</button></div>`;
  return `<section class="card invite-box" aria-labelledby="inv-h">
    <div class="row between"><h2 id="inv-h" class="h3" style="margin:0">Invite people</h2>
      ${isAdmin() ? `<div class="invite-code small">Club code <b class="code">${esc(S.club.code)}</b><button type="button" class="btn ghost sm" data-act="copy" data-text="${esc(S.club.code)}">Copy code</button></div>` : ""}</div>
    ${(() => {
      /* coaches: a link for one team (its coaches and the admin can share it; up to 3 coaches a team), or the club-wide link for the admin */
      if(team && (isAdmin() || myCoachTeamIds().includes(team.id))){
        const nc = coachesOfTeam(team.id).length;
        return nc >= COACH_MAX ? `<p class="small muted">${esc(team.name)} has ${COACH_MAX} coaches, the most a team can have.</p>`
          : `${linkRow("inv-coach", `Coach invite link for ${esc(team.name)}`, coachInviteUrl(team))}
    <p class="small muted" id="inv-coach-h" style="margin:-6px 0 0">Coaches who open it join ${esc(S.club.name)} and become a coach of ${esc(team.name)} (${nc} of ${COACH_MAX} coaches now).</p>`;
      }
      return isAdmin() ? `${linkRow("inv-coach", "Coach invite link", coachInviteUrl())}
    <p class="small muted" id="inv-coach-h" style="margin:-6px 0 0">Coaches who open it sign up with the club code already filled in. Open a team first to get a link that also adds them to that team.</p>`
        : `<p class="small muted">To add a coach, open one of your teams and share its coach invite link, or ask your club admin.</p>`;
    })()}
    ${ft ? `${linkRow("inv-fam", team ? `Family invite link for ${esc(team.name)}` : "Family invite link", teamInviteUrl(ft), !team && teams.length > 1 ? `<select class="inv-team" aria-label="Team for the family invite link" data-change="invTeam">${teams.map(t => `<option value="${esc(t.id)}" ${t.id === ft.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>` : !team ? ` (${esc(ft.name)})` : "")}
    <p class="small muted" id="inv-fam-h" style="margin:-6px 0 0">Families who open it sign up with ${esc(ft.name)} already picked. You approve each request here.</p>`
      : `<p class="small muted">Add a team to get a family invite link.</p>`}
  </section>`;
}
/* Getting started for coaches: set up the club, then try the main features. It goes away once everything is done; the coach can hide it */
function setupFamBtn(){
  const t = S.teams.find(x => x.id === S.teamFilter) || S.teams.slice().sort((a,b) => String(a.name).localeCompare(String(b.name)))[0];
  return t ? `<button class="btn sm" data-act="copy" data-text="${esc(teamInviteUrl(t))}" data-label="Family invite link for ${esc(t.name)}">Copy link for ${esc(t.name)}</button>` : `<span class="small muted">Add a team first</span>`;
}
function setupHidden(){ try { return !!S.club && localStorage.getItem("np-setup-hidden-" + S.club.id) === "1"; } catch(_){ return false; } }
function setupCard(full){
  if(!isStaff() || !S.club) return "";
  const hidden = !full && setupHidden();
  if(isDirector()) return directorSetup(full);
  const steps = [
    [S.teams.length > 0, "Add your teams", "One for each team, training group or camp.", `<button class="btn sm" data-act="modal" data-m="team">Add a team</button>`],
    [S.players.length > 0, "Get families to join", `Send each team's family invite link. Families sign up with the team already picked, and you approve them here.`, setupFamBtn()],
    [S.reviews.length > 0, "Write your first review", "Open a player, choose a level for each skill and add a short note.", ""],
    [S.assignments.length > 0, "Assign a home drill", "Pick from the drill library, or use the drills suggested after a review.", `<button class="btn sm" data-act="go" data-view="drills">Open the drill library</button>`]];
  /* second part: try the main features. These count what this coach did themself, so a coach who joins an existing club still gets their own tour. */
  const mine = (list, k = "createdBy") => (list || []).some(x => x[k] === S.uid);
  const t0 = S.teams.slice().sort((a,b) => String(a.name).localeCompare(String(b.name)))[0];
  const tour = [
    [mine(S.sessions), "Plan a team training session", "Pick drills for warm-up, main part and game, then save it to the calendar so your team sees it.", `<button class="btn sm" data-act="calPlan">Plan a session</button>`],
    [(S.tactics || []).some(x => x.createdBy === S.uid && x.shared === true), "Draw a tactic and share it", "Set up your formation on the tactics board, save it and share it with a team.", `<button class="btn sm" data-act="go" data-view="tactics">Open Tactics</button>`],
    [mine(S.messages, "authorId"), "Message your team", "Send a note to a team's players and parents, like a reminder about the next game.", `<button class="btn sm" data-act="openInbox">Open messages</button>`],
    [mine(S.highlights), "Post team highlights", "Add match photos, a goal clip or a team document for players and parents.", t0 ? `<button class="btn sm" data-act="modal" data-m="hlAdd" data-team="${esc(t0.id)}">Add highlights</button>` : `<span class="small muted">Add a team first</span>`],
    [mine(S.drills), "Add your own drill", "Put a drill you like in your club's library, so you can send it to players as home practice.", `<button class="btn sm" data-act="modal" data-m="drill">Add a club drill</button>`],
    [tourSeen("recruit"), "Look around Recruiting", "See how players' recruitment profiles reach college and pro scouts, and find opportunities.", `<button class="btn sm" data-act="go" data-view="recruit">Open Recruiting</button>`]];
  const all = steps.concat(tour), done = all.filter(x => x[0]).length;
  if(done === all.length) return "";
  const bar = `<div class="setup-bar" role="progressbar" aria-label="Getting started" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${done}"><i style="width:${done / all.length * 100}%"></i></div>`;
  if(hidden) return `<section class="card setup-card setup-mini" aria-labelledby="setup-h">
    <div class="row between"><div class="stack" style="gap:6px;flex:1;min-width:180px"><h2 id="setup-h" class="h3">Getting started <span class="small muted">· ${done} of ${all.length} done</span></h2>${bar}</div>
      <button type="button" class="btn sm" data-act="showSetup" aria-expanded="false">Show steps</button></div></section>`;
  const li = start => ([ok, t, x, btn], i) => `<li class="${ok ? "done" : ""}"><span class="tick" aria-hidden="true">${ok ? "✓" : start + i + 1}</span>
      <span class="what"><b>${t}</b><span class="sr-only">${ok ? " (done)" : " (to do)"}</span><br><span class="small muted">${x}</span></span>${ok ? "" : btn}</li>`;
  const sDone = steps.filter(x => x[0]).length, tDone = tour.filter(x => x[0]).length;
  return `<section class="card stack setup-card" aria-labelledby="setup-h">
    <div class="row between"><div class="stack" style="gap:2px"><h2 id="setup-h">Getting started</h2><p class="small muted">${done} of ${all.length} done</p></div>
      <button type="button" class="btn ghost sm" data-act="hideSetup" aria-expanded="true">Hide steps</button></div>
    ${bar}
    <h3 class="setup-sub" id="setup-h1">Set up your club <span class="small muted">${sDone} of ${steps.length}</span></h3>
    <ol class="setup-list" aria-labelledby="setup-h1">${steps.map(li(0)).join("")}</ol>
    <h3 class="setup-sub" id="setup-h2">Try the main features <span class="small muted">${tDone} of ${tour.length}</span></h3>
    <ol class="setup-list" start="${steps.length + 1}" aria-labelledby="setup-h2">${tour.map(li(steps.length)).join("")}</ol>
  </section>`;
}
/* pages a coach has looked at, for the Getting started steps */
function tourSeen(k){ try { return localStorage.getItem("np-tour-" + S.uid + "-" + k) === "1"; } catch(_){ return false; } }
function tourMark(k){ if(!S.uid || !isStaff()) return; try { localStorage.setItem("np-tour-" + S.uid + "-" + k, "1"); } catch(_){} }
function rosterView(){
  if(S.teamFilter !== "all" && !S.teams.some(t => t.id === S.teamFilter)) S.teamFilter = "all";
  const team = S.teams.find(t => t.id === S.teamFilter);
  const players = S.players.filter(p => S.teamFilter === "all" || p.teamId === S.teamFilter).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  const due = S.players.filter(p => reviewStatus(p.id).cls !== "good").length;
  let done = 0, target = 0;
  S.assignments.filter(a => a.active !== false).forEach(a => { done += Math.min(doneThisWeek(a), a.perWeek||3); target += (a.perWeek||3); });
  const rows = players.map(p => {
    const rs = reviewsFor(p.id), last = rs[rs.length-1], prev = rs[rs.length-2];
    const o = overall(last), po = overall(prev), st = reviewStatus(p.id);
    const as = assignmentsFor(p.id);
    const wk = as.reduce((s,a)=>s+Math.min(doneThisWeek(a),a.perWeek||3),0), wt = as.reduce((s,a)=>s+(a.perWeek||3),0);
    const d = (o!=null && po!=null) ? o - po : null;
    return `<tr data-act="open" data-id="${esc(p.id)}" tabindex="0">
      <td><div class="pname">${esc(p.name)}</div><div class="small muted">${esc(posText(p))}</div></td>
      <td>${bestFitHtml(p.id)}</td>
      <td>${esc(teamName(p.teamId))}</td>
      <td>${lvlHtml(o, "score-word")} ${d!=null?deltaHtml(d):""}</td>
      <td>${last ? relDays(last.date) : '<span class="muted">Never</span>'}</td>
      <td class="num">${wt ? `${wk} of ${wt}` : '<span class="muted">None set</span>'}</td>
      <td><span class="pill ${st.cls}">${st.txt}</span></td>
    </tr>`;
  }).join("");
  const rtab = S.rosterTab === "invite" || (team && S.rosterTab === "hl") ? S.rosterTab : "players";
  const tiles = `<div class="grid3 tiles-row">
    <div class="card tile"><div class="big num">${S.players.length}</div><div class="lbl">Players in ${esc(S.club.name)}</div></div>
    <div class="card tile"><div class="big num" style="color:${due?"var(--warn)":"var(--good)"}">${due}</div><div class="lbl">Need a review (none in 30 days)</div></div>
    <div class="card tile"><div class="big num">${target?Math.round(done/target*100)+"%":"–"}</div><div class="lbl">Home drills done this week${target?` (${done} of ${target})`:""}</div></div>
  </div>`;
  const table = `<div class="card stack">
    ${players.length ? `<div class="tbl-wrap"><table>
      <thead><tr><th>Player</th><th>Recommended positions</th><th>Team</th><th>Overall</th><th>Last review</th><th>Home drills this week</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`
      : team ? `<p class="muted">No players on ${esc(team.name)} yet.</p>` : `<div class="locked"><h2 class="h3">No players yet</h2><p class="muted">${S.teams.length ? `Families find ${esc(S.club.name)} by name in ${APP_NAME} and ask to join a team. Their requests show up here for you to approve.` : `Add your teams first. Families then find ${esc(S.club.name)} by name and ask to join one.`}</p>${S.teams.length ? "" : `<button class="btn primary" data-act="modal" data-m="team">Add team</button>`}</div>`}
  </div>`;
  /* tabs: Players · Invite people · Team highlights (one team picked). Join requests stay above the tabs so they're never missed. */
  return `
  <div class="row between">
    <div class="stack" style="gap:4px"><h1>${team ? esc(team.name) : "All teams"}</h1>${team ? `<p class="muted small">${players.length} of ${TEAM_MAX} players · ${coachesOfTeam(team.id).length} of ${COACH_MAX} coaches${team.ageGroup ? " · " + esc(team.ageGroup) : ""}</p>${teamPayPill(team) ? `<p class="small">${teamPayPill(team)}</p>` : ""}` : ""}</div>
    <div class="row">${team ? payBtn(team, " primary") : ""}${team && isStaff() ? (() => { const mine = coachesOfTeam(team.id).some(m => m.id === S.uid); return `<button class="btn" data-act="selfCoach" data-id="${esc(team.id)}" data-on="${mine ? "0" : "1"}">${mine ? "Leave team" : "I coach this team"}</button>`; })() : ""}<button class="btn" data-act="modal" data-m="team">Add team</button></div>
  </div>
  ${tabRow("Team sections", "rosterTab", rtab, [["players", `Players (${players.length})`], ["invite", "Invite people"], team ? ["hl", "Team highlights"] : null])}
  ${requestsCard()}
  ${rtab === "invite" ? inviteCard(team) : rtab === "hl" ? hlGallery(team.id, {limit:12}) : tiles + table}`;
}

function deltaHtml(d){
  if(Math.abs(d) < 0.05) return "";
  return d > 0 ? `<span class="delta up" title="Improved since the last review">▲ Improved</span>` : `<span class="delta down" title="Dipped since the last review">▼ Dipped</span>`;
}

function ratingsHtml(last, prev, p){
  if(!last) return `<p class="muted">No review yet.</p>`;
  const form = reviewForm(last);
  let html = `<div class="row" style="gap:6px"><span class="pill ${form==="gk"?"warn":"plain"}">${formLabel(form)}</span>${baselinePill(last, p)}</div>`, g = "";
  for(const s of skillsFor(form)){
    if(s.group !== g){ g = s.group; html += `<div class="rgroup">${g}</div>`; }
    const v = Number(last.ratings[s.k]) || 0, pvRaw = prev && prev.ratings ? Number(prev.ratings[s.k]) : NaN;
    const pv = pvRaw >= 1 && pvRaw <= 5 ? pvRaw : null;
    html += `<div class="rate${v ? "" : " unrated"}"><span>${s.label}</span><div class="bar" role="img" aria-label="${v ? esc(SCALE[v]) : "not rated in this review"}"><i style="width:${v*20}%"></i></div><span class="num rlevel">${lvlHtml(v, "score-word")}${pv!=null && v && v!==pv ? deltaHtml(v-pv) : ""}</span></div>`;
  }
  html += `<p class="small muted" style="margin-top:6px">Levels: ${SCALE_LINE}</p>`;
  return `<div class="stack" style="gap:8px">${html}</div>`;
}

function chartHtml(rs){
  if(rs.length < 2) return `<p class="muted">The progress chart appears after the second review.</p>`;
  const key = S.chartSkill;
  const latestForm = reviewForm(rs[rs.length-1]);
  const validKey = key === "overall" || skillsFor(latestForm).some(s => s.k === key);
  const k2 = validKey ? key : "overall";
  const pts = rs.map(r => ({d:r.date, v: k2==="overall" ? overall(r) : Number(r.ratings[k2])})).filter(p => p.v >= 1 && p.v <= 5);
  if(pts.length < 2) return `<p class="muted small">Not enough reviews with this rating yet to draw a chart.</p>`;
  const W=600,H=224,L=112,R=24,T=30,B=30, iw=W-L-R, ih=H-T-B;
  const x = i => L + (pts.length===1 ? iw/2 : i*iw/(pts.length-1));
  const y = v => T + ih - ((v-1)/4)*ih;   /* Getting started at the bottom, Standout at the top */
  const grid = [1,2,3,4,5].map(v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--muted)">${SCALE[v]}</text>`).join("");
  const line = pts.map((p,i)=>`${i?"L":"M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts.length-1).toFixed(1)},${y(1)} L${x(0).toFixed(1)},${y(1)} Z`;
  const last = pts[pts.length-1];
  const labels = pts.map((p,i)=> (i===0 || i===pts.length-1 || pts.length<=6) ? `<text x="${x(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(shortDate(p.d))}</text>` : "").join("");
  const dots = pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.v)}" r="${i===pts.length-1?5.5:3.5}" fill="${i===pts.length-1?"var(--accent)":"var(--pitch)"}" stroke="var(--surface)" stroke-width="2"><title>${esc(fmtDate(p.d))}: ${levelWord(p.v)}</title></circle>`).join("");
  const opts = [["overall","Overall"]].concat(skillsFor(latestForm).map(s=>[s.k,s.label]));
  return `<div class="stack" style="gap:8px">
    <label class="f small" for="chart-skill" style="max-width:260px">Show<select id="chart-skill" data-change="chartSkill">${opts.map(([k,l])=>`<option value="${k}" ${k===k2?"selected":""}>${l}</option>`).join("")}</select></label>
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress over ${pts.length} reviews, latest level ${levelWord(last.v)}">
      ${grid}<path d="${area}" fill="var(--pitch)" opacity=".12"/><path d="${line}" fill="none" stroke="var(--pitch)" stroke-width="2.5" stroke-linejoin="round"/>${dots}${labels}
      <text x="${x(pts.length-1)}" y="${y(last.v)-12}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink)">${levelWord(last.v)}</text>
    </svg></div></div>`;
}

function stepsLocked(){ return !S.uid || (!isStaff() && !familyHasHome()); }
/* full instructions: inline for free samples and club drills, otherwise from drill_steps (club plan or Full Access) */
function drillInfo(d){
  if(d.steps && d.steps.length) return {steps:d.steps, setup:d.setup || "", reps:d.reps || "", points:d.points || [], easier:d.easier || "", harder:d.harder || ""};
  const r = (S.drillSteps || {})[d.id];
  return r && (r.steps || []).length ? r : null;
}
function stepsFor(d){ const i = drillInfo(d); return i ? i.steps : null; }
function drillStepsHtml(d, opts){
  const st = drillInfo(d);
  if(st) return `<details class="drill-how" ${opts.open?"open":""}><summary>How to do it</summary>
    ${st.setup ? `<p class="dh-row"><b>Set up</b> ${esc(st.setup)}</p>` : ""}
    <ol>${st.steps.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
    ${st.reps ? `<p class="dh-row"><b>Sets & reps</b> ${esc(st.reps)}</p>` : ""}
    ${(st.points || []).length ? `<div class="dh-points"><b>Coaching points</b><ul>${st.points.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
    ${st.easier || st.harder ? `<div class="dh-adjust">${st.easier ? `<p><span class="pill plain">Easier</span> ${esc(st.easier)}</p>` : ""}${st.harder ? `<p><span class="pill warn">Harder</span> ${esc(st.harder)}</p>` : ""}</div>` : ""}
  </details>`;
  if(S.uid && isStaff() && S.stepsError) return `<p class="small muted">Instructions couldn't load. Ask your club admin to run database update 005.</p>`;
  if(S.uid && !S.stepsLoaded) return `<p class="small muted">Loading instructions…</p>`;
  return `<div class="paywall-line"><span>🔒 Step-by-step instructions come with Full Access</span>${unlockBtn("btn sm")}</div>`;
}
const byFamily = a => !!a.assignedBy && S.members.some(m => m.id === a.assignedBy && m.role === "family") || (a.assignedBy === S.uid && S.me && S.me.role === "family");
/* one home drill as a box. Every box has the same parts in the same order, so boxes in a grid line up;
   the full steps open in a pop-up instead of stretching one box */
function drillHowBtn(d){
  const st = drillInfo(d);
  if(st) return `<button type="button" class="btn sm" data-act="modal" data-m="drillHow" data-id="${esc(d.id)}" aria-label="How to do it: ${esc(d.title)}">How to do it</button>`;
  if(S.uid && isStaff() && S.stepsError) return `<span class="small muted">Steps couldn't load</span>`;
  if(S.uid && !S.stepsLoaded) return `<span class="small muted">Loading steps…</span>`;
  if(NO_PRICES) return `<span class="small muted">🔒 Steps not included</span>`;
  return S.uid ? `<button type="button" class="btn sm unlock-btn" data-act="unlock" aria-label="Unlock the steps for ${esc(d.title)}"><span aria-hidden="true">🔓</span> Unlock steps</button>` : `<a class="btn sm" href="/pricing" aria-label="Unlock the steps for ${esc(d.title)}">🔒 Unlock steps</a>`;
}
/* the animated clip of a home drill (club drills have none). Locked like the steps: free samples play for everyone */
const DRILL_VIDEO = new Set(BUILTIN_DRILLS.map(d => d.id));
const DRILL_VIDEO_V = 3;   // bump when the clips are re-rendered, so browsers fetch the new ones
function drillVideo(d){
  if(!d || !DRILL_VIDEO.has(d.id)) return "";
  const base = `/drills/v/${LANG === "es" ? "es/" : ""}${d.id}`;
  if(stepsLocked() && !d.free){
    const unlock = unlockBtn("btn sm", "Unlock the video") || `<span class="d-video-note">🔒 Video not included</span>`;
    return `<div class="d-video is-locked"><img src="${base}.jpg?v=${DRILL_VIDEO_V}" alt="" loading="lazy" decoding="async"><div class="d-lock">${unlock}</div></div>`;
  }
  return `<div class="d-video has-v"><video src="${base}.mp4?v=${DRILL_VIDEO_V}" poster="${base}.jpg?v=${DRILL_VIDEO_V}" preload="none" controls loop muted playsinline aria-label="Video: ${esc(d.title)}"></video></div>`;
}
function drillCard(d, opts={}){
  const a = opts.assignment;
  let extra = "", btns = "";
  if(a){
    const n = doneThisWeek(a), t = a.perWeek || 3, doneToday = (a.done||[]).includes(today());
    extra = `<div class="row small d-prog"><span class="num"><b>${n} of ${t}</b> this week</span><div class="progress" aria-hidden="true"><i style="width:${Math.min(100,n/t*100)}%"></i></div></div>
      ${a.note ? `<p class="small d-clamp2"><b>${byFamily(a) ? "Note" : "Coach"}:</b> ${esc(a.note)}</p>` : ""}`;
    btns = `${opts.family ? `<button class="btn ${doneToday?"":"primary"} sm" data-act="done" data-id="${esc(a.id)}" ${opts.preview?"disabled":""}>${doneToday?"Done today ✓ (undo)":"Mark done today"}</button>` : ""}
      ${opts.staff || (opts.family && a.assignedBy === S.uid && !opts.preview) ? `<button class="btn ghost sm" data-act="unassign" data-id="${esc(a.id)}">Remove</button>` : ""}`;
  } else if(opts.rec){
    const pid = opts.recFor.id;
    extra = `<p class="small rec-why"><b>Why:</b> works on ${esc(opts.rec.reasons.join("; "))}</p>`;
    btns = opts.staff ? `<button class="btn sm primary" data-act="modal" data-m="assign" data-player="${esc(pid)}" data-drill="${esc(d.id)}">Assign</button>`
      : opts.family ? `<button class="btn sm primary" data-act="selfAssign" data-player="${esc(pid)}" data-drill="${esc(d.id)}" ${opts.preview?"disabled":""}>Add to my week</button>` : "";
  } else if(opts.assignable){
    btns = `<button class="btn sm" data-act="modal" data-m="assign" data-drill="${esc(d.id)}">Assign to a player</button>${d.custom?`<button class="btn ghost sm" data-act="delDrill" data-id="${esc(d.id)}">Delete</button>`:""}`;
  }
  const improves = (d.improves||[]).length ? d.improves.map(x => esc(x)).join(" · ") : (d.skills||[]).map(k => esc(SKILL_LABEL[k] || k)).join(" · ");
  const lv = levelOf(d);
  const tags = [d.free && stepsLocked() ? '<span class="pill good">Free sample</span>' : "", a && byFamily(a) ? '<span class="pill good">Added by you</span>' : "",
    d.feet ? `<span class="pill plain" title="${d.feet === "sides" ? "Work to your left and your right equally, and kick with both feet." : "Do every set with your strong foot, then repeat it with your weak foot."}">${d.feet === "sides" ? "Both sides" : "Both feet"}</span>` : ""].filter(Boolean).join("");
  return `<article class="drill hdrill">
    ${drillVideo(d)}
    <div class="d-top"><h3 class="d-clamp2">${esc(d.title)}</h3>${lv ? `<span class="d-lvl"><i class="lvl-dot lvl-${esc(String(lv).toLowerCase())}" aria-hidden="true"></i>${esc(lv)}</span>` : ""}</div>
    <div class="dmeta">${[d.category, d.minutes ? d.minutes + " min" : "", d.equipment].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("<span aria-hidden=\"true\"> · </span>")}</div>
    ${d.goal ? `<p class="dgoal d-clamp3">${esc(d.goal)}</p>` : ""}
    ${improves ? `<p class="trains small d-clamp2"><span class="muted">${(d.improves||[]).length ? "Helps improve:" : "Trains:"}</span> ${improves}</p>` : ""}
    ${tags ? `<div class="d-tags">${tags}</div>` : ""}
    <div class="d-foot">${extra}<div class="row d-btns">${drillHowBtn(d)}${btns}</div></div>
  </article>`;
}

/* shared player detail used by coach view, family view and preview */
/* best positions for a player: the average of each position's traits in the latest review
   (a position needs at least half its traits rated); a keeper review means goalkeeper */
function recommendedPositions(pid){
  const rs = reviewsFor(pid), last = rs[rs.length - 1];
  if(!last || !last.ratings) return null;
  if(reviewForm(last) === "gk") return {gk:true, last, list:[]};
  const left = /^left/i.test(String((profileFor(pid) || {}).foot || ""));
  const list = POS_TRAITS.map(g => {
    const vals = g.skills.map(k => [k, validRating(last.ratings[k])]).filter(([, v]) => v != null);
    if(!vals.length || vals.length < Math.ceil(g.skills.length / 2)) return null;
    const avg = vals.reduce((a, [, v]) => a + v, 0) / vals.length;
    const codes = left ? g.codes.slice().sort((a, b) => (b[0] === "L") - (a[0] === "L")) : g.codes;
    return {...g, codes, avg, min:Math.min(...vals.map(x => x[1])), strong:vals.filter(([, v]) => v >= 4).map(([k]) => k), work:vals.filter(([, v]) => v <= 2).map(([k]) => k)};
  }).filter(Boolean).sort((a, b) => b.avg - a.avg || b.min - a.min);
  return {gk:false, last, list};
}
/* one recommended primary position and two recommended secondary positions */
function recPrimarySecondary(pid){
  const R = recommendedPositions(pid);
  if(!R) return null;
  if(R.gk) return {R, primary:{label:"Goalkeeper", codes:["GK"], gk:true}, secondary:[]};
  if(!R.list.length) return {R, primary:null, secondary:[]};
  return {R, primary:R.list[0], secondary:R.list.slice(1, 3)};
}
/* the team table's "Recommended" cell: the primary, then the two secondary positions */
function bestFitHtml(pid){
  const X = recPrimarySecondary(pid);
  if(!X || !X.primary) return `<span class="muted">–</span>`;
  return `<div><b>${esc(X.primary.label)}</b> <span class="small muted">${esc(X.primary.codes.join(" · "))}</span></div>${X.secondary.length ? `<div class="small muted">Secondary: ${X.secondary.map(g => esc(g.codes[0])).join(" · ")}</div>` : ""}`;
}
function positionsCard(p, fam){
  const X = recPrimarySecondary(p.id), main = ((profileFor(p.id) || {}).positions || [])[0];
  const head = `<h2>Recommended positions</h2>`;
  if(!X) return `<div class="card stack">${head}<p class="muted">${fam ? "Recommended positions will show after your coach's first review." : "Recommended positions will show after the first review."}</p></div>`;
  const R = X.R;
  const from = `<p class="small muted">From the traits in ${R.last.coachName ? esc(R.last.coachName) + "'s" : "the coach's"} latest review (${fmtDate(R.last.date)}).${main ? ` Listed position: ${esc(positionLabel(main))} (${esc(main)}).` : ""}</p>`;
  if(X.primary && X.primary.gk) return `<div class="card stack">${head}${from}<ol class="rp-list"><li class="rp-primary"><span class="rp-role">Primary</span><b>Goalkeeper</b><span class="small muted">GK · reviewed as a keeper</span></li></ol></div>`;
  if(!X.primary) return `<div class="card stack">${head}${from}<p class="muted small">Not enough traits rated yet to recommend a position.</p></div>`;
  const names = ks => ks.map(k => SKILL_LABEL[k] || k).join(", ");
  const item = (g, primary) => `<li class="${primary ? "rp-primary" : "rp-secondary"}">
      <div class="row between"><span class="stack" style="gap:2px"><span class="rp-role">${primary ? "Primary" : "Secondary"}</span><b>${esc(g.label)}</b></span>${lvlHtml(g.avg)}</div>
      <span class="small muted">${g.codes.map(esc).join(" · ")}</span>
      <div class="bar" aria-hidden="true"><i style="width:${Math.round(g.avg / 5 * 100)}%"></i></div>
      ${g.strong.length ? `<span class="small"><b>Strong:</b> ${esc(names(g.strong))}</span>` : ""}${g.work.length ? `<span class="small"><b>To work on:</b> ${esc(names(g.work))}</span>` : ""}
    </li>`;
  return `<div class="card stack">${head}${from}
    <ol class="rp-list">${item(X.primary, true)}${X.secondary.map(g => item(g, false)).join("")}</ol>
  </div>`;
}
function playerDetail(p, mode){
  const fam = mode !== "staff";
  const preview = mode === "preview";
  const rs = reviewsFor(p.id), last = rs[rs.length-1], prev = rs[rs.length-2];
  const o = overall(last), po = overall(prev);
  const as = assignmentsFor(p.id);
  const home = fam ? familyHasHome() : true;
  const strengths = last ? (last.strengths||[]) : [], improve = last ? (last.improve||[]) : [];

  const reviewCard = `<div class="card stack">
    <div class="row between"><h2>${fam?"Coach's latest review":"Latest review"}</h2>${last?`<span class="muted small">${fmtDate(last.date)}${last.coachName?" · "+esc(last.coachName):""}</span>`:""}</div>
    ${last ? `<div class="overall">${lvlHtml(o, "big")}<span class="muted">overall</span>${o!=null&&po!=null?deltaHtml(o-po):""}</div>
      ${last.summary ? `<p class="tl-sum">“${esc(last.summary)}”</p>` : ""}
      ${changesBetween(prev, last).length ? `<div class="chips">${changesBetween(prev, last).map(changeChip).join("")}</div>` : ""}
      <div class="stack" style="gap:6px"><h3>Strengths</h3><div class="chips">${strengths.length?strengths.map(t=>`<span class="chip str">${esc(t)}</span>`).join(""):'<span class="muted small">None noted</span>'}</div></div>
      <div class="stack" style="gap:6px"><h3>Work on</h3><div class="chips">${improve.length?improve.map(t=>`<span class="chip imp">${esc(t)}</span>`).join(""):'<span class="muted small">None noted</span>'}</div></div>
      ${last.note?`<div class="note">${esc(last.note)}</div>`:""}
      ${reviewActions(last, {staff:!fam, discuss:!preview})}
      ${reviewHistoryHtml(rs, {staff:!fam, discuss:!preview, player:p})}`
      : `<p class="muted">${fam?"Your coach hasn't posted a review yet.":"No reviews yet. Start with a first review to set a baseline."}</p>`}
  </div>`;

  const ratingsCard = `<div class="card stack"><h2>Skill ratings</h2>${ratingsHtml(last, prev, p)}</div>`;

  let drillsCard;
  if(home){
    drillsCard = `<div class="card stack">
      <div class="row between"><h2>${fam ? "Home drills" : "Assign drills"}</h2>${!fam?`<button class="btn sm primary" data-act="modal" data-m="assign" data-player="${esc(p.id)}">Assign a drill</button>`:""}</div>
      ${as.length ? `<div class="dgrid">${as.map(a=>{const d=drillById(a.drillId)||{title:a.drillTitle||"Drill",category:"",minutes:"",equipment:"",level:"",steps:[]};return drillCard(d,{assignment:a,family:fam,staff:!fam,preview});}).join("")}</div>`
        : `<p class="muted">${fam?"No drills assigned yet. Browse the library under Home Drills.":"No drills assigned yet. Pick one for home practice, or use the suggestions below."}</p>`}
    </div>`;
  } else {
    drillsCard = NO_PRICES ? `<div class="locked"><h2>Home drills</h2><p>The drills your coach picks, the full drill library and progress charts aren't included in your account.</p></div>`
      : `<div class="locked"><h2>Full Access</h2><p>Get the drills your coach picks for you, the full drill library and progress charts over time.</p>${unlockBtn()}</div>`;
  }

  const progressCard = home ? `<div class="card stack"><h2>Progress over time</h2>${progressSummary(rs)}${chartHtml(rs)}</div>`
    : rs.length > 1 ? `<div class="locked"><h2>Progress over time</h2><p>See a chart of every skill over time and what improved most since the first review with Full Access.</p>${unlockBtn()}</div>` : "";
  const historyCard = "";

  const tab = ptabNow();
  if(tab === "drills") return `<div class="stack" style="gap:20px">${drillsCard}${recommendCard(p, {staff:!fam, family:fam, preview, locked: fam && !home, title: fam ? "Recommended for you" : "Suggested home drills"})}</div>`;
  if(tab === "progress"){
    const parts = [progressCard || `<div class="card stack"><h2>Progress over time</h2><p class="muted">${rs.length ? "The chart starts after the second review." : "Progress shows here once there are reviews."}</p></div>`, preview ? "" : positionsCard(p, fam)].filter(Boolean);
    return parts.length > 1 ? `<div class="grid2">${parts.map(x => `<div class="stack" style="gap:20px">${x}</div>`).join("")}</div>` : parts[0];
  }
  return `<div class="grid2">
    <div class="stack" style="gap:20px">${reviewCard}${historyCard}</div>
    <div class="stack" style="gap:20px">${ratingsCard}</div>
  </div>`;
}

function playerView(){
  const p = S.players.find(x => x.id === S.playerId);
  if(!p) return `<button class="btn ghost back" data-act="go" data-view="roster">← All players</button><div class="card"><p>This player was removed.</p></div>`;
  const st = reviewStatus(p.id);
  const backTeam = S.teams.find(t => t.id === S.teamFilter);
  return `<button class="btn ghost back" data-act="go" data-view="roster">← ${backTeam ? esc(backTeam.name) : "All teams"}</button>
  <div class="card"><div class="row between">
    <div class="phead"><div class="avatar">${esc(initials(p.name))}</div>
      <div class="stack" style="gap:2px"><h1>${esc(p.name)}</h1><p class="muted">${[posText(p), teamName(p.teamId), playerAge(p) != null ? "Age " + playerAge(p) : ""].filter(Boolean).map(esc).join(" · ")}</p>
      <p class="small"><span class="pill ${st.cls}">${st.txt}</span></p></div></div>
    <div class="row">
      ${canMessage(p) ? `<button class="btn" data-act="messageFamily" data-id="${esc(p.id)}">Message family</button>` : ""}
      <button class="btn" data-act="modal" data-m="editPlayer" data-player="${esc(p.id)}">Edit</button>
      <button class="btn primary" data-act="modal" data-m="review" data-player="${esc(p.id)}">${reviewsFor(p.id).length ? "Update review" : "First review"}</button>
    </div>
  </div></div>
  ${subtabs()}
  ${S.preview ? `<div class="banner">Family preview: this is what ${esc(p.name)}'s family sees.</div>` : ""}
  ${ptabNow() === "profile" ? profileHtml(p, {staff:!S.preview}) : ptabNow() === "recruit" ? recruitHtml(p, {staff:!S.preview, section:S.recSec || undefined}) : playerDetail(p, S.preview ? "preview" : "staff")}`;
}

/* families: pick which of their players they're looking at */
function playerSelect(kids, p, withAdd){
  return `<label class="f player-select" for="sel-player">Select Player<select id="sel-player" data-change="childSel">${kids.map(k => `<option value="${esc(k.id)}" ${k.id === p.id ? "selected" : ""}>${esc(k.name)}</option>`).join("")}${withAdd ? `<option value="__add">+ Add another player</option>` : ""}</select></label>`;
}
function familyHome(){
  const ids = (S.me.playerIds || []);
  const kids = S.players.filter(p => ids.includes(p.id));
  if(!kids.length) return `<div class="card stack"><h2>Add your player</h2><p>Create your player's profile first. Then you can find your club and ask to join your team.</p><div><button class="btn primary" data-act="modal" data-m="addChild">Add player</button></div></div>`;
  /* keep the chosen child even if the list hasn't caught up yet */
  const p = kids.find(k => k.id === S.childId) || kids[0];
  const main = ((profileFor(p.id) || {}).positions || [])[0];
  const line = [main ? positionLabel(main) : "", p.clubId ? teamName(p.teamId) : "", clubNameOf(p) || outsideClub(profileFor(p.id))].filter(Boolean).join(" · ");
  return `<div class="card"><div class="row between">
    <div class="phead"><div class="avatar">${esc(initials(p.name))}</div><div class="stack" style="gap:2px"><h1>${esc(p.name)}</h1><p class="muted">${esc(line || "Not on a team yet")}</p></div></div>
    ${playerSelect(kids, p, true)}
  </div></div>
  ${subtabs()}
  ${teamStatusHtml(p)}
  ${ptabNow() === "profile" ? profileHtml(p, {editable:canEditProfile(p)}) : playerDetail(p, "family") + (ptabNow() === "dev" && p.clubId && p.teamId ? hlGallery(p.teamId, {limit:6}) : "")}`;
}

/* family: the player setup form (name, date of birth, position, photo, bio, current club) */
function playerSetupFields(px){
  const today = new Date().toLocaleDateString("en-CA");
  return `<label class="f" for="${px}-player">Player's name<input type="text" id="${px}-player" name="player" required maxlength="60" placeholder="e.g. Leo Brandt"></label>
    <label class="f" for="${px}-dob">Date of birth<input type="date" id="${px}-dob" name="dob" required min="1990-01-01" max="${today}"></label>
    <p class="small muted" style="margin-top:-8px">Only you and your club's coaches see the date. Profiles and requests show the age.</p>
    <label class="f" for="${px}-main">Main position<select id="${px}-main" name="main" required><option value="">Choose…</option>${FIELD_POSITIONS.map(([k,l]) => `<option value="${k}">${k} – ${l}</option>`).join("")}</select></label>
    <fieldset class="plain"><legend class="small"><b>Other positions</b> <span class="muted">(optional)</span></legend>
      <div class="chips">${FIELD_POSITIONS.map(([k,l],i) => `<label class="chipbox" title="${l}"><input type="checkbox" name="pos" value="${k}" id="${px}-pos-${i}"><span>${k}</span></label>`).join("")}</div></fieldset>
    <label class="f" for="${px}-bio">Short bio<textarea id="${px}-bio" name="bio" required maxlength="300" rows="3" placeholder="e.g. Two-footed center mid who loves to switch the play. Trains 3 times a week."></textarea></label>
    <div class="photo-pick"><div class="photo ph" id="${px}-photo-prev" aria-hidden="true">📷</div>
      <div class="stack" style="gap:4px"><label class="btn sm" for="${px}-photo">Add profile picture</label><input type="file" id="${px}-photo" name="photo" accept="image/jpeg,image/png,image/webp,image/gif" data-preview="${px}-photo-prev" hidden><span class="small muted">Optional. You can add or change it later.</span></div></div>
    ${clubPickHtml(px)}`;
}
/* current club: search NextPass, or name a club that isn't on it yet, or none */
function clubPickHtml(px){
  return `<fieldset class="plain clubpick" data-scope="${px}"><legend><b>Current club</b></legend>
    <div class="seg-choice" role="radiogroup">
      <label class="choice" for="${px}-cm-search"><input type="radio" id="${px}-cm-search" name="clubMode" value="search" checked data-clubmode="${px}"><span><b>Find our club on ${APP_NAME}</b><br><span class="small muted">Pick your team and the coach gets a request to add you.</span></span></label>
      <label class="choice" for="${px}-cm-other"><input type="radio" id="${px}-cm-other" name="clubMode" value="other" data-clubmode="${px}"><span><b>Our club isn't on ${APP_NAME} yet</b><br><span class="small muted">We'll add it to the profile's club history.</span></span></label>
      <label class="choice" for="${px}-cm-none"><input type="radio" id="${px}-cm-none" name="clubMode" value="none" data-clubmode="${px}"><span><b>Not on a club right now</b></span></label>
    </div>
    <div data-mode-panel="search">
      <label class="f" for="${px}-q">Search clubs and teams<input type="search" id="${px}-q" data-input="clubSearch" data-scope="${px}" data-mode="form" maxlength="80" autocomplete="off" placeholder="Club or team name, e.g. Quality U12"></label>
      <div id="${px}-res" class="club-results" aria-live="polite"></div>
      ${(() => { const iv = S.invite && S.invite.kind === "team" && S.invite.info ? S.invite.info : null;
        return `<input type="hidden" name="teamId" id="${px}-team" value="${iv ? esc(iv.team_id) : ""}">
      <p class="picked" id="${px}-picked" ${iv ? "" : "hidden"}>${iv ? `✓ <b>${esc(iv.team_name)}</b> at <b>${esc(iv.club_name)}</b> (from your invite link). The coach gets a request when you save.` : ""}</p>`; })()}
    </div>
    <div data-mode-panel="other" hidden>
      <div class="grid2" style="gap:14px">
        <label class="f" for="${px}-oclub">Club name<input type="text" id="${px}-oclub" name="otherClub" maxlength="80"></label>
        <label class="f" for="${px}-oteam">Team (optional)<input type="text" id="${px}-oteam" name="otherTeam" maxlength="60" placeholder="e.g. U12 Boys"></label>
      </div>
    </div>
  </fieldset>`;
}
/* search results, shared by the sign-up form and the Find your team window */
function clubResultsHtml(res, q, mode, px, curTeam){
  if(res == null) return "";
  if(String(q || "").trim().length < 2) return `<p class="small muted">Type at least 2 letters.</p>`;
  if(!res.length) return `<p class="muted small">Nothing matches “${esc(q)}”. Try another spelling, part of the name, or the team's age group. If your club isn't on ${APP_NAME} yet, ${mode === "form" ? "choose “Our club isn't on " + APP_NAME + " yet” above" : "ask your coach to set it up"}.</p>`;
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
  const hit = t => words.some(w => (t.name + " " + (t.age_group || "")).toLowerCase().includes(w));
  return res.map(c => { const teams = (c.teams || []).slice().sort((a,b) => hit(b) - hit(a));
    return `<div class="club-hit"><b>${esc(c.name)}</b>
    ${teams.length ? `<div class="chips">${teams.map(t => { const cur = t.id === curTeam;
      return `<button type="button" class="chip team-pick${hit(t) ? " hit" : ""}" data-act="${mode === "form" ? "clubPick" : "pickTeam"}" data-scope="${esc(px)}" data-club="${esc(c.id)}" data-club-name="${esc(c.name)}" data-team="${esc(t.id)}" data-team-name="${esc(t.name)}"${cur ? " disabled" : ""}>${esc(t.name)}${t.age_group ? ` <span class="muted">${esc(t.age_group)}</span>` : ""}${cur ? " · current" : ""}</button>`; }).join("")}</div>`
      : `<p class="small muted">This club hasn't added its teams yet.</p>`}</div>`; }).join("");
}
let clubSearchTimer = null, clubSearchSeq = 0;
async function runClubSearch(input){
  const q = input.value, px = input.dataset.scope, mode = input.dataset.mode, box = document.getElementById(px + "-res");
  if(!box) return;
  const seq = ++clubSearchSeq;
  if(q.trim().length < 2){ box.innerHTML = q.trim() ? clubResultsHtml([], q, mode, px) : ""; if(mode === "modal" && S.find){ S.find.q = q; S.find.results = null; } return; }
  let res;
  try { res = (await rpc("find_clubs", {q})) || []; } catch(e){ box.innerHTML = `<p class="small muted">Search didn't work. Try again.</p>`; return; }
  if(seq !== clubSearchSeq) return;
  const cur = mode === "modal" && S.find ? (S.players.find(x => x.id === S.find.pid) || {}).teamId : null;
  if(mode === "modal" && S.find){ S.find.q = q; S.find.results = res; }
  box.innerHTML = clubResultsHtml(res, q, mode, px, cur);
}
async function createPlayerFromForm(fd, form, parentName){
  const mode = fd.get("clubMode") || "search", tid = fd.get("teamId");
  const other = String(fd.get("otherClub") || "").trim();
  if(mode === "search" && !tid){ toast("Search for your club and tap your team, or choose one of the other club options.", true); const q = form.querySelector('[data-input="clubSearch"]'); if(q) q.focus(); return null; }
  if(mode === "other" && !other){ toast("Type your club's name.", true); form.querySelector('[name="otherClub"]').focus(); return null; }
  const main = fd.get("main"), positions = [main, ...fd.getAll("pos").filter(k => k !== main)].slice(0, 6);
  const fileIn = form.querySelector('input[type="file"][name="photo"]'), file = fileIn && fileIn.files && fileIn.files[0];
  let pid;
  try {
    if(parentName != null) await rpc("start_family", {my_name:parentName});
    pid = await rpc("create_player", {p_name:String(fd.get("player")).trim(), p_birth_date:fd.get("dob")});
  } catch(e){ toast(errMsg(e), true); return null; }
  let photo = null;
  if(file && S.assets){
    try { const blob = await shrinkImage(file); photo = (await S.assets.upload(blob, {type: blob.type && /^image\/(jpeg|png|webp|gif)$/.test(blob.type) ? blob.type : "image/jpeg", folder:pid})).id; }
    catch(e){ toast("Profile created, but the photo didn't upload: " + assetErr(e), true); }
  }
  const history = mode === "other" ? [{club:other, team:String(fd.get("otherTeam") || "").trim(), from:"", to:"Present", notes:""}] : [];
  await saveProfile({id:pid}, {positions, bio:String(fd.get("bio") || "").trim().slice(0, 600), history, ...(photo ? {photo} : {})}, null);
  let sent = false;
  if(mode === "search"){ try { await rpc("request_team", {pid, tid, p_note:""}); sent = true; if(S.invite && S.invite.kind === "team") saveInvite(null); } catch(e){ toast(errMsg(e), true); } }
  return {pid, sent};
}

/* family: which team the player is on, or the request waiting for a coach */
function teamStatusHtml(p){
  const pend = pendingFor(p.id);
  const last = (S.requests || []).filter(r => r.playerId === p.id && r.status === "declined").sort((a,b) => (b.decidedAt||0) - (a.decidedAt||0))[0];
  const pendLine = pend ? `<div class="row between req-line"><span>⏳ Request sent to <b>${esc(pend.teamName)}</b> at <b>${esc(pend.clubName)}</b> ${esc(relDays(new Date(pend.createdAt).toLocaleDateString("en-CA")).toLowerCase())}. A coach there will approve it.</span><button class="btn ghost sm" data-act="cancelRequest" data-id="${esc(pend.id)}">Cancel request</button></div>` : "";
  if(p.clubId) return pendLine ? `<div class="card stack team-status">${pendLine}</div>` : "";
  if(pend) return `<div class="card stack team-status">${pendLine}</div>`;
  const declined = last && (!p.clubId) ? `<p class="small muted">${esc(last.clubName)} didn't approve the request for ${esc(last.teamName)}. You can ask again or try another team.</p>` : "";
  return `<div class="card stack team-status"><div class="row between"><div class="stack" style="gap:2px"><h2>Join your team</h2><p class="muted">Find your club, pick ${esc(p.name)}'s team and send a request. Once a coach approves, you'll see their reviews, team chat and messages here.</p>${declined}</div>
    <button class="btn primary" data-act="findTeam" data-player="${esc(p.id)}">Find your team</button></div></div>`;
}

/* family: search clubs by name, pick a team, send the request */
function findTeamModal(){
  const f = S.find || {}; const p = S.players.find(x => x.id === f.pid);
  if(!p) return `<p>Player not found.</p>`;
  if(f.pick) return `<h2>Ask to join ${esc(f.pick.teamName)}</h2>
    <p>${esc(p.name)} → <b>${esc(f.pick.teamName)}</b> at <b>${esc(f.pick.clubName)}</b></p>
    <form data-form="requestTeam" class="stack">
      ${f.choose ? `<label class="f" for="rq-pid">Which player?<select id="rq-pid" name="pid">${f.choose.map(id => { const k = S.players.find(x => x.id === id); return k ? `<option value="${esc(id)}" ${id === f.pid ? "selected" : ""}>${esc(k.name)}</option>` : ""; }).join("")}</select></label>` : ""}
      <label class="f" for="rq-note">Note for the coach (optional)<textarea id="rq-note" name="note" maxlength="500" rows="3" placeholder="e.g. Leo trialed with you in August and plays center mid."></textarea></label>
      <p class="small muted">The coach sees ${esc(p.name)}'s name, age and positions, your name and this note. Reviews and messages stay private until they approve.</p>
      <div class="row"><button class="btn primary" type="submit">Send request</button><button class="btn" type="button" data-act="unpickTeam">Back</button></div>
    </form>`;
  const list = clubResultsHtml(f.results, f.q, "modal", "fc", p.teamId);
  return `<h2>Find ${esc(p.name)}'s team</h2>
    <form data-form="findClub" class="search-row">
      <label class="f" for="fc-q">Search clubs and teams<input type="search" id="fc-q" name="q" maxlength="80" value="${esc(f.q||"")}" placeholder="Club or team name, e.g. Quality U12" autocomplete="off" data-input="clubSearch" data-scope="fc" data-mode="modal"></label>
      <button class="btn primary" type="submit">Search</button>
    </form>
    <div id="fc-res" class="club-results" aria-live="polite">${list}</div>
    <div class="row"><button class="btn" type="button" data-act="close">Close</button></div>`;
}

/* coaches: families asking to join */
function requestsCard(){
  const reqs = pendingRequests();
  if(!reqs.length) return "";
  return `<div class="card stack requests"><h2>Join requests <span class="badge">${reqs.length}</span></h2>
    <p class="small muted">Families found ${esc(S.club.name)} and asked to join a team. Approve to add the player to your roster, or pick a different team first.</p>
    <div class="list">${reqs.map(r => { const age = r.age != null ? r.age : r.birthYear ? ageOf(r.birthYear) : null;
      return `<div class="req">
        <div class="stack" style="gap:4px">
          <span><b>${esc(r.playerName)}</b>${age != null ? ` <span class="muted small">age ${esc(age)}</span>` : ""} ${(r.positions||[]).slice(0,3).map((k,i) => posChip(k, i===0)).join("")}</span>
          <span class="small muted">Asked for <b>${esc(r.teamName || "a team")}</b> · from ${esc(r.requestedByName || "a parent")} · ${esc(relDays(new Date(r.createdAt).toLocaleDateString("en-CA")))}${r.profileSlug ? ` · <a href="#profile-${esc(r.profileSlug)}">Profile</a>` : ""}</span>
          ${r.note ? `<span class="small">“${esc(r.note)}”</span>` : ""}
        </div>
        <form class="row" data-form="approveReq" data-id="${esc(r.id)}">
          <label class="sr-only" for="rq-team-${esc(r.id)}">Team</label>
          <select id="rq-team-${esc(r.id)}" name="teamId">${teamOptions(r.teamId)}</select>
          <button class="btn primary sm" type="submit">Approve</button>
          <button class="btn ghost sm" type="button" data-act="declineReq" data-id="${esc(r.id)}">Decline</button>
        </form>
      </div>`; }).join("")}</div></div>`;
}

/* tabs in the Team Drills style: one row of tabs, one section showing at a time. items: [id, label] (falsy items are skipped) */
function tabRow(label, act, cur, items){
  return `<div class="subtabs" role="tablist" aria-label="${esc(label)}">${items.filter(Boolean).map(([k, l]) => `<button role="tab" data-act="${act}" data-id="${k}" aria-selected="${k === cur}">${l}</button>`).join("")}</div>`;
}
/* the player page: Latest review · Home drills · Progress · Player profile · Recruiting (coaches) */
function ptabNow(){ return ["dev", "drills", "progress", "profile"].concat(isStaff() ? ["recruit"] : []).includes(S.ptab) ? S.ptab : "dev"; }
function subtabs(){
  return tabRow("Player sections", "ptab", ptabNow(), [["dev", "Latest review"], ["drills", "Home drills"], ["progress", "Progress"], ["profile", "Player profile"], isStaff() ? ["recruit", "Recruiting"] : null]);
}

function photoHtml(pr, p){
  return pr && pr.photo
    ? `<img class="photo" src="${esc(blobUrl(pr.photo))}" alt="${esc(p.name)}" data-initials="${esc(initials(p.name))}">`
    : `<div class="photo ph" aria-hidden="true">${esc(initials(p.name))}</div>`;
}

/* profile page. opts: editable (family), staff (coach), pub (public view: {refs, clubName}) */
function profileHtml(p, opts){
  const pr = profileFor(p.id) || (opts.pub ? opts.pub.profile : null) || {};
  const ed = !!opts.editable, staff = !!opts.staff, pub = !!opts.pub;
  const vis = VIS[visOf(pr)];
  const positions = pr.positions || [], strengths = pr.strengths || [];
  const history = (pr.history || []).slice().sort((a,b) => (b.to==="Present"?9999:+b.to||0) - (a.to==="Present"?9999:+a.to||0) || (+b.from||0) - (+a.from||0));
  const videos = pr.videos || [];
  const allComments = pub ? opts.pub.refs : S.comments.filter(c => c.playerId === p.id).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const clubName = (pub ? (opts.pub.clubName||"") : clubNameOf(p)) || outsideClub(pr);
  const empty = (msg) => `<p class="muted">${msg}</p>`;

  const head = `<div class="card pcard">
    <div class="photo-wrap">${photoHtml(pr, p)}
      ${ed && !S.assets ? `<span class="small muted">Photo uploads aren't available on this account yet.</span>` : ""}
      ${ed && S.assets ? `<label class="btn sm" for="photo-in">${pr.photo?"Change photo":"Add photo"}</label><input type="file" id="photo-in" accept="image/jpeg,image/png,image/webp,image/gif" data-upload="photo" data-id="${esc(p.id)}" hidden>${pr.photo?`<button class="btn ghost sm" data-act="delPhoto" data-id="${esc(p.id)}">Remove photo</button>`:""}` : ""}
    </div>
    <div class="stack">
      <div class="row between">
        <div class="stack" style="gap:2px"><h1>${esc(p.name)}</h1><p class="muted">${[clubName, p.teamId && p.clubId && !pub ? teamName(p.teamId) : "", playerAge(p) != null ? "Age " + playerAge(p) : "", pr.foot ? pr.foot + " footed" : ""].filter(Boolean).map(esc).join(" · ")}</p></div>
        ${pub ? "" : `<div class="vis"><span class="pill plain" title="The player profile is never public">🔒 Family & coaches only</span></div>`}
      </div>
      <div class="stack" style="gap:6px"><h3>Positions</h3><div class="chips">${positions.length?positions.map((k,i)=>posChip(k,i===0)).join(""):'<span class="muted small">Not added yet</span>'}</div></div>
      <div class="stack" style="gap:6px"><h3>Strengths</h3><div class="chips">${strengths.length?strengths.map(t=>`<span class="chip">${esc(t)}</span>`).join(""):'<span class="muted small">Not added yet</span>'}</div></div>
      ${pr.bio ? `<p style="max-width:65ch">${esc(pr.bio)}</p>` : ""}
      ${ed ? `<div class="row"><button class="btn" data-act="modal" data-m="about" data-player="${esc(p.id)}">Edit positions, strengths & bio</button></div>` : ""}
      ${staff && !pr.updatedAt ? `<p class="small muted">The family hasn't filled in this profile yet. They can do it from their account.</p>` : ""}
    </div>
  </div>`;

  let privCard = "";
  if(!pub){
    const rs = reviewsFor(p.id), last = rs[rs.length-1], prev = rs[rs.length-2];
    const o = overall(last), po = overall(prev);
    privCard = `<div class="card stack private-card">
      <div class="row between"><h2>Coach review</h2><span class="pill plain" title="Never shown on a public profile">🔒 Private</span></div>
      <p class="small muted">Only ${esc(p.name)}, their family and the club's coaches can see this. It never appears on the Recruitment Profile.</p>
      ${last ? `<div class="row between"><div class="overall">${lvlHtml(o, "big")}<span class="muted">overall</span>${o!=null&&po!=null?deltaHtml(o-po):""}</div><span class="small muted">${fmtDate(last.date)}${last.coachName?" · "+esc(last.coachName):""}</span></div>
        ${last.summary ? `<p class="tl-sum">“${esc(last.summary)}”</p>` : ""}
        ${(last.strengths||[]).length?`<div class="chips">${last.strengths.map(t=>`<span class="chip str">${esc(t)}</span>`).join("")}</div>`:""}
        ${(last.improve||[]).length?`<div class="chips">${last.improve.map(t=>`<span class="chip imp">Work on: ${esc(t)}</span>`).join("")}</div>`:""}
        ${ratingsHtml(last, prev, p)}
        ${last.note?`<div class="note">${esc(last.note)}</div>`:""}
        ${reviewHistoryHtml(rs, {player:p})}`
      : `<p class="muted">${staff ? "No review yet." : "Your coach hasn't posted a review yet."}</p>`}
      ${staff ? `<div><button class="btn primary sm" data-act="modal" data-m="review" data-player="${esc(p.id)}">${rs.length ? "Update review" : "First review"}</button></div>` : ""}
    </div>`;
  }
  const R = pr.recruit || {};
  const teaser = pub ? "" : `<div class="card stack recruit-teaser">
    <div class="row between"><h2>Recruitment Profile</h2>${R.created ? `<span class="pill ${VIS[visOf(pr)].cls}">${VIS[visOf(pr)].icon} ${VIS[visOf(pr)].label}</span>` : `<span class="pill plain">Not created</span>`}</div>
    <p class="small muted">${R.created ? "Highlight videos, club history, career highlights, season stats and coach references live on the Recruitment Profile."
      : staff ? "The family hasn't created one yet. You can still write references; they show once it's public."
      : "An optional, separate profile for college, academy and club coaches: highlight videos, club history, career highlights, stats and coach references."}</p>
    <div><button class="btn sm${R.created ? "" : " primary"}" ${staff || S.preview ? `data-act="ptab" data-id="recruit"` : `data-act="go" data-view="recruit"`}>${R.created ? "Open Recruitment Profile" : staff ? "Write a reference" : "Create a Recruitment Profile"}</button></div>
  </div>`;
  return `${head}<div class="grid2"><div class="stack" style="gap:20px">${privCard}</div><div class="stack" style="gap:20px">${teaser}</div></div>`;
}

/* the Recruitment Profile: the public profile for college, academy and club coaches.
   opts: editable (family), staff (coach), pub (public view: {profile, refs, clubName}) */
function recruitHtml(p, opts){
  const pr = (opts.pub ? opts.pub.profile : profileFor(p.id)) || {};
  const R = pr.recruit || {};
  const ed = !!opts.editable, staff = !!opts.staff, pub = !!opts.pub;
  const age = playerAge(p), adult = age != null && age >= RECRUIT_AGE;
  /* which recruiting section this view is for; coaches see the youth section for under-16s */
  const sec = SECTION_KEYS.includes(opts.section) ? opts.section : (!pub && staff && !adult ? "youth" : "college");
  const X = (sec === "college" ? R : R[sec]) || {}, who = SECTIONS[sec].who, Who = who[0].toUpperCase() + who.slice(1);
  const positions = pr.positions || [], strengths = pr.strengths || [];
  const history = (pr.history || []).slice().sort((a,b) => (b.to==="Present"?9999:+b.to||0) - (a.to==="Present"?9999:+a.to||0) || (+b.from||0) - (+a.from||0));
  const videos = pr.videos || [];
  const allComments = pub ? opts.pub.refs : S.comments.filter(c => c.playerId === p.id).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  const clubName = (pub ? (opts.pub.clubName||"") : clubNameOf(p)) || outsideClub(pr);
  const empty = (msg) => `<p class="muted">${msg}</p>`;
  const vidCard = `<div class="card stack">
    <div class="row between"><h2>Highlight videos</h2>${ed?`<button class="btn sm" data-act="modal" data-m="video" data-player="${esc(p.id)}">Add video</button>`:""}</div>
    ${videos.length ? `<div class="vgrid">${videos.map((v,i)=>`<div class="vid">
      ${v.asset ? `<video controls preload="metadata" src="${esc(blobUrl(v.asset))}"></video>` : `<a class="vlink" href="${esc(v.link)}" target="_blank" rel="noopener noreferrer">▶ Watch on ${esc(hostOf(v.link))}</a>`}
      <div class="vbody"><b>${esc(v.title||"Highlights")}</b><span class="small muted">${v.date?esc(fmtDate(v.date)):""}</span>${ed?`<div><button class="btn ghost sm" data-act="delVideo" data-id="${esc(p.id)}" data-i="${i}">Remove</button></div>`:""}</div>
    </div>`).join("")}</div>` : empty(ed ? "Upload a clip (up to 50 MB) or add a YouTube, Hudl or Veo link." : "No videos yet.")}
  </div>`;

  const histCard = `<div class="card stack">
    <div class="row between"><h2>Club history</h2>${ed?`<button class="btn sm" data-act="modal" data-m="history" data-player="${esc(p.id)}">Add club</button>`:""}</div>
    ${history.length ? `<div class="timeline">${history.map(h=>{const idx=(pr.history||[]).indexOf(h);return `<div class="titem${h.to==="Present"?" now":""}">
      <div class="row between"><b>${esc(h.club)}</b><span class="small muted num">${esc(h.from||"")}${h.to?" – "+esc(h.to):""}</span></div>
      ${h.team?`<div class="small">${esc(h.team)}</div>`:""}
      ${h.notes?`<p class="small muted" style="margin-top:2px">${esc(h.notes)}</p>`:""}
      ${ed?`<button class="btn ghost sm" data-act="delHistory" data-id="${esc(p.id)}" data-i="${idx}">Remove</button>`:""}
    </div>`;}).join("")}</div>` : empty(ed ? "Add the clubs and teams you've played for, with years." : "No club history yet.")}
  </div>`;

  const comments = allComments.filter(c => pub ? c.kind === "reference" : true);
  const comCard = `<div class="card stack">
    <div class="row between"><h2>${pub?"Coach references":"Coach comments & references"}</h2>${staff?`<button class="btn sm primary" data-act="modal" data-m="comment" data-player="${esc(p.id)}">Write one</button>`:""}</div>
    ${!pub ? `<p class="small muted">References show on the Recruitment Profile, to the coaches and scouts the family shares it with. Comments stay between coaches and the family.</p>` : ""}
    ${comments.length ? comments.map(c=>`<div class="ref ${c.kind==="reference"?"reference":""}">
      <div class="row between"><span class="pill ${c.kind==="reference"?"good":"plain"}">${c.kind==="reference"?"Reference":"Comment"}</span><span class="small muted">${c.date?esc(fmtDate(c.date)):""}</span></div>
      <blockquote>${esc(c.text)}</blockquote>
      <div class="row between"><span class="small"><b>${esc(c.authorName||"Coach")}</b>${c.authorTitle?`, ${esc(c.authorTitle)}`:""}</span>${staff && c.authorId===S.uid?`<button class="btn ghost sm" data-act="delComment" data-id="${esc(c.id)}">Delete</button>`:""}</div>
    </div>`).join("") : empty(staff ? "No comments yet. A reference is what a scout or new coach would read." : pub ? "No references yet." : "No coach comments or references yet.")}
  </div>`;


  if(!pub && sec !== "youth" && !adult){
    const d16 = p.birthDate ? new Date(new Date(p.birthDate + "T00:00:00").setFullYear(new Date(p.birthDate + "T00:00:00").getFullYear() + RECRUIT_AGE)) : null;
    const when = d16 ? d16.toLocaleDateString(LOC, {year:"numeric", month:"long", day:"numeric"}) : "";
    const msg = age == null ? (ed ? "Add the date of birth in Account settings (the gear at the top) → Edit first." : "The family hasn't added a date of birth yet.")
      : ed ? `${esc(p.name)} can be listed here from ${esc(when || "their 16th birthday")}. Until then, keep building the player profile and collecting coach references.`
      : `${esc(p.name)} turns ${RECRUIT_AGE} on ${esc(when || "their 16th birthday")}. References you write now will be ready for it.`;
    return `<div class="card stack recruit-intro"><h2>${SECTIONS[sec].label} recruiting opens at ${RECRUIT_AGE}</h2><p>${msg}</p>
      <p class="small muted">College and Pro recruiting on ${APP_NAME} are for players aged ${RECRUIT_AGE} and over.${ed ? ` The <button type="button" class="linkish" data-act="rsec" data-id="youth">Youth clubs section</button> is open at any age.` : ""}</p></div>${staff ? comCard : ""}`;
  }
  if(!R.created && !pub){
    const ticks = sec === "pro" ? ["Playing status, the levels you're aiming for and whether you're open to trials", "Nationality and representation, if you have an agent", "Height, weight, stronger foot and location"]
      : sec === "youth" ? ["What you're looking for: a new club, tryouts or guest playing", "The level you play at and the area you can travel in", "Birth year, positions and stronger foot"]
      : ["Class of, high school, GPA, SAT / ACT, intended major and NCAA Eligibility Center ID", "Club league, divisions you're interested in and commitment status", "Height, weight, stronger foot, location and a contact email for coaches"];
    if(ed) return `<div class="card stack recruit-intro">
      <h2>Create ${esc(p.name)}'s Recruitment Profile</h2>
      <p style="max-width:62ch">${sec === "youth" ? `One profile for club coaches looking for players. ${adult ? "" : "Under 16 there is no public link: only signed-in club coaches on " + APP_NAME + " can see it, and only while you keep youth club search on. "}It brings together:`
        : `One link for ${who}, and an opt-in listing in ${APP_NAME}'s ${sec === "pro" ? "pro scout" : "college coach"} search. It brings together:`}</p>
      <ul class="ticks">
        ${ticks.map(t => `<li>${t}</li>`).join("")}
        <li>Career highlights and season stats</li>
        <li>Highlight videos</li>
        <li>Club history</li>
        <li>References from your coaches</li>
      </ul>
      <p class="small muted">It starts private and unlisted, and the same profile is used in all three sections: you choose section by section who can find it. Coach reviews, ratings, home drills and messages are never shown on it.</p>
      <div><button class="btn primary" data-act="createRecruit" data-id="${esc(p.id)}">Create Recruitment Profile</button></div>
    </div>`;
    return `<div class="card stack"><h2>Recruitment Profile</h2><p class="muted">${esc(p.name)}'s family hasn't created a Recruitment Profile yet. References you write now will show on it once they do.</p></div>${comCard}`;
  }

  const by = p.birthDate ? String(p.birthDate).slice(0, 4) : p.birthYear ? String(p.birthYear) : "";
  const facts = (sec === "pro" ? [["Status", X.status], ["Nationality", X.nationality], ["Representation", X.agent], ["Height", R.height], ["Weight", R.weight], ["Stronger foot", pr.foot], ["Location", R.location], ["Club league", R.league], ["Will relocate", X.relocate ? "Yes" : ""]]
    : sec === "youth" ? [["Birth year", by], ["Area", X.area], ["Can travel", X.travel], ["Available", X.available], ["Stronger foot", pr.foot], ["Height", R.height]]
    : [["Class of", R.gradYear], ["GPA", R.gpa], ["SAT / ACT", R.test], ["High school", R.school], ["Club league", R.league], ["Height", R.height], ["Weight", R.weight],
       ["Stronger foot", pr.foot], ["Location", R.location], ["Intended major", R.major], ["NCAA ID", R.ncaaId]]).filter(x => x[1]);
  const secChips = sec === "pro" ? `${X.status ? `<span class="chip ${X.status === "Under contract" ? "str" : "open-badge"}">${esc(X.status)}</span>` : ""}${(X.levels || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}${X.trials ? `<span class="chip">Open to trials</span>` : ""}`
    : sec === "youth" ? `${(X.looking || []).map(d => `<span class="chip open-badge">${esc(d)}</span>`).join("")}${(X.levels || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}`
    : `${R.committed ? `<span class="chip str">✅ Committed${R.committedTo ? " to " + esc(R.committedTo) : ""}</span>` : `<span class="chip open-badge">Uncommitted</span>`}${(R.divisions || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}`;
  const listed = !!X.searchable, needsPublic = sec !== "youth", isPub = visOf(pr) === "public";
  const status = !listed ? `${SECTIONS[sec].search} is off. Turn it on under Edit ${SECTIONS[sec].label.toLowerCase()} details so ${who} can find ${esc(p.name)} and get in touch.`
    : needsPublic && !isPub ? `${SECTIONS[sec].search} is on, but the profile is Private, so ${who} can't find it yet.`
    : `✓ ${Who} can find this profile in ${APP_NAME} search.${sec === "youth" && !adult ? " They see " + esc(shortName(p.name)) + ", not the full name." : ""}`;
  const head = `<div class="card pcard recruit-head">
    <div class="photo-wrap">${photoHtml(pr, p)}</div>
    <div class="stack">
      <div class="row between">
        <div class="stack" style="gap:2px"><span class="eyebrow">Recruitment Profile${pub ? "" : " · " + SECTIONS[sec].label}</span><h1>${esc(p.name)}</h1>
          <p class="muted">${[sec === "college" && R.gradYear ? "Class of " + R.gradYear : "", clubName, p.teamId && p.clubId && !pub ? teamName(p.teamId) : "", age != null ? "Age " + age : ""].filter(Boolean).map(esc).join(" · ")}</p></div>
        ${pub ? "" : !adult ? `<div class="vis"><span class="pill plain" title="Public links start at ${RECRUIT_AGE}">🔒 No public link under ${RECRUIT_AGE}</span></div>` : ed ? visSwitch(p, pr) : `<div class="vis"><span class="pill ${VIS[visOf(pr)].cls}">${VIS[visOf(pr)].icon} ${VIS[visOf(pr)].label}</span></div>`}
      </div>
      <div class="chips">${positions.map((k,i) => posChip(k, i===0)).join("")}${secChips}</div>
      ${sec === "college" && R.colleges ? `<p class="small"><b>Interested in:</b> ${esc(R.colleges)}</p>` : ""}
      ${sec === "youth" && X.currentLevel ? `<p class="small"><b>Plays now:</b> ${esc(X.currentLevel)}</p>` : ""}
      ${ed ? `<p class="small listing-status ${listed && (!needsPublic || isPub) ? "on" : "muted"}">${status}</p>` : ""}
      ${facts.length ? `<div class="facts">${facts.map(([k,v]) => `<div class="fact"><span class="small muted">${k}</span><b>${esc(v)}</b></div>`).join("")}</div>` : ed ? `<p class="small muted">Add the details ${who} look for under Edit ${SECTIONS[sec].label.toLowerCase()} details.</p>` : ""}
      ${R.summary || pr.bio ? `<p style="max-width:65ch">${esc(R.summary || pr.bio)}</p>` : ""}
      ${strengths.length ? `<div class="chips">${strengths.map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div>` : ""}
      ${R.contact && (pub || sec !== "youth") ? `<p class="small">📧 Coaches can contact the family at <a href="mailto:${esc(R.contact)}">${esc(R.contact)}</a></p>` : ""}
      ${ed ? `<div class="row"><button class="btn" data-act="modal" data-m="${sec === "pro" ? "proDetails" : sec === "youth" ? "youthDetails" : "recruitDetails"}" data-player="${esc(p.id)}">Edit ${SECTIONS[sec].label.toLowerCase()} details</button>${adult && pr.slug ? `<button class="btn ghost sm" data-act="copy" data-text="${esc(APP_URL + "#profile-" + pr.slug)}">Copy profile link</button><a class="btn ghost sm" href="#profile-${esc(pr.slug)}" data-act="previewPublic" data-slug="${esc(pr.slug)}">See what coaches see</a>` : ""}</div>
        <p class="small muted">Photo, positions, strengths and the short bio come from the player profile. Videos, highlights, stats, club history and references below are shared by all three sections.</p>` : ""}
    </div>
  </div>`;

  const hls = (R.highlights || []).map((h, i) => ({...h, i})).sort((a,b) => (+b.year||0) - (+a.year||0));
  const hlCard = `<div class="card stack">
    <div class="row between"><h2>Career highlights</h2>${ed ? `<button class="btn sm" data-act="modal" data-m="highlight" data-player="${esc(p.id)}">Add highlight</button>` : ""}</div>
    ${hls.length ? `<div class="list">${hls.map(h => `<div class="hl"><div class="row between"><b>🏆 ${esc(h.title)}</b><span class="small muted num">${esc(h.year || "")}</span></div>${h.details ? `<p class="small muted">${esc(h.details)}</p>` : ""}${ed ? `<div><button class="btn ghost sm" data-act="delHighlight" data-id="${esc(p.id)}" data-i="${h.i}">Remove</button></div>` : ""}</div>`).join("")}</div>`
      : empty(ed ? "Add trophies, selections, awards, captaincies and standout moments." : "No highlights added yet.")}
  </div>`;

  const stats = (R.stats || []).map((x, i) => ({...x, i}));
  const showCs = stats.some(x => x.cleanSheets !== "" && x.cleanSheets != null);
  const statCard = `<div class="card stack">
    <div class="row between"><h2>Season stats</h2>${ed ? `<button class="btn sm" data-act="modal" data-m="stat" data-player="${esc(p.id)}">Add season</button>` : ""}</div>
    ${stats.length ? `<div class="tbl-wrap"><table class="stats"><thead><tr><th>Season</th><th>Team</th><th class="num" title="Games played">GP</th><th class="num" title="Goals">G</th><th class="num" title="Assists">A</th>${showCs ? `<th class="num" title="Clean sheets">CS</th>` : ""}${ed ? "<th></th>" : ""}</tr></thead>
      <tbody>${stats.map(x => `<tr><td>${esc(x.season)}</td><td>${esc(x.team || "")}</td><td class="num">${esc(x.games ?? "")}</td><td class="num">${esc(x.goals ?? "")}</td><td class="num">${esc(x.assists ?? "")}</td>${showCs ? `<td class="num">${esc(x.cleanSheets ?? "")}</td>` : ""}${ed ? `<td><button class="btn ghost sm" data-act="delStat" data-id="${esc(p.id)}" data-i="${x.i}">Remove</button></td>` : ""}</tr>`).join("")}</tbody></table></div>`
      : empty(ed ? "Add games, goals, assists (and clean sheets for keepers) for each season." : "No stats added yet.")}
  </div>`;

  return `${head}<div class="grid2"><div class="stack" style="gap:20px">${vidCard}${hlCard}${statCard}</div><div class="stack" style="gap:20px">${comCard}${histCard}</div></div>`;
}

/* ---------- finding players: college coaches, pro scouts and club coaches (youth) ---------- */
const SL_STATUS = [["watching","Watching"],["contacted","Contacted"],["evaluating","Evaluating"],["offered","Offered"],["committed","Committed"],["passed","Passed"]];
const SCOUT_COPY = {
  college:{intro:`Players aged ${RECRUIT_AGE}+ whose families made their Recruitment Profile public and opted in to college coach search.`, q:"Name, high school, major…",
    none:`Try fewer filters. Players appear once they're ${RECRUIT_AGE} or older and their family makes the Recruitment Profile public and opts in to college coach search.`,
    private:"Your private list. Other coaches, even at your school, don't see it.", hidden:"The family has stopped sharing this profile with college coaches, so details are hidden.",
    msg:"Introduce yourself and your program, what you liked in the profile, and next steps such as an ID camp, a visit or a call.", sent:"Message sent. The family will reply to your school email.",
    note:"e.g. Watched at the ECNL showcase; strong in the air"},
  pro:{intro:`Players aged ${RECRUIT_AGE}+ whose families made their Recruitment Profile public and opted in to pro scout search.`, q:"Name, nationality, keywords…",
    none:`Try fewer filters. Players appear once they're ${RECRUIT_AGE} or older and their family makes the Recruitment Profile public and opts in to pro scout search.`,
    private:"Your private list. Nobody else sees it.", hidden:"The family has stopped sharing this profile with pro scouts, so details are hidden.",
    msg:"Introduce yourself and your club or organization, what you liked in the profile, and the next step you're offering, such as a trial or a call with the family.", sent:"Message sent. The family will reply to your email.",
    note:"e.g. Watched at regionals; invite to the March trial"},
  youth:{intro:"Players of any age whose parents opted in to youth club search. Under-16s are shown by first name and last initial, and players already at your club aren't listed.", q:"First name or keywords…",
    none:"Try fewer filters. Players appear once a parent creates a Recruitment Profile and turns on youth club search.",
    private:"Your private list. Other coaches, even at your club, don't see it.", hidden:"The family has stopped sharing this profile with club coaches, so details are hidden.",
    msg:"Introduce yourself, your club and team, and the next step you're offering, such as a tryout date, a training session to join or a guest spot.", sent:"Message sent. The family will reply to your email.",
    note:"e.g. Saw at the spring tournament; invite to U13 tryouts"}};
function scoutBody(){
  if(isCollege() && !S.college && !S.collegeLoaded){ S.collegeLoaded = true; schedule("college"); }
  if(isPro()){
    if(!S.pro) return S.proLoaded ? proMissing() : `<div class="card"><p>Loading your account…</p></div>`;
    if(S.view === "settings") return settingsView();
    if(S.pro.status !== "approved") return proPending();
  }
  if(isCollege() && S.college && S.college.status && S.college.status !== "approved"){   /* waiting for NextPass staff */
    if(S.view === "settings") return settingsView();
    return collegePending();
  }
  if(S.view === "dash") return scoutHome();
  if(S.view === "shortlist") return shortlistHtml() + `<div class="card stack"><h2>Messages you've sent</h2>${sentList(isPro() ? "None yet. Families reply to your email." : "None yet. Families reply to your school email.")}</div>`;
  if(S.view === "settings") return settingsView();
  if(S.view === "opps") return oppsView();
  if(S.view === "network") return networkView();
  return scoutView();
}
function collegePending(){
  const c = S.college, dec = c.status === "declined";
  return `<div class="card stack" style="max-width:640px">
    <span class="pill ${dec ? "bad" : "warn"}" style="align-self:flex-start">${dec ? "Not approved" : "Waiting for approval"}</span>
    <h1>${dec ? "Your college coach account wasn't approved" : "Thanks, " + esc((c.name || "").split(" ")[0] || "coach") + ". We're checking your details"}</h1>
    <p>${dec ? `We couldn't confirm your role at <b>${esc(c.school)}</b>. If something on your account is wrong, fix it in Account settings (the gear at the top) and it goes back for another look.`
      : `${APP_NAME} staff approve every college coach before they can see players, because players listed are 16 and 17 as well as adults. We'll check your role at <b>${esc(c.school)}</b> and may email you at <b>${esc(c.email)}</b>.`}</p>
    <p class="small muted">Until then you can't search for players, message families or list opportunities. This page updates by itself once you're approved.</p>
    <div class="row"><button class="btn" data-act="go" data-view="settings">Check my details</button><a class="btn ghost" href="/contact">Contact us</a></div>
  </div>`;
}
function proMissing(){ return `<div class="card stack"><h2>Your scout details can't be found</h2><p class="muted">Sign out and back in. If that doesn't help, contact us.</p><div><button class="btn" data-act="signOut">Sign out</button></div></div>`; }
function proPending(){
  const s = S.pro, dec = s.status === "declined";
  return `<div class="card stack" style="max-width:640px">
    <span class="pill ${dec ? "bad" : "warn"}" style="align-self:flex-start">${dec ? "Not approved" : "Waiting for approval"}</span>
    <h1>${dec ? "Your scout account wasn't approved" : "Thanks, " + esc(s.name.split(" ")[0] || "scout") + ". We're checking your details"}</h1>
    <p>${dec ? `We couldn't confirm your role at <b>${esc(s.org)}</b>. If something on your account is wrong, fix it in Account settings (the gear at the top) and it goes back for another look.`
      : `${APP_NAME} approves every pro scout by hand before they can see players, because the players listed are 16 and 17 as well as adults. We'll check your role at <b>${esc(s.org)}</b> and may email you at <b>${esc(s.email)}</b>.`}</p>
    <p class="small muted">Until then you can't search for players or message families. This page updates by itself once you're approved.</p>
    <div class="row"><button class="btn" data-act="go" data-view="settings">Check my details</button><a class="btn ghost" href="/contact">Contact us</a></div>
  </div>`;
}
function markScout(pid, ch){ if(S.scout && S.scout.res){ S.scout.res = S.scout.res.map(r => r.playerId === pid ? {...r, ...ch} : r); render(); } }
async function runScout(){
  const f = (S.scout && S.scout.f) || {}, sec = mySection();
  S.scout = {...(S.scout || {}), f, loading:true}; render();
  try {
    const pos = f.pos ? [f.pos] : [];
    const data = sec === "pro" ? await rpc("search_pro", {q:f.q || "", p_positions:pos, age_min:f.amin ?? null, age_max:f.amax ?? null, p_foot:f.foot || "", p_status:f.status || "", p_level:f.level || "", p_location:f.loc || "", video_only:!!f.video})
      : sec === "youth" ? await rpc("search_youth", {q:f.q || "", p_positions:pos, p_birth_year:f.by ?? null, p_level:f.level || "", p_looking:f.looking || "", p_location:f.loc || "", video_only:!!f.video})
      : await rpc("search_recruits", {q:f.q || "", p_positions:pos, grad:f.grad ?? null, gpa_min:f.gpa ?? null,
          p_division:f.div || "", p_league:f.league || "", p_foot:f.foot || "", p_location:f.loc || "", uncommitted_only:!!f.uncommitted, video_only:!!f.video});
    S.scout = {...S.scout, res:(data || []).filter(Boolean).map(camel), loading:false, error:false};
  } catch(e){ console.error(e); S.scout = {...S.scout, res:[], loading:false, error:true}; }
  render();
}
function scoutPhoto(r){ return r.photo ? `<img class="photo" src="${esc(blobUrl(r.photo))}" alt="" data-initials="${esc(initials(r.name))}">` : `<div class="photo ph" aria-hidden="true">${esc(initials(r.name || "?"))}</div>`; }
/* the one-line facts and chips for a player, by section */
function scoutMeta(r, sec){
  const pro = r.pro || {}, yo = r.youth || {};
  if(sec === "pro") return [r.age != null ? "Age " + r.age : "", r.height || "", r.foot ? r.foot + " foot" : "", r.location || "", pro.nationality || ""].filter(Boolean);
  if(sec === "youth") return [r.birthYear ? "Born " + r.birthYear : "", yo.area || r.location || "", r.foot ? r.foot + " foot" : ""].filter(Boolean);
  return [r.gradYear ? "Class of " + r.gradYear : "", r.age != null ? "Age " + r.age : "", r.gpa ? "GPA " + r.gpa : "", r.location || ""].filter(Boolean);
}
function scoutChips(r, sec){
  const pro = r.pro || {}, yo = r.youth || {};
  const extra = sec === "pro" ? `${pro.status ? `<span class="chip ${pro.status === "Under contract" ? "str" : "open-badge"}">${esc(pro.status)}</span>` : ""}${(pro.levels || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}${pro.trials ? `<span class="chip">Open to trials</span>` : ""}`
    : sec === "youth" ? `${(yo.looking || []).map(d => `<span class="chip open-badge">${esc(d)}</span>`).join("")}${(yo.levels || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}`
    : `${r.committed ? `<span class="chip str">✅ Committed${r.committedTo ? " to " + esc(r.committedTo) : ""}</span>` : `<span class="chip open-badge">Uncommitted</span>`}${(r.divisions || []).map(d => `<span class="chip">${esc(d)}</span>`).join("")}`;
  return `${(r.positions || []).slice(0,4).map((k,i) => posChip(k, i===0)).join("")}${extra}${r.videos ? `<span class="chip">🎥 ${r.videos}</span>` : ""}${r.highlights ? `<span class="chip">🏆 ${r.highlights}</span>` : ""}`;
}
const viewBtn = (r, sec) => sec === "youth" ? `<button class="btn sm" data-act="youthOpen" data-player="${esc(r.playerId)}">View profile</button>` : r.slug ? `<a class="btn sm" href="#profile-${esc(r.slug)}">View profile</a>` : "";
function scoutCard(r){
  const sec = mySection();
  return `<div class="card scout-card">
    <div class="scout-top">${scoutPhoto(r)}
      <div class="stack" style="gap:2px;min-width:0"><b class="scout-name">${esc(r.name)}</b>
        <span class="small muted">${scoutMeta(r, sec).map(esc).join(" · ")}</span>
        <span class="small">${esc([r.clubName, r.league].filter(Boolean).join(" · ") || "No current club")}</span></div></div>
    <div class="chips">${scoutChips(r, sec)}</div>
    ${r.summary ? `<p class="small">${esc(r.summary)}</p>` : ""}
    <div class="row scout-actions">
      ${viewBtn(r, sec)}
      ${r.shortlisted ? `<button class="btn ghost sm" data-act="${isStaff() ? "rview" : "go"}" data-view="shortlist" data-id="shortlist">★ Shortlisted</button>` : `<button class="btn sm" data-act="shortlistAdd" data-player="${esc(r.playerId)}">☆ Shortlist</button>`}
      ${r.contacted ? `<span class="pill good">Message sent</span>` : `<button class="btn primary sm" data-act="modal" data-m="interest" data-player="${esc(r.playerId)}">I'm interested</button>`}
    </div>
  </div>`;
}
function scoutFilters(f, sec){
  const y = new Date().getFullYear(), sel = (id, name, label, opts, cur, any) => `<label class="f" for="${id}">${label}<select id="${id}" name="${name}" data-autosubmit="1"><option value="">${any}</option>${opts.map(o => `<option ${cur===o?"selected":""}>${o}</option>`).join("")}</select></label>`;
  const foot = `<label class="f" for="sc-foot">Stronger foot<select id="sc-foot" name="foot" data-autosubmit="1">${[["","Any"],["Right","Right"],["Left","Left"],["Both","Both"]].map(([v,l]) => `<option value="${v}" ${f.foot===v?"selected":""}>${l}</option>`).join("")}</select></label>`;
  const mid = sec === "pro" ? `<div class="grid2" style="gap:10px">
      <label class="f" for="sc-amin">Min age<input type="number" id="sc-amin" name="amin" min="${RECRUIT_AGE}" max="40" value="${esc(f.amin ?? "")}" placeholder="${RECRUIT_AGE}"></label>
      <label class="f" for="sc-amax">Max age<input type="number" id="sc-amax" name="amax" min="${RECRUIT_AGE}" max="40" value="${esc(f.amax ?? "")}" placeholder="Any"></label>
    </div>${sel("sc-level", "level", "Interested in", PRO_LEVELS, f.level, "Any level")}${sel("sc-status", "status", "Status", PRO_STATUS, f.status, "Any status")}${foot}
    <label class="f" for="sc-loc">Location or nationality<input type="text" id="sc-loc" name="loc" maxlength="60" value="${esc(f.loc || "")}" placeholder="City, state or country"></label>`
    : sec === "youth" ? `<label class="f" for="sc-by">Birth year<input type="number" id="sc-by" name="by" min="${y - 19}" max="${y - 4}" value="${esc(f.by ?? "")}" placeholder="Any, e.g. ${y - 12}"></label>
    ${sel("sc-level", "level", "Level they play", YOUTH_LEVELS, f.level, "Any level")}${sel("sc-looking", "looking", "Looking for", YOUTH_LOOKING, f.looking, "Anything")}
    <label class="f" for="sc-loc">Area<input type="text" id="sc-loc" name="loc" maxlength="60" value="${esc(f.loc || "")}" placeholder="City or neighborhood"></label>`
    : `<div class="grid2" style="gap:10px">
      <label class="f" for="sc-grad">Class of<input type="number" id="sc-grad" name="grad" min="${y - 1}" max="${y + 4}" value="${esc(f.grad ?? "")}" placeholder="Any"></label>
      <label class="f" for="sc-gpa">Min GPA<input type="number" id="sc-gpa" name="gpa" min="0" max="5" step="0.1" value="${esc(f.gpa ?? "")}" placeholder="Any"></label>
    </div>${sel("sc-div", "div", "Interested in", DIVISIONS, f.div, "Any division")}${sel("sc-league", "league", "Club league", LEAGUES, f.league, "Any league")}${foot}
    <label class="f" for="sc-loc">Location<input type="text" id="sc-loc" name="loc" maxlength="60" value="${esc(f.loc || "")}" placeholder="City or state"></label>
    <label class="check" for="sc-unc"><input type="checkbox" id="sc-unc" name="uncommitted" data-autosubmit="1" ${f.uncommitted?"checked":""}> Uncommitted only</label>`;
  return `<form class="card scout-filters" data-form="scoutSearch">
    <label class="f" for="sc-q">Search<input type="search" id="sc-q" name="q" maxlength="60" value="${esc(f.q || "")}" placeholder="${SCOUT_COPY[sec].q}"></label>
    <label class="f" for="sc-pos">Position<select id="sc-pos" name="pos" data-autosubmit="1"><option value="">Any position</option>${FIELD_POSITIONS.map(([k,l]) => `<option value="${k}" ${f.pos===k?"selected":""}>${k} – ${l}</option>`).join("")}</select></label>
    ${mid}
    <label class="check" for="sc-video"><input type="checkbox" id="sc-video" name="video" data-autosubmit="1" ${f.video?"checked":""}> Has highlight video</label>
    <div class="row"><button class="btn primary" type="submit">Search</button>${Object.values(f).some(v => v !== "" && v != null && v !== false) ? `<button class="btn ghost sm" type="button" data-act="scoutClear">Clear filters</button>` : ""}</div>
  </form>`;
}
function scoutView(){
  if(!S.scout || (!S.scout.res && !S.scout.loading)) setTimeout(runScout, 0);
  const f = (S.scout && S.scout.f) || {}, sec = mySection(), c = S.college || {}, ps = S.pro || {};
  const who = sec === "college" ? [c.school, c.program, c.division].filter(Boolean).join(" · ") : sec === "pro" ? [ps.org, ps.orgType].filter(Boolean).join(" · ") : (S.club || {}).name || "";
  const head = `<div class="stack" style="gap:4px">${isStaff() ? "" : "<h1>Find players</h1>"}<p class="muted small${isStaff() ? " panel-note" : ""}">${who ? esc(who) + ". " : ""}${SCOUT_COPY[sec].intro}</p></div>`;
  const sc = S.scout || {};
  const results = sc.loading && !sc.res ? `<div class="card"><p class="muted">Searching…</p></div>`
    : sc.error ? `<div class="card stack"><p>Search didn't work. Try again in a moment.</p></div>`
    : !(sc.res || []).length ? `<div class="locked"><h2 class="h3">No players match</h2><p class="muted">${SCOUT_COPY[sec].none}</p></div>`
    : `<p class="small muted">${sc.res.length} player${sc.res.length===1?"":"s"}${sc.res.length >= 60 ? " (showing the 60 most recently updated; narrow your filters)" : ""}</p><div class="scout-grid">${sc.res.map(scoutCard).join("")}</div>`;
  return head + `<div class="scout-layout">${scoutFilters(f, sec)}<div class="stack" style="gap:12px">${results}</div></div>`;
}
function shortlistHtml(){
  const all = S.shortlist || [], sec = mySection(), staff = isStaff();
  const head = `<div class="stack" style="gap:4px">${staff ? "" : "<h1>Shortlist</h1>"}<p class="muted small">${SCOUT_COPY[sec].private}</p></div>`;
  if(!all.length) return head + `<div class="locked"><h2 class="h3">Your shortlist is empty</h2><p class="muted">Use ☆ Shortlist on any player in Find players.</p><button class="btn primary" data-act="${staff ? "rview" : "go"}" data-view="scout" data-id="find">Find players</button></div>`;
  const fl = S.slFilter || "all";
  const list = all.filter(x => fl === "all" || x.status === fl);
  const counts = Object.fromEntries(SL_STATUS.map(([k]) => [k, all.filter(x => x.status === k).length]));
  return head + `<div class="filters" role="group" aria-label="Filter by status"><button data-act="slFilter" data-id="all" aria-pressed="${fl==="all"}">All ${all.length}</button>${SL_STATUS.filter(([k]) => counts[k]).map(([k,l]) => `<button data-act="slFilter" data-id="${k}" aria-pressed="${fl===k}">${l} ${counts[k]}</button>`).join("")}</div>
  <div class="stack" style="gap:12px">${list.map(x => `<div class="card sl-item">
      <div class="scout-top">${scoutPhoto(x)}
        <div class="stack" style="gap:2px;min-width:0"><b class="scout-name">${esc(x.name)}</b>
          ${x.shared ? `<span class="small muted">${scoutMeta(x, sec).map(esc).join(" · ")}</span>
          <div class="chips">${(x.positions || []).slice(0,4).map((k,i) => posChip(k, i===0)).join("")}${x.committed ? `<span class="chip str">✅ Committed</span>` : ""}</div>`
          : `<span class="small muted">${SCOUT_COPY[sec].hidden}</span>`}
          <span class="small muted">Added ${esc(relDays(new Date(x.createdAt).toLocaleDateString("en-CA")).toLowerCase())}${x.contacted ? " · You sent a message" : ""}</span>
        </div>
        <div class="row" style="margin-left:auto;align-self:flex-start">${x.shared ? viewBtn(x, sec) : ""}
          ${x.shared && !x.contacted ? `<button class="btn primary sm" data-act="modal" data-m="interest" data-player="${esc(x.playerId)}">I'm interested</button>` : ""}</div>
      </div>
      <form class="sl-form college" data-form="slSave" data-id="${esc(x.id)}">
        <label class="f" for="sl-st-${esc(x.id)}">Status<select id="sl-st-${esc(x.id)}" name="status">${SL_STATUS.map(([k,l]) => `<option value="${k}" ${x.status===k?"selected":""}>${l}</option>`).join("")}</select></label>
        <label class="f sl-note" for="sl-no-${esc(x.id)}">Notes<input type="text" id="sl-no-${esc(x.id)}" name="note" maxlength="1000" value="${esc(x.note || "")}" placeholder="${SCOUT_COPY[sec].note}"></label>
        <div class="row"><button class="btn sm" type="submit">Save</button><button class="btn ghost sm" type="button" data-act="shortlistRemove" data-id="${esc(x.id)}">Remove</button></div>
      </form>
    </div>`).join("") || `<p class="muted">No players with this status.</p>`}</div>`;
}
const sentList = empty => { const sent = (S.interest || []).filter(i => i.coachId === S.uid);
  return sent.length ? `<div class="list">${sent.map(i => `<div class="req"><div class="stack" style="gap:4px"><span><b>${esc(mySection() === "youth" ? shortName(i.playerName) : i.playerName)}</b> <span class="small muted">${esc(relDays(new Date(i.createdAt).toLocaleDateString("en-CA")))}</span></span><span class="small">“${esc(i.message)}”</span><span class="small muted">${i.status === "new" ? "Not read yet" : "Read by the family"}</span></div></div>`).join("")}</div>` : `<p class="muted">${empty}</p>`; };
const shortName = n => { const w = String(n || "").trim().split(/\s+/); return w.length > 1 ? w[0] + " " + w[w.length - 1][0] + "." : w[0] || ""; };
/* the college coach's program details, on Account settings */
const collegeForm = () => { const c = S.college || {}, st = c.status || "approved";
  return `<form class="card stack" data-form="collegeEdit"><div class="row between"><h2>Your program</h2><span class="pill ${st === "approved" ? "good" : st === "declined" ? "bad" : "warn"}">${st === "approved" ? "Approved" : st === "declined" ? "Not approved" : "Waiting for approval"}</span></div>
      ${collegeFields(c)}
      <p class="small muted">Families see your name, title, school, program, division and school email (${esc(c.email || "")}) when you message them.</p>
      <div><button class="btn primary" type="submit">Save</button></div></form>`; };
const collegeFields = (c = {}) => `<label class="f" for="cl-name">Your name<input type="text" id="cl-name" name="name" required maxlength="60" autocomplete="name" value="${esc(c.name || "")}"></label>
      <label class="f" for="cl-title">Title<input type="text" id="cl-title" name="title" maxlength="80" value="${esc(c.title || "")}" placeholder="e.g. Assistant Coach"></label>
      <label class="f" for="cl-school">College or university<input type="text" id="cl-school" name="school" required maxlength="100" value="${esc(c.school || "")}" placeholder="e.g. State University"></label>
      <div class="grid2" style="gap:14px">
        <label class="f" for="cl-program">Program<select id="cl-program" name="program">${["Men's Soccer","Women's Soccer","Men's & Women's Soccer"].map(x => `<option ${c.program===x?"selected":""}>${x}</option>`).join("")}</select></label>
        <label class="f" for="cl-div">Division<select id="cl-div" name="division" required><option value="">Choose…</option>${[...DIVISIONS, "Other"].map(d => `<option ${c.division===d?"selected":""}>${d}</option>`).join("")}</select></label>
      </div>`;
/* the pro scout's details, on Account settings */
const proForm = () => { const s = S.pro || {}, st = s.status;
  return `<form class="card stack" data-form="proEdit"><div class="row between"><h2>Your details</h2><span class="pill ${st === "approved" ? "good" : st === "declined" ? "bad" : "warn"}">${st === "approved" ? "Approved" : st === "declined" ? "Not approved" : "Waiting for approval"}</span></div>
      ${proFields(s)}
      <p class="small muted">Families see your name, title, organization and email (${esc(s.email || "")}) when you message them.${st === "approved" ? " If you change your organization, your account goes back for approval." : ""}</p>
      <div><button class="btn primary" type="submit">Save</button></div></form>`; };
const proFields = (s = {}) => `<label class="f" for="ps-name">Your name<input type="text" id="ps-name" name="name" required maxlength="60" autocomplete="name" value="${esc(s.name || "")}"></label>
      <label class="f" for="ps-title">Title<input type="text" id="ps-title" name="title" maxlength="80" value="${esc(s.title || "")}" placeholder="e.g. Head of Recruitment"></label>
      <label class="f" for="ps-org">Club or organization<input type="text" id="ps-org" name="org" required maxlength="100" value="${esc(s.org || "")}" placeholder="e.g. FC Cincinnati Academy"></label>
      <div class="grid2" style="gap:14px">
        <label class="f" for="ps-type">Type<select id="ps-type" name="orgType" required><option value="">Choose…</option>${ORG_TYPES.map(x => `<option ${s.orgType===x?"selected":""}>${x}</option>`).join("")}</select></label>
        <label class="f" for="ps-region">League or country<input type="text" id="ps-region" name="region" maxlength="80" value="${esc(s.region || "")}" placeholder="e.g. MLS NEXT Pro"></label>
      </div>
      <label class="f" for="ps-about">How can we confirm your role? (optional)<textarea id="ps-about" name="about" maxlength="600" rows="3" placeholder="A staff page link, your club email, or someone at the club we can ask.">${esc(s.about || "")}</textarea></label>`;

/* club coaches: the Recruit tab (youth clubs section) */
const STAFF_SEC_COPY = {
  college:`Players aged ${RECRUIT_AGE} and over can list a Recruitment Profile in the college coach search. The family decides if it's listed; you can help with references.`,
  pro:`Players aged ${RECRUIT_AGE} and over can list a Recruitment Profile for approved pro scouts and academies. The family decides if it's listed; you can help with references.`};
function staffSectionView(sec){
  const all = S.players.slice().sort((a,b) => String(a.name).localeCompare(String(b.name)));
  const older = all.filter(p => { const a = playerAge(p); return a != null && a >= RECRUIT_AGE; });
  const younger = all.length - older.length;
  const rows = older.map(p => {
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, X = (sec === "college" ? R : R[sec]) || {};
    const listed = R.created && X.searchable && visOf(pr) === "public";
    const refs = S.comments.filter(c => c.playerId === p.id && c.kind === "reference").length;
    const st = !R.created ? `<span class="pill plain">No profile yet</span>` : listed ? `<span class="pill good">Listed</span>` : `<span class="pill warn">Profile, not listed</span>`;
    return `<tr data-act="openRec" data-id="${esc(p.id)}" data-sec="${sec}" tabindex="0"><td><div class="pname">${esc(p.name)}</div><div class="small muted">${esc(posText(p))}</div></td>
      <td>${esc(teamName(p.teamId))}</td><td class="num">${esc(playerAge(p))}</td><td>${st}</td><td class="num">${refs || '<span class="muted">None</span>'}</td></tr>`;
  }).join("");
  return `<div class="stack" style="gap:4px"><h1>${SECTIONS[sec].label} recruiting</h1><p class="muted small">${STAFF_SEC_COPY[sec]}</p></div>
  <div class="card stack">
    ${older.length ? `<div class="tbl-wrap"><table><thead><tr><th>Player</th><th>Team</th><th>Age</th><th>${SECTIONS[sec].label} profile</th><th>References</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<p class="muted">None of your players are ${RECRUIT_AGE} or over yet.</p>`}
    ${younger ? `<p class="small muted">${younger} younger player${younger===1?"":"s"} can be listed from ${RECRUIT_AGE}. References you write now carry over.</p>` : ""}
  </div>`;
}
function staffRecruit(){
  tourMark("recruit");
  if(curSec() !== "youth") return staffSectionView(curSec());
  const v = ["find","shortlist","sent"].includes(S.rview) ? S.rview : "find", n = (S.shortlist || []).length;
  const tabs = `<div class="subtabs level-tabs" role="tablist" aria-label="Recruit">${[["find","Find players"],["shortlist","Shortlist" + (n ? " · " + n : "")],["sent","Messages sent"]].map(([k,l]) => `<button role="tab" data-act="rview" data-id="${k}" aria-selected="${v===k}">${l}</button>`).join("")}</div>`;
  const body = v === "shortlist" ? shortlistHtml() : v === "sent" ? `<div class="card stack"><h2>Messages you've sent</h2><p class="small muted">Families see your name, your club and your email, and reply by email.</p>${sentList("None yet.")}</div>` : scoutView();
  return `<div class="stack" style="gap:4px"><h1>Youth recruiting</h1><p class="muted small">Find players for your teams in the Youth clubs section. Parents choose to be listed, and can turn it off at any time.</p></div>${tabs}${body}`;
}
/* NextPass owners: approve pro scouts */
function scoutApprovals(){ return S.owner ? scoutApprovalsCard() + reportsCard() : ""; }
function scoutApprovalsCard(){
  if(!S.owner) return "";
  const all = S.scouts || [], pend = all.filter(x => x.status === "pending"), rest = all.filter(x => x.status !== "pending");
  const row = x => `<div class="req"><div class="stack" style="gap:4px"><span><span class="pill plain">${x.kind === "club" ? "New club" : x.kind === "college" ? "College coach" : "Pro scout"}</span> <b>${esc(x.name)}</b>${x.title ? ", " + esc(x.title) : ""} <span class="pill ${x.status === "approved" ? "good" : x.status === "declined" ? "bad" : "warn"}">${x.status === "approved" ? "Approved" : x.status === "declined" ? "Declined" : "Waiting"}</span></span>
      <span class="small"><b>${esc(x.org)}</b>${x.orgType ? " · " + esc(x.orgType) : ""}${x.region ? " · " + esc(x.region) : ""}</span>
      <span class="small">✉️ <a href="mailto:${esc(x.email)}">${esc(x.email)}</a> <span class="muted">· asked ${esc(relDays(new Date(x.createdAt).toLocaleDateString("en-CA")).toLowerCase())}</span></span>
      ${x.about ? `<span class="small muted">“${esc(x.about)}”</span>` : ""}</div>
    <div class="row">${x.status !== "approved" ? `<button class="btn primary sm" data-act="decideScout" data-id="${esc(x.id)}" data-kind="${x.kind}" data-ok="1">Approve</button>` : ""}${x.status !== "declined" ? `<button class="btn ghost sm" data-act="decideScout" data-id="${esc(x.id)}" data-kind="${x.kind}" data-ok="">${x.status === "approved" ? "Remove access" : "Decline"}</button>` : ""}</div></div>`;
  return `<div class="card stack scout-approvals" style="grid-column:1/-1">
    <div class="row between"><h2>Approvals${pend.length ? ` <span class="badge">${pend.length}</span>` : ""}</h2><span class="pill plain">${APP_NAME} staff</span></div>
    <p class="small muted">New clubs, college coaches and pro scouts can't see any players until you approve them here. Check that the club is real, and that each person really works for the club, school or agency they name, before you approve.</p>
    ${pend.length ? `<div class="list">${pend.map(row).join("")}</div>` : `<p class="muted">Nobody is waiting.</p>`}
    ${rest.length ? `<details><summary class="small">Already decided (${rest.length})</summary><div class="list" style="margin-top:8px">${rest.map(row).join("")}</div></details>` : ""}
    ${clubBillingList()}
  </div>`;
}

/* family: the Recruiting tab, in three sections */
const SECTION_BLURB = {
  college:`For players aged ${RECRUIT_AGE} and over aiming for college soccer. College coaches approved by ${APP_NAME} staff can find the profile if you turn that on.`,
  pro:`For players aged ${RECRUIT_AGE} and over aiming for professional clubs and academies. Only scouts that ${APP_NAME} has approved one by one can find the profile, and only if you turn that on.`,
  youth:`For players of any age looking for a new club, tryouts or guest playing. Only coaches of clubs on ${APP_NAME} can find the profile, and only if you turn that on. Under-16s never get a public link.`};
/* what each recruiting path usually looks for; families can change the ticks */
const OPP_PLURAL = {tryout:"Tryouts", event:"Events", tournament:"Tournaments", combine:"Combines", showcase:"Showcases", id_camp:"ID camps", camp:"Camps", other:"Other events"};
const PATH_KINDS = {college:["id_camp","showcase","combine","event"], pro:["tryout","combine","showcase","event"], youth:["tryout","camp","tournament","event"]};
/* each player's recruiting choices are saved on the Recruitment Profile (recruit.paths, recruit.kinds),
   so they're the same after a refresh and on every device. Players can follow more than one path. */
const recOf = p => ((profileFor(p.id) || {}).recruit) || {};
function recPaths(p){
  const R = recOf(p);
  if(Array.isArray(R.paths)) return SECTION_KEYS.filter(k => R.paths.includes(k));
  const on = SECTION_KEYS.filter(k => k === "college" ? R.searchable : (R[k] || {}).searchable);   /* older profiles: the paths already switched on */
  return on.length ? on : [(playerAge(p) ?? 0) >= RECRUIT_AGE ? "college" : "youth"];
}
function recKindsFor(p){
  const R = recOf(p);
  if(Array.isArray(R.kinds)) return OPP_KINDS.map(k => k[0]).filter(k => R.kinds.includes(k));
  return [...new Set(recPaths(p).flatMap(k => PATH_KINDS[k]))];
}
/* save one change to the recruiting settings straight away, keeping everything else */
async function saveRec(p, change, ok){
  const pr = profileFor(p.id), R = (pr && pr.recruit) || {}, next = {...R, ...change(R)};
  if(pr) pr.recruit = next;               /* show it now; the save confirms it */
  render();
  return saveProfile(p, {recruit:next}, ok);
}
const recKinds = sec => PATH_KINDS[sec];
function recFindLine(p, k){
  const R = recOf(p), pr = profileFor(p.id) || {}, X = k === "college" ? R : (R[k] || {}), on = !!X.searchable;
  const age = playerAge(p) ?? 0, first = esc(String(p.name).split(" ")[0]);
  const why = !R.created ? "Create the Recruitment Profile below first."
    : k !== "youth" && age < RECRUIT_AGE ? `${SECTIONS[k].who[0].toUpperCase() + SECTIONS[k].who.slice(1)} can search from age ${RECRUIT_AGE}.`
    : k !== "youth" && on && visOf(pr) !== "public" ? `Turned on, but the profile is Private, so ${SECTIONS[k].who} can't find ${first} yet.`
    : on ? `${SECTIONS[k].who[0].toUpperCase() + SECTIONS[k].who.slice(1)} can find ${first} and send a message.` : `${SECTIONS[k].who[0].toUpperCase() + SECTIONS[k].who.slice(1)} can't find ${first} yet.`;
  const can = R.created && (k === "youth" || age >= RECRUIT_AGE), needPub = can && on && k !== "youth" && visOf(pr) !== "public";
  return `<div class="rec-find${on && can && !needPub ? " on" : ""}">
    <label class="check" for="rf-${k}"><input type="checkbox" id="rf-${k}" data-act="recFind" data-id="${k}" data-player="${esc(p.id)}" ${on && can ? "checked" : ""} ${can ? "" : "disabled"}>
      <span><b>${SECTIONS[k].label}:</b> let ${SECTIONS[k].who} find ${first}</span></label>
    <span class="small muted">${why}</span>
    ${needPub ? `<div class="rec-find-act"><button type="button" class="btn sm" data-act="setVis" data-player="${esc(p.id)}" data-v="public">Make the profile Public</button></div>` : ""}</div>`;
}
function recruitView(){
  const kids = S.players.filter(p => (S.me.playerIds || []).includes(p.id));
  const head = p => `<div class="row between"><div class="stack" style="gap:4px"><h1>Recruiting</h1><p class="muted small">Get seen by college coaches, pro scouts and youth clubs, and find tryouts, camps and showcases.</p></div>${p && kids.length > 1 ? playerSelect(kids, p, false) : ""}</div>`;
  if(!kids.length) return head(null) + `<div class="card stack"><h2>Add your player first</h2><div><button class="btn primary" data-act="modal" data-m="addChild">Add player</button></div></div>`;
  const p = kids.find(k => k.id === S.childId) || kids[0];
  const paths = recPaths(p), kinds = recKindsFor(p);
  const sec = SECTION_KEYS.includes(S.rsec) ? S.rsec : paths[0] || "college";
  if(!familyHasHome() && NO_PRICES) return head(p) + `<div class="locked stack"><h2>Recruiting isn't included in your account</h2>
    <p>Recruiting is included when your player's team is on a paid ${APP_NAME} plan.</p></div>`;
  if(!familyHasHome()) return head(p) + `<div class="locked stack"><h2>Recruiting comes with Full Access</h2>
    <p>It's included when your player's team is on a paid ${APP_NAME} plan. Otherwise, Full Access (${PRICES.family} a month) adds a Recruitment Profile for college coaches, pro scouts and youth clubs, plus tryouts, camps and showcases from coaches.</p>
    <div>${unlockBtn()}</div></div>`;
  /* 1. what the player is looking for: saved, and more than one path is fine */
  const first = esc(String(p.name).split(" ")[0]);
  const look = `<section class="card stack rec-look" aria-labelledby="look-h"><h2 id="look-h" class="h3">What is ${first} looking for?</h2>
    <p class="small muted">Pick as many as you like. ${APP_NAME} saves this for ${first}.</p>
    <div class="fchips" role="group" aria-label="Recruiting paths">${SECTION_KEYS.map(k => `<button type="button" class="fchip" data-act="recSec" data-id="${k}" data-player="${esc(p.id)}" aria-pressed="${paths.includes(k)}">${SECTIONS[k].label}</button>`).join("")}</div>
    ${paths.length ? `<div class="stack rec-finds" style="gap:8px">${paths.map(k => recFindLine(p, k)).join("")}</div>` : `<p class="small">Pick at least one path to see matching events.</p>`}
    <div class="stack" style="gap:6px"><span class="small"><b>Events to show</b></span>
    <div class="fchips" role="group" aria-label="Events to show">${OPP_KINDS.map(([k]) => `<button type="button" class="fchip" data-act="recKind" data-id="${k}" data-player="${esc(p.id)}" aria-pressed="${kinds.includes(k)}">${OPP_PLURAL[k]}</button>`).join("")}</div></div>
  </section>`;
  /* 2. opportunities that match */
  const today = new Date().toLocaleDateString("en-CA"), q = (S.recQ || "").trim().toLowerCase();
  const web = (S.found || []).filter(o => paths.includes(o.section)).map(o => ({...o, found:true}));
  const list = S.opps.concat(web).filter(o => (o.endsOn || o.startsOn) >= today && kinds.includes(o.kind)
      && (!q || [o.title, o.host, o.location, o.ages, o.details].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.title.localeCompare(b.title));
  const shown = S.recAll ? list : list.slice(0, 5);
  const opps = S.oppsMissing ? "" : `<section class="stack" aria-labelledby="ropp-h">
    <div class="row between" style="align-items:flex-end"><h2 id="ropp-h">Upcoming opportunities</h2>
      <form class="opp-search" data-form="recSearch" role="search"><label class="f small" for="rec-q">Search<input type="search" id="rec-q" name="q" value="${esc(S.recQ || "")}" placeholder="Place, club, school or age"></label><button class="btn" type="submit">Search</button></form></div>
    <p class="small muted" aria-live="polite">${list.length ? `${list.length} upcoming` : ""}</p>
    ${list.length ? `<div class="opp-list">${shown.map(oppCardHtml).join("")}</div>${list.length > shown.length ? `<div><button class="btn" data-act="recAll">Show all ${list.length}</button></div>` : ""}`
      : `<div class="card stack"><p class="muted">${kinds.length ? "Nothing coming up for these events yet. Tick more events above, or check back: coaches add new ones all the time." : "Tick at least one event above to see what's coming up."}</p>${q ? `<div><button class="btn" data-act="recClearQ">Clear the search</button></div>` : ""}</div>`}
    <p class="small muted">${web.length ? `Most listings come from coaches on ${APP_NAME}. Ones marked “Found online” are tryouts, combines and camps ${APP_NAME} finds on the web every week, linked to the host's own sign-up page.` : `Listings come from coaches on ${APP_NAME}.`} Check the details with the host before you sign up or pay.</p>
  </section>`;
  /* 3. interest and the recruitment profile for that path */
  const msgs = (S.interest || []).filter(i => i.status !== "archived" && (i.playerId === p.id || !i.playerId) && (paths.includes(secOf(i)) || secOf(i) === sec));
  const from = paths.length > 1 ? "coaches and scouts" : sec === "college" ? "colleges" : sec === "pro" ? "pro scouts" : "youth clubs";
  const intCard = msgs.length ? `<div class="card stack invites"><h2>Interest from ${from}${newInterest(sec).length ? ` <span class="badge">${newInterest(sec).length} new</span>` : ""}</h2>
    <p class="small muted">${sec === "college" ? "College coaches" : sec === "pro" ? "Approved pro scouts" : "Club coaches"} found a Recruitment Profile and want to hear from you. Reply from your own email; ${APP_NAME} never shares your contact details unless you added them to the profile.</p>
    <div class="list">${msgs.map(i => `<div class="req${i.status === "new" ? " is-new" : ""}"><div class="stack" style="gap:4px">
        <span><b>${esc(i.school)}</b>${i.program ? ` · ${esc(i.program)}` : ""}${i.division ? ` <span class="chip">${esc(i.division)}</span>` : ""} → <b>${esc(i.playerName)}</b></span>
        <span class="small muted">${esc(i.coachName)}${i.coachTitle ? ", " + esc(i.coachTitle) : ""} · ${esc(relDays(new Date(i.createdAt).toLocaleDateString("en-CA")))}</span>
        <span class="small">“${esc(i.message)}”</span>
        <span class="small">✉️ <a href="mailto:${esc(i.coachEmail)}?subject=${encodeURIComponent("Re: " + i.playerName + " – " + APP_NAME)}">${esc(i.coachEmail)}</a></span></div>
      <div class="row">${i.status === "new" ? `<button class="btn sm" data-act="markInterest" data-id="${esc(i.id)}" data-status="seen">Mark as read</button>` : ""}<button class="btn ghost sm" data-act="markInterest" data-id="${esc(i.id)}" data-status="archived">Archive</button></div></div>`).join("")}</div></div>` : "";
  return `${head(p)}
  ${look}
  ${myAppsCard(p)}
  ${opps}
  <h2 class="rec-path-h">${SECTIONS[sec].label} recruiting${kids.length > 1 ? ` · ${esc(p.name)}` : ""}</h2>
  ${paths.length > 1 || !paths.includes(sec) ? `<div class="seg rec-tabs" role="tablist" aria-label="Recruitment Profile section">${[...new Set([...paths, sec])].map(k => `<button type="button" role="tab" aria-selected="${k === sec}" class="${k === sec ? "on" : ""}" data-act="rsec" data-id="${k}">${SECTIONS[k].label}</button>`).join("")}</div>` : ""}
  ${intCard}
  ${recruitHtml(p, {editable:canEditProfile(p), section:sec})}`;
}
function visSwitch(p, pr){
  const v = visOf(pr), on = v === "public";
  return `<div class="vis-switch stack" style="gap:6px;align-items:flex-end">
    <div class="seg" role="radiogroup" aria-label="Profile visibility">
      <button type="button" role="radio" aria-checked="${on}" class="${on?"on":""}" data-act="setVis" data-player="${esc(p.id)}" data-v="public">🌐 Public</button>
      <button type="button" role="radio" aria-checked="${!on}" class="${!on?"on":""}" data-act="setVis" data-player="${esc(p.id)}" data-v="private">🔒 Private</button>
    </div>
    <span class="small muted" style="max-width:34ch;text-align:right">${on ? "Your full profile is visible to anyone with the link." : "Others only see your name, club and age."} <button type="button" class="linkish" data-act="modal" data-m="visibility" data-player="${esc(p.id)}">What's shared?</button></span>
  </div>`;
}
function hostOf(u){ try { return new URL(u).hostname.replace(/^www\./,""); } catch(_){ return "video site"; } }

/* ---------- team chat ---------- */
function myTeams(){
  const teams = S.teams.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  if(isStaff()) return teams;
  const ids = new Set(S.players.filter(p => (S.me.playerIds||[]).includes(p.id)).map(p => p.teamId));
  return teams.filter(t => ids.has(t.id));
}
const teamMsgs = tid => S.messages.filter(m => m.teamId === tid && !isBlocked(m.authorId));
function unreadFor(tid){
  const lr = (S.me && S.me.lastRead && S.me.lastRead[tid]) || 0;
  return teamMsgs(tid).filter(m => m.createdAt > lr && m.authorId !== S.uid).length;
}
function totalUnread(){ if(!S.me) return 0; return myTeams().reduce((n,t) => n + unreadFor(t.id), 0); }
let readPending = false;
async function markRead(){
  const tid = S.chatTeam; if(!tid || readPending || !S.canWrite) return;
  const ms = teamMsgs(tid); if(!ms.length) return;
  const newest = ms[ms.length-1].createdAt || 0;
  const lr = (S.me.lastRead && S.me.lastRead[tid]) || 0;
  if(newest <= lr || document.hidden) return;
  readPending = true;
  try { await S.db.doc("members/" + S.uid).update({lastRead:{...(S.me.lastRead||{}), [tid]:newest}}); } catch(_){}
  readPending = false;
}
document.addEventListener("visibilitychange", () => { if(!document.hidden && S.view === "messages" && S.msgKind === "team") markRead(); });
function msgTime(ts){ return new Date(ts).toLocaleTimeString(LOC,{hour:"numeric",minute:"2-digit"}); }
function dayLabel(ts){
  const d = new Date(ts).toLocaleDateString("en-CA");
  if(d === today()) return "Today";
  const y = new Date(); y.setDate(y.getDate()-1);
  if(d === y.toLocaleDateString("en-CA")) return "Yesterday";
  return new Date(ts).toLocaleDateString(LOC,{weekday:"short",month:"short",day:"numeric"});
}
/* ---------- safety: report, block, word filter (App Store 1.2 and Google Play user-generated content rules) ---------- */
const isBlocked = uid => !!uid && (S.blocks || []).some(b => b.blocked === uid);
/* swaps common swear words and slurs for asterisks before a message is posted (stored encoded so the list isn't plain text here) */
const BAD_WORDS = ["shpx","fuvg","ovgpu","phag","nffubyr","fyhg","jubeR","snttbg","snt","avttre","avttn","ergneq","qvpx","chffl","onfgneq","zbgureshpxre"]
  .map(w => w.replace(/[a-z]/gi, c => String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)).toLowerCase());
const BAD_RE = new RegExp("\\b(" + BAD_WORDS.map(w => w + "(?:s|es|ed|ing|er|ers|y|ty)?").join("|") + ")\\b", "gi");
const cleanText = t => String(t || "").replace(BAD_RE, w => w[0] + "*".repeat(Math.max(1, w.length - 1)));
const REPORT_REASONS = [["bullying","Bullying or harassment"],["inappropriate","Sexual or inappropriate"],["child_safety","A child's safety"],["spam","Spam or a scam"],["other","Something else"]];
function reportItem(kind, id){
  if(kind === "team"){ const m = (S.messages || []).find(x => x.id === id); return m && {text:m.text, userId:m.authorId, name:m.authorName || "Someone", clubId:m.clubId}; }
  if(kind === "private"){ const m = (S.pmessages || []).find(x => x.id === id); return m && {text:m.text, userId:m.authorId, name:m.authorName || "Someone", clubId:m.clubId}; }
  if(kind === "network"){ const m = (S.net || []).find(x => x.id === id), p = m && netWho(m.sender); return m && {text:m.body, userId:m.sender, name:(p && p.name) || "Someone", clubId:null}; }
  return null;
}
const reportBtn = (kind, m) => (m.authorId || m.sender) && (m.authorId || m.sender) !== S.uid
  ? `<button type="button" class="btn ghost sm msg-report" data-act="modal" data-m="report" data-k="${kind}" data-id="${esc(m.id)}">Report<span class="sr-only"> message from ${esc(m.authorName || "this person")}</span></button>` : "";
function blockedCard(){
  const list = S.blocks || [];
  return `<div class="card stack"><h2>Blocked people</h2>
    ${list.length ? `<ul class="app-list">${list.map(b => `<li class="app-row"><b>${esc(b.blockedName || "Someone")}</b><button type="button" class="btn sm ghost" data-act="unblockUser" data-id="${esc(b.blocked)}">Unblock<span class="sr-only"> ${esc(b.blockedName || "")}</span></button></li>`).join("")}</ul>`
      : `<p class="small muted">Nobody. Use Report on any message to report it or block the person who sent it.</p>`}
    <p class="small muted">You won't see messages from people you block, and they can't send you new coach and scout messages.</p></div>`;
}
function reportsCard(){
  if(!S.owner) return "";
  const open = (S.reports || []).filter(r => r.status === "open"), done = (S.reports || []).filter(r => r.status !== "open").slice(0, 10);
  const label = k => (REPORT_REASONS.find(r => r[0] === k) || ["", "Other"])[1];
  const where = {team:"Team chat", private:"Private messages", network:"Coach and scout messages", opportunity:"Tryout or event", profile:"Profile", other:"Other"};
  const row = r => `<li class="app-row"><div class="stack" style="gap:4px"><span><span class="pill ${r.reason === "child_safety" ? "bad" : "warn"}">${label(r.reason)}</span> <span class="small muted">${where[r.kind] || r.kind} · ${esc(new Date(r.createdAt).toLocaleString(LOC, {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"}))}</span></span>
      <span class="small"><b>Reported:</b> ${esc(r.reportedName || "Unknown")}</span>${r.excerpt ? `<span class="small">“${esc(r.excerpt)}”</span>` : ""}${r.details ? `<span class="small muted">${esc(r.details)}</span>` : ""}</div>
    ${r.status === "open" ? `<button type="button" class="btn sm" data-act="reportDone" data-id="${esc(r.id)}">Mark handled</button>` : `<span class="pill good">Handled</span>`}</li>`;
  return `<div class="card stack reports-card"><h2>Reports ${open.length ? `<span class="badge">${open.length}</span>` : ""}</h2>
    ${open.length ? `<ul class="app-list">${open.map(row).join("")}</ul>` : `<p class="small muted">No open reports.</p>`}
    ${done.length ? `<details><summary class="small">Recently handled</summary><ul class="app-list">${done.map(row).join("")}</ul></details>` : ""}
    <p class="small muted">Respond within 24 hours. For team chat, the club's admins can delete the message; contact them if needed. If a child may be in danger, contact the authorities.</p></div>`;
}
/* ---------- applying to tryouts and events ----------
   Families apply for one of their players; the host (whoever listed it, or the club's coaches) accepts or declines.
   No payments on NextPass: any fee goes to the host directly. */
const canManageOpp = o => !!S.uid && (o.createdBy === S.uid || (isStaff() && !!o.clubId && o.clubId === S.me.clubId));
const famKids = () => !S.me || isStaff() || isScout() ? [] : S.players.filter(p => (S.me.playerIds || []).includes(p.id));
const oppPast = o => (o.endsOn || o.startsOn) < new Date().toLocaleDateString("en-CA");
const liveApps = () => (S.apps || []).filter(a => a.status !== "withdrawn");
const hostPending = () => liveApps().filter(a => a.status === "pending" && (S.opps || []).some(o => o.id === a.oppId && canManageOpp(o))).length;
function appNews(){
  if(!famKids().length) return 0;
  const seen = lsGet("apps-seen", 0);
  return liveApps().filter(a => (a.status === "accepted" || a.status === "declined") && a.decidedAt && new Date(a.decidedAt).getTime() > seen).length;
}
function appPill(a, kid){
  const first = esc(String(kid.name).split(" ")[0]);
  return a.status === "accepted" ? `<span class="pill good">✓ ${first}: accepted</span>`
    : a.status === "declined" ? `<span class="pill bad">${first}: not selected</span>`
    : `<span class="pill warn">${first}: applied, waiting for the host</span>`;
}
function oppApplyHtml(o){
  const kids = famKids(); if(!kids.length) return "";
  const mine = kids.map(k => ({k, a:liveApps().find(a => a.oppId === o.id && a.playerId === k.id)}));
  const done = mine.filter(m => m.a), left = mine.filter(m => !m.a);
  return done.map(m => appPill(m.a, m.k) + (m.a.status === "pending" ? `<button class="btn sm ghost" data-act="withdrawApp" data-id="${esc(m.a.id)}">Withdraw<span class="sr-only"> ${esc(m.k.name)}'s application</span></button>` : "")
      + (m.a.hostNote ? `<span class="small app-host-note"><b>From the host:</b> ${esc(m.a.hostNote)}</span>` : "")).join("")
    + (left.length && !oppPast(o) ? `<button class="btn sm primary" data-act="modal" data-m="applyOpp" data-id="${esc(o.id)}" data-player="${esc(left[0].k.id)}">Apply${kids.length > 1 ? "" : " for " + esc(String(left[0].k.name).split(" ")[0])}<span class="sr-only">: ${esc(o.title)}</span></button>` : "");
}
function oppHostHtml(o){
  if(!canManageOpp(o)) return "";
  const list = liveApps().filter(a => a.oppId === o.id), pend = list.filter(a => a.status === "pending").length;
  return `<button class="btn sm" data-act="oppApps" data-id="${esc(o.id)}">Applications${list.length ? ` (${list.length})` : ""}${pend ? ` <span class="badge">${pend} new</span>` : ""}<span class="sr-only"> for ${esc(o.title)}</span></button>`;
}
function myAppsCard(p){
  const list = liveApps().filter(a => a.playerId === p.id).map(a => ({a, o:(S.opps || []).find(o => o.id === a.oppId)})).filter(x => x.o)
    .sort((x, y) => x.o.startsOn.localeCompare(y.o.startsOn));
  if(!list.length) return "";
  return `<section class="card stack my-apps" aria-labelledby="myapps-h"><h2 id="myapps-h" class="h3">${esc(String(p.name).split(" ")[0])}'s applications</h2>
    <ul class="app-list">${list.map(({a, o}) => `<li class="app-row"><div class="stack" style="gap:2px"><b>${esc(o.title)}</b>
      <span class="small muted">${esc(o.host)} · ${esc(oppWhen(o))}</span>${a.hostNote ? `<span class="small"><b>From the host:</b> ${esc(a.hostNote)}</span>` : ""}</div>
      <div class="row">${appPill(a, p)}${a.status === "pending" ? `<button class="btn sm ghost" data-act="withdrawApp" data-id="${esc(a.id)}">Withdraw<span class="sr-only"> from ${esc(o.title)}</span></button>` : ""}</div></li>`).join("")}</ul>
    <p class="small muted">${APP_NAME} doesn't take payments. If there's a fee, you pay the host directly.</p></section>`;
}
function appRow(r){
  const facts = [r.age != null ? "Age " + r.age : (r.birthYear ? "Born " + r.birthYear : ""), (r.positions || []).join(", "), r.foot ? r.foot + " foot" : "", r.clubName].filter(Boolean).map(esc).join(" · ");
  return `<li class="app-row" id="app-${esc(r.id)}"><div class="stack" style="gap:4px">
      <b>${esc(r.playerName)}</b>${facts ? `<span class="small muted">${facts}</span>` : ""}
      ${r.note ? `<span class="small">“${esc(r.note)}”</span>` : ""}
      <span class="small">From ${esc(r.parentName || "the family")}${r.parentEmail ? ` · <a href="mailto:${esc(r.parentEmail)}">${esc(r.parentEmail)}</a>` : ""}</span>
      ${r.profileSlug ? `<a class="small" href="#profile-${esc(r.profileSlug)}" target="_blank" rel="noopener">Recruitment Profile<span class="sr-only"> of ${esc(r.playerName)} (opens in a new tab)</span></a>` : ""}
      ${r.hostNote ? `<span class="small muted">Your note: ${esc(r.hostNote)}</span>` : ""}</div>
    <div class="stack app-act">${r.status === "pending" ? `<label class="sr-only" for="hn-${esc(r.id)}">Note to ${esc(r.playerName)}'s family (optional)</label><input type="text" id="hn-${esc(r.id)}" maxlength="600" placeholder="Note to the family (optional)">
      <div class="row"><button type="button" class="btn sm primary" data-act="decideApp" data-id="${esc(r.id)}" data-status="accepted">Accept<span class="sr-only"> ${esc(r.playerName)}</span></button><button type="button" class="btn sm" data-act="decideApp" data-id="${esc(r.id)}" data-status="declined">Decline<span class="sr-only"> ${esc(r.playerName)}</span></button></div>`
      : `<span class="pill ${r.status === "accepted" ? "good" : "bad"}">${r.status === "accepted" ? "Accepted" : "Declined"}</span><button type="button" class="btn sm ghost" data-act="decideApp" data-id="${esc(r.id)}" data-status="pending">Undo<span class="sr-only"> for ${esc(r.playerName)}</span></button>`}</div></li>`;
}
async function loadOppApps(id){
  try { const rows = await rpc("opp_applicants", {p_opp:id}); if(!S.appsView || S.appsView.oppId !== id) return; S.appsView = {oppId:id, rows:(Array.isArray(rows) ? rows : []).map(camel)}; }
  catch(e){ if(S.appsView && S.appsView.oppId === id) S.appsView = {oppId:id, error:errMsg(e)}; }
  if(document.querySelector("#modal .apps-modal")) openModal(MODALS.oppApps());
}
function appNotices(){
  const out = [], now = Date.now();
  if(isStaff()){
    for(const o of (S.opps || []).filter(canManageOpp)){
      const pend = liveApps().filter(a => a.oppId === o.id && a.status === "pending" && new Date(a.createdAt).getTime() > now - 30 * DAY);
      if(pend.length) out.push({id:o.id, kind:"apps", at:Math.max(...pend.map(a => new Date(a.createdAt).getTime())), icon:"📝",
        text:pend.length === 1 ? `New application: ${o.title}` : `${pend.length} new applications: ${o.title}`, sub:"", pname:o.host});
    }
  } else {
    const kids = famKids();
    for(const a of liveApps()){
      const o = (S.opps || []).find(x => x.id === a.oppId), k = kids.find(x => x.id === a.playerId), at = a.decidedAt ? new Date(a.decidedAt).getTime() : 0;
      if(!o || !k || !at || at < now - 30 * DAY || (a.status !== "accepted" && a.status !== "declined")) continue;
      out.push({id:a.id, kind:"app", at, icon:a.status === "accepted" ? "✅" : "📋", text:a.status === "accepted" ? `${String(k.name).split(" ")[0]} was accepted: ${o.title}` : `Not selected this time: ${o.title}`, sub:a.hostNote || "", pname:o.host});
    }
  }
  out.forEach(n => n.key = n.id + ":" + n.kind + ":" + n.at);
  return out;
}

/* ---------- messages between club coaches, college coaches and scouts ---------- */
const canNet = () => !!S.me && ((isStaff() && !clubWaiting()) || (isCollege() && !!S.college && S.college.status === "approved") || (isPro() && !!S.pro && S.pro.status === "approved"));
const netUnread = () => canNet() ? (S.net || []).filter(m => m.recipient === S.uid && !m.readAt && !isBlocked(m.sender)).length : 0;
const NET_KIND = {club:"Club coach", college:"College coach", pro:"Scout"};
let netNamesBusy = false, netReadBusy = {};
async function netNames(extra){
  if(netNamesBusy || !canNet()) return;
  const known = S.netPeople || {}, tried = S.netTried = S.netTried || new Set();
  const ids = [...new Set((S.net || []).flatMap(m => [m.sender, m.recipient]).concat(extra || []))].filter(id => id && id !== S.uid && !known[id] && !tried.has(id));
  if(!ids.length) return;
  ids.forEach(id => tried.add(id));   /* ask once per person, so someone who left doesn't make us ask forever */
  netNamesBusy = true;
  try { const rows = await rpc("network_people", {q:"", ids}); S.netPeople = {...(S.netPeople || {})}; (rows || []).forEach(r => { S.netPeople[r.id] = r; }); render(); }
  catch(_){} finally { netNamesBusy = false; }
}
async function netMarkRead(id){
  if(netReadBusy[id] || document.hidden || !(S.net || []).some(m => m.sender === id && m.recipient === S.uid && !m.readAt)) return;
  netReadBusy[id] = true;
  const now = new Date().toISOString();
  S.net = S.net.map(m => m.sender === id && m.recipient === S.uid && !m.readAt ? {...m, readAt:now} : m);
  try { await rpc("network_mark_read", {p_from:id}); } catch(_){} finally { netReadBusy[id] = false; }
  render();
}
const netWho = id => (S.netPeople || {})[id] || null;
function netLabel(p, id){
  if(!p) return `<b>${id && !(S.netTried && S.netTried.has(id) && !netNamesBusy) ? "Loading…" : "Former member"}</b>`;
  return `<b>${esc(p.name || "Coach")}</b><span class="small muted">${[p.title, p.org].filter(Boolean).map(esc).join(" · ")}${p.kind ? ` · ${NET_KIND[p.kind] || ""}` : ""}</span>`;
}
function netThreads(){
  const by = {};
  for(const m of S.net || []){ const other = m.sender === S.uid ? m.recipient : m.sender; if(isBlocked(other)) continue; (by[other] = by[other] || []).push(m); }
  return Object.entries(by).map(([id, list]) => ({id, last:list[list.length - 1], unread:list.filter(m => m.recipient === S.uid && !m.readAt).length}))
    .sort((a, b) => String(b.last.createdAt).localeCompare(String(a.last.createdAt)));
}
const netTime = iso => { const d = new Date(iso); return d.toLocaleString(LOC, d.toDateString() === new Date().toDateString() ? {hour:"numeric", minute:"2-digit"} : {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"}); };
function networkView(){
  const head = `<div class="stack" style="gap:6px"><h1>${isStaff() ? "Coaches and scouts" : "Messages"}</h1>
    <p class="lead">Private messages between club coaches, college coaches and scouts on ${APP_NAME}.</p></div>`;
  if(!canNet()) return head + `<div class="card"><p>Messages open once your account is approved.</p></div>`;
  const threads = netThreads(), who = S.netWith, p = who ? netWho(who) : null;
  if(who && !p) netNames([who]);
  const missing = threads.filter(t => !netWho(t.id)).map(t => t.id); if(missing.length) netNames(missing);
  const found = S.netFound;
  const side = `<div class="card stack net-side${who ? " has-thread" : ""}">
    <form class="stack" data-form="netSearch" role="search" style="gap:6px"><label class="f small" for="net-q">Find a coach or scout<input type="search" id="net-q" name="q" value="${esc(S.netQ || "")}" placeholder="Name, club, school or organization"></label>
      <div><button class="btn sm" type="submit">Search</button></div></form>
    ${found ? `<div class="stack" style="gap:6px"><span class="small"><b>${found.length ? `${found.length} found` : "Nobody found. Try another name or organization."}</b></span>
      <ul class="net-list">${found.map(f => `<li><button type="button" class="net-item" data-act="netOpen" data-id="${esc(f.id)}"><span class="stack" style="gap:2px">${netLabel(f)}</span></button></li>`).join("")}</ul></div>` : ""}
    <h2 class="h4">Conversations</h2>
    ${threads.length ? `<ul class="net-list">${threads.map(t => `<li><button type="button" class="net-item${t.id === who ? " on" : ""}" data-act="netOpen" data-id="${esc(t.id)}"${t.id === who ? ' aria-current="true"' : ""}>
        <span class="stack" style="gap:2px">${netLabel(netWho(t.id), t.id)}<span class="small net-last">${t.last.sender === S.uid ? "You: " : ""}${esc(String(t.last.body).slice(0, 80))}</span></span>${t.unread ? `<span class="badge" aria-label="${t.unread} new">${t.unread}</span>` : ""}</button></li>`).join("")}</ul>`
      : `<p class="small muted">No conversations yet. Search for someone above, or use Message the host on a tryout or event.</p>`}
  </div>`;
  const msgs = who ? (S.net || []).filter(m => m.sender === who || m.recipient === who) : [];
  const main = who ? `<div class="card stack net-thread">
      <div class="row between"><div class="stack" style="gap:2px">${netLabel(p, who)}</div><span class="row" style="gap:6px"><button type="button" class="btn sm ghost" data-act="blockUser" data-id="${esc(who)}" data-name="${esc((p || {}).name || "")}">Block</button><button type="button" class="btn sm ghost net-back" data-act="netBack">All conversations</button></span></div>
      <ol class="net-msgs" aria-label="Messages">${msgs.length ? msgs.map(m => `<li class="net-msg${m.sender === S.uid ? " mine" : ""}"><span class="sr-only">${m.sender === S.uid ? "You" : esc((p || {}).name || "They")}: </span>${esc(m.body)}<span class="small muted net-at">${esc(netTime(m.createdAt))}</span>${m.sender === S.uid ? "" : reportBtn("network", m)}</li>`).join("")
        : `<li class="small muted">No messages yet. Say hello.</li>`}</ol>
      <form class="stack net-send" data-form="netSend" data-id="${esc(who)}" style="gap:8px"><label class="f" for="net-body">Message<textarea id="net-body" name="body" required maxlength="2000" rows="3" placeholder="Write a message"></textarea></label>
        <div><button class="btn primary" type="submit">Send</button></div></form>
    </div>` : `<div class="card stack net-thread net-empty"><h2 class="h3">Start a conversation</h2><p class="muted">Find a club coach, college coach or scout by name or organization. They see your name, title and organization, never your email.</p></div>`;
  return head + `<div class="net-grid">${side}${main}</div>`;
}
/* ---------- Recruiting: opportunities listed by clubs, college coaches and pro scouts ---------- */
const OPP_KINDS = [["tryout","Tryout"],["event","Event"],["tournament","Tournament"],["combine","Combine"],["showcase","Showcase"],["id_camp","ID camp"],["camp","Camp"],["other","Other"]];
const oppKindLabel = k => (OPP_KINDS.find(x => x[0] === k) || ["", "Other"])[1];
const canListOpps = () => isStaff() || isCollege() || (isPro() && !!S.pro && S.pro.status === "approved");
const oppDay = iso => new Date(iso + "T12:00:00");
function oppWhen(o){
  const f = {weekday:"short", month:"short", day:"numeric", year:"numeric"};
  const a = oppDay(o.startsOn).toLocaleDateString(LOC, f);
  const b = o.endsOn && o.endsOn !== o.startsOn ? oppDay(o.endsOn).toLocaleDateString(LOC, f) : "";
  return b ? `${a} – ${b}` : a;
}
function oppCardHtml(o){
    if(o.found) return foundCardHtml(o);
    const mine = o.createdBy === S.uid, canDel = mine || (isAdmin() && o.clubId && o.clubId === S.me.clubId), d = oppDay(o.startsOn);
    const facts = [o.ages, o.gender === "Any" ? "Boys and girls" : o.gender, o.cost].filter(Boolean).join(" · ");
    return `<article class="card opp">
      <div class="opp-date" aria-hidden="true"><span class="od-m">${esc(d.toLocaleDateString(LOC, {month:"short"}))}</span><span class="od-d">${d.getDate()}</span></div>
      <div class="stack opp-body">
        <div class="row" style="gap:8px"><span class="pill opp-kind k-${esc(o.kind)}">${oppKindLabel(o.kind)}</span><span class="small muted">${esc(o.host)}</span></div>
        <h2 class="h3">${esc(o.title)}</h2>
        <p class="small"><b>${esc(oppWhen(o))}</b>${o.timeNote ? ` · ${esc(o.timeNote)}` : ""}</p>
        <p class="small">${esc(o.location)}</p>
        ${facts ? `<p class="small muted">${esc(facts)}</p>` : ""}
        ${o.details ? `<p class="small opp-details">${esc(o.details)}</p>` : ""}
        <div class="row" style="gap:8px">
          ${o.link ? `<a class="btn sm primary" href="${esc(o.link)}" target="_blank" rel="noopener noreferrer">More info and sign-up<span class="sr-only"> for ${esc(o.title)} (opens in a new tab)</span></a>` : ""}
          ${o.contact ? `<span class="small">Contact: ${esc(o.contact)}</span>` : ""}
          ${oppApplyHtml(o)}${oppHostHtml(o)}
          ${canNet() && o.createdBy && o.createdBy !== S.uid ? `<button class="btn sm ghost" data-act="netOpen" data-id="${esc(o.createdBy)}">Message the host<span class="sr-only"> of ${esc(o.title)}</span></button>` : ""}
          ${mine ? `<button class="btn sm" data-act="modal" data-m="opp" data-id="${esc(o.id)}">Edit<span class="sr-only"> ${esc(o.title)}</span></button>` : ""}
          ${canDel ? `<button class="btn sm ghost" data-act="delOpp" data-id="${esc(o.id)}">Delete<span class="sr-only"> ${esc(o.title)}</span></button>` : ""}
        </div>
      </div></article>`;
  }
/* an event NextPass found on the web: no applying through NextPass, just the host's own sign-up page */
function foundCardHtml(o){
  const who = o.gender === "Any" ? "" : o.section === "pro" ? ({Boys:"Men", Girls:"Women"})[o.gender] || o.gender : o.gender;
  const d = oppDay(o.startsOn), facts = [o.ages, who, o.cost].filter(Boolean).join(" · ");
  return `<article class="card opp opp-found">
      <div class="opp-date" aria-hidden="true"><span class="od-m">${esc(d.toLocaleDateString(LOC, {month:"short"}))}</span><span class="od-d">${d.getDate()}</span></div>
      <div class="stack opp-body">
        <div class="row" style="gap:8px"><span class="pill opp-kind k-${esc(o.kind)}">${oppKindLabel(o.kind)}</span><span class="pill plain found-tag">Found online</span>${o.host ? `<span class="small muted">${esc(o.host)}</span>` : ""}</div>
        <h2 class="h3">${esc(o.title)}</h2>
        <p class="small"><b>${esc(oppWhen(o))}</b></p>
        ${o.location ? `<p class="small">${esc(o.location)}</p>` : ""}
        ${facts ? `<p class="small muted">${esc(facts)}</p>` : ""}
        ${o.details ? `<p class="small opp-details">${esc(o.details)}</p>` : ""}
        <div class="row" style="gap:8px">
          <a class="btn sm primary" href="${esc(o.link)}" target="_blank" rel="noopener noreferrer nofollow">Sign up on their site<span class="sr-only"> for ${esc(o.title)} (opens in a new tab)</span></a>
          ${S.owner ? `<button class="btn sm ghost" data-act="hideFound" data-id="${esc(o.id)}">Hide<span class="sr-only"> ${esc(o.title)}</span></button>` : ""}
        </div>
      </div></article>`;
}
/* ---------- Opportunities: Filter by, Sort by and search ---------- */
const US_STATES = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"Washington, DC",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming",PR:"Puerto Rico"};
const OPP_CACHE = new WeakMap();   /* parsed states and age spans, per listing */
const STATE_BY_NAME = Object.fromEntries(Object.entries(US_STATES).map(([c, n]) => [n.toLowerCase(), c]));
/* the state(s) a listing is in, from free text like "Cincinnati, OH 45202 (Field)" or "Dayton, Ohio" */
function oppStates(o){
  const c = OPP_CACHE.get(o); if(c && c.st && c.loc === o.location) return c.st;
  const t = String(o.location || ""), out = new Set(), low = t.toLowerCase();
  for(const m of t.matchAll(/,\s*([A-Z]{2})\b/g)) if(US_STATES[m[1]]) out.add(m[1]);
  for(const m of t.matchAll(/\b([A-Z]{2})\s+\d{5}\b/g)) if(US_STATES[m[1]]) out.add(m[1]);
  for(const m of low.matchAll(/(?:^|,)\s*([a-z][a-z .]+?)\s*(?=$|,|\(|\d{5})/g)) if(STATE_BY_NAME[m[1]]) out.add(STATE_BY_NAME[m[1]]);
  const r = [...out]; OPP_CACHE.set(o, {...(c || {}), loc:o.location, st:r}); return r;
}
/* the age groups a listing covers, on the U-scale (U15 = turning 15 this season); 20 and up means adult. null = it doesn't say */
const OPP_AGE_GROUPS = [8,9,10,11,12,13,14,15,16,17,18,19].map(n => [String(n), `U${n}`]).concat([["adult", "Adult (19 and over)"]]);
function oppAgeSpan(o){
  const c = OPP_CACHE.get(o); if(c && "ages" in c && c.agesOf === o.ages) return c.ages;
  let t = " " + String(o.ages || "").toLowerCase() + " ";
  const d = oppDay(o.startsOn), season = d.getMonth() >= 7 ? d.getFullYear() + 1 : d.getFullYear();
  const lo = [], hi = [], add = (a, b) => { if(a > 0 && a < 100){ lo.push(a); hi.push(Math.max(a, b)); } };
  const cut = re => { t = t.replace(re, " "); };
  /* birth years, graduation years / class of */
  for(const m of t.matchAll(/(?:born|birth\s*years?|birth\s*year)\D{0,10}((?:19|20)\d{2})(?:\s*(?:-|–|to|through)\s*((?:19|20)\d{2}))?/g)){ const a = +m[1], b = +(m[2] || m[1]); add(season - Math.max(a, b), season - Math.min(a, b)); }
  cut(/(?:born|birth\s*years?|birth\s*year)\D{0,10}(?:19|20)\d{2}(?:\s*(?:-|–|to|through)\s*(?:19|20)\d{2})?/g);
  for(const m of t.matchAll(/(?:class(?:es)? of|grad(?:uation|uating)?\s*(?:years?|class)?)\D{0,8}(20\d{2})(?:\s*(?:-|–|to|through|and)\s*(20\d{2}))?/g)){ const a = +m[1], b = +(m[2] || m[1]); add(12 - (Math.max(a, b) - season) + 6, 12 - (Math.min(a, b) - season) + 7); }
  cut(/(?:class(?:es)? of|grad(?:uation|uating)?\s*(?:years?|class)?)\D{0,8}20\d{2}(?:\s*(?:-|–|to|through|and)\s*20\d{2})?/g);
  cut(/\b(?:19|20)\d{2}\b/g);
  /* U-groups: U15-U17, U15/16, U9+, U8, U10, U12 */
  let us = [];
  for(const m of t.matchAll(/\bu-?\s?(\d{1,2})(?:\s*\/\s*(\d{1,2}))?(\+)?/g)){ us.push(+m[1]); if(m[2]) us.push(+m[2]); if(m[3]) us.push(99); }
  if(us.length) add(Math.min(...us), Math.max(...us));
  cut(/\bu-?\s?\d{1,2}(?:\s*\/\s*\d{1,2})?\+?/g);
  /* school grades: grades 9-12, 9th to 12th grade */
  for(const m of t.matchAll(/grades?\s*(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:-|–|to|through)\s*(\d{1,2})(?:st|nd|rd|th)?)?/g)){ const a = +m[1], b = +(m[2] || m[1]); add(a + 6, b + 7); }
  cut(/grades?\s*\d{1,2}(?:st|nd|rd|th)?(?:\s*(?:-|–|to|through)\s*\d{1,2}(?:st|nd|rd|th)?)?/g);
  for(const m of t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)\s*(?:grade)?(?:\s*(?:-|–|to|through)\s*(\d{1,2})(?:st|nd|rd|th))?/g)){ const a = +m[1], b = +(m[2] || m[1]); add(a + 6, b + 7); }
  cut(/\b\d{1,2}(?:st|nd|rd|th)\b/g);
  /* plain ages: 14-19, 16+, 13 and up, ages 5-17 */
  for(const m of t.matchAll(/\b(\d{1,2})\s*(\+|and up|and older|or older)?(?:\s*(?:-|–|to|through)\s*(\d{1,2})\s*(\+)?)?(?!\d)/g)){
    const a = +m[1], b = m[3] ? +m[3] : a; if(a < 3 || a > 40) continue;
    add(a + 1, m[2] || m[4] ? 99 : b + 1); }
  /* words */
  if(/high school|freshm|sophomore|junior|senior|\bhs\b/.test(t)) add(15, 19);
  if(/college|transfer|post-high|adult|\bmen\b|women|open age|semi-pro|amateur|\bpro\b/.test(t)) add(20, 99);
  let span = lo.length ? [Math.min(...lo), Math.max(...hi)] : null;
  if(!span && o.found) span = o.section === "pro" ? [17, 99] : o.section === "college" ? [15, 99] : null;
  OPP_CACHE.set(o, {...(OPP_CACHE.get(o) || {}), agesOf:o.ages, ages:span}); return span;
}
const OPP_WHEN = [["", "Any time"], ["7", "Next 7 days"], ["30", "Next 30 days"], ["90", "Next 3 months"], ["dates", "Pick dates"]];
const OPP_SORTS = [["soon", "Date: soonest first"], ["late", "Date: latest first"], ["new", "Recently added"], ["az", "Name: A to Z"], ["za", "Name: Z to A"], ["place", "Location: A to Z"]];
const OPP_SRC = [["", "Everyone"], ["coach", `Coaches on ${APP_NAME}`], ["web", "Found online"]];
const dayPlus = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
function oppDateWindow(){
  const f = S.oppFilt;
  if(!f.when) return ["", ""];
  if(f.when === "dates") return [f.from || "", f.to || ""];
  return [new Date().toLocaleDateString("en-CA"), dayPlus(+f.when)];
}
const oppFiltCount = () => { const f = S.oppFilt; return ["state","age","gender","src","kind"].filter(k => f[k]).length + (f.when && (f.when !== "dates" || f.from || f.to) ? 1 : 0); };
function oppMatches(o, skip){
  const f = S.oppFilt;
  if(skip !== "src" && f.src && (f.src === "web") !== !!o.found) return false;
  if(skip !== "kind" && f.kind && o.kind !== f.kind) return false;
  if(skip !== "gender" && f.gender && o.gender !== f.gender && o.gender !== "Any") return false;
  if(skip !== "state" && f.state && !oppStates(o).includes(f.state)) return false;
  if(skip !== "age" && f.age){ const sp = oppAgeSpan(o); if(sp){ if(f.age === "adult" ? sp[1] < 20 : (+f.age < sp[0] || +f.age > sp[1])) return false; } }
  if(skip !== "when"){ const [a, b] = oppDateWindow(), end = o.endsOn || o.startsOn; if(a && end < a) return false; if(b && o.startsOn > b) return false; }
  const q = S.oppQ.trim().toLowerCase();
  if(q && !q.split(/\s+/).every(w => [o.title, o.host, o.location, o.ages, o.details, oppKindLabel(o.kind), ...oppStates(o).map(c => US_STATES[c])].join(" ").toLowerCase().includes(w))) return false;
  return true;
}
function oppSorted(list){
  const by = S.oppSort, place = o => { const s = oppStates(o)[0]; return (s ? US_STATES[s] : "~") + " " + String(o.location || "~").toLowerCase(); };
  const added = o => o.found ? (o.foundAt || 0) : (o.createdAt || 0);
  const soon = (a, b) => a.startsOn.localeCompare(b.startsOn) || a.title.localeCompare(b.title);
  const cmp = by === "late" ? (a, b) => b.startsOn.localeCompare(a.startsOn) || a.title.localeCompare(b.title)
    : by === "new" ? (a, b) => added(b) - added(a) || soon(a, b)
    : by === "az" ? (a, b) => a.title.localeCompare(b.title, LOC, {sensitivity:"base"}) || soon(a, b)
    : by === "za" ? (a, b) => b.title.localeCompare(a.title, LOC, {sensitivity:"base"}) || soon(a, b)
    : by === "place" ? (a, b) => place(a).localeCompare(place(b)) || soon(a, b)
    : soon;
  return list.slice().sort(cmp);
}
const FILTER_SVG = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>`;
const SEARCH_SVG = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`;
function oppToolsHtml(all){
  const f = S.oppFilt, n = oppFiltCount(), open = S.oppFiltOpen, today = new Date().toLocaleDateString("en-CA");
  const sel = (id, key, label, opts) => `<label class="f small" for="${id}">${label}<select id="${id}" data-oppf="${key}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(f[key] || "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  /* only offer states and age groups that some listing has (counted with the other filters on) */
  const pool = all.filter(o => oppMatches(o, "state")), stCount = {};
  for(const o of pool) for(const s of oppStates(o)) stCount[s] = (stCount[s] || 0) + 1;
  const states = Object.keys(US_STATES).filter(c => stCount[c] || c === f.state).sort((a, b) => US_STATES[a].localeCompare(US_STATES[b]));
  const panel = open ? `<div class="opp-filt" id="opp-filt" role="group" aria-labelledby="opp-filt-btn">
      <div class="opp-filt-grid">
        ${sel("of-state", "state", "Location", [["", "All locations"]].concat(states.map(c => [c, `${US_STATES[c]}${stCount[c] ? ` (${stCount[c]})` : ""}`])))}
        ${sel("of-age", "age", "Age group", [["", "All ages"]].concat(OPP_AGE_GROUPS))}
        ${sel("of-gender", "gender", "Gender", [["", "Boys and girls"], ["Boys", "Boys"], ["Girls", "Girls"]])}
        ${sel("of-when", "when", "Date range", OPP_WHEN)}
        ${f.when === "dates" ? `<label class="f small" for="of-from">From<input type="date" id="of-from" data-oppf="from" min="${today}" value="${esc(f.from || "")}"></label>
        <label class="f small" for="of-to">To<input type="date" id="of-to" data-oppf="to" min="${esc(f.from || today)}" value="${esc(f.to || "")}"></label>` : ""}
        ${sel("of-src", "src", "Listed by", OPP_SRC)}
        ${sel("of-kind", "kind", "Type", [["", "All types"]].concat(OPP_KINDS))}
      </div>
      <p class="small muted">Listings that don't say which ages they're for stay in the list when you filter by age group.</p>
      <div class="row" style="gap:8px">${n ? `<button type="button" class="btn ghost sm" data-act="oppClear">Clear filters</button>` : ""}<button type="button" class="btn sm primary" data-act="oppFiltToggle">Done</button></div>
    </div>` : "";
  /* what's on, as chips that take one filter off */
  const [a, b] = oppDateWindow(), fmt = iso => oppDay(iso).toLocaleDateString(LOC, {month:"short", day:"numeric"});
  const chips = [
    f.state && ["state", US_STATES[f.state]],
    f.age && ["age", (OPP_AGE_GROUPS.find(x => x[0] === f.age) || [])[1]],
    f.gender && ["gender", f.gender],
    f.when && f.when !== "dates" && ["when", (OPP_WHEN.find(x => x[0] === f.when) || [])[1]],
    f.when === "dates" && (a || b) && ["when", a && b ? `${fmt(a)} – ${fmt(b)}` : a ? `From ${fmt(a)}` : `Until ${fmt(b)}`],
    f.src && ["src", (OPP_SRC.find(x => x[0] === f.src) || [])[1]],
    f.kind && ["kind", oppKindLabel(f.kind)]].filter(Boolean);
  const chipRow = chips.length ? `<div class="opp-chips" role="group" aria-label="Filters on">${chips.map(([k, l]) => `<button type="button" class="opp-chip" data-act="oppUnfilt" data-id="${k}">${esc(l)} <span aria-hidden="true">×</span><span class="sr-only">, remove this filter</span></button>`).join("")}</div>` : "";
  return `<div class="lib-tools opp-tools">
      <div class="opp-bar">
        <button type="button" class="btn opp-filt-btn${n ? " on" : ""}" id="opp-filt-btn" data-act="oppFiltToggle" aria-expanded="${open}" aria-controls="opp-filt">${FILTER_SVG}Filter by${n ? ` <span class="badge">${n}</span><span class="sr-only"> filters on</span>` : ""}<span class="dd-caret" aria-hidden="true"></span></button>
        <label class="opp-sort" for="opp-sort"><span class="small">Sort by</span><select id="opp-sort" data-oppf="sort">${OPP_SORTS.map(([v, l]) => `<option value="${v}" ${S.oppSort === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <div class="opp-q" role="search"><label class="sr-only" for="opp-q">Search opportunities</label>${SEARCH_SVG}<input type="search" id="opp-q" data-input="oppSearch" value="${esc(S.oppQ)}" placeholder="Search by name, club, school or place" autocomplete="off" maxlength="80"></div>
      </div>
      ${panel}${open ? "" : chipRow}
    </div>`;
}
let oppWebMemo = [null, []];
const oppWebList = () => { if(oppWebMemo[0] !== S.found) oppWebMemo = [S.found, (S.found || []).map(o => ({...o, found:true}))]; return oppWebMemo[1]; };
function oppsView(){
  if(famLocked()) return famLockedView("Opportunities", "Find tryouts, showcases, tournaments and camps listed by clubs, college coaches and scouts.");
  const today = new Date().toLocaleDateString("en-CA"), can = canListOpps();
  const web = oppWebList();
  const all = S.opps.concat(web).filter(o => (o.endsOn || o.startsOn) >= today);
  const list = oppSorted(all.filter(o => oppMatches(o)));
  const head = `<div class="row between" style="align-items:flex-end"><div class="stack" style="gap:6px"><h1>Opportunities</h1>
      <p class="lead">Tryouts, events, tournaments, showcases and camps listed by clubs, college coaches and scouts.</p></div>
      ${can && !S.oppsMissing ? `<button class="btn primary" data-act="modal" data-m="opp">Add a tryout or event</button>` : ""}</div>`;
  if(S.oppsMissing) return head + `<div class="card stack"><h2>Opportunities aren't switched on yet</h2><p class="muted">Your club admin needs to run the latest database update. Then listings show up here.</p></div>`;
  const tools = oppToolsHtml(all) + `<p class="small muted" aria-live="polite">${list.length} upcoming${list.length !== all.length ? ` of ${all.length}` : ""}</p>`;
  const empty = all.length
    ? `<div class="card stack"><h2>Nothing matches</h2><p class="muted">Try fewer filters or another search.</p><div><button class="btn" data-act="oppClear" data-q="1">Clear filters and search</button></div></div>`
    : `<div class="card stack"><h2>No upcoming opportunities yet</h2><p class="muted">${can ? (isCollege() ? "Add your program's ID camps, showcases and events so families can find them." : isPro() ? "Add your tryouts, combines and scouting events so families can find them." : "Add your club's tryouts, tournaments, camps and events so families can find them.") : "When clubs, college coaches and scouts add tryouts, events, showcases or camps, they show up here."}</p>${can ? `<div><button class="btn primary" data-act="modal" data-m="opp">Add a tryout or event</button></div>` : ""}</div>`;
  return head + tools + (list.length ? `<div class="opp-list">${list.map(oppCardHtml).join("")}</div>` : empty)
    + `<p class="small muted">${web.length ? `Most listings come from coaches on ${APP_NAME}. Ones marked “Found online” are tryouts, combines and camps ${APP_NAME} finds on the web every week, linked to the host's own sign-up page.` : `Listings come from coaches on ${APP_NAME}.`} Check the details with the host before you sign up or pay.</p>`;
}
/* emoji reactions on chat messages: one per person per message */
const REACTS = [["👍","Thumbs up"],["👎","Thumbs down"],["❗","Important"],["❓","Question"],["😂","Laughing"]];
const SMILE_SVG = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="12" r="8"/><path d="M8 14.2c.8 1.1 1.8 1.6 3 1.6s2.2-.5 3-1.6"/><circle cx="8.6" cy="9.8" r=".6" fill="currentColor"/><circle cx="13.4" cy="9.8" r=".6" fill="currentColor"/><path d="M20 2.5v5M17.5 5h5" stroke-width="1.6"/></svg>`;
/* click (mouse) or press and hold (touch) a message to react */
const rAttr = (kind, m) => S.reactionsMissing ? "" : ` data-rk="${kind}" data-rid="${esc(m.id)}"`;
function reactIndex(){
  const by = new Map();
  for(const r of S.reactions){ if(!by.has(r.messageId)) by.set(r.messageId, []); by.get(r.messageId).push(r); }
  return by;
}
function reactsHtml(kind, m, idx){
  if(S.reactionsMissing) return "";
  const rs = idx.get(m.id) || [], key = kind + ":" + m.id, open = S.reactFor === key;
  const mineE = (rs.find(r => r.userId === S.uid) || {}).emoji;
  const chips = REACTS.map(([e, label]) => {
    const who = rs.filter(r => r.emoji === e); if(!who.length) return "";
    const names = who.map(r => r.userId === S.uid ? "You" : (r.userName || "Someone")).join(", ");
    return `<button type="button" class="react-chip${mineE === e ? " on" : ""}" data-act="react" data-k="${kind}" data-id="${esc(m.id)}" data-e="${e}" aria-pressed="${mineE === e}" title="${esc(names)}"><span aria-hidden="true">${e}</span><span class="sr-only">${label}</span> ${who.length}<span class="sr-only">: ${esc(names)}</span></button>`;
  }).join("");
  const pick = open ? `<div class="react-pick" role="group" aria-label="Pick a reaction">${REACTS.map(([e, label]) => `<button type="button" class="react-opt${mineE === e ? " on" : ""}" data-act="react" data-k="${kind}" data-id="${esc(m.id)}" data-e="${e}" aria-pressed="${mineE === e}" title="${label}"><span aria-hidden="true">${e}</span><span class="sr-only">${label}</span></button>`).join("")}</div>` : "";
  return `<div class="reacts">${chips}<button type="button" class="react-add" data-act="reactOpen" data-k="${kind}" data-id="${esc(m.id)}" aria-expanded="${open}" aria-label="Add a reaction" title="Add a reaction">${SMILE_SVG}</button>${pick}</div>`;
}
function chatView(o = {}){
  const teams = myTeams();
  if(!teams.length) return `<h1>${o.inbox ? "Messages" : "Team Chat"}</h1><div class="locked"><h2>No team chats yet</h2><p class="muted">${isStaff() ? "Add a team and its chat appears here for the coaches and every family on that team." : "Your player isn't on a team yet. Find your club under My player and ask to join a team. The chat opens once a coach approves."}</p>${isStaff()?`<button class="btn primary" data-act="modal" data-m="team">Add team</button>`:""}</div>`;
  if(!teams.find(t => t.id === S.chatTeam)) S.chatTeam = teams[0].id;
  const team = teams.find(t => t.id === S.chatTeam);
  const ms = teamMsgs(team.id);
  const fams = S.members.filter(m => m.role === "family" && S.players.some(p => p.teamId === team.id && (m.playerIds||[]).includes(p.id))).length;
  const coaches = S.members.filter(m => m.role === "coach" || m.role === "admin").length;
  const pin = ms.filter(m => m.announce).slice(-1)[0];
  let lastDay = "", lastAuthor = "", lastTs = 0, thread = "";
  const ridx = reactIndex();
  for(const m of ms){
    const dl = dayLabel(m.createdAt);
    if(dl !== lastDay){ thread += `<div class="day">${esc(dl)}</div>`; lastDay = dl; lastAuthor = ""; }
    const mine = m.authorId === S.uid;
    const grouped = !m.announce && m.authorId === lastAuthor && m.createdAt - lastTs < 5*60*1000;
    const canDel = mine || isStaff();
    const roleTag = (m.role === "coach" || m.role === "admin") ? `<span class="pill good">Coach</span>` : "";
    if(m.announce){
      thread += `<div class="msg announce"><div class="row between"><span class="pill warn">Announcement</span><span class="small muted">${esc(m.authorName||"Coach")} · ${msgTime(m.createdAt)}</span></div><div class="bubble"${rAttr("team", m)}>${esc(m.text)}</div>${reactsHtml("team", m, ridx)}${canDel?`<button class="btn ghost sm del" data-act="delMsg" data-id="${esc(m.id)}">Delete</button>`:""}</div>`;
    } else {
      thread += `<div class="msg${mine?" mine":""}">${grouped?"":`<div class="who">${mine?"":`<b>${esc(m.authorName||"Someone")}</b>${roleTag}`}<span>${msgTime(m.createdAt)}</span></div>`}<div class="bubble"${rAttr("team", m)}>${esc(m.text)}</div>${reactsHtml("team", m, ridx)}${canDel?`<button class="btn ghost sm del" data-act="delMsg" data-id="${esc(m.id)}" aria-label="Delete message">Delete</button>`:""}${reportBtn("team", m)}</div>`;
    }
    lastAuthor = m.announce ? "" : m.authorId; lastTs = m.createdAt;
  }
  if(!ms.length) thread = `<div class="muted" style="margin:auto;text-align:center;max-width:40ch">No messages yet. ${isStaff()?"Post a welcome or this week's schedule.":"Say hi to your team."}</div>`;
  return `<h1 class="sr-only">${o.side ? "Messages" : "Team chat"}</h1><div class="chat">
    ${o.side || `<aside class="chat-side" aria-label="Team chats"><h2 class="side-h">Your teams</h2>
      ${teams.map(t => { const last = teamMsgs(t.id).slice(-1)[0]; const u = unreadFor(t.id); return `<button data-act="chatTeam" data-id="${esc(t.id)}" aria-current="${t.id===team.id}"><span class="tn"><span>${esc(t.name)}</span><span class="tp">${last ? esc((last.authorName||"") + ": " + last.text) : "No messages yet"}</span></span>${u?`<span class="badge">${u}</span>`:""}</button>`; }).join("")}
    </aside>`}
    <section class="chat-main" aria-label="${esc(team.name)} chat">
      <div class="chat-head">
        <div class="stack" style="gap:0"><h2>${esc(team.name)}</h2><span class="small muted">${coaches} coach${coaches===1?"":"es"} · ${fams} famil${fams===1?"y":"ies"}</span></div>
        ${o.pick || `<select class="chat-pick" aria-label="Choose team chat" data-change="chatTeam">${teams.map(t=>`<option value="${esc(t.id)}" ${t.id===team.id?"selected":""}>${esc(t.name)}${unreadFor(t.id)?" ("+unreadFor(t.id)+")":""}</option>`).join("")}</select>`}
      </div>
      ${pin ? `<div class="pinned"><b>Pinned:</b><span>${esc(String(pin.text).slice(0,160))}${String(pin.text).length>160?"…":""}</span></div>` : ""}
      <div class="thread" id="thread" aria-live="polite">${thread}</div>
      <form class="composer" data-form="chat">
        <label for="chat-input" class="small muted">Message ${esc(team.name)}</label>
        <textarea id="chat-input" name="text" maxlength="1000" rows="2" placeholder="Write a message. Enter sends, Shift+Enter adds a line." ${S.canWrite?"":"disabled"}></textarea>
        <div class="row">${isStaff()?`<label class="small row" for="chat-ann" style="gap:6px"><input type="checkbox" id="chat-ann" name="announce"> Post as announcement (pinned)</label>`:`<span class="small muted">Coaches and team families can see this chat.</span>`}<button class="btn primary" type="submit" ${S.canWrite?"":"disabled"}>Send</button></div>
        ${MONITOR_NOTE}
      </form>
    </section>
  </div>`;
}

function publicView(){
  const back = `<button class="btn ghost back" data-act="exitPublic">← ${S.me ? "Back to the app" : "Go to " + APP_NAME}</button>`;
  const P = S.pub;
  if(!P || P.loading) return back + `<div class="card"><p>Loading profile…</p></div>`;
  if(P.missing) return back + `<div class="card stack"><h2>Profile not found</h2><p>The link may be wrong, or the profile was removed.</p></div>`;
  if(P.private) return back + `<div class="card stack"><h2>This profile is private</h2><p>The player's family hasn't made it public.</p></div>`;
  if(P.limited) return back + `<div class="card pcard limited-profile">
      <div class="photo ph" aria-hidden="true">${esc(initials(P.limited.name))}</div>
      <div class="stack" style="gap:6px"><h1>${esc(P.limited.name)}</h1>
        <p class="muted">${esc(P.limited.club||"")}${P.limited.age ? " · Age " + esc(P.limited.age) : ""}</p>
        <span class="pill plain" style="align-self:flex-start">🔒 Private profile</span>
        <p class="small muted" style="max-width:52ch">This player keeps their profile private, so only their name, club and age are shown.</p></div>
    </div>`;
  if(P.error || !P.player) return back + `<div class="card"><p>The profile couldn't load. Try again in a moment.</p></div>`;
  return back + reachOutCard(P) + recruitHtml(P.player, {pub:{profile:P.profile, refs:P.refs, clubName:P.clubName}});
}
/* college coaches, approved pro scouts and club coaches can message the family behind a public profile */
function canReachOut(pid){
  if(!S.uid || !S.me) return false;
  if(isCollege()) return !!S.college && S.college.status === "approved";
  if(isPro()) return !!S.pro && S.pro.status === "approved";
  return isStaff() && !clubWaiting() && !(S.players || []).some(p => p.id === pid);   /* not a player at your own club */
}
function reachOutCard(P){
  const pid = P.player.id;
  if(!canReachOut(pid)) return "";
  const week = Date.now() - 7 * 86400000;
  const sent = P.contacted || (S.interest || []).some(i => i.coachId === S.uid && i.playerId === pid && new Date(i.createdAt).getTime() > week);
  const first = esc(String(P.player.name || "").split(" ")[0] || "this player");
  return `<div class="card reach-out row between">
    <div class="stack" style="gap:4px"><h2 class="h3">Interested in ${first}?</h2>
      <p class="small muted">Send a message to ${first}'s family. They see who you are and reply to your email.</p></div>
    ${sent ? `<span class="pill good">Message sent</span>` : `<button class="btn primary" data-act="modal" data-m="interest" data-player="${esc(pid)}">Message the family</button>`}
  </div>`;
}
async function loadPublic(slug){
  S.pub = {loading:true}; render();
  try{
    const {data, error} = await sb.rpc("get_public_profile", {p_slug: slug});
    if(error) throw error;
    if(!data || data.status === "missing"){ S.pub = {missing:true}; render(); return; }
    if(data.status === "private"){ S.pub = {private:true}; render(); return; }
    if(data.status === "limited" || (S.previewAsOutsider && data.status === "ok" && data.profile && data.profile.visibility !== "public")){
      S.previewAsOutsider = false;
      S.pub = {limited:{name:data.player.name, club:data.club_name || "", age: data.player.age != null ? data.player.age : ageOf(data.player.birth_year)}, preview: true}; render(); return;
    }
    S.previewAsOutsider = false;
    S.pub = {profile: camel(data.profile), player: {id:data.player.id, name:data.player.name, birthYear:data.player.birth_year, age:data.player.age},
      clubName: data.club_name || "", refs: (data.refs || []).map(camel)};
  } catch(e){ console.error(e); S.pub = {error:true}; }
  render();
}
/* public pages have their own address (/pricing); older #pricing links still work and are tidied to /pricing */
const pagePath = () => { const m = /^\/([a-z-]+)\/?$/.exec(location.pathname); return m && PAGE_IDS.includes(m[1]) && m[1] !== "for-parents" ? m[1] : null; };
function readHash(){
  let h = location.hash.slice(1) || pagePath() || "";
  if(NO_PRICES && h === "pricing") h = "";
  if(readInviteHash(h)){
    S.publicPage = null; S.menuOpen = false; S.publicSlug = null; S.pub = null; S.inviteDone = false;
    if(!S.uid) S.authMode = "signup";
    try { history.replaceState(null, "", location.pathname + location.search); } catch(_){}
    loadInviteInfo(); render(); window.scrollTo(0,0); return;
  }
  if(PAGE_IDS.includes(h)){ S.publicPage = h; S.menuOpen = false; S.navQuiet = S.navOpen === "features" || !!(document.activeElement && document.activeElement.closest && document.activeElement.closest(".nav-dd")); S.navOpen = null; S.publicSlug = null; S.pub = null; if(h !== "contact") S.contactSent = null; render(); window.scrollTo(0,0);
    if(h === "for-parents"){ const sec = document.getElementById("for-parents-sec"); if(sec){ sec.scrollIntoView({block:"start"}); sec.focus({preventScroll:true}); } }
    return; }
  const bm = /^billing=(done|cancel|back|club)$/.exec(h);
  if(bm){ try { history.replaceState(null, "", location.pathname + location.search); } catch(_){} if(S.me) billingReturn(bm[1]); else S.billingBack = bm[1]; return; }
  if(h === "signin" || h === ""){ S.wantSignin = h === "signin"; S.publicPage = null; S.menuOpen = false; if(S.publicSlug){ S.publicSlug = null; S.pub = null; } render(); window.scrollTo(0,0); return; }
  if(h === "coach" || h === "parent" || h === "college" || h === "pro"){ savePortal(h === "coach" ? "coach" : h === "college" ? "college" : h === "pro" ? "pro" : "family"); S.publicPage = null; if(S.publicSlug){ S.publicSlug = null; S.pub = null; } if(!S.uid){ S.authMode = "signin"; } render(); return; }
  const m = /^profile-([a-z0-9]+)$/.exec(h);
  const slug = m ? m[1] : null;
  if(slug !== S.publicSlug){ S.publicSlug = slug; S.pub = null; if(slug && S.authChecked) loadPublic(slug); else render(); }
}

/* families buy Home Drills access here, on the Home Drills tab (not on a pricing page) */
/* 🔓 Unlock: on everything locked, for coaches and families. Opens the Pricing tab. */
function unlockBtn(cls = "btn primary", label = "Unlock"){
  if(NO_PRICES || isScout()) return "";
  return S.uid ? `<button type="button" class="${cls} unlock-btn" data-act="unlock"><span aria-hidden="true">🔓</span> ${label}</button>`
    : `<a class="${cls} unlock-btn" href="/pricing"><span aria-hidden="true">🔓</span> ${label}</a>`;
}
function buyHomeCard(){
  if(NO_PRICES){ const free = BUILTIN_DRILLS.filter(d => d.free).length;
    return `<section class="card stack" id="buy-home" tabindex="-1"><div class="row between"><h2>Home drills</h2><span class="pill good">${free} free sample drills</span></div>
      <p>Try the free samples. Every drill is included when your player's team is on a paid ${APP_NAME} plan.</p></section>`; }
  const free = BUILTIN_DRILLS.filter(d => d.free).length;
  return `<section class="card stack buy-home" id="buy-home" tabindex="-1" aria-labelledby="buy-home-h">
    <div class="row between"><h2 id="buy-home-h">🔒 Home Drills come with Full Access</h2><span class="pill good">${free} free sample drills</span></div>
    <p>Try the free samples below. Full Access is ${PRICES.family} a month per player, and free when your player's team is on a paid ${APP_NAME} plan.</p>
    <ul class="ticks">${FULL_ACCESS_LI}</ul>
    <div class="row">${unlockBtn()}</div>
  </section>`;
}
function drillsView(){
  const staff = isStaff();
  const locked = !staff && !familyHasHome();
  const list = allDrills();
  let recs = locked ? buyHomeCard() : "";
  if(!staff && !locked){
    const kids = S.players.filter(p => (S.me.playerIds||[]).includes(p.id));
    /* one card with a player dropdown when the family has more than one player */
    const k = kids.find(x => x.id === S.childId) || kids[0];
    const picker = kids.length > 1 ? `<label class="f rec-kid" for="rec-kid">Player<select id="rec-kid" data-change="recKid">${kids.map(x => `<option value="${esc(x.id)}" ${x.id === k.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : "";
    recs = k ? recommendCard(k, {family:true, picker, title: kids.length > 1 ? "Recommended for " + k.name : "Recommended for you"}) : "";
  }
  const own = !staff && S.me.familyPlan;
  if(own) recs = `<div class="card row between buy-on"><span><b>Full Access is on</b> <span class="muted">· ${S.me.familyBillingStatus === "trialing" && S.me.familyPeriodEnd && !S.me.familyCancelAtPeriodEnd ? `free until ${fmtDate(new Date(S.me.familyPeriodEnd).toLocaleDateString("en-CA"))}, then ${S.me.familyInterval === "year" ? "billed yearly" : "billed monthly"}` : `${S.me.familyInterval === "year" ? "billed yearly" : "billed monthly"}${S.me.familyPeriodEnd ? ` · ${S.me.familyCancelAtPeriodEnd ? "ends" : "renews"} ${fmtDate(new Date(S.me.familyPeriodEnd).toLocaleDateString("en-CA"))}` : ""}`}</span>${S.me.familyBillingStatus === "past_due" ? `<br><span class="small" style="color:var(--warn)">Your last payment didn't go through. Update your card to keep Full Access.</span>` : ""}${(S.clubs || []).length ? `<br><span class="small muted">Your player is on a club's team, so Full Access is already included. You can cancel in Manage billing.</span>` : ""}</span>${S.me.stripeCustomerId ? `<button class="btn ghost sm" data-act="billPortal">Manage billing</button>` : ""}</div>` + recs;
  return `<div class="row between"><div class="stack" style="gap:4px"><h1>Home Drills</h1><p class="muted small">${staff?"Solo drills for home practice, plus any your club adds. For team practices, see Training → Team Drills.":"Drills you can do at home with a ball and a little space."}</p></div>
    ${staff?`<button class="btn primary" data-act="modal" data-m="drill">Add club drill</button>`:""}</div>
  ${locked ? "" : drillLibraryHtml(list, {tabsOnly:true})}
  ${recs}
  <h2>${staff ? "All drills by level and skill" : "All home drills by level and skill"}</h2>
  ${drillLibraryHtml(list, {assignable:staff, noTabs:!locked})}`;
}

function plansView(){
  const staff = isStaff(), cb = staff ? clubBill() : {};
  return `<div class="stack" style="gap:4px"><h1>Pricing</h1><p class="muted">${staff ? "Every family on your teams gets Home Drills and Recruiting with your plan." : "Full Access is free when your player's team is on a paid plan."}</p></div>
  ${planTabs(staff)}
  ${staff ? billingCard() : ""}
  ${staff && (cb.subLive || cb.comped) ? "" : buyNotes()}
  ${clubIncludes()}
  <div class="grid3 plans3">
    <div class="card plan">
      <span class="pill good" style="align-self:flex-start">For players and parents</span>
      <h2>Full Access</h2>
      ${fullPrice()}
      <p class="small muted">Included free when your player's team is on a paid plan.</p>
      <ul>${FULL_ACCESS_LI}</ul>
    </div>
  </div>
  ${planContact()}`;
}

/* Pricing for player and parent accounts: Free, or Full Access ($4.99 a month per player, or through a paid team) */
const FREE_LI = () => `<li>Your player's profile</li><li>Your coach's reviews</li><li>Team chat, private messages and the team calendar</li><li>${BUILTIN_DRILLS.filter(d => d.free).length} free sample home drills</li>`;
function famPlansView(){
  if(!S.billIntPicked) S.billInt = "month";   /* families see the monthly price first */
  const own = !!(S.me && S.me.familyPlan), team = !own && familyHasHome(), free = !own && !team;
  const status = own ? `<div class="card row between buy-on"><span><b>You have Full Access.</b> <span class="muted">Thanks for supporting your player.</span></span><button class="btn sm" data-act="billPortal">Manage billing</button></div>`
    : team ? `<div class="banner" role="status"><span><b>Full Access is included.</b> Your player's team is on a paid ${APP_NAME} plan, so you have everything below at no cost.</span></div>` : "";
  return `<div class="stack" style="gap:4px"><h1>Pricing</h1><p class="muted">One plan for players and parents. It's free when your player's team is on a paid ${APP_NAME} plan.</p></div>
  ${status}
  ${free ? buyNotes() : ""}
  <div class="stack" style="gap:16px">${intervalToggle("Save 25%")}
  <div class="plans4 plans-two">
    <div class="card plan">
      <div class="row between"><span class="pill plain">Every account</span>${free ? `<span class="pill good">✓ Your plan</span>` : ""}</div>
      <h2>Free</h2>
      <div class="price-row"><span class="price">$0</span></div>
      <p class="small muted bill-how">No card needed</p>
      <ul class="ticks">${FREE_LI()}</ul>
    </div>
    <div class="card plan featured">
      <div class="row between"><span class="pill plain">Per player</span>${own ? `<span class="pill good">✓ Your plan</span>` : team ? `<span class="pill good">✓ Included with your team</span>` : ""}</div>
      <h2>Full Access</h2>
      ${fullPrice()}
      <p class="small">Everything in Free, plus:</p>
      <ul class="ticks">${FULL_ACCESS_LI}</ul>
      <div style="margin-top:auto">${free ? `<button class="btn primary" data-act="checkout" data-kind="family" data-plan="full">${offerOn() ? "Start 1 month free" : S.billInt === "year" ? `Get Full Access: ${money(fullPerMonth(true))} / month, billed yearly` : `Get Full Access for ${PRICES.family} / month`}</button>` : ""}</div>
    </div>
  </div></div>
  <p class="small muted">Secure payment with Stripe; cancel any time.</p>
  ${planContact()}`;
}
/* a page that comes with Full Access, for a family without it */
const famLocked = () => !isStaff() && !isScout() && !!S.me && !familyHasHome();
function famLockedView(title, what){
  return `<div class="stack" style="gap:4px"><h1>${title}</h1></div>
  <div class="locked stack"><h2>🔒 ${title} comes with Full Access</h2><p>${what}</p>
    ${NO_PRICES ? `<p class="small muted">Included when your player's team is on a paid ${APP_NAME} plan.</p>`
      : `<div class="row">${unlockBtn()}</div><p class="small muted">Free when your player's team is on a paid ${APP_NAME} plan, or ${PRICES.family} a month.</p>`}</div>`;
}
/* Pricing tabs: Team plan (the default) · Club plans (Club Limited and Club Unlimited, for clubs with more teams).
   A club already on a club plan opens on Club plans. */
function planTabNow(staff){
  if(S.planTab === "team" || S.planTab === "club") return S.planTab;
  return staff && S.club && S.club.clubPayer && ["t20", "t50"].includes(S.club.plan) ? "club" : "team";
}
function planTabs(staff){
  const tab = planTabNow(staff), keys = tab === "team" ? ["team"] : ["t20", "t50"];
  return tabRow("Plans", "planTab", tab, [["team", "Team plan"], ["club", "Club plans"]])
    + `<div class="stack" style="gap:16px">${intervalToggle()}
    <div class="plans4${tab === "team" ? " plans-one" : " plans-two"}">${keys.map(k => clubPlanCard(k, staff)).join("")}</div>
    ${tab === "team" ? `<p class="small plan-more">Have 10 or more teams? <button type="button" class="linkish" data-act="planTab" data-id="club">See club plans</button> for a lower price per team.</p>` : ""}</div>`;
}
const planContact = () => `<p class="plan-contact">Questions? <a href="/contact">Contact us</a> for more information.</p>`;
function clubPlanCard(k, staff){
  const P = planOf(k), yr = S.billInt === "year", n = staff ? (S.teams || []).length : 0, c = S.club || {};
  const cur = staff && (k === "team" ? !(c.clubPayer && ["t20", "t50"].includes(c.plan)) : c.clubPayer && c.plan === k);
  const btn = !staff ? `<button type="button" class="btn${k === "team" ? " primary" : ""}" data-act="pickPortal" data-id="coach">Start your club</button>`
    : NO_PRICES ? "" : k === "team" ? `<button class="btn primary" data-act="openBilling">Pay for a team</button>`
    : isAdmin() && n >= P.min && !cur ? `<button class="btn primary" data-act="consolidate" data-id="${k}">Switch to ${esc(P.short)}</button>`
    : `<p class="small muted">${n >= P.min ? "Your club admin can switch the club." : `Your club has ${n} team${n === 1 ? "" : "s"}.`}</p>`;
  return `<div class="card plan${cur ? " featured" : ""}">
    <div class="row between"><span class="pill plain">${k === "team" ? "Any number of teams" : `From ${P.min} teams`}</span>${cur ? `<span class="pill good">✓ ${k === "team" ? "Your club" : "Your plan"}</span>` : ""}</div>
    <h2>${P.name}</h2>
    ${k === "t50" && offerOn() ? `<span class="pill good" style="align-self:flex-start">First 3 months free through March 31</span>` : ""}
    <div class="price-row"><span class="price">${money(teamRate(k, yr))}</span> <span class="muted">per team / month</span></div>
    <p class="small muted bill-how">${yr ? `${money(P.year)} per team, paid in full yearly · save 10%` : "Billed monthly"}</p>
    ${k === "team" ? `<p class="small">Paid by each team's coach or the club admin.</p>` : `<p class="per-team">Save <b>${Math.round((1 - P.price / PLANS[0].price) * 100)}%</b> per team <span class="muted">vs. Team</span></p><p class="small">Every team on the club admin's account, billed for at least ${P.min} teams.</p>`}
    <div style="margin-top:auto">${btn}</div>
  </div>`;
}
const clubIncludes = () => `<section class="card stack plan-includes" aria-labelledby="h-incl"><h2 id="h-incl">Every plan includes everything for players and coaches</h2><ul class="ticks two-col">${CLUB_FEATURES}</ul></section>`;
function planSummary(){
  const pi = planInfo();
  const tip = pi.best !== pi.plan && pi.save > 0 ? ` <b>${planName(pi.best)} would save you ${money(pi.save)} a month.</b>` : "";
  return `<div class="card plan-summary"><p>Your club is on <b>${planName(pi.plan)}</b>: ${pi.n} team${pi.n === 1 ? "" : "s"}${pi.cap ? ` of ${pi.cap}` : ""}, ${money(pi.cost)} a month.${tip}</p>
    ${isAdmin() ? `<div class="row"><button class="btn sm" data-act="modal" data-m="clubSettings">Club settings</button></div>` : `<p class="small muted">Only the club admin can change the plan.</p>`}</div>`;
}
function clubView(){
  const admin = S.me.role === "admin";
  const coaches = S.members.filter(m => m.role === "coach" || m.role === "admin");
  const fams = S.members.filter(m => m.role === "family");
  return `<h1>Club</h1>
  <div class="grid2">
    <div class="card stack">
      <div class="row between"><h2>${esc(S.club.name)}</h2>${admin?`<button class="btn sm" data-act="modal" data-m="clubSettings">Edit</button>`:""}</div>
      <p>Club code: <span class="code">${esc(S.club.code)}</span> <button class="btn ghost sm" data-act="copy" data-text="${esc(S.club.code)}">Copy code</button> <button class="btn ghost sm" data-act="copy" data-text="${esc(coachInviteUrl())}" data-label="Coach invite link">Copy invite link</button></p>
      <p>Home Drills and Recruiting: <b>included for every family on your teams</b></p>
      ${"colorPrimary" in S.club ? `<div class="row club-cols"><span>Team colors:</span>${[[S.club.colorPrimary, "#c4471c", "NextPass orange"], [S.club.colorSecondary, "#1f5fc9", "NextPass blue"]].map(([c, d, n]) => `<span class="cc-chip"><span class="swatch" style="background:${HEX6.test(c || "") ? c : d}" aria-hidden="true"></span>${esc(HEX6.test(c || "") ? colorName(c) : n)}</span>`).join("")}${admin ? `<button class="btn ghost sm" data-act="modal" data-m="clubSettings">Change colors</button>` : ""}</div>` : ""}
      ${NO_PRICES ? "" : billLine()}
      <p class="muted small">${fams.length} famil${fams.length===1?"y":"ies"} connected.</p>
    </div>
    <div class="card stack">
      <h2>Coaches</h2>
      <div class="list">${coaches.map(m=>{ const ts = teamsOfCoach(m.id); return `<div class="row between"><span><b>${esc(m.name||"Coach")}</b><br><span class="small muted">${ts.length ? esc(ts.map(t=>t.name).join(", ")) : m.role==="admin" ? "Sees all players" : "Not on a team yet"}</span></span><span class="pill ${m.role==="admin"?"warn":"plain"}">${m.role==="admin"?"Club admin":"Coach"}</span></div>`; }).join("") || '<p class="muted">No coaches yet.</p>'}</div>
      <p class="small muted">Private conversations and meetings are only open to each player's team coaches and the club admin.</p>
    </div>
    <div class="card stack">
      <div class="row between"><h2>Teams</h2><button class="btn sm" data-act="modal" data-m="team">Add team</button></div>
      <div class="list">${S.teams.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(t=>{const n=S.players.filter(p=>p.teamId===t.id).length;const tcs = coachesOfTeam(t.id), mine = tcs.some(m => m.id === S.uid);
return `<div class="row between"><span><b>${esc(t.name)}</b> <span class="muted small">${esc(t.ageGroup||"")}</span><br><span class="small muted">Coaches: ${tcs.length ? esc(tcs.map(m=>m.name||"Coach").join(", ")) : "none yet"}</span></span><span class="row">${isAdmin() ? `<button class="btn ghost sm" data-act="modal" data-m="teamCoaches" data-id="${esc(t.id)}">Assign coaches</button>` : `<button class="btn ghost sm" data-act="selfCoach" data-id="${esc(t.id)}" data-on="${mine?"0":"1"}">${mine ? "Leave team" : "I coach this team"}</button>`}<span class="muted small num">${n} player${n===1?"":"s"}</span><button class="btn ghost sm" data-act="modal" data-m="delTeam" data-id="${esc(t.id)}" aria-label="Delete ${esc(t.name)}">Delete</button></span></div>`;}).join("") || '<p class="muted">No teams yet.</p>'}</div>
    </div>
    ${scoutApprovals()}
    ${newsletterCard()}
  </div>`;
}

/* Account: your own details. Names show to your club; phone and email stay private to you. */
function splitName(n){ const t = String(n || "").trim().split(/\s+/); return [t[0] || "", t.slice(1).join(" ")]; }
function detailsCard(withName){
  const m = S.meta || {}, [f0, l0] = splitName(S.me && S.me.name);
  const first = m.first_name != null ? m.first_name : f0, last = m.last_name != null ? m.last_name : l0;
  const college = S.me && S.me.role === "college";
  return `<form class="card stack" data-form="myDetails" data-names="${withName ? 1 : 0}"><h2>Your details</h2>
    ${withName ? `<div class="grid2" style="gap:14px">
      <label class="f" for="md-first">First name<input type="text" id="md-first" name="first" required maxlength="30" autocomplete="given-name" value="${esc(first)}"></label>
      <label class="f" for="md-last">Last name<input type="text" id="md-last" name="last" maxlength="29" autocomplete="family-name" value="${esc(last)}"></label></div>` : ""}
    <label class="f" for="md-phone">Phone number<input type="tel" id="md-phone" name="phone" maxlength="25" autocomplete="tel" inputmode="tel" pattern="[0-9+()\\-. ]{7,25}" value="${esc(m.phone || "")}" aria-describedby="md-phone-note"></label>
    <p class="small muted" id="md-phone-note">Only you can see your phone number.</p>
    <label class="f" for="md-email">Email<input type="email" id="md-email" name="email" required maxlength="120" autocomplete="email" value="${esc(S.email || "")}" aria-describedby="md-email-note"></label>
    <p class="small muted" id="md-email-note">${S.pendingEmail ? `Waiting for you to confirm <b>${esc(S.pendingEmail)}</b>. Open the link we emailed you. Until then you sign in with ${esc(S.email)}.` : college ? "You sign in with this email. College coach accounts need a school email ending in .edu." : "You sign in with this email. If you change it, we email a link to confirm the new address."}</p>
    <div><button class="btn primary" type="submit">Save details</button></div>
  </form>`;
}
/* NextPass staff: who signed up for the newsletter, as a list to download */
function newsletterCard(){
  if(!S.owner) return "";
  if(S.newsList === undefined && !S.newsLoading){ S.newsLoading = true;
    sb.rpc("newsletter_subscribers").then(({data, error}) => { S.newsLoading = false; S.newsList = error ? null : (data || []); render(); }); }
  const n = S.newsList ? S.newsList.length : 0;
  return `<div class="card stack"><h2>Newsletter sign-ups</h2>
    ${S.newsList === undefined ? `<p class="small muted">Loading…</p>` : S.newsList === null ? `<p class="small">Couldn't load the list. Run update 042 in Supabase first.</p>`
      : `<p>${n === 1 ? "1 person has signed up for the newsletter." : `${n} people have signed up for the newsletter.`}</p>${n ? `<div><button class="btn" data-act="newsCsv">Download the list (CSV)</button></div>` : ""}`}</div>`;
}
/* Account settings: one page for every role, opened from the gear at the top */
function settingsView(){
  if(S.consent === undefined && !S.consentLoading){ S.consentLoading = true;
    sb.from("account_consents").select("newsletter").eq("user_id", S.uid).then(({data}) => { S.consentLoading = false; S.consent = (data && data[0]) || {newsletter:false}; if(S.view === "settings") render(); }); }
  const scout = isScout(), fam = !isStaff() && !scout;
  const role = isStaff() ? (isAdmin() ? "Club admin" : "Coach") + (S.club ? " · " + S.club.name : "") : isPro() ? "Pro scout" : isCollege() ? "College coach" : "Parent / player account";
  const kids = fam ? S.players.filter(p => (S.me.playerIds||[]).includes(p.id)) : [];
  /* tabs: Account · Billing (coaches, club admins and families) */
  const stab = !scout && S.setTab === "billing" ? "billing" : "account";
  const head = `<h1>Account settings</h1>${scout ? "" : tabRow("Settings sections", "setTab", stab, [["account", "Account"], ["billing", "Billing"]])}`;
  if(stab === "billing") return head + billingSettings();
  return `${head}
  <div class="grid2 settings-grid">
    ${isPro() ? proForm() : isCollege() ? collegeForm() : ""}
    ${fam ? `<div class="card stack"><h2>Your players</h2>
      <div class="list">${kids.map(k=>{ const pend = pendingFor(k.id);
        const where = k.clubId ? `${esc(teamName(k.teamId))} · ${esc(clubNameOf(k))}` : pend ? `Waiting to join ${esc(pend.teamName)} · ${esc(pend.clubName)}` : "Not on a team yet";
        return `<div class="row between"><span><b>${esc(k.name)}</b>${k.birthDate ? ` <span class="muted small">born ${esc(fmtDob(k.birthDate))}</span>` : k.birthYear ? ` <span class="muted small">born ${esc(k.birthYear)}</span>` : ""}<br><span class="small muted">${where}</span></span>
        <span class="row"><button class="btn ghost sm" data-act="modal" data-m="editMine" data-player="${esc(k.id)}">Edit</button>${k.clubId ? `<button class="btn ghost sm" data-act="modal" data-m="leaveTeam" data-player="${esc(k.id)}">Leave team</button>` : pend ? "" : `<button class="btn sm" data-act="findTeam" data-player="${esc(k.id)}">Find team</button>`}</span></div>`; }).join("") || '<p class="muted">None yet.</p>'}</div>
      <div><button class="btn" data-act="modal" data-m="addChild">Add another player</button></div>
    </div>` : ""}
    ${adminRoleCard()}
    ${detailsCard(!scout)}
    <form class="card stack" data-form="changePass"><h2>Password</h2>
      <label class="f" for="cp-pass">New password<input type="password" id="cp-pass" name="password" required minlength="8" autocomplete="new-password"></label>
      <label class="f" for="cp-pass2">Confirm new password<input type="password" id="cp-pass2" name="password2" required minlength="8" autocomplete="new-password"></label>
      <p class="small" id="cp-msg" role="status"></p>
      <div><button class="btn primary" type="submit">Change password</button></div></form>
    <div class="card stack"><h2>Newsletter</h2>
      <label class="check" for="set-news"><input type="checkbox" id="set-news" data-change="newsletter" ${S.consent && S.consent.newsletter ? "checked" : ""} ${S.consent === undefined ? "disabled" : ""}> Send me the ${APP_NAME} newsletter with news and training tips</label>
      <p class="small muted">You can turn this off any time. Read how we use your email in the <a href="/privacy">Privacy Policy</a>.</p></div>
    ${IN_APP ? pushCard() : ""}
    <div class="card stack"><h2>Language</h2><p class="small muted">Choose the language for ${APP_NAME} on this device.</p><div>${langToggle("btn")}</div></div>
    <div class="card stack"><h2>Your account</h2><p><b>${esc(S.me.name || "")}</b> · ${esc(role)}</p>
      ${fam ? `<p class="small muted">Your players' profiles, reviews and messages belong to your account. If a player leaves a club, you keep everything; that club's coaches lose access.</p>` : ""}
      <div class="row">${isStaff() && S.club ? `<button class="btn danger" data-act="modal" data-m="leave">Leave this club</button>` : ""}<button class="btn" data-act="signOut">Sign out</button></div>
      <p class="small muted">Deleting your account removes your sign-in and everything that's only yours${fam ? ", including your players' profiles, reviews and messages" : ""}. It can't be undone.</p>
      <div><button class="btn ghost danger-text" data-act="modal" data-m="deleteAccount">Delete account</button></div></div>
    ${blockedCard()}
    ${fam ? scoutApprovals() : ""}
  </div>`;
}
/* ---------- modals ---------- */
let modalReturn = null;
function openModal(html){
  S.reModal = null;   /* a window that has a Monthly / Yearly switch sets this again right after opening */
  const m = document.getElementById("modal"), wasOpen = !!m.innerHTML;
  if(!wasOpen) modalReturn = document.activeElement;
  m.innerHTML = `<div class="backdrop" data-act="closeBg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">${html}<button type="button" class="m-close" data-act="close" aria-label="Close">×</button></div></div>`;
  const h = m.querySelector(".modal h2, .modal h3"); if(h){ h.id = "modal-title"; h.tabIndex = -1; }
  const app = document.getElementById("app"); if(app) app.inert = true;
  const f = m.querySelector(".modal input:not([type=hidden]):not([type=file]),.modal select,.modal textarea,.modal button.primary") || h;
  if(f) f.focus();
}
function closeModal(){
  document.getElementById("modal").innerHTML = ""; S.reModal = null;
  if(S.colorPreview){ S.colorPreview = null; applyClubColors(themeClub()); }
  const app = document.getElementById("app"); if(app) app.inert = false;
  const r = modalReturn; modalReturn = null;
  if(r && document.body.contains(r)) try { r.focus(); } catch(_){}
}
/* keep keyboard focus inside an open dialog */
document.addEventListener("keydown", ev => {
  if(ev.key !== "Tab") return;
  const m = document.querySelector("#modal .modal"); if(!m) return;
  const f = [...m.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(e => e.offsetParent !== null);
  if(!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if(ev.shiftKey && (document.activeElement === first || !m.contains(document.activeElement))){ ev.preventDefault(); last.focus(); }
  else if(!ev.shiftKey && (document.activeElement === last || !m.contains(document.activeElement))){ ev.preventDefault(); first.focus(); }
});
const teamOptions = sel => S.teams.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(t=>`<option value="${esc(t.id)}" ${t.id===sel?"selected":""}>${esc(t.name)}</option>`).join("");

const MODALS = {
  delTeam: ds => { const t = S.teams.find(x => x.id === ds.id); if(!t) return `<h2>Team not found</h2><p class="muted">It may already have been deleted.</p>`;
    const n = S.players.filter(p => p.teamId === t.id).length, others = S.teams.filter(x => x.id !== t.id).sort((a,b) => String(a.name).localeCompare(String(b.name)));
    return `<h2>Delete ${esc(t.name)}?</h2><form data-form="delTeam" data-id="${esc(t.id)}" class="stack">
      ${n ? `<p>${n === 1 ? "1 player is on this team. They stay in your club." : `${n} players are on this team. They stay in your club.`}</p>
        <label class="f" for="dt-move">${n === 1 ? "Move this player to" : "Move these players to"}<select id="dt-move" name="move">${others.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}<option value="" ${others.length ? "" : "selected"}>No team for now</option></select></label>` : ""}
      <p class="small muted">The team's chat, highlights and coach list are deleted. Saved sessions and tactics stay in your library. This can't be undone.</p>
      <div class="confirm-actions"><button type="submit" class="btn danger solid">Delete team</button><button type="button" class="btn" data-act="close">Cancel</button></div></form>`; },
  team: () => `<h2>Add team</h2><form data-form="team">
    <label class="f" for="t-name">Team name<input type="text" id="t-name" name="name" required maxlength="60" placeholder="e.g. U12 Boys Premier"></label>
    <label class="f" for="t-age">Age group<input type="text" id="t-age" name="age" maxlength="20" placeholder="e.g. U12"></label>
    ${NO_PRICES ? "" : (() => { const b = clubBill();
      if(b.comped) return `<p class="small muted">Included: ${APP_NAME} has made your club free.</p>`;
      return `<p class="small muted">Each team is ${money(planOf("team").price)} a month (or ${money(planOf("team").year)} a year), paid by its coach or the club admin.${b.trialLeft ? ` Free during your club's trial, until ${billDate(b.trialEnd)}.` : mySubLive() ? " You can add it to your subscription right after." : " You can pay for it right after."}</p>`; })()}
    <div class="row"><button class="btn primary" type="submit">Add team</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  editPlayer: (ds) => { const p = S.players.find(x=>x.id===ds.player); if(!p) return "<p>Player not found.</p>"; return `<h2>Edit ${esc(p.name)}</h2><form data-form="editPlayer" data-id="${esc(p.id)}">
    <p class="small muted">${p.birthDate ? "Born " + esc(fmtDob(p.birthDate)) + ". " : p.birthYear ? "Born " + esc(p.birthYear) + ". " : ""}The family manages the name, date of birth and profile.</p>
    <div class="grid2" style="gap:14px">
      <label class="f" for="e-team">Team<select id="e-team" name="teamId">${teamOptions(p.teamId)}</select></label>
      <label class="f" for="e-pos">Position<select id="e-pos" name="position">${POSITIONS.map(x=>`<option ${x===p.position?"selected":""}>${x}</option>`).join("")}</select></label>
    </div>
    <div class="row between"><div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div><button class="btn danger" type="button" data-act="removeFromClub" data-id="${esc(p.id)}">Remove from club</button></div>
    <p class="small muted">Removing takes ${esc(p.name)} off your roster. The family keeps the profile and past reviews; your club loses access.</p></form>`; },
  review: (ds) => {
    const p = S.players.find(x=>x.id===ds.player); if(!p) return "<p>Player not found.</p>";
    const rs = reviewsFor(p.id), last = rs[rs.length-1];
    const chips = (name, sel) => `<div class="chips">${TAGS.map((t,i)=>`<label class="chipbox"><input type="checkbox" name="${name}" value="${esc(t)}" id="${name}-${i}" ${sel.includes(t)?"checked":""}><span>${esc(t)}</span></label>`).join("")}</div>`;
    const lastForm = last ? reviewForm(last) : null;
    const form = lastForm || (p.position === "Goalkeeper" ? "gk" : "field");
    const sliderSet = f => { let g = "", out = "";
      for(const s of skillsFor(f)){
        if(s.group!==g){ g=s.group; out += `<div class="rgroup">${g}</div>`; }
        const lv = last && lastForm === f ? Number(last.ratings[s.k]) : NaN;
        const v = lv >= 1 && lv <= 5 ? lv : 3;
        out += `<div class="slider"><label for="r-${s.k}">${s.label}</label><input type="range" min="1" max="5" step="1" id="r-${s.k}" name="r-${s.k}" value="${v}" data-out="o-${s.k}" data-scale="1" aria-valuetext="${esc(SCALE[v])}" ${f!==form?"disabled":""}><output id="o-${s.k}">${SCALE[v]}</output></div>`;
      }
      return out; };
    return `<h2>${last ? "Update review" : "First review"}: ${esc(p.name)}</h2>
    <p class="small muted">${last?`Sliders start at the last review's ratings (${fmtDate(last.date)}). Move only what has changed. The previous review stays in the review history.`:"This first review sets the baseline that future progress is measured from."} Levels: ${SCALE_LINE}.</p>
    <form data-form="review" data-id="${esc(p.id)}" data-last="${last ? esc(JSON.stringify({form:lastForm, ratings:last.ratings})) : ""}">
      <label class="f" for="r-date" style="max-width:200px">Date<input type="date" id="r-date" name="date" value="${today()}" required></label>
      <fieldset class="rtype" style="border:0;padding:0;margin:0;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><legend class="small" style="font-weight:600;margin-bottom:6px;color:var(--blue-deep)">Review type</legend>
        <label class="chipbox" for="rf-field"><input type="radio" id="rf-field" name="form" value="field" data-reviewform="1" ${form==="field"?"checked":""}><span>Field player</span></label>
        <label class="chipbox" for="rf-gk"><input type="radio" id="rf-gk" name="form" value="gk" data-reviewform="1" ${form==="gk"?"checked":""}><span>Goalkeeper</span></label>
      </fieldset>
      ${(() => { const u = uGroupOf(p), lastB = last && baselineOf(last) ? last.baseline : "";
        const opts = BASELINES.filter(b => !b.minU || (u != null && u >= b.minU) || lastB === b.k);
        return `<fieldset class="bl-pick"><legend>Rate against <span class="small muted">(required)</span></legend>
        <p class="small muted" style="margin:0 0 6px">What should “Solid” mean in this review?${u != null && u < 16 ? " Higher level is available from U16." : ""}</p>
        <div class="chips">${opts.map(b => `<label class="chipbox" for="bl-${b.k}" title="${esc(b.help)}"><input type="radio" id="bl-${b.k}" name="baseline" value="${b.k}" required ${lastB === b.k ? "checked" : ""}><span>${esc(b.label)}</span></label>`).join("")}</div>
        <p class="small muted bl-help" id="bl-help" data-last="${esc(lastB)}">${lastB ? esc(baselineOf(last).help) + ". Same as the last review." : "Pick one so families know what the ratings are compared with."}</p></fieldset>`; })()}
      <div class="stack rset" data-set="field" style="gap:8px" ${form==="field"?"":"hidden"}>${sliderSet("field")}</div>
      <div class="stack rset" data-set="gk" style="gap:8px" ${form==="gk"?"":"hidden"}>${sliderSet("gk")}</div>
      <div class="update-box stack" style="gap:8px">
        ${last ? `<div class="small"><b>Changes since last review:</b> <span id="r-changes" class="muted">None yet. Move a slider to record a change.</span></div>` : ""}
        <label class="f" for="r-summary">${last ? "What changed since the last review?" : "One-line summary"} <span class="small muted">(required, shown in the review history)</span>
          <input type="text" id="r-summary" name="summary" required maxlength="280" placeholder="${last ? "e.g. First touch much sharper since the winter clinic; still working on weak foot." : "e.g. Strong passer, needs to get more involved defensively."}"></label>
      </div>
      <div class="stack" style="gap:6px"><b>Strengths</b>${chips("str", [])}<input type="text" name="strOther" id="r-str-other" placeholder="Other strengths, separated by commas" aria-label="Other strengths"></div>
      <div class="stack" style="gap:6px"><b>Work on</b>${chips("imp", [])}<input type="text" name="impOther" id="r-imp-other" placeholder="Other areas, separated by commas" aria-label="Other areas to work on"></div>
      <label class="f" for="r-note">Note to player & family<textarea id="r-note" name="note" maxlength="1500" placeholder="What went well, and one thing to focus on before the next review."></textarea></label>
      <p class="small muted">Only coaches at your club and this player's own family accounts can see reviews. They never appear on a public profile.</p>
      <div class="row"><button class="btn primary" type="submit">Save review</button><button class="btn" type="button" data-act="close">Cancel</button></div>
    </form>`;
  },
  assign: (ds) => {
    const players = S.players.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    const ds2 = allDrills();
    return `<h2>Assign a home drill</h2><form data-form="assign">
      ${ds.player ? `<input type="hidden" name="playerId" value="${esc(ds.player)}"><p>For <b>${esc((S.players.find(p=>p.id===ds.player)||{}).name)}</b></p>`
        : `<label class="f" for="a-player">Player<select id="a-player" name="playerId" required>${players.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(teamName(p.teamId))}</option>`).join("")}</select></label>`}
      ${ds.drill ? `<input type="hidden" name="drillId" value="${esc(ds.drill)}"><p>Drill: <b>${esc((drillById(ds.drill)||{}).title)}</b></p>`
        : `<label class="f" for="a-drill">Drill<select id="a-drill" name="drillId" required>${CATS.map(c=>{const g=ds2.filter(d=>d.category===c);return g.length?`<optgroup label="${esc(c)}">${g.map(d=>`<option value="${esc(d.id)}">${esc(d.title)}</option>`).join("")}</optgroup>`:"";}).join("")}</select></label>`}
      <label class="f" for="a-per" style="max-width:220px">Times per week<select id="a-per" name="perWeek">${[1,2,3,4,5,6,7].map(n=>`<option ${n===3?"selected":""}>${n}</option>`).join("")}</select></label>
      <label class="f" for="a-note">Note for the player (optional)<input type="text" id="a-note" name="note" maxlength="200" placeholder="e.g. Left foot only this week"></label>
      <div class="row"><button class="btn primary" type="submit">Assign</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  drill: () => `<h2>Add club drill</h2><form data-form="drill">
    <label class="f" for="d-title">Drill name<input type="text" id="d-title" name="title" required maxlength="80"></label>
    <div class="grid2" style="gap:14px">
      <label class="f" for="d-cat">Category<select id="d-cat" name="category">${CATS.map(c=>`<option>${c}</option>`).join("")}</select></label>
      <label class="f" for="d-min">Minutes<input type="number" id="d-min" name="minutes" min="1" max="120" value="10"></label>
      <label class="f" for="d-eq">Equipment<input type="text" id="d-eq" name="equipment" maxlength="80" value="Ball"></label>
      <label class="f" for="d-lvl">Level<select id="d-lvl" name="level">${LEVELS.map(l => `<option ${l===(S.drillLevel||"Beginner")?"selected":""}>${l}</option>`).join("")}</select></label>
    </div>
    <label class="f" for="d-steps">Steps, one per line<textarea id="d-steps" name="steps" required maxlength="2000"></textarea></label>
    <div class="row"><button class="btn primary" type="submit">Add drill</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  clubSettings: () => { const pi = planInfo(); return `<h2>Club settings</h2><form data-form="clubSettings">
    <label class="f" for="c-name">Club name<input type="text" id="c-name" name="name" required maxlength="80" value="${esc(S.club.name)}"></label>
    ${NO_PRICES ? "" : `<p class="small">Plan: <b>${planName(pi.plan)}</b>. Change your plan and payment on the Pricing page. <button class="btn ghost sm" type="button" data-act="go" data-view="plans">Open Pricing</button></p>`}
    <section class="stack club-colors" aria-labelledby="cc-h"><h3 id="cc-h">Team colors</h3>
      ${"colorPrimary" in S.club ? `<p class="small muted">Everyone signed in to ${esc(S.club.name)} sees ${APP_NAME} in these colors: coaches, players and parents. Pick a color to preview it. The darker of the two colors fills the menu bar, the page titles and the box headers, and the other one makes the line under the menu.</p>
      ${colorPicker("cp", S.club.colorPrimary || "", ["#c4471c", "NextPass orange"], "Main color", "Buttons, highlights and the glow on numbers")}
      ${colorPicker("cs", S.club.colorSecondary || "", ["#1f5fc9", "NextPass blue"], "Second color", "Teams up with the main color in the menu bar, titles and box headers")}
      <div class="cc-preview" aria-hidden="true"><span class="btn primary sm">Save</span><span class="btn sm">Cancel</span><span class="chip">Passing</span><span class="fchip" aria-pressed="true">Selected</span><span class="pill plain">Example</span></div>`
      : `<p class="small muted">Team colors need database update 039. Run it in Supabase, then reopen this.</p>`}
    </section>

    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  addChild: () => `<h2>Add a player</h2><form data-form="addChild">
    ${playerSetupFields("ac")}
    <div class="row"><button class="btn primary" type="submit">Add player</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  editMine: ds => { const p = S.players.find(x => x.id === ds.player); if(!p) return "<p>Player not found.</p>";
    const [fn, ln] = splitName(p.name), pr = profileFor(p.id) || {}, main = (pr.positions || [])[0] || "";
    return `<h2>Edit ${esc(p.name)}</h2><form data-form="editMine" data-id="${esc(p.id)}" class="stack">
    <div class="grid2" style="gap:14px">
      <label class="f" for="em-first">Player's first name<input type="text" id="em-first" name="first" required maxlength="30" value="${esc(fn)}"></label>
      <label class="f" for="em-last">Player's last name<input type="text" id="em-last" name="last" maxlength="29" value="${esc(ln)}"></label></div>
    <label class="f" for="em-dob">Date of birth<input type="date" id="em-dob" name="dob" min="1990-01-01" max="${new Date().toLocaleDateString("en-CA")}" value="${esc(p.birthDate||"")}"></label>
    <div class="grid2" style="gap:14px">
      <label class="f" for="em-pos">Main position<select id="em-pos" name="main"><option value="">Not set</option>${FIELD_POSITIONS.map(([k,l]) => `<option value="${k}" ${main===k?"selected":""}>${k} – ${l}</option>`).join("")}</select></label>
      <label class="f" for="em-foot">Stronger foot<select id="em-foot" name="foot">${["","Right","Left","Both"].map(f => `<option value="${f}" ${(pr.foot||"")===f?"selected":""}>${f||"Not set"}</option>`).join("")}</select></label></div>
    <p class="small muted">More about ${esc(fn || "your player")}, like strengths, a bio and highlights, is under Player profile.</p>
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  opp: ds => {
    const o = ds.id ? S.opps.find(x => x.id === ds.id) || {} : {}, today = new Date().toLocaleDateString("en-CA");
    return `<h2>${o.id ? "Edit tryout or event" : "Add a tryout or event"}</h2><form data-form="opp" data-id="${esc(o.id || "")}" class="stack">
    <div class="grid2" style="gap:14px">
      <label class="f" for="op-kind">Type<select id="op-kind" name="kind" required><option value="">Choose…</option>${OPP_KINDS.map(([k,l]) => `<option value="${k}" ${o.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="f" for="op-gender">Players<select id="op-gender" name="gender">${[["Any","Boys and girls"],["Boys","Boys"],["Girls","Girls"]].map(([v,l]) => `<option value="${v}" ${(o.gender || "Any") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
    <label class="f" for="op-title">Title<input type="text" id="op-title" name="title" required maxlength="100" value="${esc(o.title || "")}" placeholder="e.g. U15 and U16 Boys tryouts"></label>
    <div class="grid2" style="gap:14px">
      <label class="f" for="op-start">Date<input type="date" id="op-start" name="start" required min="${o.id ? "" : today}" value="${esc(o.startsOn || "")}"></label>
      <label class="f" for="op-end">Last day (if more than one)<input type="date" id="op-end" name="end" value="${esc(o.endsOn || "")}"></label></div>
    <div class="grid2" style="gap:14px">
      <label class="f" for="op-time">Time<input type="text" id="op-time" name="time" maxlength="60" value="${esc(o.timeNote || "")}" placeholder="e.g. 9am to 12pm"></label>
      <label class="f" for="op-ages">Ages<input type="text" id="op-ages" name="ages" maxlength="60" value="${esc(o.ages || "")}" placeholder="e.g. U14 to U17, or born 2010 to 2012"></label></div>
    <label class="f" for="op-loc">Location<input type="text" id="op-loc" name="location" required maxlength="160" value="${esc(o.location || "")}" placeholder="Field or venue, city"></label>
    <div class="grid2" style="gap:14px">
      <label class="f" for="op-cost">Cost<input type="text" id="op-cost" name="cost" maxlength="40" value="${esc(o.cost || "")}" placeholder="e.g. Free, or $40"></label>
      <label class="f" for="op-contact">Contact<input type="text" id="op-contact" name="contact" maxlength="120" value="${esc(o.contact || "")}" placeholder="Email or phone for questions"></label></div>
    <label class="f" for="op-link">Sign-up or info link<input type="url" id="op-link" name="link" maxlength="300" value="${esc(o.link || "")}" placeholder="https://"></label>
    <label class="f" for="op-details">Details<textarea id="op-details" name="details" maxlength="1500" rows="4" placeholder="What to bring, how players are picked, how to register.">${esc(o.details || "")}</textarea></label>
    <p class="small muted">Families can apply here and you accept or decline them. ${APP_NAME} doesn't take payments: if there's a fee, families pay you directly.</p>
    <p class="small muted">Every signed-in family, player and coach on ${APP_NAME} can see this. It's listed under ${esc(isCollege() ? ((S.college || {}).school || "your school") : isPro() ? ((S.pro || {}).org || "your organization") : (S.club || {}).name || "your club")}.</p>
    <div class="row"><button class="btn primary" type="submit">${o.id ? "Save changes" : "Add it"}</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  report: ds => {
    const it = reportItem(ds.k, ds.id); if(!it) return "<h2>Message not found</h2><p>It may have been deleted.</p>";
    const name = esc(it.name), canBlock = it.userId && it.userId !== S.uid && !isBlocked(it.userId);
    return `<h2>Report this message</h2><form data-form="report" data-k="${esc(ds.k)}" data-id="${esc(ds.id)}" class="stack">
      <blockquote class="report-quote">${esc(String(it.text).slice(0, 600))}</blockquote><p class="small muted">From ${name}</p>
      <fieldset class="plain stack" style="gap:6px"><legend class="small"><b>What's wrong?</b></legend>
        ${REPORT_REASONS.map(([k, l], i) => `<label class="check" for="rr-${k}"><input type="radio" id="rr-${k}" name="reason" value="${k}" ${i === 0 ? "required" : ""}> ${l}</label>`).join("")}</fieldset>
      <label class="f" for="rr-details">More details (optional)<textarea id="rr-details" name="details" maxlength="1000" rows="3"></textarea></label>
      ${canBlock ? `<label class="check" for="rr-block"><input type="checkbox" id="rr-block" name="block"> Also block ${name}. You won't see their messages.</label>` : ""}
      <p class="small muted">${APP_NAME} staff review every report within 24 hours${ds.k === "team" ? ", and your club's admins can remove messages from team chat" : ""}. If a child may be in danger, call 911 or your local police first.</p>
      <div class="row"><button class="btn primary" type="submit">Send report</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  deleteAccount: () => {
    const fam = !isStaff() && !isScout();
    const kids = fam ? S.players.filter(p => (S.me.playerIds || []).includes(p.id)) : [];
    return `<h2>Delete your account?</h2><form data-form="deleteAccount" class="stack">
      <p>This removes your sign-in and can't be undone.</p>
      <ul class="small">${fam ? `<li>${kids.length ? `${esc(kids.map(k => k.name).join(", "))}: profile, reviews, drills, recruiting details and messages are deleted, unless another parent on your account is still connected.` : "Your players and everything about them are deleted."}</li>` : ""}
        ${isStaff() ? `<li>Your club stays. Reviews and references you wrote stay with the players.</li>` : ""}
        <li>Messages you sent in team chats stay, shown as "Former member".</li>
        <li>If you pay for a plan, cancel it in Manage billing first so you aren't charged again.</li></ul>
      <label class="f" for="del-confirm">Type DELETE to confirm<input type="text" id="del-confirm" name="confirm" required autocomplete="off" autocapitalize="characters"></label>
      <p class="small" id="del-msg" role="status" style="color:var(--warn)"></p>
      <div class="row"><button class="btn danger" type="submit">Delete my account</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  applyOpp: ds => {
    const o = (S.opps || []).find(x => x.id === ds.id); if(!o) return "<h2>Event not found</h2><p>It may have been removed.</p>";
    const kids = famKids().filter(k => !liveApps().some(a => a.oppId === o.id && a.playerId === k.id));
    if(!kids.length) return `<h2>Already applied</h2><p>You've applied for every player on your account.</p><div class="row"><button class="btn" type="button" data-act="close">Close</button></div>`;
    return `<h2>Apply: ${esc(o.title)}</h2><form data-form="applyOpp" data-id="${esc(o.id)}" class="stack">
      <p class="small muted">${esc(o.host)} · ${esc(oppWhen(o))} · ${esc(o.location)}</p>
      ${kids.length > 1 ? `<label class="f" for="ap-player">Player<select id="ap-player" name="player">${kids.map(k => `<option value="${esc(k.id)}" ${k.id === ds.player ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></label>` : `<input type="hidden" name="player" value="${esc(kids[0].id)}"><p><b>Player:</b> ${esc(kids[0].name)}</p>`}
      <label class="f" for="ap-note">Message to the host (optional)<textarea id="ap-note" name="note" maxlength="600" rows="4" placeholder="Positions, availability, anything they should know"></textarea></label>
      <p class="small muted">The host sees your player's name, age, positions and club, and your name and email so they can get back to you.${o.cost ? ` Cost: ${esc(o.cost)}.` : ""} ${APP_NAME} doesn't take payments: if there's a fee, you pay the host directly.</p>
      <div class="row"><button class="btn primary" type="submit">Send application</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  oppApps: () => {
    const V = S.appsView || {}, o = (S.opps || []).find(x => x.id === V.oppId) || {}, rows = V.rows || [];
    const groups = [["pending", "Waiting for your answer"], ["accepted", "Accepted"], ["declined", "Declined"]];
    return `<div class="apps-modal stack"><h2>Applications: ${esc(o.title || "")}</h2>${o.startsOn ? `<p class="small muted">${esc(oppWhen(o))} · ${esc(o.location || "")}</p>` : ""}
      ${V.loading ? "<p>Loading…</p>" : V.error ? `<p>${esc(V.error)}</p>` : !rows.length ? `<p class="muted">No applications yet. Families apply from this listing under Recruiting.</p>`
        : groups.map(([st, lab]) => { const g = rows.filter(r => r.status === st); return g.length ? `<h3 class="h4">${lab} (${g.length})</h3><ul class="app-list">${g.map(appRow).join("")}</ul>` : ""; }).join("")}
      <p class="small muted">Families see Accepted or Not selected, with your note. ${APP_NAME} doesn't handle payments: collect any fee from the family directly.</p>
      <div class="row"><button class="btn" type="button" data-act="close">Close</button></div></div>`;
  },
  findTeam: () => findTeamModal(),
  leaveTeam: ds => { const p = S.players.find(x => x.id === ds.player); if(!p) return "<p>Player not found.</p>"; const club = clubNameOf(p) || "the club";
    return `<h2>Leave ${esc(teamName(p.teamId))}?</h2><p>${esc(p.name)} will come off the team at ${esc(club)}. You keep the profile, past reviews, references, home drills and messages. ${esc(club)}'s coaches won't see ${esc(p.name)} any more, and team chat closes.</p><p class="small muted">You can ask to join a team again any time.</p>
    <div class="row"><button class="btn danger" data-act="leaveTeam" data-id="${esc(p.id)}">Leave team</button><button class="btn" data-act="close">Cancel</button></div>`; },
  about: (ds) => {
    const p = S.players.find(x=>x.id===ds.player); if(!p) return "<p>Player not found.</p>";
    const pr = profileFor(p.id) || {}, pos = pr.positions || [], str = pr.strengths || [];
    const custom = str.filter(t => !TAGS.includes(t)).join(", ");
    return `<h2>${esc(p.name)}: about</h2><form data-form="about" data-id="${esc(p.id)}">
      <div class="stack" style="gap:6px"><b>Positions</b><span class="small muted">Tick every position you play. Your main one goes first.</span>
        <label class="f" for="ab-main" style="max-width:340px">Main position<select id="ab-main" name="main"><option value="">Choose…</option>${FIELD_POSITIONS.map(([k,l])=>`<option value="${k}" ${pos[0]===k?"selected":""}>${k} – ${l}</option>`).join("")}</select></label>
        <div class="chips">${FIELD_POSITIONS.map(([k,l],i)=>`<label class="chipbox" title="${l}"><input type="checkbox" name="pos" value="${k}" id="ab-pos-${i}" ${pos.includes(k)?"checked":""}><span>${k}</span></label>`).join("")}</div></div>
      <label class="f" for="ab-foot" style="max-width:220px">Stronger foot<select id="ab-foot" name="foot">${["","Right","Left","Both"].map(f=>`<option value="${f}" ${pr.foot===f?"selected":""}>${f||"Not set"}</option>`).join("")}</select></label>
      <div class="stack" style="gap:6px"><b>Strengths</b><div class="chips">${TAGS.map((t,i)=>`<label class="chipbox"><input type="checkbox" name="str" value="${esc(t)}" id="ab-str-${i}" ${str.includes(t)?"checked":""}><span>${esc(t)}</span></label>`).join("")}</div>
        <input type="text" name="strOther" id="ab-str-other" value="${esc(custom)}" placeholder="Other strengths, separated by commas" aria-label="Other strengths"></div>
      <label class="f" for="ab-bio">Short bio<textarea id="ab-bio" name="bio" maxlength="600" placeholder="e.g. Two-footed midfielder who loves to switch the play. Captain of my U12 team.">${esc(pr.bio||"")}</textarea></label>
      <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  visibility: (ds) => {
    const p = S.players.find(x=>x.id===ds.player); if(!p) return "<p>Player not found.</p>";
    const cur = visOf(profileFor(p.id));
    return `<h2>Public or private?</h2><form data-form="visibility" data-id="${esc(p.id)}">
      ${Object.entries(VIS).map(([k,v])=>`<label class="choice" for="vis-${k}"><input type="radio" id="vis-${k}" name="vis" value="${k}" ${cur===k?"checked":""}><span><b>${v.icon} ${v.label}</b><br><span class="small muted">${v.help}</span></span></label>`).join("")}
      <div class="note small"><b>Never shared, public or private:</b> coach reviews and ratings, the review timeline, home drills, coach comments, private messages, meetings and the full date of birth. Only you, your family and your coaches see those.</div>
      <p class="small muted">You can switch any time. Your family, your team's coaches and the club admin always see your full profile.</p>
      <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
  },
  interest: ds => { const r = (S.scout && S.scout.res || []).find(x => x.playerId === ds.player) || (S.shortlist || []).find(x => x.playerId === ds.player)
      || (S.pub && S.pub.player && S.pub.player.id === ds.player ? {name:S.pub.player.name} : {}); const c = S.college || {}, ps = S.pro || {}, sec = mySection();
    const seen = sec === "pro" ? `your name, title, ${esc(ps.org || "organization")} and your email (${esc(ps.email || "")}), and replies by email. Contact with players under 18 should go through a parent.`
      : sec === "youth" ? `your name, ${esc((S.club || {}).name || "your club")} and your email (${esc(S.email || "")}), and replies by email. Please follow your league's rules on approaching players at other clubs.`
      : `your name, title, ${esc(c.school || "school")} and your school email (${esc(c.email || "")}), and replies by email. Please follow the recruiting contact rules for your division.`;
    return `<h2>Message ${esc(r.name ? r.name + "'s family" : "the family")}</h2><form data-form="interest" data-player="${esc(ds.player)}">
      <label class="f" for="in-msg">Message<textarea id="in-msg" name="message" required maxlength="1500" rows="6" placeholder="${SCOUT_COPY[sec].msg}"></textarea></label>
      <p class="small muted">The family sees your message with ${seen}</p>
      <div class="row"><button class="btn primary" type="submit">Send</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  proDetails: ds => { const p = S.players.find(x => x.id === ds.player); if(!p) return "<p>Player not found.</p>";
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, X = R.pro || {}, lv = X.levels || [];
    return `<h2>Pro details</h2><form data-form="proDetails" data-id="${esc(p.id)}">
      <label class="f" for="pd-sum">Recruiting summary<textarea id="pd-sum" name="summary" maxlength="800" rows="4" placeholder="What makes ${esc(p.name)} stand out: playing style, strengths and the kind of club you're looking for.">${esc(R.summary || "")}</textarea><span class="small muted">Shared with the other sections.</span></label>
      <h3 class="form-sec">Playing status</h3>
      <div class="grid2" style="gap:14px">
        <label class="f" for="pd-status">Status<select id="pd-status" name="status">${["", ...PRO_STATUS].map(x => `<option value="${x}" ${X.status===x?"selected":""}>${x || "Not set"}</option>`).join("")}</select></label>
        <label class="f" for="pd-agent">Agent or representation (optional)<input type="text" id="pd-agent" name="agent" maxlength="80" value="${esc(X.agent || "")}" placeholder="e.g. None, or the agency's name"></label>
        <label class="f" for="pd-nat">Nationality<input type="text" id="pd-nat" name="nationality" maxlength="80" value="${esc(X.nationality || "")}" placeholder="e.g. USA, Netherlands"></label>
        <label class="f" for="pd-league">Club league<select id="pd-league" name="league">${["", ...LEAGUES].map(l => `<option value="${l}" ${R.league===l?"selected":""}>${l || "Not set"}</option>`).join("")}</select></label>
      </div>
      <fieldset class="plain"><legend class="small"><b>Levels you're interested in</b></legend>
        <div class="chips">${PRO_LEVELS.map((d,i) => `<label class="chipbox"><input type="checkbox" name="level" value="${d}" id="pd-lv-${i}" ${lv.includes(d)?"checked":""}><span>${d}</span></label>`).join("")}</div></fieldset>
      <label class="check" for="pd-trials"><input type="checkbox" id="pd-trials" name="trials" ${X.trials ? "checked" : ""}> Open to trials</label>
      <label class="check" for="pd-reloc"><input type="checkbox" id="pd-reloc" name="relocate" ${X.relocate ? "checked" : ""}> Willing to relocate</label>
      <h3 class="form-sec">Physical & contact</h3>
      <div class="grid2" style="gap:14px">
        <label class="f" for="pd-foot">Stronger foot<select id="pd-foot" name="foot">${["","Right","Left","Both"].map(f => `<option value="${f}" ${pr.foot===f?"selected":""}>${f || "Not set"}</option>`).join("")}</select></label>
        <label class="f" for="pd-h">Height<input type="text" id="pd-h" name="height" maxlength="20" value="${esc(R.height || "")}" placeholder="e.g. 5'10&quot;"></label>
        <label class="f" for="pd-w">Weight (optional)<input type="text" id="pd-w" name="weight" maxlength="20" value="${esc(R.weight || "")}" placeholder="e.g. 160 lb"></label>
        <label class="f" for="pd-loc">Location<input type="text" id="pd-loc" name="location" maxlength="60" value="${esc(R.location || "")}" placeholder="City and state"></label>
      </div>
      <label class="f" for="pd-mail">Contact email for coaches and scouts (optional)<input type="email" id="pd-mail" name="contact" maxlength="120" value="${esc(R.contact || "")}" placeholder="A parent's email is best"></label>
      <label class="choice" for="pd-search"><input type="checkbox" id="pd-search" name="searchable" ${X.searchable ? "checked" : ""}><span><b>Let approved pro scouts find this profile in ${APP_NAME}</b><br><span class="small muted">${SECTIONS.pro.by} can search for it and send you a message. Only works while the profile is Public. Turn it off any time.</span></span></label>
      <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  youthDetails: ds => { const p = S.players.find(x => x.id === ds.player); if(!p) return "<p>Player not found.</p>";
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, X = R.youth || {}, lv = X.levels || [], lk = X.looking || [], adult = playerAge(p) != null && playerAge(p) >= RECRUIT_AGE;
    return `<h2>Youth club details</h2><form data-form="youthDetails" data-id="${esc(p.id)}">
      <label class="f" for="yd-sum">About ${esc(p.name)}<textarea id="yd-sum" name="summary" maxlength="800" rows="4" placeholder="Playing style, strengths, what ${esc(p.name)} enjoys, and the kind of team you're looking for.">${esc(R.summary || "")}</textarea><span class="small muted">Shared with the other sections.</span></label>
      <fieldset class="plain"><legend class="small"><b>Looking for</b></legend>
        <div class="chips">${YOUTH_LOOKING.map((d,i) => `<label class="chipbox"><input type="checkbox" name="looking" value="${d}" id="yd-lk-${i}" ${lk.includes(d)?"checked":""}><span>${d}</span></label>`).join("")}</div></fieldset>
      <fieldset class="plain"><legend class="small"><b>Level you want to play</b></legend>
        <div class="chips">${YOUTH_LEVELS.map((d,i) => `<label class="chipbox"><input type="checkbox" name="level" value="${d}" id="yd-lv-${i}" ${lv.includes(d)?"checked":""}><span>${d}</span></label>`).join("")}</div></fieldset>
      <div class="grid2" style="gap:14px">
        <label class="f" for="yd-now">Plays now (optional)<input type="text" id="yd-now" name="currentLevel" maxlength="80" value="${esc(X.currentLevel || "")}" placeholder="e.g. U12 travel, first division"></label>
        <label class="f" for="yd-area">Area<input type="text" id="yd-area" name="area" maxlength="60" value="${esc(X.area || "")}" placeholder="City or neighborhood, e.g. West Chester, OH"></label>
        <label class="f" for="yd-travel">How far you can travel (optional)<input type="text" id="yd-travel" name="travel" maxlength="40" value="${esc(X.travel || "")}" placeholder="e.g. Up to 30 minutes"></label>
        <label class="f" for="yd-avail">Available from (optional)<input type="text" id="yd-avail" name="available" maxlength="40" value="${esc(X.available || "")}" placeholder="e.g. Fall season, or now"></label>
        <label class="f" for="yd-foot">Stronger foot<select id="yd-foot" name="foot">${["","Right","Left","Both"].map(f => `<option value="${f}" ${pr.foot===f?"selected":""}>${f || "Not set"}</option>`).join("")}</select></label>
        <label class="f" for="yd-h">Height (optional)<input type="text" id="yd-h" name="height" maxlength="20" value="${esc(R.height || "")}"></label>
      </div>
      <label class="choice" for="yd-search"><input type="checkbox" id="yd-search" name="searchable" ${X.searchable ? "checked" : ""}><span><b>Let club coaches find ${esc(p.name)} in ${APP_NAME}</b><br><span class="small muted">${SECTIONS.youth.by} can search for this profile and send you a message. ${adult ? "" : `They see <b>${esc(shortName(p.name))}</b> and the birth year, never the full name or date of birth, and there is no public link. `}They see the photo, positions, the details above, videos, highlights, stats, club history and coach references. Coaches at ${esc(p.name)}'s current club don't see the listing in their search. Turn it off any time.</span></span></label>
      <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  youthProfile: () => { const Y = S.youthView; if(!Y) return "<p>Profile not found.</p>"; const r = camel(Y.card || {}), yo = r.youth || {};
    const facts = [["Born", r.birthYear], ["Area", yo.area], ["Can travel", yo.travel], ["Available", yo.available], ["Plays now", yo.currentLevel], ["Stronger foot", r.foot], ["Height", r.height], ["Club", r.clubName]].filter(x => x[1]);
    const vids = Y.videos || [], hls = Y.highlights || [], stats = Y.stats || [], refs = Y.refs || [], hist = Y.history || [];
    return `<div class="scout-top">${scoutPhoto(r)}<div class="stack" style="gap:2px"><span class="eyebrow">Youth clubs · Recruitment Profile</span><h2>${esc(r.name)}</h2></div></div>
      <div class="chips" style="margin-top:10px">${scoutChips(r, "youth")}</div>
      ${facts.length ? `<div class="facts" style="margin-top:10px">${facts.map(([k,v]) => `<div class="fact"><span class="small muted">${k}</span><b>${esc(v)}</b></div>`).join("")}</div>` : ""}
      ${Y.summary ? `<p style="margin-top:10px">${esc(Y.summary)}</p>` : ""}
      ${(Y.strengths || []).length ? `<div class="chips">${Y.strengths.map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div>` : ""}
      ${vids.length ? `<h3 class="form-sec">Highlight videos</h3><div class="list">${vids.map(v => v.asset ? `<video controls preload="metadata" src="${esc(blobUrl(v.asset))}" style="width:100%;border-radius:10px"></video>` : `<a class="vlink" href="${esc(v.link)}" target="_blank" rel="noopener noreferrer">▶ ${esc(v.title || "Highlights")} on ${esc(hostOf(v.link))}</a>`).join("")}</div>` : ""}
      ${hls.length ? `<h3 class="form-sec">Career highlights</h3><div class="list">${hls.map(h => `<div class="hl"><div class="row between"><b>🏆 ${esc(h.title)}</b><span class="small muted num">${esc(h.year || "")}</span></div>${h.details ? `<p class="small muted">${esc(h.details)}</p>` : ""}</div>`).join("")}</div>` : ""}
      ${stats.length ? `<h3 class="form-sec">Season stats</h3><div class="tbl-wrap"><table class="stats"><thead><tr><th>Season</th><th>Team</th><th class="num">GP</th><th class="num">G</th><th class="num">A</th></tr></thead><tbody>${stats.map(x => `<tr><td>${esc(x.season)}</td><td>${esc(x.team || "")}</td><td class="num">${esc(x.games ?? "")}</td><td class="num">${esc(x.goals ?? "")}</td><td class="num">${esc(x.assists ?? "")}</td></tr>`).join("")}</tbody></table></div>` : ""}
      ${hist.length ? `<h3 class="form-sec">Club history</h3><div class="list">${hist.map(h => `<div class="row between"><span><b>${esc(h.club)}</b>${h.team ? ` <span class="small muted">${esc(h.team)}</span>` : ""}</span><span class="small muted num">${esc(h.from || "")}${h.to ? " – " + esc(h.to) : ""}</span></div>`).join("")}</div>` : ""}
      ${refs.length ? `<h3 class="form-sec">Coach references</h3>${refs.map(c => `<div class="ref reference"><blockquote>${esc(c.text)}</blockquote><span class="small"><b>${esc(c.author_name || "Coach")}</b>${c.author_title ? ", " + esc(c.author_title) : ""}</span></div>`).join("")}` : ""}
      <div class="row" style="margin-top:14px">${r.contacted ? `<span class="pill good">Message sent</span>` : `<button class="btn primary" data-act="modal" data-m="interest" data-player="${esc(r.playerId)}">I'm interested</button>`}<button class="btn" type="button" data-act="close">Close</button></div>`; },
  recruitDetails: ds => { const p = S.players.find(x => x.id === ds.player); if(!p) return "<p>Player not found.</p>";
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, y = new Date().getFullYear(), divs = R.divisions || [];
    return `<h2>College details</h2><form data-form="recruitDetails" data-id="${esc(p.id)}">
      <label class="f" for="rd-sum">Recruiting summary<textarea id="rd-sum" name="summary" maxlength="800" rows="4" placeholder="What makes ${esc(p.name)} stand out: playing style, strengths and the kind of college program you're looking for.">${esc(R.summary || "")}</textarea></label>
      <h3 class="form-sec">Academics</h3>
      <div class="grid2" style="gap:14px">
        <label class="f" for="rd-grad">Class of (high school graduation)<input type="number" id="rd-grad" name="gradYear" min="${y - 1}" max="${y + 4}" value="${esc(R.gradYear || "")}" placeholder="e.g. ${y + 2}"></label>
        <label class="f" for="rd-school">High school<input type="text" id="rd-school" name="school" maxlength="80" value="${esc(R.school || "")}"></label>
        <label class="f" for="rd-gpa">GPA<input type="text" id="rd-gpa" name="gpa" maxlength="10" value="${esc(R.gpa || "")}" placeholder="e.g. 3.8"></label>
        <label class="f" for="rd-sat">SAT / ACT (optional)<input type="text" id="rd-sat" name="test" maxlength="30" value="${esc(R.test || "")}" placeholder="e.g. SAT 1320 or ACT 29"></label>
        <label class="f" for="rd-major">Intended major (optional)<input type="text" id="rd-major" name="major" maxlength="60" value="${esc(R.major || "")}"></label>
        <label class="f" for="rd-ncaa">NCAA Eligibility Center ID (optional)<input type="text" id="rd-ncaa" name="ncaaId" maxlength="20" value="${esc(R.ncaaId || "")}"></label>
      </div>
      <h3 class="form-sec">Soccer</h3>
      <div class="grid2" style="gap:14px">
        <label class="f" for="rd-league">Club league<select id="rd-league" name="league">${["", ...LEAGUES].map(l => `<option value="${l}" ${R.league===l?"selected":""}>${l || "Not set"}</option>`).join("")}</select></label>
        <label class="f" for="rd-foot">Stronger foot<select id="rd-foot" name="foot">${["","Right","Left","Both"].map(f => `<option value="${f}" ${pr.foot===f?"selected":""}>${f || "Not set"}</option>`).join("")}</select></label>
        <label class="f" for="rd-h">Height<input type="text" id="rd-h" name="height" maxlength="20" value="${esc(R.height || "")}" placeholder="e.g. 5'10&quot;"></label>
        <label class="f" for="rd-w">Weight (optional)<input type="text" id="rd-w" name="weight" maxlength="20" value="${esc(R.weight || "")}" placeholder="e.g. 160 lb"></label>
      </div>
      <fieldset class="plain"><legend class="small"><b>College divisions you're interested in</b></legend>
        <div class="chips">${DIVISIONS.map((d,i) => `<label class="chipbox"><input type="checkbox" name="div" value="${d}" id="rd-div-${i}" ${divs.includes(d)?"checked":""}><span>${d}</span></label>`).join("")}</div></fieldset>
      <label class="f" for="rd-colleges">Colleges you're interested in (optional)<input type="text" id="rd-colleges" name="colleges" maxlength="200" value="${esc(R.colleges || "")}" placeholder="e.g. Ohio State, Xavier, Dayton"></label>
      <div class="grid2" style="gap:14px">
        <label class="f" for="rd-commit">Commitment<select id="rd-commit" name="committed"><option value="">Uncommitted</option><option value="yes" ${R.committed?"selected":""}>Committed</option></select></label>
        <label class="f" for="rd-commit-to">Committed to (if committed)<input type="text" id="rd-commit-to" name="committedTo" maxlength="80" value="${esc(R.committedTo || "")}"></label>
      </div>
      <h3 class="form-sec">Contact & visibility</h3>
      <label class="f" for="rd-loc">Location<input type="text" id="rd-loc" name="location" maxlength="60" value="${esc(R.location || "")}" placeholder="City and state, e.g. Cincinnati, OH"></label>
      <label class="f" for="rd-mail">Contact email for college coaches (optional)<input type="email" id="rd-mail" name="contact" maxlength="120" value="${esc(R.contact || "")}" placeholder="A parent's email is best"></label>
      <label class="choice" for="rd-search"><input type="checkbox" id="rd-search" name="searchable" ${R.searchable ? "checked" : ""}><span><b>Let college coaches find this profile in ${APP_NAME}</b><br><span class="small muted">College coaches approved by ${APP_NAME} staff can search for it and send you a message. Only works while the profile is Public. Turn it off any time.</span></span></label>
      <p class="small muted">Everything above shows on the Recruitment Profile when it's public, including the contact email.</p>
      <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  highlight: ds => `<h2>Add a career highlight</h2><form data-form="highlight" data-id="${esc(ds.player)}">
    <label class="f" for="hl-t">Highlight<input type="text" id="hl-t" name="title" required maxlength="100" placeholder="e.g. State Cup champions, ODP selection, team captain"></label>
    <label class="f" for="hl-y" style="max-width:200px">Year<input type="number" id="hl-y" name="year" min="2000" max="${new Date().getFullYear() + 1}" value="${new Date().getFullYear()}"></label>
    <label class="f" for="hl-d">Details (optional)<textarea id="hl-d" name="details" maxlength="300" rows="2" placeholder="e.g. Scored the winner in the final; named tournament MVP."></textarea></label>
    <div class="row"><button class="btn primary" type="submit">Add</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  stat: ds => `<h2>Add a season</h2><form data-form="stat" data-id="${esc(ds.player)}">
    <div class="grid2" style="gap:14px">
      <label class="f" for="st-s">Season<input type="text" id="st-s" name="season" required maxlength="30" placeholder="e.g. Fall 2026"></label>
      <label class="f" for="st-t">Team<input type="text" id="st-t" name="team" maxlength="60" placeholder="e.g. U14 Boys Premier"></label>
      <label class="f" for="st-g">Games played<input type="number" id="st-g" name="games" min="0" max="200"></label>
      <label class="f" for="st-go">Goals<input type="number" id="st-go" name="goals" min="0" max="300"></label>
      <label class="f" for="st-a">Assists<input type="number" id="st-a" name="assists" min="0" max="300"></label>
      <label class="f" for="st-cs">Clean sheets (keepers)<input type="number" id="st-cs" name="cleanSheets" min="0" max="200"></label>
    </div>
    <div class="row"><button class="btn primary" type="submit">Add</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  video: (ds) => `<h2>Add a highlight video</h2><form data-form="video" data-id="${esc(ds.player)}">
    <label class="f" for="v-title">Title<input type="text" id="v-title" name="title" maxlength="80" required placeholder="e.g. Fall 2026 highlights"></label>
    <label class="f" for="v-date" style="max-width:200px">Date<input type="date" id="v-date" name="date" value="${today()}"></label>
    ${S.assets ? `<label class="f" for="v-file">Upload a clip (MP4 or WebM, up to 50 MB)<input type="file" id="v-file" name="file" accept="video/mp4,video/webm"></label><p class="small muted" style="text-align:center">or</p>` : ""}
    <label class="f" for="v-link">Link to a video (YouTube, Hudl, Veo…)<input type="text" id="v-link" name="link" inputmode="url" placeholder="https://"></label>
    <p class="small muted" id="v-status" aria-live="polite"></p>
    <div class="row"><button class="btn primary" type="submit">Add video</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  history: (ds) => `<h2>Add club history</h2><form data-form="history" data-id="${esc(ds.player)}">
    <label class="f" for="h-club">Club<input type="text" id="h-club" name="club" required maxlength="80"></label>
    <label class="f" for="h-team">Team or level<input type="text" id="h-team" name="team" maxlength="80" placeholder="e.g. U11 Boys, ECNL"></label>
    <div class="grid2" style="gap:14px">
      <label class="f" for="h-from">From (year)<input type="number" id="h-from" name="from" min="2005" max="2035" required></label>
      <label class="f" for="h-to">To (year, or leave empty if current)<input type="number" id="h-to" name="to" min="2005" max="2035"></label>
    </div>
    <label class="f" for="h-notes">Highlights (optional)<input type="text" id="h-notes" name="notes" maxlength="200" placeholder="e.g. League champions, team captain"></label>
    <div class="row"><button class="btn primary" type="submit">Add</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`,
  comment: (ds) => { const p = S.players.find(x=>x.id===ds.player); return `<h2>Write about ${esc(p?p.name:"this player")}</h2><form data-form="comment" data-id="${esc(ds.player)}">
    <fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="sr" style="font-weight:600;margin-bottom:8px">Type</legend>
      <label class="choice" for="c-ref"><input type="radio" id="c-ref" name="kind" value="reference" checked><span><b>Reference</b><br><span class="small muted">A recommendation for scouts or new coaches. Shows on the player's Recruitment Profile when it's public.</span></span></label>
      <label class="choice" for="c-com"><input type="radio" id="c-com" name="kind" value="comment"><span><b>Comment</b><br><span class="small muted">Feedback for the player and family only.</span></span></label>
    </fieldset>
    <label class="f" for="c-title">Your title (optional)<input type="text" id="c-title" name="title" maxlength="60" placeholder="e.g. Head Coach, U12 Boys"></label>
    <label class="f" for="c-text">What would you like to say?<textarea id="c-text" name="text" required maxlength="2000" style="min-height:140px"></textarea></label>
    <div class="row"><button class="btn primary" type="submit">Post</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`; },
  leave: () => `<h2>Leave ${esc(S.club.name)}?</h2><p>Players and reviews stay with the club. You can rejoin with the club code.</p>
    <div class="row"><button class="btn danger" data-act="leave">Leave</button><button class="btn" data-act="close">Cancel</button></div>`
};

/* ---------- actions ---------- */
const ACTS = {
  go: (ds, el) => { if(el && el.closest && el.closest(".modal")) closeModal(); S.calSession = null; S.pmWant = null; S.trainSession = null; S.view = ds.view === "chat" ? "messages" : ds.view; if(ds.view === "chat") S.msgKind = "team"; S.preview = false; S.menuOpen = false; S.navOpen = null; S.navQuiet = !!(el && el.closest && el.closest(".nav-dd"));
    if(ds.team){ S.teamFilter = ds.team; S.view = "roster"; }
    if(ds.sec) S.rsec = ds.sec; if(S.publicPage){ S.publicPage = null; try { history.replaceState(null, "", location.pathname + location.search); } catch(_){} } window.scrollTo(0,0); render(); },
  open: ds => { S.playerId = ds.id; S.view = "player"; S.preview = false; S.chartSkill = "overall"; S.ptab = "dev"; S.recSec = null; window.scrollTo(0,0); render(); },
  team: ds => { S.teamFilter = ds.id; render(); },
  cat: ds => { S.catFilter = ds.id; render(); },
  child: ds => { S.childId = ds.id; render(); },
  preview: () => { S.preview = !S.preview; render(); },
  modal: ds => { const f = MODALS[ds.m]; if(f) openModal(f(ds)); },
  close: () => closeModal(),
  closeBg: (ds, el, ev) => { if(ev.target === el) closeModal(); },
  copy: async ds => { try { await navigator.clipboard.writeText(ds.text); toast(ds.label ? ds.label + " copied" : "Copied " + ds.text); } catch(_){ toast("Copy didn't work here. Select it and copy: " + ds.text); } },
  copyField: async ds => {
    const f = document.getElementById(ds.for); if(!f) return;
    f.focus(); f.select();
    try { await navigator.clipboard.writeText(f.value); toast((ds.label || "Link") + " copied. Paste it in a text, email or team chat."); }
    catch(_){ try { document.execCommand("copy"); toast((ds.label || "Link") + " copied."); } catch(__){ toast("Press Ctrl+C (or Cmd+C) to copy the selected link."); } }
  },
  done: async ds => {
    const a = S.assignments.find(x => x.id === ds.id); if(!a) return;
    const t = today(); const had = (a.done||[]).includes(t);
    await save(async () => { const {error} = await sb.rpc("toggle_done", {aid:a.id, d:t}); if(error) throw dbErr(error); schedule("assignments"); }, had ? "Unmarked" : "Nice work! Logged for today.");
  },
  unassign: async ds => { await save(() => S.db.doc("assignments/" + ds.id).delete(), "Drill removed"); },
  delDrill: async ds => { await save(() => S.db.doc("drills/" + ds.id).delete(), "Drill deleted"); },
  newsCsv: () => {
    const rows = [["email","subscribed"]].concat((S.newsList || []).map(r => [r.email, r.since ? String(r.since).slice(0,10) : ""]));
    const csv = rows.map(r => r.map(v => `"${String(v).split('"').join('""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"})); a.download = "nextpass-newsletter.csv"; document.body.appendChild(a); a.click(); a.remove();
  },
  delTeam: async (ds, el, ev, msg) => { if(S.teamFilter === ds.id) S.teamFilter = "all"; if(S.homeTeam === ds.id) S.homeTeam = null; if(await save(() => S.db.doc("teams/" + ds.id).delete(), msg || "Team deleted")){ S.teams = S.teams.filter(t => t.id !== ds.id); render(); billSync(); } },
  delReview: async (ds, el) => {
    await save(() => S.db.doc("reviews/" + ds.id).delete(), "Review deleted");
  },
  removeFromClub: async ds => {
    closeModal();
    const ok = await save(() => rpc("remove_from_club", {pid:ds.id}), "Removed from your club");
    if(ok){ S.view = "roster"; refreshAll(); render(); }
  },
  leaveTeam: async ds => { closeModal(); const ok = await save(() => rpc("leave_team", {pid:ds.id}), "Left the team"); if(ok) refreshAll(); },
  findTeam: ds => { S.find = {pid: ds.player || S.childId, q: "", results: null, pick: null}; openModal(findTeamModal()); },
  pickTeam: ds => { if(!S.find) return; S.find.pick = {clubId:ds.club, clubName:ds.clubName, teamId:ds.team, teamName:ds.teamName}; openModal(findTeamModal()); },
  unpickTeam: () => { if(!S.find) return; S.find.pick = null; openModal(findTeamModal()); },
  clubPick: (ds, el) => {
    const px = ds.scope, team = document.getElementById(px + "-team"), picked = document.getElementById(px + "-picked");
    if(!team) return;
    team.value = ds.team;
    document.querySelectorAll(`#${px}-res .team-pick`).forEach(b => b.setAttribute("aria-pressed", b === el ? "true" : "false"));
    if(picked){ picked.hidden = false; picked.innerHTML = `✓ <b>${esc(ds.teamName)}</b> at <b>${esc(ds.clubName)}</b>. The coach gets a request when you save.`; }
  },
  cancelRequest: async ds => { const ok = await save(() => rpc("cancel_request", {rid:ds.id}), "Request cancelled"); if(ok) refreshAll(); },
  declineReq: async (ds, el) => {
    if(!el.dataset.armed){ el.dataset.armed = "1"; el.textContent = "Click again to decline"; return; }
    const ok = await save(() => rpc("decide_request", {rid:ds.id, approve:false, tid:null}), "Request declined");
    if(ok) refreshAll();
  },
  buyHome: () => {   /* Pricing (families without prices in the app: the free samples on Home Drills) */
    ACTS.go({view: !isStaff() && NO_PRICES ? "drills" : "plans"});
    const c = document.getElementById("buy-home"); if(c){ c.scrollIntoView({block:"start"}); c.focus({preventScroll:true}); }
  },
  ptab: ds => { S.ptab = ds.id; render(); },
  selfAssign: async ds => {
    const d = drillById(ds.drill); if(!d) return;
    await save(async () => {
      try { await S.db.collection("assignments").doc().set({clubId:(S.players.find(x => x.id === ds.player) || {}).clubId || null, playerId:ds.player, drillId:d.id, drillTitle:d.title, perWeek:3, note:"", assignedBy:S.uid, done:[], active:true, createdAt:Date.now()}); }
      catch(e){ if(e.code === "invalid_argument"){ const x = new Error("x"); x.userMessage = "Adding drills yourself needs a quick database update (003). Ask your club admin, or ask your coach to assign it."; throw x; } throw e; }
    }, "Added to this week's drills. Your coach can see it too.");
  },
  chatTeam: ds => { S.pmWant = null; S.chatTeam = ds.id; S.msgKind = "team"; render(); const c = document.getElementById("chat-input"); if(c) c.focus(); },
  delMsg: async ds => { await save(() => S.db.doc("messages/" + ds.id).delete(), "Message deleted"); },
  exitPublic: () => { try { history.replaceState(null, "", location.pathname + location.search); } catch(_){ try { location.hash = ""; } catch(__){} } S.publicSlug = null; S.pub = null; render(); },
  delPhoto: async ds => { const p = S.players.find(x=>x.id===ds.id); if(p) await saveProfile(p, {photo:null}, "Photo removed"); },
  slFilter: ds => { S.slFilter = ds.id; render(); },
  scoutClear: () => { S.scout = {f:{}}; runScout(); },
  rsec: ds => { S.rsec = ds.id; render(); },
  rview: ds => { S.rview = ds.id; render(); },
  youthOpen: async ds => {
    try { S.youthView = await rpc("youth_profile", {pid:ds.player}); openModal(MODALS.youthProfile()); }
    catch(e){ console.error(e); toast((e && e.message) || "This profile can't be opened right now."); }
  },
  decideScout: async ds => {
    const ok = await save(() => rpc("decide_scout", {sid:ds.id, approve:!!ds.ok}), ds.kind === "club" ? (ds.ok ? "Club approved. They can set up now." : "Done. The club stays closed.") : ds.ok ? "Approved. They can search now." : "Done. They can't search for players.");
    if(ok) schedule("scouts");
  },
  shortlistAdd: async ds => {
    const ok = await save(() => S.db.collection("shortlist").doc().set({coachId:S.uid, playerId:ds.player, status:"watching", note:"", createdAt:Date.now(), updatedAt:Date.now()}), "Added to your shortlist");
    if(ok){ markScout(ds.player, {shortlisted:true}); schedule("shortlist"); }
  },
  shortlistRemove: async (ds, el) => {
    if(!el.dataset.armed){ el.dataset.armed = "1"; el.textContent = "Click again to remove"; return; }
    const sl = (S.shortlist || []).find(x => x.id === ds.id); if(!sl) return;
    const ok = await save(() => S.db.doc("shortlist/" + ds.id).delete(), "Removed from shortlist");
    if(ok){ markScout(sl.playerId, {shortlisted:false}); schedule("shortlist"); }
  },
  createRecruit: async ds => {
    const p = S.players.find(x => x.id === ds.id); if(!p) return;
    const R = (profileFor(p.id) || {}).recruit || {};
    await saveProfile(p, {recruit:{...R, created:true}, visibility:"private"}, playerAge(p) != null && playerAge(p) >= RECRUIT_AGE ? "Recruitment Profile created. It's private and unlisted until you change that." : "Recruitment Profile created. Nobody can find it until you turn on youth club search.");
  },
  delHighlight: async ds => { const p = S.players.find(x => x.id === ds.id); if(!p) return; const R = (profileFor(p.id) || {}).recruit || {};
    await saveProfile(p, {recruit:{...R, highlights:(R.highlights || []).filter((_, i) => i !== +ds.i)}}, "Highlight removed"); },
  delStat: async ds => { const p = S.players.find(x => x.id === ds.id); if(!p) return; const R = (profileFor(p.id) || {}).recruit || {};
    await saveProfile(p, {recruit:{...R, stats:(R.stats || []).filter((_, i) => i !== +ds.i)}}, "Season removed"); },
  delVideo: async ds => {
    const p = S.players.find(x=>x.id===ds.id), pr = profileFor(ds.id); if(!p || !pr) return;
    const vids = (pr.videos||[]).slice(); const [gone] = vids.splice(Number(ds.i), 1);
    const ok = await saveProfile(p, {videos:vids}, "Video removed");
    if(ok && gone && gone.asset && S.assets){ try { await S.assets.delete(gone.asset); } catch(_){} }
  },
  delHistory: async ds => {
    const p = S.players.find(x=>x.id===ds.id), pr = profileFor(ds.id); if(!p || !pr) return;
    const h = (pr.history||[]).slice(); h.splice(Number(ds.i), 1);
    await saveProfile(p, {history:h}, "Removed");
  },
  delComment: async ds => { await save(() => S.db.doc("comments/" + ds.id).delete(), "Deleted"); },
  leave: async () => { closeModal(); const ok = await save(() => S.db.doc("members/" + S.uid).delete(), "You left the club"); if(ok) await loadMe(); },
  signOut: async () => { await pushForget(); await sb.auth.signOut(); },
};

/* team invites: look up the team and club name (works before sign-in) */
async function loadInviteInfo(){
  const iv = S.invite;
  if(!iv || iv.kind !== "team" || iv.info || !sb) return;
  try {
    const d = await rpc("team_invite_info", {p_team: iv.teamId});
    if(S.invite !== iv) return;
    if(d){ iv.info = d; saveInvite(iv); }
    else { saveInvite(null); toast("That invite link doesn't work anymore. Ask your coach for a new one.", true); }
  } catch(_){ /* update 020 not run yet: the family can still search by name */ }
  render();
}
/* once signed in and loaded, act on an invite link */
function applyInvite(){
  const iv = S.invite; if(!iv || !S.me || S.loading || S.inviteBusy) return;
  if(iv.kind === "coach"){
    if(isStaff() && S.club){
      if(String(S.club.code).toUpperCase() !== iv.code) toast(`You're already in ${S.club.name}. To join another club, leave this one under Club first.`, true);
      saveInvite(null); return;
    }
    if(!isStaff()){ toast("That link is for coaches joining a club. You're signed in with a different kind of account.", true); saveInvite(null); }
    return; /* coach without a club: the setup screen has the code filled in */
  }
  if(iv.kind === "team"){
    if(S.me.role !== "family"){ toast(`That's a family invite link${iv.info ? " for " + iv.info.team_name : ""}. Families open it to ask to join.`, true); saveInvite(null); return; }
    if(!iv.info) return;
    const kids = S.players.filter(p => (S.me.playerIds || []).includes(p.id));
    if(!kids.length) return; /* no player yet: the setup form has the team picked */
    const on = kids.filter(p => p.teamId === iv.info.team_id);
    const free = kids.filter(p => p.teamId !== iv.info.team_id && !pendingFor(p.id));
    saveInvite(null);
    if(!free.length){ toast(on.length ? `${on[0].name} is already on ${iv.info.team_name}.` : "Your player already has a request waiting. Cancel it first to ask a different team.", !on.length); return; }
    const pick = free.find(p => !p.clubId) || free.find(p => p.id === S.childId) || free[0];
    S.find = {pid: pick.id, q:"", results:null, pick:{clubId:iv.info.club_id, clubName:iv.info.club_name, teamId:iv.info.team_id, teamName:iv.info.team_name}, choose: free.length > 1 ? free.map(p => p.id) : null};
    S.inviteBusy = true; setTimeout(() => { S.inviteBusy = false; openModal(findTeamModal()); }, 0);
  }
}
function inviteBanner(){
  const iv = S.invite; if(!iv) return "";
  if(iv.kind === "coach") return `<div class="card stack invite-banner"><h2 class="h3">You're invited to coach on ${APP_NAME}</h2><p class="small">Create your account or sign in. Your club code <b class="code">${esc(iv.code)}</b> is filled in for you on the next step.</p></div>`;
  return `<div class="card stack invite-banner"><h2 class="h3">${iv.info ? `You're invited to join ${esc(iv.info.team_name)} at ${esc(iv.info.club_name)}` : "You're invited to join a team"}</h2><p class="small">Create your account or sign in. The team is picked for you; a coach approves the request.</p></div>`;
}
async function rpc(name, args){
  const {data, error} = await sb.rpc(name, args);
  if(error){ const e = new Error(error.message); e.userMessage = error.message; throw e; }
  return data;
}

const FORMS = {
  createClub: async fd => {
    const ok = await save(() => rpc("create_club", {club_name:fd.get("club").trim(), my_name:fd.get("name").trim()}), "Club created. We'll check it shortly.");
    if(ok && fd.get("coaches") === "no") await sb.from("members").update({coaches_teams:false}).eq("id", S.uid);
    if(ok){ S.view = "roster"; await loadMe(); }   /* a new club starts on My Teams, where teams are added */
  },
  joinCoach: async fd => {
    let name = "";
    const tid = S.invite && S.invite.kind === "coach" ? S.invite.teamId : null;
    const ok = await save(async () => { name = await rpc("join_club", {club_code:fd.get("code").trim(), my_name:fd.get("name").trim()}); });
    if(ok){ saveInvite(null); toast("Welcome to " + name); await loadMe(); if(tid){ await loadKey("teams"); await setTeamCoach(tid, S.uid, true); S.teamFilter = tid; S.view = "roster"; render(); } }
  },
  familyStart: async (fd, form) => {
    const r = await createPlayerFromForm(fd, form, String(fd.get("name")).trim());
    if(!r) return;
    toast(r.sent ? "Profile created and request sent to the coach" : "Profile created");
    S.childId = r.pid; S.view = "home"; S.ptab = "profile"; await loadMe(); refreshAll();
  },
  addChild: async (fd, form) => {
    const r = await createPlayerFromForm(fd, form, null);
    if(!r) return;
    closeModal(); toast(r.sent ? "Player added and request sent to the coach" : "Player added");
    S.childId = r.pid; S.view = "home"; S.ptab = "profile"; await loadMe(); refreshAll();
  },
  auth: async (fd, form) => {
    const email = String(fd.get("email")||"").trim(), password = String(fd.get("password")||"");
    const msg = form.querySelector("#auth-msg");
    msg.textContent = "";
    if(S.authMode === "signup"){
      if(password !== String(fd.get("password2")||"")){ msg.textContent = "The passwords don't match. Type them again."; const c = form.querySelector("#au-pass2"); if(c){ c.value = ""; c.focus(); } return; }
      if(!fd.get("terms")){ msg.textContent = "To create an account, agree to the Terms of Use and the Privacy Policy."; const t = form.querySelector("#au-terms"); if(t) t.focus(); return; }
      /* the database records these answers with the new account (update 042) */
      const {data, error} = await sb.auth.signUp({email, password, options:{emailRedirectTo: APP_URL, data:{terms_version: LEGAL_UPDATED, newsletter: !!fd.get("newsletter")}}});
      if(error){ msg.textContent = error.message; return; }
      /* an email that already has an account: Supabase sends nothing and gives no error (so no one can test addresses) */
      if(data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0){ msg.textContent = "That email already has an account. Sign in instead, or use Forgot password if you don't remember it."; return; }
      if(!data.session) msg.textContent = "Check your email for a link to confirm your account, then sign in. It can take a minute; check your spam folder too.";
    } else if(S.authMode === "reset"){
      const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: APP_URL});
      msg.textContent = error ? error.message : "If that email has an account, a reset link is on its way.";
    } else {
      const {error} = await sb.auth.signInWithPassword({email, password});
      if(error) msg.textContent = error.message === "Invalid login credentials" ? "That email and password don't match. Try again or reset your password." : error.message;
    }
  },
  acceptTerms: async (fd, form) => {
    const msg = form.querySelector("#tg-msg");
    if(!fd.get("terms")){ msg.textContent = `To keep using ${APP_NAME}, agree to the Terms of Use and the Privacy Policy.`; const t = form.querySelector("#tg-terms"); if(t) t.focus(); return; }
    const now = new Date().toISOString(), news = !!fd.get("newsletter");
    const {error} = await sb.from("account_consents").upsert({user_id:S.uid, terms_version:LEGAL_UPDATED, terms_accepted_at:now, newsletter:news, newsletter_updated_at:now}, {onConflict:"user_id"});
    if(error){ msg.textContent = "Couldn't save that. Try again."; return; }
    S.needTerms = false; S.consent = {newsletter:news}; toast(news ? "Thanks! You're signed up for the newsletter too." : "Thanks! You're all set."); render();
  },
  changePass: async (fd, form) => {
    const password = String(fd.get("password")||""), msg = form.querySelector("#cp-msg");
    if(password !== String(fd.get("password2")||"")){ msg.textContent = "The passwords don't match. Type them again."; const c = form.querySelector("#cp-pass2"); if(c){ c.value = ""; c.focus(); } return; }
    const {error} = await sb.auth.updateUser({password});
    if(error){ msg.textContent = error.message; return; }
    form.reset(); msg.textContent = ""; toast("Password changed");
  },
  newPassword: async (fd, form) => {
    const password = String(fd.get("password")||"");
    if(password !== String(fd.get("password2")||"")){ form.querySelector("#auth-msg").textContent = "The passwords don't match. Type them again."; const c = form.querySelector("#np-pass2"); if(c){ c.value = ""; c.focus(); } return; }
    const {error} = await sb.auth.updateUser({password});
    if(error){ form.querySelector("#auth-msg").textContent = error.message; return; }
    S.recovery = false; toast("Password updated"); render();
  },
  team: async fd => {
    closeModal(); const id = crypto.randomUUID();
    const ok = await save(() => S.db.collection("teams").doc(id).set({clubId:S.me.clubId, name:fd.get("name").trim(), ageGroup:fd.get("age").trim(), createdAt:Date.now()}), isDirector() ? "Team added." : "Team added. You're its coach.");
    if(!ok) return;
    await loadKey("teams");
    if(isDirector()){ billSync(); teamAddedModal(id); return; }
    await setTeamCoach(id, S.uid, true); billSync();
    if(!NO_PRICES && !clubBill().comped && (mySubLive() || !clubBill().paid)) ACTS.payTeam({id});
  },
  delTeam: async (fd, form) => {
    const id = form.dataset.id, to = String(fd.get("move") || ""), moving = S.players.filter(p => p.teamId === id);
    closeModal();
    if(to && moving.length && !(await save(async () => { for(const p of moving) await S.db.doc("players/" + p.id).update({teamId:to}); }))) return;
    const name = teamName(id);
    await ACTS.delTeam({id}, null, null, to && moving.length ? (moving.length === 1 ? `${name} deleted. Its player moved to ${teamName(to)}.` : `${name} deleted. Its ${moving.length} players moved to ${teamName(to)}.`) : `${name} deleted`);
  },
  editPlayer: async (fd, form) => {
    closeModal();
    await save(() => S.db.doc("players/" + form.dataset.id).update({teamId:fd.get("teamId"), position:fd.get("position")}), "Saved");
  },
  review: async (fd, form) => {
    const f = fd.get("form") === "gk" ? "gk" : "field";
    const ratings = {}; skillsFor(f).forEach(s => { const v = Number(fd.get("r-" + s.k)); ratings[s.k] = v >= 1 && v <= 5 ? v : 3; });
    const split = v => String(v||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,8);
    const strengths = Array.from(new Set(fd.getAll("str").concat(split(fd.get("strOther")))));
    const improve = Array.from(new Set(fd.getAll("imp").concat(split(fd.get("impOther")))));
    const baseline = BASELINES.some(b => b.k === fd.get("baseline")) ? fd.get("baseline") : "";
    if(!baseline){ toast("Pick what the ratings are compared with: age group, league, team or higher level.", true); return; }
    closeModal();
    const row = {clubId:S.me.clubId, playerId:form.dataset.id, coachId:S.uid, coachName:S.me.name||"", date:fd.get("date")||today(), ratings, strengths, improve, note:fd.get("note").trim(), summary:String(fd.get("summary")||"").trim().slice(0,280), baseline, createdAt:Date.now()};
    await save(async () => {
      try { await S.db.collection("reviews").doc().set(row); }
      catch(e){
        if(/baseline/i.test(e.message||"")){
          const {baseline:_b, ...rest} = row;
          await S.db.collection("reviews").doc().set(rest);
          toast("Saved without the “rate against” choice. Ask your admin to run database update 019.", true);
          return;
        }
        if(!/summary/i.test(e.message||"")) throw e;
        const {summary, ...rest} = row;
        await S.db.collection("reviews").doc().set({...rest, note: (summary ? "Update: " + summary + (rest.note ? "\n\n" + rest.note : "") : rest.note)});
        toast("Saved. Ask your admin to run database update 002 so update notes get their own field.", true);
      }
    }, "Review saved. The previous one stays in the review history.");
  },
  assign: async fd => {
    const d = drillById(fd.get("drillId"));
    closeModal();
    await save(() => S.db.collection("assignments").doc().set({clubId:S.me.clubId, playerId:fd.get("playerId"), drillId:fd.get("drillId"), drillTitle:d?d.title:"", perWeek:Number(fd.get("perWeek"))||3, note:fd.get("note").trim(), assignedBy:S.uid, done:[], active:true, createdAt:Date.now()}), "Drill assigned");
  },
  drill: async fd => {
    closeModal();
    const steps = String(fd.get("steps")).split("\n").map(s=>s.trim()).filter(Boolean).slice(0,15);
    const level = LEVELS.includes(fd.get("level")) ? fd.get("level") : "Beginner";
    const ok = await save(() => S.db.collection("drills").doc().set({clubId:S.me.clubId, title:fd.get("title").trim(), category:fd.get("category"), minutes:Number(fd.get("minutes"))||10, equipment:fd.get("equipment").trim(), level, steps, createdBy:S.uid, createdAt:Date.now()}), "Drill added to " + level);
    if(ok){ S.drillLevel = level; render(); }
  },
  chat: async (fd, form) => {
    const text = String(fd.get("text")||"").trim(); if(!text || !S.chatTeam) return;
    const ann = isStaff() && !!fd.get("announce");
    const ta = form.querySelector("#chat-input"); if(ta) ta.value = "";
    const cb = form.querySelector("#chat-ann"); if(cb) cb.checked = false;
    const ok = await save(() => S.db.collection("messages").doc().set({clubId:(S.teams.find(t => t.id === S.chatTeam) || {}).clubId || S.me.clubId, teamId:S.chatTeam, authorId:S.uid, authorName:S.me.name||"", role:S.me.role, text:cleanText(text).slice(0,1000), announce:ann, createdAt:Date.now()}));
    if(!ok){ const t2 = document.getElementById("chat-input"); if(t2 && !t2.value) t2.value = text; }
    const t3 = document.getElementById("chat-input"); if(t3) t3.focus();
  },
  about: async (fd, form) => {
    const p = S.players.find(x=>x.id===form.dataset.id); if(!p) return;
    const main = fd.get("main");
    let pos = fd.getAll("pos"); if(main){ pos = [main].concat(pos.filter(x => x !== main)); }
    const extra = String(fd.get("strOther")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,8);
    const strengths = Array.from(new Set(fd.getAll("str").concat(extra)));
    closeModal();
    await saveProfile(p, {positions:pos, foot:fd.get("foot")||"", strengths, bio:String(fd.get("bio")||"").trim()}, "Profile saved");
  },
  visibility: async (fd, form) => {
    const p = S.players.find(x=>x.id===form.dataset.id); if(!p) return;
    const v = fd.get("vis"); closeModal();
    await saveProfile(p, {visibility: v === "public" ? "public" : "private"}, v === "public" ? "The Recruitment Profile is public. Use Copy profile link to share it." : "The Recruitment Profile is private. Others only see the name, club and age.");
  },
  video: async (fd, form) => {
    const p = S.players.find(x=>x.id===form.dataset.id); if(!p) return;
    const file = fd.get("file"), link = String(fd.get("link")||"").trim();
    const status = form.querySelector("#v-status");
    let entry = {title:String(fd.get("title")||"").trim(), date:fd.get("date")||"", addedAt:Date.now()};
    if(file && file.size){
      if(file.size > 50*1024*1024){ status.textContent = "That file is over 50 MB. Trim it, or paste a link instead."; return; }
      status.innerHTML = '<span class="uploading">Uploading… keep this open.</span>';
      try {
        const type = /\.webm$/i.test(file.name) ? "video/webm" : (file.type === "video/webm" ? "video/webm" : "video/mp4");
        const r = await S.assets.upload(file, {type, folder:p.id});
        entry.asset = r.id;
      } catch(e){ status.textContent = assetErr(e); return; }
    } else if(link){
      if(!/^https:\/\/[^\s]+\.[^\s]+/i.test(link)){ status.textContent = "Paste a full link that starts with https://"; return; }
      entry.link = link;
    } else { status.textContent = "Choose a video file or paste a link."; return; }
    const pr = profileFor(p.id) || {};
    closeModal();
    await saveProfile(p, {videos:(pr.videos||[]).concat(entry).slice(-24)}, "Video added");
  },
  proDetails: async (fd, form) => {
    const p = S.players.find(x => x.id === form.dataset.id); if(!p) return;
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, g = k => String(fd.get(k) || "").trim();
    closeModal();
    await saveProfile(p, {foot:g("foot"), recruit:{...R, summary:g("summary").slice(0,800), height:g("height"), weight:g("weight"), location:g("location"), league:g("league"), contact:g("contact"),
      pro:{...(R.pro || {}), status:PRO_STATUS.includes(g("status")) ? g("status") : "", agent:g("agent"), nationality:g("nationality"), levels:fd.getAll("level").filter(d => PRO_LEVELS.includes(d)),
        trials:fd.get("trials") === "on", relocate:fd.get("relocate") === "on", searchable:fd.get("searchable") === "on"}}}, "Pro details saved");
  },
  youthDetails: async (fd, form) => {
    const p = S.players.find(x => x.id === form.dataset.id); if(!p) return;
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, g = k => String(fd.get(k) || "").trim();
    closeModal();
    await saveProfile(p, {foot:g("foot"), recruit:{...R, summary:g("summary").slice(0,800), height:g("height"),
      youth:{...(R.youth || {}), looking:fd.getAll("looking").filter(d => YOUTH_LOOKING.includes(d)), levels:fd.getAll("level").filter(d => YOUTH_LEVELS.includes(d)), currentLevel:g("currentLevel"),
        area:g("area"), travel:g("travel"), available:g("available"), searchable:fd.get("searchable") === "on"}}}, "Youth club details saved");
  },
  recruitDetails: async (fd, form) => {
    const p = S.players.find(x => x.id === form.dataset.id); if(!p) return;
    const pr = profileFor(p.id) || {}, R = pr.recruit || {}, g = k => String(fd.get(k) || "").trim();
    closeModal();
    await saveProfile(p, {foot:g("foot"), recruit:{...R, summary:g("summary").slice(0,800), gradYear:g("gradYear"), height:g("height"), weight:g("weight"), school:g("school"), gpa:g("gpa"),
      test:g("test"), major:g("major"), ncaaId:g("ncaaId"), league:g("league"), divisions:fd.getAll("div").filter(d => DIVISIONS.includes(d)), colleges:g("colleges"),
      committed:fd.get("committed") === "yes", committedTo:g("committedTo"), contact:g("contact"), location:g("location"), searchable:fd.get("searchable") === "on"}}, "Recruiting details saved");
  },
  highlight: async (fd, form) => {
    const p = S.players.find(x => x.id === form.dataset.id); if(!p) return;
    const R = (profileFor(p.id) || {}).recruit || {};
    closeModal();
    await saveProfile(p, {recruit:{...R, highlights:(R.highlights || []).concat({title:String(fd.get("title")).trim(), year:String(fd.get("year") || "").trim(), details:String(fd.get("details") || "").trim()}).slice(-40)}}, "Highlight added");
  },
  stat: async (fd, form) => {
    const p = S.players.find(x => x.id === form.dataset.id); if(!p) return;
    const R = (profileFor(p.id) || {}).recruit || {}, n = k => { const v = String(fd.get(k) || "").trim(); return v === "" ? "" : Math.max(0, parseInt(v, 10) || 0); };
    closeModal();
    await saveProfile(p, {recruit:{...R, stats:(R.stats || []).concat({season:String(fd.get("season")).trim(), team:String(fd.get("team") || "").trim(), games:n("games"), goals:n("goals"), assists:n("assists"), cleanSheets:n("cleanSheets")}).slice(-30)}}, "Season added");
  },
  history: async (fd, form) => {
    const p = S.players.find(x=>x.id===form.dataset.id); if(!p) return;
    const pr = profileFor(p.id) || {};
    const to = String(fd.get("to")||"").trim();
    const h = {club:String(fd.get("club")).trim(), team:String(fd.get("team")||"").trim(), from:String(fd.get("from")||"").trim(), to: to || "Present", notes:String(fd.get("notes")||"").trim()};
    closeModal();
    await saveProfile(p, {history:(pr.history||[]).concat(h).slice(-30)}, "Club added");
  },
  comment: async (fd, form) => {
    closeModal();
    await save(() => S.db.collection("comments").doc().set({clubId:S.me.clubId, playerId:form.dataset.id, kind:fd.get("kind")==="comment"?"comment":"reference", text:String(fd.get("text")).trim(), authorId:S.uid, authorName:S.me.name||"", authorTitle:String(fd.get("title")||"").trim(), date:today(), createdAt:Date.now()}), "Posted");
  },
  clubSettings: async fd => { closeModal();
    const ch = {name:fd.get("name").trim(), familyAccess:"included"};
    if("colorPrimary" in S.club){ ch.colorPrimary = readColor(fd, "cp"); ch.colorSecondary = readColor(fd, "cs"); }
    const ok = await save(() => S.db.doc("clubs/" + S.club.id).update(ch), "Club updated");
    if(ok){ S.club = {...S.club, ...ch}; render(); schedule("club"); } }
};

/* ---------- events ---------- */
/* actions that delete something: ask first, in plain words */
const CONFIRM = {
  withdrawApp: ["Withdraw this application?", "The host won't see it any more. You can apply again later.", "Withdraw"],
  tacStdDel: ["Remove the team's standard instructions?", "This position goes back to the built-in instructions on every board for this team, for coaches, players and parents.", "Remove"],
  spDel: ["Delete this set piece?", "It's removed for the team's coaches, players and parents. This can't be undone.", "Delete set piece"],
  tacDel: ["Delete these tactics?", "They're removed for the team's coaches, players and parents. This can't be undone.", "Delete tactics"],
  delReview: ["Delete this review?", "It disappears from the player's review history for the family and every coach. This can't be undone.", "Delete review"],
  removeFromClub: ["Remove this player from your club?", "The family keeps the profile; your coaches lose access to it. They can ask to join again.", "Remove player"],
  delDrill: ["Delete this club drill?", "It's removed from your library and from any player it was assigned to.", "Delete drill"],
  unassign: ["Remove this drill from the player's week?", "Their progress on it this week is cleared.", "Remove drill"],
  delMsg: ["Delete this message?", "It's removed from the team chat for everyone.", "Delete message"],
  delPm: ["Delete this message?", "It's removed from the conversation for everyone.", "Delete message"],
  delOpp: ["Delete this opportunity?", "Families won't see it under Recruiting any more.", "Delete"],
  delPhoto: ["Remove the profile photo?", "You can add a new one at any time.", "Remove photo"],
  delVideo: ["Remove this video?", "It's removed from the profile. Uploaded files are deleted.", "Remove video"],
  delHistory: ["Remove this club from the history?", "", "Remove"],
  delHighlight: ["Remove this highlight?", "", "Remove"],
  delStat: ["Remove this season's stats?", "", "Remove"],
  delComment: ["Delete this comment?", "It's removed for the family and the other coaches.", "Delete"]
};
let confirmed = null;
/* dropdowns: one open at a time; click outside or Escape closes */
ACTS.setLang = ds => setLang(ds.id);
const recKid = ds => S.players.find(x => x.id === ds.player);
ACTS.recSec = async ds => {
  const p = recKid(ds); if(!p) return;
  const cur = recPaths(p), has = cur.includes(ds.id), paths = has ? cur.filter(k => k !== ds.id) : SECTION_KEYS.filter(k => cur.includes(k) || k === ds.id);
  /* events follow the paths: adding a path adds its usual events, unless the family already picked events */
  const R = recOf(p), kinds = Array.isArray(R.kinds) ? R.kinds : [...new Set(paths.flatMap(k => PATH_KINDS[k]))];
  const addKinds = has || !Array.isArray(R.kinds) ? kinds : [...new Set([...kinds, ...PATH_KINDS[ds.id]])];
  if(!has) S.rsec = ds.id; else if(S.rsec === ds.id) S.rsec = paths[0] || null;
  S.recAll = false;
  await saveRec(p, () => ({paths, kinds:addKinds}), has ? `${SECTIONS[ds.id].label} removed` : `${SECTIONS[ds.id].label} added`);
  const b = document.querySelector(`[data-act="recSec"][data-id="${ds.id}"]`); if(b) b.focus();
};
ACTS.recKind = async ds => {
  const p = recKid(ds); if(!p) return;
  const cur = recKindsFor(p), kinds = cur.includes(ds.id) ? cur.filter(k => k !== ds.id) : cur.concat(ds.id);
  await saveRec(p, () => ({kinds, paths:recPaths(p)}), null);
  const b = document.querySelector(`[data-act="recKind"][data-id="${ds.id}"]`); if(b) b.focus();
};
ACTS.recFind = async (ds, el) => {
  const p = recKid(ds); if(!p) return;
  const on = !!(el && el.checked), k = ds.id;
  await saveRec(p, R => k === "college" ? {searchable:on, paths:recPaths(p)} : {[k]:{...(R[k] || {}), searchable:on}, paths:recPaths(p)},
    on ? `${SECTIONS[k].who[0].toUpperCase() + SECTIONS[k].who.slice(1)} can now find this profile` : `Hidden from ${SECTIONS[k].who}`);
  const b = document.getElementById("rf-" + k); if(b) b.focus();
};
ACTS.blockUser = async ds => {
  if(!ds.id || ds.id === S.uid) return;
  const ok = await save(async () => { const {error} = await sb.from("user_blocks").upsert({blocker:S.uid, blocked:ds.id, blocked_name:String(ds.name || "").slice(0, 120)}, {onConflict:"blocker,blocked"}); if(error) throw error; },
    `${ds.name || "They"} ${ds.name ? "is" : "are"} blocked. You won't see their messages.`);
  if(ok){ if(S.netWith === ds.id) S.netWith = null; S.blocks = (S.blocks || []).concat({blocker:S.uid, blocked:ds.id, blockedName:ds.name || ""}); render(); schedule("blocks"); }
};
ACTS.unblockUser = async ds => {
  const ok = await save(async () => { const {error} = await sb.from("user_blocks").delete().eq("blocker", S.uid).eq("blocked", ds.id); if(error) throw error; }, "Unblocked");
  if(ok){ S.blocks = (S.blocks || []).filter(b => b.blocked !== ds.id); render(); schedule("blocks"); }
};
ACTS.reportDone = async ds => {
  const ok = await save(async () => { const {error} = await sb.from("content_reports").update({status:"handled", handled_at:new Date().toISOString()}).eq("id", ds.id); if(error) throw error; }, "Marked handled");
  if(ok) loadKey("reports");
};
ACTS.oppApps = async ds => { S.appsView = {oppId:ds.id, loading:true}; openModal(MODALS.oppApps()); await loadOppApps(ds.id); };
ACTS.decideApp = async ds => {
  const inp = document.getElementById("hn-" + ds.id), note = inp ? inp.value.trim() : "";
  const ok = await save(() => rpc("decide_application", {aid:ds.id, p_status:ds.status, p_note:note}),
    ds.status === "accepted" ? "Accepted. The family can see it now." : ds.status === "declined" ? "Declined. The family can see it now." : "Moved back to waiting");
  if(!ok) return;
  schedule("apps");
  await loadOppApps(S.appsView && S.appsView.oppId);
  const row = document.getElementById("app-" + ds.id), b = row && row.querySelector("button");
  if(b) b.focus();
};
ACTS.withdrawApp = async ds => { const ok = await save(() => rpc("withdraw_application", {aid:ds.id}), "Application withdrawn"); if(ok) schedule("apps"); };
ACTS.netOpen = ds => {
  S.view = "network"; S.netWith = ds.id; S.menuOpen = false; S.navOpen = null;
  const f = (S.netFound || []).find(x => x.id === ds.id); if(f) S.netPeople = {...(S.netPeople || {}), [f.id]:f};
  if(!netWho(ds.id)) netNames([ds.id]);
  render(); window.scrollTo(0, 0);
  const list = document.querySelector(".net-msgs"); if(list) list.scrollTop = list.scrollHeight;
  const t = document.getElementById("net-body"); if(t) t.focus({preventScroll:true});
};
ACTS.netBack = () => { S.netWith = null; render(); const b = document.getElementById("net-q"); if(b) b.focus(); };
ACTS.recAll = () => { S.recAll = true; render(); };
ACTS.recClearQ = () => { S.recQ = ""; render(); const el = document.getElementById("rec-q"); if(el) el.focus(); };
FORMS.recSearch = async fd => { S.recQ = String(fd.get("q") || ""); S.recAll = false; render(); const el = document.getElementById("rec-q"); if(el) el.focus(); };
ACTS.ptdPhase = ds => { S.ptdPhase = ds.id; render(); const b = document.querySelector(`[data-act="ptdPhase"][data-id="${CSS.escape(ds.id)}"]`); if(b) b.focus(); };
ACTS.ptdLevel = ds => { S.ptdLevel = ds.id; render(); const b = document.querySelector(`[data-act="ptdLevel"][data-id="${CSS.escape(ds.id)}"]`); if(b) b.focus(); };
ACTS.navDd = ds => { S.navOpen = S.navOpen === ds.g ? null : ds.g; render(); const b = document.querySelector(`.nav-dd-btn[data-g="${ds.g}"]`); if(b) b.focus(); };
document.addEventListener("click", ev => {
  if(S.navOpen && !ev.target.closest(".nav-dd")){ S.navOpen = null; render(); }
  if(S.notifOpen && !ev.target.closest(".notif-wrap")){ S.notifOpen = false; render(); }
  if(S.reactFor && !ev.target.closest(".reacts") && !ev.target.closest(".bubble[data-rk]")){ S.reactFor = null; render(); }
}, true);
/* reactions: a mouse click on a message opens the emoji; on a phone, press and hold */
let rxPress = null, rxLastPointer = "mouse", rxHeld = false;
document.addEventListener("pointerdown", ev => {
  rxLastPointer = ev.pointerType || "mouse"; rxHeld = false;
  const b = ev.target.closest(".bubble[data-rk]"); if(!b || ev.pointerType === "mouse") return;
  clearTimeout(rxPress && rxPress.t);
  rxPress = {x:ev.clientX, y:ev.clientY, t:setTimeout(() => {
    rxHeld = true; rxPress = null;
    try { if(navigator.vibrate) navigator.vibrate(12); } catch(_){}
    const sel = window.getSelection && window.getSelection(); if(sel) sel.removeAllRanges();
    openReact(b.dataset.rk, b.dataset.rid);
  }, 450)};
});
const rxCancel = ev => { if(rxPress && (!ev || ev.type !== "pointermove" || Math.hypot(ev.clientX - rxPress.x, ev.clientY - rxPress.y) > 10)){ clearTimeout(rxPress.t); rxPress = null; } };
["pointerup","pointercancel","pointermove"].forEach(t => document.addEventListener(t, rxCancel, {passive:true}));
document.addEventListener("contextmenu", ev => { if(rxHeld || ev.target.closest(".bubble[data-rk]") && rxLastPointer !== "mouse") ev.preventDefault(); });
document.addEventListener("click", ev => {
  const b = ev.target.closest(".bubble[data-rk]"); if(!b) return;
  if(rxLastPointer !== "mouse" && rxLastPointer !== "pen") return;      /* phones: press and hold instead of a tap */
  const sel = window.getSelection && window.getSelection();
  if(sel && String(sel).trim() && b.contains(sel.anchorNode)) return;     /* selecting text to copy, not reacting */
  openReact(b.dataset.rk, b.dataset.rid);
});
function openReact(kind, id){
  const key = kind + ":" + id;
  S.reactFor = S.reactFor === key ? null : key; render();
  const el = document.querySelector(S.reactFor ? `.react-pick [data-id="${CSS.escape(id)}"]` : `.react-add[data-id="${CSS.escape(id)}"]`);
  if(el) el.focus({preventScroll:true});
}
/* after picking from a hover menu, keep it shut until the mouse leaves it */
document.addEventListener("mouseover", ev => {
  if(S.navQuiet && !ev.target.closest(".nav-dd")){ S.navQuiet = false; document.querySelectorAll("#app-nav, #site-nav").forEach(n => n.classList.remove("dd-quiet")); }
});
document.addEventListener("keydown", ev => {
  if(ev.key === "Escape" && S.notifOpen){ S.notifOpen = false; render(); const b = document.querySelector(".bell-btn"); if(b) b.focus(); return; }
  if(ev.key === "Escape" && S.reactFor){ const id = S.reactFor.split(":")[1]; S.reactFor = null; render(); const b = document.querySelector(`.react-add[data-id="${CSS.escape(id)}"]`); if(b) b.focus({preventScroll:true}); return; }
  if(ev.key === "Escape" && S.navOpen){ const g = S.navOpen; S.navOpen = null; render(); const b = document.querySelector(`.nav-dd-btn[data-g="${g}"]`); if(b) b.focus(); }
});

ACTS.openRec = ds => { S.playerId = ds.id; S.view = "player"; S.preview = false; S.ptab = "recruit"; S.recSec = ds.sec; window.scrollTo(0,0); render(); };
ACTS.hideFound = async ds => { const ok = await save(async () => { const {error} = await sb.from("web_opportunities").update({hidden:true}).eq("id", ds.id); if(error) throw error; }, "Hidden from everyone"); if(ok){ S.found = S.found.filter(o => o.id !== ds.id); render(); } };
ACTS.delOpp = async ds => { const ok = await save(() => S.db.doc("opps/" + ds.id).delete(), "Opportunity deleted"); if(ok) schedule("opps"); };
ACTS.oppClear = ds => { S.oppFilt = {}; if(ds && ds.q) S.oppQ = ""; render(); const el = document.getElementById(S.oppFiltOpen ? "of-state" : "opp-filt-btn"); if(el) el.focus(); };
ACTS.oppFiltToggle = () => { S.oppFiltOpen = !S.oppFiltOpen; render(); const el = document.getElementById(S.oppFiltOpen ? "of-state" : "opp-filt-btn"); if(el) el.focus(); };
ACTS.oppUnfilt = ds => { const f = {...S.oppFilt}; delete f[ds.id]; if(ds.id === "when"){ delete f.from; delete f.to; } S.oppFilt = f; render();
  const el = document.querySelector(".opp-chip") || document.getElementById("opp-filt-btn"); if(el) el.focus(); };
ACTS.clubRecheck = async () => { await loadMe(); if(!clubWaiting()) toast("Your club is approved"); else toast("Still waiting. We'll update this page when it's approved."); };
ACTS.reactOpen = ds => openReact(ds.k, ds.id);
ACTS.react = async ds => {
  const id = ds.id + ":" + S.uid, cur = S.reactions.find(r => r.id === id), off = cur && cur.emoji === ds.e;
  /* show it at once, then save; a failed save reloads the real state */
  const before = S.reactions;
  S.reactions = S.reactions.filter(r => r.id !== id);
  if(!off) S.reactions = [{id, messageId:ds.id, kind:ds.k, userId:S.uid, userName:S.me.name || "", emoji:ds.e, createdAt:Date.now()}, ...S.reactions];
  S.reactFor = null; render();
  const back = document.querySelector(`.react-add[data-id="${CSS.escape(ds.id)}"]`); if(back) back.focus({preventScroll:true});
  const ok = await save(() => off ? S.db.doc("reactions/" + id).delete()
    : S.db.collection("reactions").doc(id).set({messageId:ds.id, kind:ds.k, userId:S.uid, userName:S.me.name || "", emoji:ds.e}));
  if(!ok){ S.reactions = before; schedule("reactions"); render(); }
};
ACTS.hideSetup = () => { try { localStorage.setItem("np-setup-hidden-" + S.club.id, "1"); } catch(_){} if(S.homeTab === "setup" || S.homeTab == null) S.homeTab = "overview"; render(); const b = document.querySelector('[data-act="showSetup"]'); if(b) b.focus(); };
ACTS.showSetup = () => { try { localStorage.removeItem("np-setup-hidden-" + S.club.id); } catch(_){} render(); const b = document.querySelector('[data-act="hideSetup"]'); if(b) b.focus(); };
/* ---------- Team Highlights: soccer photos, clips, documents and links a coach posts for a team ----------
   Files live in the private "team-media" bucket (folder = team id); the app shows them with
   signed links that last an hour. The team's coaches, the club admin, and the team's players
   and parents can see them (database update 038). */
const HL_TYPES = {"image/jpeg":["photo", "jpg"], "image/png":["photo", "png"], "image/webp":["photo", "webp"], "image/gif":["photo", "gif"],
  "video/mp4":["video", "mp4"], "video/webm":["video", "webm"], "video/quicktime":["video", "mov"], "application/pdf":["file", "pdf"]};
const HL_EXT = {jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp", gif:"image/gif", mp4:"video/mp4", m4v:"video/mp4", webm:"video/webm", mov:"video/quicktime", pdf:"application/pdf"};
const HL_MAX = 50 * 1024 * 1024;
const hlMime = f => HL_TYPES[f.type] ? f.type : HL_EXT[String(f.name || "").split(".").pop().toLowerCase()] || "";
const HL_URLS = {}, hlQueue = new Set(); let hlTimer = null;
function hlUrl(path){
  const c = HL_URLS[path]; if(c && c.exp > Date.now()) return c.url;
  if(sb && path){ hlQueue.add(path); if(!hlTimer) hlTimer = setTimeout(hlFetch, 0); }
  return "";
}
async function hlFetch(){
  hlTimer = null; const paths = [...hlQueue]; hlQueue.clear(); if(!paths.length || !sb) return;
  const {data, error} = await sb.storage.from("team-media").createSignedUrls(paths, 3600);
  if(error){ console.error("highlights", error); return; }
  for(const d of data || []) if(d && d.signedUrl) HL_URLS[d.path] = {url:d.signedUrl, exp:Date.now() + 55 * 60000};
  render();
}
/* YouTube and Vimeo links play inside NextPass; other links open in a new tab */
function hlEmbed(link){
  const u = String(link || "");
  let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if(m) return {src:`https://www.youtube-nocookie.com/embed/${m[1]}`, thumb:`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, site:"YouTube"};
  m = u.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/i);
  if(m) return {src:`https://player.vimeo.com/video/${m[1]}`, thumb:"", site:"Vimeo"};
  return null;
}
const hlSite = link => { try { return new URL(link).hostname.replace(/^www\./, ""); } catch(_){ return "Link"; } };
const HL_KIND = {photo:"Photo", video:"Video", file:"Document", link:"Link"};
const canPostHighlights = teamId => isAdmin() || (isStaff() && myCoachTeamIds().includes(teamId));
const teamHighlights = teamId => (S.highlights || []).filter(h => h.teamId === teamId).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
function hlThumb(h){
  if(h.kind === "photo"){ const u = hlUrl(h.asset); return u ? `<img src="${esc(u)}" alt="" loading="lazy">` : `<span class="hl-ph" aria-hidden="true"></span>`; }
  if(h.kind === "video"){ const u = hlUrl(h.asset); return `${u ? `<video src="${esc(u)}#t=0.5" preload="metadata" muted playsinline tabindex="-1" aria-hidden="true"></video>` : `<span class="hl-ph" aria-hidden="true"></span>`}<span class="hl-play" aria-hidden="true"></span>`; }
  if(h.kind === "file") return `<span class="hl-doc" aria-hidden="true">PDF</span>`;
  const e = hlEmbed(h.link);
  return e && e.thumb ? `<img src="${esc(e.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="hl-play" aria-hidden="true"></span>` : `<span class="hl-doc hl-link" aria-hidden="true">${esc(e ? e.site : hlSite(h.link))}</span>${e ? `<span class="hl-play" aria-hidden="true"></span>` : ""}`;
}
function hlGallery(teamId, opts = {}){
  const all = teamHighlights(teamId), post = canPostHighlights(teamId);
  if(!all.length && !post) return "";
  const open = S.hlAll === teamId, lim = opts.limit || 12, list = open ? all : all.slice(0, lim);
  const item = h => { const title = h.title || HL_KIND[h.kind];
    return `<li class="hl-item">
      <button type="button" class="hl-media" data-act="hlOpen" data-id="${esc(h.id)}" aria-label="${esc(h.kind === "file" ? `Open ${title} (PDF)` : h.kind === "link" && !hlEmbed(h.link) ? `Open ${title} on ${hlSite(h.link)}` : `View ${title}`)}">${hlThumb(h)}</button>
      <div class="hl-meta"><b>${esc(title)}</b><span class="small muted">${esc(HL_KIND[h.kind])}${h.createdAt ? ` · ${esc(new Date(h.createdAt).toLocaleDateString(LOC, {month:"short", day:"numeric", year:"numeric"}))}` : ""}</span>
        ${h.caption ? `<span class="small hl-cap">${esc(h.caption)}</span>` : ""}</div>
      ${post ? `<button type="button" class="btn ghost sm hl-del" data-act="hlDel" data-id="${esc(h.id)}" aria-label="Delete ${esc(title)}">Delete</button>` : ""}
    </li>`; };
  return `<section class="card stack hl-card" aria-labelledby="hl-h-${esc(teamId)}">
    <div class="row between"><div class="stack" style="gap:2px"><h2 id="hl-h-${esc(teamId)}" class="h3">Team highlights</h2>
      <p class="small muted">${post ? `Match photos, goals and highlight clips, game film and team documents. ${esc(teamName(teamId))}'s players and parents see everything here.` : `From your coaches: photos, clips and documents for ${esc(teamName(teamId))}.`}</p></div>
      ${post ? `<button type="button" class="btn primary sm" data-act="modal" data-m="hlAdd" data-team="${esc(teamId)}">Add highlights</button>` : ""}</div>
    ${S.hlMissing && post ? `<div class="banner" role="status"><b>One step left:</b> run database update 038 (or <code>supabase/all_updates.sql</code>) in Supabase so highlights can be posted.</div>` : ""}
    ${all.length ? `<ul class="hl-grid">${list.map(item).join("")}</ul>
      ${all.length > lim ? `<button type="button" class="btn ghost sm" data-act="hlMore" data-id="${esc(teamId)}">${open ? "Show fewer" : `Show all ${all.length}`}</button>` : ""}`
      : `<p class="small muted">Nothing here yet. Add photos, videos or a link to share them with the team.</p>`}
  </section>`;
}
MODALS.hlAdd = ds => `<h2>Add team highlights</h2><form data-form="hlAdd" data-team="${esc(ds.team)}">
    <p class="small muted">For ${esc(teamName(ds.team))}. Soccer content only: match and training photos, goals and highlight clips, game film, team documents. The team's players and parents will see it.</p>
    <label class="f" for="hl-file">Photos, videos or PDFs <span class="muted">(up to 10 files, 50 MB each)</span><input type="file" id="hl-file" name="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mov,application/pdf"></label>
    <p class="small muted" style="text-align:center;margin:0">or</p>
    <label class="f" for="hl-link">Link (YouTube, Vimeo, Hudl, Veo, an article…)<input type="text" id="hl-link" name="link" inputmode="url" maxlength="500" placeholder="https://"></label>
    <label class="f" for="hl-title">Title <span class="muted">(optional)</span><input type="text" id="hl-title" name="title" maxlength="100" placeholder="e.g. Saturday vs Kings: all four goals"></label>
    <label class="f" for="hl-cap">Caption <span class="muted">(optional)</span><textarea id="hl-cap" name="caption" rows="3" maxlength="1000"></textarea></label>
    <p class="small muted" id="hl-status" aria-live="polite"></p>
    <div class="row"><button class="btn primary" type="submit">Post to the team</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`;
FORMS.hlAdd = async (fd, form) => {
  const teamId = form.dataset.team, team = S.teams.find(t => t.id === teamId), status = form.querySelector("#hl-status");
  if(!team || !canPostHighlights(teamId)){ status.textContent = "Only this team's coaches and the club admin can post highlights."; return; }
  const files = fd.getAll("file").filter(f => f && f.size), link = String(fd.get("link") || "").trim();
  const title = String(fd.get("title") || "").trim().slice(0, 100), caption = String(fd.get("caption") || "").trim().slice(0, 1000);
  const base = {clubId:S.me.clubId, teamId, caption, createdBy:S.uid};
  if(!files.length && !link){ status.textContent = "Choose a file or paste a link."; return; }
  if(files.length > 10){ status.textContent = "Add up to 10 files at a time."; return; }
  if(link && !/^https:\/\/[^\s]+\.[^\s]+/i.test(link)){ status.textContent = "Paste a full link that starts with https://"; return; }
  for(const f of files){
    const mime = hlMime(f);
    if(!mime){ status.textContent = `${f.name} isn't a supported file. Use JPG, PNG, WebP or GIF photos, MP4, WebM or MOV videos, or PDFs. (iPhone HEIC photos: export them as JPG first.)`; return; }
    if(f.size > HL_MAX){ status.textContent = `${f.name} is over 50 MB. Trim the clip, or upload it to YouTube or Hudl and paste the link instead.`; return; }
  }
  const rows = [], failed = [];
  for(let i = 0; i < files.length; i++){
    const f = files[i]; let mime = hlMime(f), body = f;
    status.innerHTML = `<span class="uploading">Uploading ${files.length > 1 ? `${i + 1} of ${files.length}` : f.name}… keep this open.</span>`;
    if(HL_TYPES[mime][0] === "photo" && mime !== "image/gif"){ const small = await shrinkImage(f, 2000); if(small && small !== f){ body = small; mime = "image/jpeg"; } }
    const path = `${teamId}/${crypto.randomUUID()}.${HL_TYPES[mime][1]}`;
    const {error} = sb ? await sb.storage.from("team-media").upload(path, body, {contentType:mime, upsert:false, cacheControl:"3600"}) : {error:{message:"offline"}};
    if(error){ console.error(error); failed.push(f.name); continue; }
    rows.push({...base, kind:HL_TYPES[mime][0], title:title ? (files.length > 1 ? `${title} (${i + 1})` : title) : String(f.name).replace(/\.[^.]+$/, "").slice(0, 100), asset:path, link:null, mime, size:body.size});
  }
  if(link) rows.push({...base, kind:"link", title:title || hlSite(link), asset:null, link:link.slice(0, 500), mime:"", size:null});
  let saved = 0;
  for(const r of rows){
    const id = crypto.randomUUID();
    try { await S.db.collection("highlights").doc(id).set(r); saved++; S.highlights = (S.highlights || []).filter(x => x.id !== id).concat([{...r, id, createdAt:Date.now()}]); }
    catch(e){ console.error(e); failed.push(r.title); if(r.asset && sb) sb.storage.from("team-media").remove([r.asset]).catch(() => {}); }
  }
  if(!saved){ status.textContent = failed.length ? `That didn't post: ${failed.slice(0, 3).join(", ")}. Check your connection and try again.` : "Nothing was posted."; return; }
  closeModal(); render();
  toast(failed.length ? `Posted ${saved}. These didn't upload: ${failed.slice(0, 3).join(", ")}.` : saved === 1 ? "Posted to the team's highlights" : `Posted ${saved} highlights to the team`, !!failed.length);
};
ACTS.hlMore = ds => { S.hlAll = S.hlAll === ds.id ? null : ds.id; render(); };
ACTS.hlOpen = ds => {
  const h = (S.highlights || []).find(x => x.id === ds.id); if(!h) return;
  const title = h.title || HL_KIND[h.kind], cap = h.caption ? `<p class="hl-view-cap">${esc(h.caption)}</p>` : "";
  if(h.kind === "file" || (h.kind === "link" && !hlEmbed(h.link))){
    const u = h.kind === "file" ? hlUrl(h.asset) : h.link;
    if(!u){ toast("Getting the file ready. Try again in a moment."); return; }
    window.open(u, "_blank", "noopener"); return;
  }
  let media = "";
  if(h.kind === "photo"){ const u = hlUrl(h.asset); media = u ? `<img src="${esc(u)}" alt="${esc(title)}">` : ""; }
  else if(h.kind === "video"){ const u = hlUrl(h.asset); media = u ? `<video src="${esc(u)}" controls autoplay playsinline preload="metadata"></video>` : ""; }
  else { const e = hlEmbed(h.link); media = `<div class="hl-frame"><iframe src="${esc(e.src)}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`; }
  if(!media){ toast("Getting the file ready. Try again in a moment."); return; }
  openModal(`<div class="hl-view"><h2>${esc(title)}</h2>${media}${cap}
    <p class="small muted">${esc(teamName(h.teamId))}${h.createdAt ? ` · ${esc(new Date(h.createdAt).toLocaleDateString(LOC, {month:"long", day:"numeric", year:"numeric"}))}` : ""}${h.kind === "link" ? ` · <a href="${esc(h.link)}" target="_blank" rel="noopener">Open on ${esc(hlSite(h.link))}</a>` : ""}</p></div>`);
};
ACTS.hlDel = async ds => {
  const h = (S.highlights || []).find(x => x.id === ds.id); if(!h) return;
  const ok = await save(() => S.db.doc("highlights/" + h.id).delete(), "Removed from the team's highlights");
  if(ok){ if(h.asset && sb) sb.storage.from("team-media").remove([h.asset]).catch(() => {}); S.highlights = (S.highlights || []).filter(x => x.id !== h.id); render(); }
};
CONFIRM.hlDel = ["Delete this highlight?", "It's removed for the coaches, players and parents on the team. This can't be undone.", "Delete"];
ACTS.confirmGo = () => { const c = confirmed; confirmed = null; closeModal(); if(c) ACTS[c.act](c.ds, c.el, null); };
document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act]"); if(!el) return;
  const f = ACTS[el.dataset.act]; if(!f) return;
  const ask = CONFIRM[el.dataset.act];
  if(ask){
    ev.preventDefault();
    confirmed = {act: el.dataset.act, ds: {...el.dataset}, el};
    const back = document.getElementById("modal").innerHTML ? null : el;
    openModal(`<h2>${ask[0]}</h2>${ask[1] ? `<p>${ask[1]}</p>` : ""}<div class="confirm-actions"><button type="button" class="btn danger solid" data-act="confirmGo">${ask[2]}</button><button type="button" class="btn" data-act="close">Cancel</button></div>`);
    if(back) modalReturn = back;
    return;
  }
  if(el.dataset.act === "closeBg" && ev.target !== el) return;
  ev.preventDefault(); f(el.dataset, el, ev);
});
document.addEventListener("keydown", ev => {
  if(ev.key === "Escape" && document.getElementById("modal").innerHTML) closeModal();
  if(ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && (ev.target.id === "chat-input" || ev.target.id === "pm-input")){ ev.preventDefault(); const f = ev.target.form; if(f) f.requestSubmit(); return; }
  if((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches("tr[data-act]")){ ev.preventDefault(); (ACTS[ev.target.dataset.act] || ACTS.open)(ev.target.dataset); }
});
document.addEventListener("submit", async ev => {
  const form = ev.target.closest("form[data-form]"); if(!form) return;
  ev.preventDefault();
  if(!S.uid && form.dataset.form !== "auth" && form.dataset.form !== "contact" && form.dataset.form !== "waitlist"){ toast("Sign in to save.", true); return; }
  const btn = form.querySelector('button[type="submit"]'); if(btn) btn.disabled = true;
  try { await FORMS[form.dataset.form](new FormData(form), form); } finally { if(btn && document.body.contains(btn)) btn.disabled = false; }
});
document.addEventListener("input", ev => {
  const o = ev.target.dataset && ev.target.dataset.out;
  if(o){ const out = document.getElementById(o); if(out){ if(ev.target.dataset.scale){ out.textContent = SCALE[ev.target.value] || ev.target.value; ev.target.setAttribute("aria-valuetext", SCALE[ev.target.value] || ""); } else out.textContent = ev.target.value; } }
  if(ev.target.dataset && ev.target.dataset.scale) updateChangeHint(ev.target.form);
});
document.addEventListener("input", ev => {
  const t = ev.target; if(!t.dataset || t.dataset.input !== "clubSearch") return;
  clearTimeout(clubSearchTimer); clubSearchTimer = setTimeout(() => runClubSearch(t), 250);
});
document.addEventListener("change", ev => {
  const t = ev.target; if(!t.dataset) return;
  if(t.dataset.clubmode){
    const fs = t.closest(".clubpick"); if(!fs) return;
    fs.querySelectorAll("[data-mode-panel]").forEach(el => { el.hidden = el.dataset.modePanel !== t.value; });
    const oc = fs.querySelector('[name="otherClub"]'); if(oc) oc.required = t.value === "other";
  }
  if(t.dataset.preview && t.files && t.files[0]){
    const prev = document.getElementById(t.dataset.preview); if(!prev) return;
    const img = document.createElement("img"); img.className = "photo"; img.id = t.dataset.preview; img.alt = "Profile picture preview";
    img.src = URL.createObjectURL(t.files[0]); prev.replaceWith(img);
    const lbl = document.querySelector(`label[for="${t.id}"]`); if(lbl) lbl.textContent = "Change picture";
  }
});
document.addEventListener("change", ev => {
  const t = ev.target; if(t.dataset && t.dataset.autosubmit && t.form) t.form.requestSubmit();
});
document.addEventListener("error", ev => {
  const t = ev.target;
  if(t && t.tagName === "IMG" && t.classList.contains("photo")){
    const d = document.createElement("div"); d.className = "photo ph"; d.setAttribute("aria-hidden","true"); d.textContent = t.dataset.initials || "";
    t.replaceWith(d);
  }
}, true);
window.addEventListener("hashchange", readHash);
window.addEventListener("popstate", () => { if(!location.hash) readHash(); });   /* back and forward between page addresses */
document.addEventListener("click", ev => {
  if(ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  const a = ev.target.closest && ev.target.closest("a[href^='/']"); if(!a || a.target === "_blank" || a.hasAttribute("download")) return;
  const m = /^\/([a-z-]+)\/?$/.exec(a.getAttribute("href")); if(!m || !PAGE_IDS.includes(m[1])) return;
  ev.preventDefault();
  if(location.pathname !== "/" + m[1] || location.hash) history.pushState(null, "", "/" + m[1] + location.search);
  readHash();
});
/* the address bar follows the page: /pricing on a public page, / everywhere else (sign-in and invite links keep their #) */
function syncPath(){
  if(S.publicSlug || !S.routed) return;
  const id = S.publicPage === "for-parents" ? "how-it-works" : S.publicPage, want = id ? "/" + id : "/";
  const h = location.hash, pageHash = h && PAGE_IDS.includes(h.slice(1)) && h !== "#for-parents";
  if(!id && !pagePath()) return;   /* not on a page address: leave the address as it is */
  if(location.pathname === want && !pageHash) return;
  try { history.replaceState(history.state, "", want + location.search + (pageHash ? "" : h)); } catch(_){}
}
/* invite links: one click selects the whole link */
document.addEventListener("focusin", ev => { if(ev.target.matches && ev.target.matches("input[data-select-all]")) setTimeout(() => ev.target.select(), 0); });
document.addEventListener("change", async ev => {
  const t = ev.target;
  if(t.dataset && t.dataset.upload === "photo" && t.files && t.files[0]){
    const p = S.players.find(x=>x.id===t.dataset.id); if(!p) return;
    if(!S.assets){ toast("Uploads aren't available for your account here.", true); return; }
    toast("Uploading photo…");
    try {
      const blob = await shrinkImage(t.files[0]);
      const r = await S.assets.upload(blob, {type: blob.type && /^image\/(jpeg|png|webp|gif)$/.test(blob.type) ? blob.type : "image/jpeg", folder:p.id});
      const old = (profileFor(p.id)||{}).photo;
      const ok = await saveProfile(p, {photo:r.id}, "Photo updated");
      if(ok && old){ try { await S.assets.delete(old); } catch(_){} }
    } catch(e){ toast(assetErr(e), true); }
    return;
  }
});
function updateChangeHint(form){
  const box = form && form.querySelector("#r-changes"); if(!box || !form.dataset.last) return;
  let last; try { last = JSON.parse(form.dataset.last); } catch(_){ return; }
  const f = (form.querySelector('input[name="form"]:checked') || {}).value || "field";
  if(f !== last.form){ box.textContent = "Different review type from last time, so ratings start fresh."; return; }
  const ch = skillsFor(f).map(s => ({label:s.label, from:validRating(last.ratings[s.k]), to:validRating((form.querySelector("#r-" + s.k) || {}).value)}))
    .filter(c => c.from != null && c.to != null && c.from !== c.to);
  box.innerHTML = ch.length ? ch.map(changeChip).join(" ") : "None yet. Move a slider to record a change.";
}
document.addEventListener("change", ev => {
  if(ev.target.name === "baseline" && ev.target.form && ev.target.form.dataset.form === "review"){
    const help = ev.target.form.querySelector("#bl-help"), b = BASELINES.find(x => x.k === ev.target.value);
    if(help && b){ const lastB = help.dataset.last; help.textContent = b.help + "." + (lastB && lastB !== b.k ? ` The last review was rated against ${(BASELINES.find(x => x.k === lastB) || {}).label.toLowerCase()}, so changes may partly reflect the new comparison.` : lastB ? " Same as the last review." : ""); }
  }
  if(ev.target.dataset && ev.target.dataset.reviewform){
    const f = ev.target.value, form = ev.target.form;
    form.querySelectorAll(".rset").forEach(el => {
      const on = el.dataset.set === f; el.hidden = !on;
      el.querySelectorAll("input").forEach(i => i.disabled = !on);
    });
    updateChangeHint(form);
    return;
  }
  if(ev.target.dataset && ev.target.dataset.change === "skillFilter"){ S.skillFilter = ev.target.value || null; render(); const el = document.getElementById("skill-filter"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "coachesTeams"){
    const on = ev.target.checked;
    save(() => S.db.doc("members/" + S.uid).update({coachesTeams:on}), on ? "Saved. Teams you add will list you as a coach." : "Saved. Home now shows what the club needs.")
      .then(async ok => { if(ok){ S.homeTab = null; await loadMe(); render(); const el = document.getElementById("set-coaches"); if(el) el.focus(); } });
    return; }
  if(ev.target.dataset && ev.target.dataset.change === "pmPlayer"){ S.pmPlayer = ev.target.value; S.meetingId = null; render(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "invTeam"){ S.invTeam = ev.target.value; render(); const el = document.querySelector(".inv-team"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "childSel"){
    if(ev.target.value === "__add"){ ev.target.value = S.childId || ev.target.options[0].value; openModal(MODALS.addChild({})); return; }
    S.childId = ev.target.value; render(); const el = document.getElementById("sel-player"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.oppf){ const k = ev.target.dataset.oppf, v = ev.target.value;
    if(k === "sort") S.oppSort = v;
    else { const f = {...S.oppFilt}; if(v) f[k] = v; else delete f[k];
      if(k === "when" && v !== "dates"){ delete f.from; delete f.to; }
      if(k === "from" && f.to && v && f.to < v) delete f.to;
      S.oppFilt = f; }
    render(); const el = document.getElementById(ev.target.id); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "chatTeam"){ S.chatTeam = ev.target.value; render(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "homeTeam"){ S.homeTeam = ev.target.value; render(); const el = document.getElementById("home-team"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "calTeam"){ S.calTeam = ev.target.value; render(); const el = document.getElementById("cal-team"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "calJump"){ if(/^\d{4}-\d{2}-\d{2}$/.test(ev.target.value)){ S.calDay = ev.target.value; render(); const el = document.getElementById("cal-jump"); if(el) el.focus(); } return; }
  if(ev.target.dataset && ev.target.dataset.change === "newsletter"){
    const on = ev.target.checked, el = ev.target; el.disabled = true;
    sb.from("account_consents").upsert({user_id:S.uid, newsletter:on, newsletter_updated_at:new Date().toISOString()}, {onConflict:"user_id"}).then(({error}) => {
      el.disabled = false;
      if(error){ el.checked = !on; toast("Couldn't save that. Try again."); return; }
      S.consent = {...(S.consent || {}), newsletter:on}; toast(on ? "Subscribed to the newsletter" : "Unsubscribed from the newsletter"); });
    return; }
  if(ev.target.dataset && ev.target.dataset.change === "recKid"){ S.childId = ev.target.value; render(); const el = document.getElementById("rec-kid"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "calKid"){ S.calKid = ev.target.value; render(); const el = document.getElementById("cal-kid"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "hsKid"){ const f = ev.target.form, fd = new FormData(f);
    openModal(MODALS.homeSess({id:f.dataset.id || "", pid:ev.target.value, date:fd.get("date"), time:fd.get("time"), minutes:fd.get("minutes"), note:fd.get("note"), drills:""})); const el = document.getElementById("hs-kid"); if(el) el.focus(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "msgPick"){ const v = ev.target.value, id = v.slice(2);
    S.pmWant = null;
    if(v[0] === "t"){ S.msgKind = "team"; S.chatTeam = id; } else { S.msgKind = "pm"; S.pmPlayer = id; S.meetingId = null; }
    render(); return; }
  if(ev.target.dataset && ev.target.dataset.change === "chartSkill"){ S.chartSkill = ev.target.value; render(); const s = document.getElementById("chart-skill"); if(s) s.focus(); }
});


/* ---------- public site pages (menu next to the logo) ---------- */
const PRICES = {family:"$4.99", familyPer:"per month, per player"};
const money = n => "$" + n.toLocaleString("en-US", {minimumFractionDigits:2, maximumFractionDigits:2}).replace(/\.00$/, "");
/* club plans: every one includes everything for players and coaches; they differ only in teams */
const PLANS = [
  /* every club plan is priced per team; the bigger plans have a lower price per team and a minimum number of teams
     (a club below the minimum is billed for the minimum). price = per team per month; year = per team per year, 10% off
     12 months (the billing function charges the same amounts) */
  {k:"team", name:"Team", short:"Team", price:14.99, year:161.88, min:1},
  {k:"t20", name:"Club Limited", short:"Club Limited", price:12.99, year:140.29, min:10},
  {k:"t50", name:"Club Unlimited", short:"Club Unlimited", price:9.99, year:107.89, min:30}];
/* the plan key "unlimited" is no longer offered; a club still on it is treated as Club Unlimited */
const planOf = k => PLANS.find(p => p.k === k) || (k === "unlimited" ? PLANS[2] : PLANS[0]);
const planFits = () => true;   /* no plan has a maximum any more */
const planBilled = (k, n) => Math.max(planOf(k).min, n, 1);
const planCost = (k, n) => Math.round(planBilled(k, n) * planOf(k).price * 100) / 100;
const planName = k => planOf(k).name;
/* which plan is cheapest for 1 to 200 teams, as ranges: [{k, from, to}] */
function planRanges(){
  const out = [];
  for(let n = 1; n <= 200; n++){
    const k = PLANS.slice().sort((a, b) => planCost(a.k, n) - planCost(b.k, n))[0].k, last = out[out.length - 1];
    if(last && last.k === k) last.to = n; else out.push({k, from:n, to:n});
  }
  return out;
}
const planRangesText = () => planRanges().map((r, i, a) => i === a.length - 1 ? `${planName(r.k)} from ${r.from} teams` : `${planName(r.k)} for ${r.from} to ${r.to} teams`).join(", ").replace(/, ([^,]*)$/, ", and $1");
/* the club's plan, what it costs this month, and the cheapest plan for its teams */
function planInfo(){
  const plan = planOf(S.club && S.club.plan).k, n = (S.teams || []).length, cost = planCost(plan, n);
  const best = PLANS.filter(p => planFits(p.k, n)).sort((a, b) => planCost(a.k, n) - planCost(b.k, n))[0];
  return {plan, n, cost, billed: planBilled(plan, n), cap: null, best: best.k, save: Math.round((cost - planCost(best.k, n)) * 100) / 100};
}
const CLUB_FEATURES = `<li>Unlimited players and coaches on every team</li><li>Player and keeper reviews</li><li>Progress timelines</li><li>Team Drills and session planner</li><li>Team chat and messages</li><li>Home Drills for every player</li><li>Recruiting for every player</li><li>Tryouts, camps and showcases</li>`;
const FULL_ACCESS_LI = `<li>Home drills your coach picks after each review</li><li>Full Home Drills library with step-by-step instructions and coaching points</li><li>Team Training and Tactics your coach shares with the team</li><li>Recruiting: a profile for college coaches, pro scouts and youth clubs</li><li>Tryouts, camps and showcases from coaches</li><li>Progress charts for every skill</li>`;
const FEATURE_PAGES = ["drills","team-drills","clubs","recruiting"];
const PUBLIC_PAGES = [
  ["how-it-works","How it works"], ["drills","Home Drills"], ["team-drills","Team Drills"], ["clubs","Clubs & Teams"], ["recruiting","Recruiting"],
  ["pricing","Pricing"], ["contact","Contact"]
];
const FOOTER_PAGES = [["safety","Safety"],["privacy","Privacy"],["terms","Terms"],["accessibility","Accessibility"]];
const PAGE_IDS = PUBLIC_PAGES.concat(FOOTER_PAGES, [["for-parents"]]).map(p => p[0]);   /* #for-parents: the parents section of How it works (older links) */

function publicNav(){
  const cur = S.publicPage === "for-parents" ? "how-it-works" : S.publicPage;   /* the parents section lives on How it works */
  const link = ([id,label]) => `<a href="/${id}" class="navlink" ${cur===id?'aria-current="page"':""}>${label}</a>`;
  /* Home Drills, Team Drills, Clubs & Teams and Recruiting sit under one "Features" menu, after How it works */
  const feat = PUBLIC_PAGES.filter(([id]) => FEATURE_PAGES.includes(id)), open = S.navOpen === "features";
  const features = `<div class="nav-dd${open ? " open" : ""}">
      <button type="button" class="nav-dd-btn navlink${feat.some(([id]) => id === cur) ? " cur" : ""}" data-act="navDd" data-g="features" aria-expanded="${open}" aria-controls="dd-features">Features<span class="dd-chev" aria-hidden="true"></span></button>
      <div class="nav-dd-menu" id="dd-features" ${open ? "" : "hidden"}>${feat.map(link).join("")}</div></div>`;
  const rest = PUBLIC_PAGES.filter(([id]) => !FEATURE_PAGES.includes(id));
  const links = NO_PRICES ? link(["contact", "Contact"]) : link(rest[0]) + features + rest.slice(1).map(link).join("");   /* How it works, Features, Pricing, Contact (the apps: Contact only) */
  return `<button type="button" class="menu-btn" data-act="menu" aria-expanded="${!!S.menuOpen}" aria-controls="site-nav">${S.menuOpen ? "Close" : "Menu"}</button>
    <nav id="site-nav" class="site-nav${S.menuOpen ? " open" : ""}${S.navQuiet ? " dd-quiet" : ""}" aria-label="Site">${links}${langToggle("navlink")}<a href="#signin" class="btn primary sm nav-signin">Sign in</a></nav>`;
}
function siteFooter(){
  const col = (h, links) => `<div class="fcol"><h2 class="fh">${h}</h2>${links.map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}</div>`;
  return `<footer class="site-foot"><div class="foot-in">
    <div class="fbrand stack" style="gap:8px"><span class="brand small-brand" aria-label="${APP_NAME}">${logoHtml()}</span>
      <p class="small muted">Coach reviews, at-home training and recruiting for youth soccer.</p></div>
    <nav class="fcols" aria-label="Footer">
      ${NO_PRICES ? "" : col("Product", [["/how-it-works","How it works"],["/drills","Home Drills"],["/team-drills","Team Drills"],["/clubs","Clubs & Teams"],["/recruiting","Recruiting"],["/pricing","Pricing"]])}
      ${NO_PRICES ? "" : col("Who it's for", [["/clubs","Clubs, leagues & trainers"],["#for-parents","Parents & players"],["#college","College coaches"],["#pro","Pro scouts"]])}
      ${col("Company", [["/contact","Contact"],["/safety","Safety"],["/accessibility","Accessibility"],["/privacy","Privacy Policy"],["/terms","Terms of Use"]])}
    </nav>
  </div><div class="foot-base"><span class="small muted">© ${new Date().getFullYear()} ${APP_NAME}. All rights reserved.</span><a class="small" href="#signin">Sign in</a></div></footer>`;
}
/* signed-in pages: a slim footer with the same links as the public one */
function appFooter(){
  return `<footer class="app-foot"><div class="foot-in"><span class="small muted">© ${new Date().getFullYear()} ${APP_NAME}</span>
    <nav class="app-foot-links" aria-label="Footer"><a href="/safety">Safety</a><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a><a href="/accessibility">Accessibility</a><a href="/contact">Contact</a></nav></div></footer>`;
}
const cta = (coachLabel = "Start your club", famLabel = "I'm a parent or player") => `<div class="row cta-row">
  <button type="button" class="btn primary" data-act="pickPortal" data-id="coach" data-mode="signup">${coachLabel}</button>
  <button type="button" class="btn" data-act="pickPortal" data-id="family" data-mode="signup">${famLabel}</button></div>`;
const feature = (title, text) => `<div class="card stack feature"><h2 class="h3">${title}</h2><p class="muted">${text}</p></div>`;

function publicPage(){
  switch(S.publicPage){
    case "how-it-works": return pageHow();
    case "drills": return pageDrills();
    case "team-drills": return pageTeamDrills();
    case "clubs": return pageClubs();
    case "recruiting": return pageRecruiting();
    case "for-parents": return pageHow();
    case "pricing": return pagePricing();
    case "contact": return pageContact();
    case "safety": return pageSafety();
    case "privacy": return legalPage("privacy");
    case "terms": return legalPage("terms");
    case "accessibility": return pageAccessibility();
  }
  return "";
}

function pageHow(){
  const step = (n, title, text) => `<div class="step"><span class="step-n">${n}</span><div class="stack" style="gap:4px"><b>${title}</b><p class="muted">${text}</p></div></div>`;
  return `<section class="page-hero stack"><span class="eyebrow">How it works</span>
    <h1>From the coach's notes to practice at home</h1>
    <p class="lead">What the coach sees at training becomes what the player works on at home.</p></section>
  <div class="grid2">
    <div class="card stack"><h2>For coaches and clubs</h2>
      ${step(1,"Create your club","Sign up, and once we've approved your club, share your club code with your coaches.")}
      ${step(2,"Add your teams","Families ask to join. You approve.")}
      ${step(3,"Review and assign","Rate each player, add a note, assign drills.")}
    </div>
    <div class="card stack"><h2>For parents and players</h2>
      ${step(1,"Create a profile","Sign up as a parent or player. No code needed.")}
      ${step(2,"Join your team","Find your club, pick your team, send a request.")}
      ${step(3,"Train at home","See each review and tick off the drills picked for you.")}
    </div>
  </div>
  ${demoIntro("See it in action", "One review, from the coach's phone to the player's week at home. Example player, not a real person.")}
  <div class="grid2 demo-pair">${demoReviewHtml()}${demoWeekHtml()}</div>
  <section id="for-parents-sec" class="card stack callout" aria-labelledby="h-parents" tabindex="-1">
    <span class="eyebrow">For parents</span>
    <h2 id="h-parents">Know what your child is working on</h2>
    <p>See the coach's feedback and help with the right drills at home.</p>
    <div class="grid2">
      <div class="stack" style="gap:4px"><b>Private and safe</b><p class="muted">Only your family and your child's coaches see reviews. <a href="/safety">How we keep players safe</a></p></div>
      <div class="stack" style="gap:4px"><b>Recruiting when ready</b><p class="muted">Youth clubs at any age, colleges and scouts from ${RECRUIT_AGE}. <a href="/recruiting">How recruiting works</a></p></div>
    </div>
  </section>
  ${cta()}`;
}

function paywallBanner(){
  const n = BUILTIN_DRILLS.length, free = BUILTIN_DRILLS.filter(d => d.free).length;
  return `<div class="card paywall stack">
    <div class="row between"><h2>🔒 Full instructions come with Full Access</h2><span class="pill good">${free} free sample drills</span></div>
    <p>Try the free samples. Every drill is free when your player's team is on a paid ${APP_NAME} plan. Otherwise, <b>Full Access</b> is ${PRICES.family} a month.</p>
    <div class="row">${S.uid ? `${unlockBtn()}` : `<button class="btn primary" data-act="pickPortal" data-id="family">Sign up as a family</button><a class="btn" href="/pricing">See pricing</a>`}</div>
  </div>`;
}
function pageDrills(){
  const list = BUILTIN_DRILLS;
  const hero = `<section class="page-hero stack"><span class="eyebrow">Home Drills</span>
    <h1>${BUILTIN_DRILLS.length} solo drills for ages 10 to 18</h1>
    <p class="lead">All you need is a ball, a few cones and a wall. Every drill shows what it helps improve, with clear steps and coaching points, from Beginner to Advanced. Every drill with a ball is done with both feet.</p></section>`;
  /* before signing in: two free drills and the picked-for-you list; the rest of the library waits for an account */
  if(!S.uid) return hero + demoHomeDrills();
  return `${hero}
  ${paywallBanner()}
  ${drillLibraryHtml(list)}
  <div class="card stack callout"><h2>Get drills picked for you</h2><p>When your coach reviews you, we suggest drills for exactly what they flagged.</p>${cta("Start as a coach","Sign up as a parent or player")}</div>`;
}

/* public Team Drills page: the whole library with diagrams; full instructions for a few samples,
   all of them for coaches (they come with a club or team plan) */
const TD_SAMPLE_IDS = (() => { const ids = []; for(const ph of ["Warm-up","Possession","Game"]){ const d0 = TEAM_DRILLS.find(d => d.phase === ph && d.level === "Beginner") || TEAM_DRILLS.find(d => d.phase === ph); if(d0) ids.push(d0.id); } return ids; })();
function pageTeamDrills(){
  const open = isStaff(), ph = S.ptdPhase || "All", lv = S.ptdLevel || "All";
  const list = TEAM_DRILLS.filter(dr => (ph === "All" || dr.phase === ph) && (lv === "All" || dr.level === lv))
    .sort((a, b) => TD_LEVELS.indexOf(a.level) - TD_LEVELS.indexOf(b.level) || PHASES.indexOf(a.phase) - PHASES.indexOf(b.phase));
  const card = dr => {
    const sample = TD_SAMPLE_IDS.includes(dr.id), m = METHODS[dr.method] || {};
    return `<article class="drill tdrill">
      <div class="row between top-al"><h3>${esc(dr.title)}</h3><span class="row td-pills">${sample && !open ? `<span class="pill good">Free sample</span>` : ""}${lvlPill(dr)}<span class="pill plain">${esc(dr.phase)}</span></span></div>
      <div class="tdiag-w">${diagramSvg(dr)}</div>
      <div class="dmeta"><span>${esc(dr.minutes)} min</span><span>· ${esc(playersText(dr))}</span><span>· ${esc(dr.area)}</span><span>· Ages ${esc(dr.minAge)}+</span></div>
      <p class="dgoal">${esc(dr.summary)}</p>
      <div class="trains small"><span class="muted">Works on:</span> ${(dr.skills || []).map(k => esc(SKILL_LABEL[k] || k)).join(" · ")}</div>
      ${open || sample ? teamDrillDetails(dr) : `<p class="small muted td-lock">🔒 Set-up, steps and coaching points come with a club or team plan.${m.name ? ` Based on ${esc(m.name)}.` : ""}</p>`}
    </article>`;
  };
  const hero = `<section class="page-hero stack"><span class="eyebrow">Team Drills</span>
    <h1>${TEAM_DRILLS.length} team drills for practice</h1>
    <p class="lead">Academy-style practices for coaches, from warm-ups and rondos to finishing and small-sided games. Each one shows the set-up on a diagram.</p></section>`;
  /* before signing in: two drills and the session planner; the rest of the library waits for an account */
  if(!S.uid) return hero + demoTeamDrills(card);
  return `${hero}
  ${open ? "" : `<div class="card paywall stack">
    <div class="row between"><h2>🔒 Full instructions come with a club or team plan</h2><span class="pill good">${TD_SAMPLE_IDS.length} free sample drills</span></div>
    <p>Coaches get every drill with set-up, steps and coaching points, plus a session planner that suggests drills from your players' reviews.</p>
    <div class="row"><button class="btn primary" data-act="pickPortal" data-id="coach" data-mode="signup">Start as a coach</button><a class="btn" href="/pricing">See pricing</a></div></div>`}
  <div class="lib-tools stack">
    <div class="fchips" role="group" aria-label="Part of the session">${["All", ...PHASES].map(p => `<button type="button" class="fchip" data-act="ptdPhase" data-id="${esc(p)}" aria-pressed="${p === ph}">${esc(p === "All" ? "All parts" : p)}</button>`).join("")}</div>
    <div class="fchips" role="group" aria-label="Level">${["All", ...TD_LEVELS].map(l => `<button type="button" class="fchip" data-act="ptdLevel" data-id="${esc(l)}" aria-pressed="${l === lv}">${esc(l === "All" ? "All levels" : l)}</button>`).join("")}</div>
  </div>
  ${DIAGRAM_KEY}
  <p class="small muted" aria-live="polite">${list.length} drill${list.length === 1 ? "" : "s"}</p>
  <div class="dgrid tdgrid">${list.map(card).join("")}</div>
  <div class="card stack callout"><h2>Plan a practice in minutes</h2><p>Pick a team and the session planner suggests drills for what your players' reviews flagged.</p>${cta("Start as a coach","Sign up as a parent or player")}</div>`;
}
/* ---------- club colors ----------
   A club can swap the orange (main color) and the blue (second color) for its own. Everyone
   signed in to that club sees them. The shades are worked out here so text stays readable:
   a light color such as yellow or white keeps its fill, and gets a darker shade for text. */
const CLUB_COLORS = [
  ["#c8102e","Red"], ["#7b1e2d","Maroon"], ["#e8702a","Orange"], ["#e5609a","Pink"], ["#5b2a86","Purple"],
  ["#14388c","Royal blue"], ["#1f5fc9","Blue"], ["#4fa3db","Sky blue"], ["#14213d","Navy"], ["#00807f","Teal"],
  ["#138a36","Green"], ["#0b4f2c","Dark green"], ["#7ac143","Lime"], ["#ffd100","Yellow"], ["#c99700","Gold"],
  ["#111111","Black"], ["#8a939e","Silver"], ["#ffffff","White"]];
const HEX6 = /^#[0-9a-f]{6}$/;
const colorName = h => (CLUB_COLORS.find(c => c[0] === h) || [h, "Your color"])[1];
const hx = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const toHex = c => "#" + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mixC = (a, b, t) => { const B = hx(b); return toHex(hx(a).map((v, i) => v + (B[i] - v) * t)); };
const lumC = h => { const [r, g, b] = hx(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const ratioC = (a, b) => { const x = lumC(a), y = lumC(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* move a color toward black (on a light background) or white (on a dark one) until it has the contrast it needs */
function reachC(c, bg, min){
  if(ratioC(c, bg) >= min) return c;
  const to = lumC(bg) > .4 ? "#000000" : "#ffffff";
  for(let t = .04; t < 1; t += .04){ const m = mixC(c, to, t); if(ratioC(m, bg) >= min) return m; }
  return to;
}
const inkOnC = c => ratioC(c, "#ffffff") >= 4.5 || ratioC(c, "#ffffff") >= ratioC(c, "#14213a") ? "#ffffff" : "#14213a";
function clubVars(p, s, dark){
  const surf = dark ? "#172033" : "#ffffff", navy = "#13203a", v = {};
  if(p){
    const fill = dark && ratioC(p, surf) < 1.6 ? reachC(p, surf, 3) : p;
    v["--accent-fill"] = fill;
    v["--accent-edge"] = ratioC(fill, surf) < 1.6 ? reachC(fill, surf, 3) : fill;
    v["--accent"] = reachC(p, surf, 4.5);
    v["--accent-ink"] = inkOnC(fill);
    v["--accent-hover"] = dark || lumC(fill) < .03 ? mixC(fill, "#ffffff", .16) : mixC(fill, "#000000", .14);
    v["--brand-rule"] = ratioC(fill, navy) < 1.6 ? reachC(fill, navy, 2.6) : fill;
  }
  if(s){
    const tint = lumC(s) > .8 ? "#5b6b85" : s;   /* white or a very pale color: tint with a cool grey */
    const blue = reachC(s, surf, 4.5);
    v["--blue"] = blue; v["--pitch"] = blue;
    v["--blue-deep"] = reachC(s, surf, 7);
    v["--blue-soft"] = mixC(tint, surf, dark ? .78 : .88); v["--pitch-soft"] = v["--blue-soft"];
    v["--chip"] = mixC(tint, surf, dark ? .82 : .91);
    v["--input-line"] = mixC(reachC(tint, surf, 3), surf, dark ? .45 : .6);
    v["--input-bg"] = dark ? mixC(tint, "#0f1522", .9) : mixC(tint, surf, .96);
    const fill = ratioC(s, surf) < 1.6 ? reachC(s, surf, 3) : s;
    v["--blue-fill"] = fill; v["--blue-fill-ink"] = inkOnC(fill);
  }
  /* the header, the title band under it and the page background: the darker of the two colors
     goes in the header (kept dark enough for white text), the other one makes the line under it */
  const P = p || "#c4471c", Q = s || "#1f5fc9";
  const darkP = lumC(P) <= lumC(Q), base = darkP ? P : Q, other = darkP ? Q : P;
  const head = lumC(base) > .35 ? "#161a22" : reachC(base, "#ffffff", 6.5);
  v["--kit-navy"] = head;
  /* page background: the main color itself (darkened in dark mode) */
  const paper = dark ? mixC(P, "#0f1522", .55) : P;
  v["--paper"] = paper;
  let band = dark ? mixC(head, "#0f1522", .45) : mixC(head, "#ffffff", .1);
  if(ratioC(band, paper) < 1.3) band = mixC(head, "#000000", .3);   /* keep the title band apart from the page */
  v["--kit-band"] = band;
  /* text that sits straight on the page background (cards and panels keep the normal text color) */
  const onPaper = inkOnC(paper);
  v["--on-paper"] = onPaper;
  v["--on-paper-muted"] = reachC(mixC(onPaper, paper, .25), paper, 4.5);
  v["--ink-base"] = dark ? "#e7ecf3" : "#14213a";
  /* cards and panels on the page: the second color, with text and accents worked out to read on it.
     Buttons and links inside them use the main color so they stand out on the card. */
  const C = s || (dark ? "#172033" : "#ffffff"), cInk = inkOnC(C);
  v["--c-surface"] = C; v["--c-ink"] = cInk;
  v["--c-muted"] = reachC(mixC(cInk, C, .32), C, 4.5);
  v["--c-line"] = mixC(cInk, C, .82); v["--c-paper"] = mixC(cInk, C, .93); v["--c-chip"] = mixC(cInk, C, .9);
  v["--c-input-bg"] = mixC(cInk, C, .95); v["--c-input-line"] = mixC(cInk, C, .6);
  v["--c-accent"] = reachC(P, C, 4.5); v["--c-blue"] = reachC(P, C, 4.5); v["--c-blue-deep"] = reachC(P, C, 7);
  v["--c-blue-soft"] = mixC(P, C, .82);
  const cFill = ratioC(P, C) < 1.6 ? reachC(P, C, 3) : P;
  v["--c-fill"] = cFill; v["--c-fill-ink"] = inkOnC(cFill);
  v["--c-fill-hover"] = lumC(cFill) > .5 ? mixC(cFill, "#000000", .12) : mixC(cFill, "#ffffff", .14);
  /* buttons straight on the page use the second color */
  const pageBtn = ratioC(C, paper) < 1.6 ? reachC(C, paper, 3) : C;
  v["--page-btn"] = pageBtn; v["--page-btn-ink"] = inkOnC(pageBtn);
  v["--kit-on-navy"] = reachC(mixC(head, "#ffffff", .72), head, 4.5);
  const rule = ratioC(other, head) < 1.8 ? reachC(other, head, 2.6) : other;
  v["--brand-rule"] = rule;
  v["--logo-accent"] = ratioC(rule, head) >= 3 ? rule : reachC(rule, head, 3);
  /* buttons on the title band use the line color, so they never disappear into a band of the same color */
  const bandBtn = ratioC(rule, band) < 1.8 ? reachC(rule, band, 2.6) : rule;
  v["--band-btn"] = bandBtn; v["--band-btn-ink"] = inkOnC(bandBtn);
  v["--band-btn-hover"] = lumC(bandBtn) > .5 ? mixC(bandBtn, "#000000", .12) : mixC(bandBtn, "#ffffff", .14);
  v["--theme-head"] = head;
  return Object.entries(v).map(([k, x]) => `${k}:${x}`).join(";");
}
/* the club whose colors this person sees: a coach's club, or the club of the family's player on screen */
function themeClub(){
  if(!S.uid || !S.me) return null;
  if(isStaff()) return S.club || null;
  const kids = S.players.filter(p => (S.me.playerIds || []).includes(p.id));
  const p = kids.find(k => k.id === S.childId) || kids.find(k => k.clubId);
  return p && p.clubId ? (S.clubs || []).find(c => c.id === p.clubId) || null : null;
}
function applyClubColors(c){
  const P = c && HEX6.test(c.colorPrimary || "") ? c.colorPrimary : "", Sx = c && HEX6.test(c.colorSecondary || "") ? c.colorSecondary : "";
  const key = P + Sx;
  if(key === (S._themeKey || "")) return;
  S._themeKey = key;
  let el = document.getElementById("club-colors");
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta){ if(!meta.dataset.def) meta.dataset.def = meta.content; meta.content = key ? (clubVars(P, Sx, false).match(/--theme-head:(#[0-9a-f]{6})/) || [0, meta.dataset.def])[1] : meta.dataset.def; }
  document.documentElement.classList.toggle("club-bg", !!key);
  if(!key){ if(el) el.remove(); return; }
  if(!el){ el = document.createElement("style"); el.id = "club-colors"; document.head.appendChild(el); }
  const L = clubVars(P, Sx, false), D = clubVars(P, Sx, true);
  el.textContent = `:root{${L}}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${D}}}:root[data-theme="dark"]{${D}}`;
}
/* the color pickers in Club settings */
function colorPicker(name, cur, def, label, help){
  const known = CLUB_COLORS.some(c => c[0] === cur), custom = !!cur && !known;
  const opt = (val, sw, nm, on) => `<label class="sw-pick" title="${esc(nm)}"><input type="radio" name="${name}" value="${val}" ${on ? "checked" : ""}><span class="swatch" style="background:${sw}" aria-hidden="true"></span><span class="sw-name">${esc(nm)}</span></label>`;
  return `<fieldset class="plain color-set"><legend><b>${label}</b> <span class="small muted">${help}</span></legend>
    <div class="swatches">${opt("", def[0], def[1], !cur)}${CLUB_COLORS.map(([h, nm]) => opt(h, h, nm, cur === h)).join("")}
      <label class="sw-pick sw-other"><input type="radio" name="${name}" value="custom" ${custom ? "checked" : ""}><input type="color" name="${name}Custom" value="${custom ? cur : def[0]}" aria-label="${esc(label)}: pick any color" data-swc="${name}"><span class="sw-name">Other color</span></label>
    </div></fieldset>`;
}
const readColor = (fd, name) => { const v = fd.get(name); const c = v === "custom" ? String(fd.get(name + "Custom") || "").toLowerCase() : String(v || ""); return HEX6.test(c) ? c : null; };
/* live preview while the settings are open */
function previewColors(form){
  const fd = new FormData(form);
  S.colorPreview = {colorPrimary:readColor(fd, "cp"), colorSecondary:readColor(fd, "cs")};
  applyClubColors(S.colorPreview);
}
document.addEventListener("change", ev => {
  const f = ev.target.closest && ev.target.closest('form[data-form="clubSettings"]');
  if(!f) return;
  if(ev.target.dataset.swc){ const r = f.querySelector(`input[name="${ev.target.dataset.swc}"][value="custom"]`); if(r) r.checked = true; }
  if(/^c[ps]/.test(ev.target.name || "")) previewColors(f);
});
document.addEventListener("input", ev => { if(ev.target.dataset && ev.target.dataset.swc){ const f = ev.target.closest("form"); const r = f && f.querySelector(`input[name="${ev.target.dataset.swc}"][value="custom"]`); if(r){ r.checked = true; previewColors(f); } } });

/* ---------- demos on the public pages ----------
   Before signing in, each feature page shows one or two screens from the app filled with
   example data, and keeps the rest (the full drill libraries) for people with an account.
   The demos only change what's on the screen: nothing is saved. */
const demoBox = (id, page, title, sub, inner, lock = "") => `<section class="card demo" aria-labelledby="dm-${id}" id="demo-${id}">
  <div class="demo-bar"><span><span class="demo-app" translate="no">${APP_NAME}</span> <span aria-hidden="true">›</span> ${page}</span><span class="demo-tag">Example</span></div>
  <div class="demo-in">
    <div class="stack" style="gap:2px"><h3 id="dm-${id}" class="demo-h">${title}</h3><p class="small muted">${sub}</p></div>
    ${inner}
  </div>${lock}</section>`;
const demoLock = (text, label, portal) => `<div class="demo-lock"><p class="small"><span aria-hidden="true">🔒</span> ${text}</p><button type="button" class="btn primary sm" data-act="pickPortal" data-id="${portal}" data-mode="signup">${label}</button></div>`;
/* re-draw, and keep keyboard focus on the control that was used */
const demoRender = sel => { render(); const b = document.querySelector(sel); if(b) b.focus({preventScroll:true}); };
const demoIntro = (title, text) => `<div class="demo-intro stack"><h2>${title}</h2><p class="muted">${text}</p></div>`;
/* the example player's latest and previous reviews */
const demoReviews = () => { const rs = EXAMPLE.reviews; return [rs[rs.length - 1], rs[rs.length - 2]]; };
/* best positions from the example review, worked out the same way as for real players */
function demoPositions(r){
  return POS_TRAITS.map(t => { const v = t.skills.map(k => r.ratings[k]).filter(x => x); return {label:t.label, codes:t.codes, avg:v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0}; })
    .sort((a, b) => b.avg - a.avg).slice(0, 3);
}

/* How it works: what the coach writes, and what the family sees */
const DEMO_SKILLS = ["passing","vision","first_touch","communication","shooting","weak_foot"];
function demoReviewHtml(){
  const [last, prev] = demoReviews(), o = overall(last), pos = demoPositions(last);
  return demoBox("review", "My Teams › Gray Patchett", "The coach reviews a player", "About five minutes on a phone. Every rating, strength and note is saved to the player's timeline.",
    `<div class="row between"><div class="overall">${lvlHtml(o, "big")}<span class="muted">overall</span>${deltaHtml(o - overall(prev))}</div><span class="small muted">${fmtDate(last.date)} · ${esc(last.coachName)}</span></div>
    <ul class="demo-rates">${DEMO_SKILLS.map(k => `<li><span>${esc(SKILL_LABEL[k])}</span>${lvlHtml(last.ratings[k])}${deltaHtml(last.ratings[k] - prev.ratings[k])}</li>`).join("")}</ul>
    <div class="stack" style="gap:6px"><b class="small">Strengths</b><div class="chips">${last.strengths.map(t => `<span class="chip str">${esc(t)}</span>`).join("")}</div></div>
    <div class="stack" style="gap:6px"><b class="small">Work on</b><div class="chips">${last.improve.map(t => `<span class="chip imp">${esc(t)}</span>`).join("")}</div></div>
    <p class="tl-sum">“${esc(last.summary)}”</p>
    <div class="stack" style="gap:6px"><b class="small">Recommended positions</b><ol class="rp-list demo-rp">${pos.map((g, i) => `<li class="${i ? "rp-secondary" : "rp-primary"}"><div class="row between"><span class="stack" style="gap:2px"><span class="rp-role">${i ? "Secondary" : "Primary"}</span><b>${esc(g.label)}</b></span>${lvlHtml(g.avg)}</div><span class="small muted">${esc(g.codes.join(" · "))}</span></li>`).join("")}</ol></div>`);
}
function demoWeekHtml(){
  const [last] = demoReviews(), done = S.demoDone || new Set();
  return demoBox("week", "Home", "The family sees it, and trains at home", "Tap Mark done today to see how a player ticks off the drills the coach picked.",
    `<div class="demo-note"><b>New review from ${esc(last.coachName)}</b><span class="small muted">“${esc(last.summary)}”</span></div>
    <div class="stack" style="gap:10px">${EXAMPLE.drills.map((d, i) => { const on = done.has(i), n = d.done + (on ? 1 : 0);
      return `<div class="drill"><div class="row between"><b>${esc(d.title)}</b><span class="small muted">${esc(d.meta)}</span></div>
        <div class="row small"><span class="num"><b>${n} of ${d.per}</b> this week</span><div class="progress" aria-hidden="true"><i style="width:${Math.min(100, Math.round(n / d.per * 100))}%"></i></div></div>
        <p class="small"><b>Coach:</b> ${esc(d.note)}</p>
        <div class="row"><button type="button" class="btn sm ${on ? "" : "primary"}" data-act="demoDone" data-id="${i}" aria-pressed="${on}">${on ? "Done today ✓ (undo)" : "Mark done today"}</button></div></div>`; }).join("")}</div>
    <div class="demo-note"><b>Your coach shared a tactic</b><span class="small muted">3-2-3: how we build up from the back. Open it on the Tactics page.</span></div>`,
    demoLock("Families see every review, their full progress timeline and the team chat.", "Sign up as a family", "family"));
}
ACTS.demoDone = ds => { const s = S.demoDone = S.demoDone || new Set(), i = Number(ds.id); if(s.has(i)) s.delete(i); else s.add(i); demoRender(`[data-act=demoDone][data-id="${i}"]`); };

/* Home Drills: two free drills, and drills picked from a review */
function demoHomeDrills(){
  const free = BUILTIN_DRILLS.filter(d => d.free).slice(0, 2);
  const pick = k => BUILTIN_DRILLS.find(d => !d.free && !d.gk && (d.skills || [])[0] === k) || BUILTIN_DRILLS.find(d => !d.free && (d.skills || []).includes(k));
  const recs = [[pick("shooting"), "Finishing", "Your coach flagged finishing in your last review."], [pick("weak_foot"), "Weak foot", "Your weak foot is rated Developing."]].filter(x => x[0]);
  const added = S.demoAdded || new Set();
  const rest = BUILTIN_DRILLS.length - free.length;
  const groups = SKILL_GROUPS.filter(g => BUILTIN_DRILLS.some(d => !!d.gk === !!g.gk && g.skills.some(sk => (d.skills || []).includes(sk.k)))).map(g => g.gk ? "Goalkeeping" : g.name).filter((x, i, a) => a.indexOf(x) === i);
  return demoIntro("Try it before you sign up", "Two free drills with full instructions, and how drills are picked for a player after a review.")
  + `<div class="grid2 demo-pair">
    ${demoBox("free", "Home Drills", "Two free drills", "Open How to do it for the steps, coaching points and how to make it easier or harder.",
      `<div class="dgrid">${free.map(d => drillCard(d)).join("")}</div>`)}
    ${demoBox("picked", "Home Drills › Recommended for you", "Picked from the coach's review", "After each review, the drills that train what the coach flagged come first.",
      `<div class="stack" style="gap:12px">${recs.map(([d, sk, why]) => { const on = added.has(d.id); return `<div class="drill">
        <div class="row between"><h3>${esc(d.title)}</h3><span class="pill plain">${esc(sk)}</span></div>
        <div class="dmeta"><span>${esc(d.category)}</span><span>· ${esc(d.minutes)} min</span><span>· ${esc(d.equipment)}</span><span>· ${esc(levelOf(d))}</span></div>
        ${d.goal ? `<p class="dgoal">${esc(d.goal)}</p>` : ""}
        <p class="small rec-why"><b>Why:</b> ${esc(why)}</p>
        <div class="row"><button type="button" class="btn sm ${on ? "" : "primary"}" data-act="demoAdd" data-id="${esc(d.id)}" aria-pressed="${on}">${on ? "Added to my week ✓" : "Add to my week"}</button></div></div>`; }).join("")}</div>`,
      demoLock("Your coach can assign drills too, and you'll see how many you've done this week.", "Sign up as a family", "family"))}
  </div>
  <div class="card stack demo-rest">
    <div class="row between"><h2 class="h3"><span aria-hidden="true">🔒</span> ${rest} more drills when you sign up</h2><span class="pill good">Free with a paid team</span></div>
    <p class="muted">${groups.join(", ")}, from Beginner to Advanced. Every drill is free when your player's team is on a paid ${APP_NAME} plan. Otherwise, Full Access is ${PRICES.family} a month.</p>
    <div class="row"><button type="button" class="btn primary" data-act="pickPortal" data-id="family" data-mode="signup">Sign up as a family</button><a class="btn" href="/pricing">See pricing</a></div>
  </div>`;
}
ACTS.demoAdd = ds => { const s = S.demoAdded = S.demoAdded || new Set(); if(s.has(ds.id)) s.delete(ds.id); else s.add(ds.id); demoRender(`[data-act=demoAdd][data-id="${ds.id}"]`); };

/* Team Drills: two sample drills, and the session planner */
const DEMO_FOCUS = [["passing","Passing","Strong","Kai, Max"],["shooting","Finishing","Developing","Sam, Eli, Theo"],["defending","Defending","Developing","Jay, Ollie"],["first_touch","First touch","Solid","Kai"]];
const DEMO_FLOW = {passing:["Warm-up","Technical","Possession","Game"], shooting:["Warm-up","Technical","Finishing","Game"], defending:["Warm-up","Defending","Transition","Game"], first_touch:["Warm-up","Technical","Possession","Game"]};
function demoPlan(sk){
  const used = new Set();
  return DEMO_FLOW[sk].map(ph => {
    const pool = TEAM_DRILLS.filter(d => d.phase === ph && !used.has(d.id) && d.level !== "Advanced"), has = d => (d.skills || []).includes(sk);
    const d = pool.find(d => d.level === "Intermediate" && has(d)) || pool.find(has) || pool.find(d => d.level === "Intermediate") || pool[0];
    if(d) used.add(d.id);
    return d;
  }).filter(Boolean);
}
function demoTeamDrills(card){
  const samples = TD_SAMPLE_IDS.slice(0, 2).map(teamDrillById).filter(Boolean);
  const sk = DEMO_FLOW[S.demoFocus] ? S.demoFocus : "passing", plan = demoPlan(sk), mins = plan.reduce((a, d) => a + (Number(d.minutes) || 0), 0);
  const rest = TEAM_DRILLS.length - samples.length;
  const byPhase = PHASES.map(ph => [ph, TEAM_DRILLS.filter(d => d.phase === ph).length]).filter(x => x[1]);
  return demoIntro("Try it before you sign up", "Two drills with full instructions, and the session planner building a practice from a team's reviews.")
  + `<div class="grid2 demo-pair">
    ${demoBox("tdfree", "Team Drills", "Two sample drills", "Every drill has a diagram, set-up, steps and coaching points.",
      `<div class="stack" style="gap:14px">${samples.map(card).join("")}</div>${DIAGRAM_KEY}`)}
    ${demoBox("plan", "Training › Session planner", "A practice built from your players' reviews", `From the latest reviews of 12 players on Example FC U12 Boys. Pick what to work on and the planner picks the drills.`,
      `${S.demoFromTac ? `<div class="demo-note" role="status"><b>Recommended for your ${esc(S.demoFromTac)}</b><span class="small muted">Built from the formation and the runs and passes on the board.</span></div>` : ""}
      <div class="fchips" role="group" aria-label="Focus">${DEMO_FOCUS.map(([k, l, w]) => `<button type="button" class="fchip" data-act="demoFocus" data-id="${k}" aria-pressed="${k === sk}">${esc(l)}<span class="fc-avg">${esc(w)}</span></button>`).join("")}</div>
      <ol class="demo-plan" aria-live="polite">${plan.map(d => `<li><span class="pill plain">${esc(d.phase)}</span><div class="stack" style="gap:2px"><b>${esc(d.title)}</b><span class="small muted">${esc(d.minutes)} min · ${esc(playersText(d))} · ${esc(d.level)}</span><span class="small">Works on ${(d.skills || []).slice(0, 3).map(k => esc(SKILL_LABEL[k] || k)).join(", ")}</span></div></li>`).join("")}</ol>
      <p class="small"><b>${mins} minutes</b> of drills, all suitable for U12.</p>
      <div class="small watch"><b>Players to watch</b><p>${esc(DEMO_FOCUS.find(f => f[0] === sk)[3])}</p><p class="muted">Rated Getting started or Developing for ${esc(DEMO_FOCUS.find(f => f[0] === sk)[1])}.</p></div>`,
      demoLock("Coaches change any drill, save the plan and print it for the field.", "Start as a coach", "coach"))}
  </div>
  <div class="card stack demo-rest">
    <div class="row between"><h2 class="h3"><span aria-hidden="true">🔒</span> ${rest} more team drills with a club plan</h2><span class="pill good">Every drill, every age</span></div>
    <p class="muted">${byPhase.map(([ph, n]) => `<span>${esc(ph)}</span> <b class="num">${n}</b>`).join(" · ")}</p>
    <div class="row"><button type="button" class="btn primary" data-act="pickPortal" data-id="coach" data-mode="signup">Start as a coach</button><a class="btn" href="/pricing">See pricing</a></div>
  </div>`;
}
ACTS.demoFocus = ds => { S.demoFocus = ds.id; S.demoFromTac = null; demoRender(`[data-act=demoFocus][data-id="${ds.id}"]`); };

/* Clubs & Teams: the team page and the Tactics board */
const DEMO_ROSTER = [
  {name:"Gray Patchett", pos:"CM · CAM", fit:["Center Mid","CM"], lvl:4, d:1, last:"4 days ago", wk:"2 of 3", st:["good","Up to date"]},
  {name:"Leo Martin", pos:"RW", fit:["Winger","RW · LW","RM · CF"], lvl:4, d:0, last:"4 days ago", wk:"3 of 3", st:["good","Up to date"]},
  {name:"Sam Okafor", pos:"CB", fit:["Center Back","CB","CDM · RB"], lvl:3, d:1, last:"11 days ago", wk:"1 of 3", st:["good","Up to date"]},
  {name:"Kai Dunn", pos:"GK", fit:["Goalkeeper","GK"], lvl:3, d:0, last:"5 weeks ago", wk:"0 of 2", st:["warn","Review due"]}];
function demoTeamHtml(){
  const g = demoPositions(demoReviews()[0])[0];
  const ps = demoPositions(demoReviews()[0]);
  DEMO_ROSTER[0].fit = [g.label, g.codes.join(" · "), ps.slice(1).map(x => x.codes[0]).join(" · ")];
  const rows = DEMO_ROSTER.map(p => `<tr><td><div class="pname">${esc(p.name)}</div><div class="small muted">${esc(p.pos)}</div></td>
    <td><div><b>${esc(p.fit[0])}</b> <span class="small muted">${esc(p.fit[1])}</span></div>${p.fit[2] ? `<div class="small muted">Secondary: ${esc(p.fit[2])}</div>` : ""}</td><td>${lvlHtml(p.lvl, "score-word")} ${p.d ? deltaHtml(p.d) : ""}</td>
    <td>${esc(p.last)}</td><td class="num">${esc(p.wk)}</td><td><span class="pill ${p.st[0]}">${esc(p.st[1])}</span></td></tr>`).join("");
  return demoBox("team", "My Teams › U12 Boys", "Every player on one page", "Who needs a review, each player's recommended positions and who did their home drills this week.",
    `<div class="grid3 tiles-row demo-tiles">
      <div class="card tile"><div class="big num">14</div><div class="lbl">Players</div></div>
      <div class="card tile"><div class="big num" style="color:var(--warn)">1</div><div class="lbl">Need a review</div></div>
      <div class="card tile"><div class="big num">78%</div><div class="lbl">Home drills done this week</div></div></div>
    <div class="tbl-wrap"><table><thead><tr><th>Player</th><th>Recommended positions</th><th>Overall</th><th>Last review</th><th>Home drills this week</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="stack" style="gap:8px"><b class="small">Team Highlights</b><div class="demo-hl">
      <div><span aria-hidden="true">📷</span><b>Team photo</b><span class="small muted">Photo</span></div>
      <div><span aria-hidden="true">▶</span><b>Leo's goal vs Westside</b><span class="small muted">Video</span></div>
      <div><span aria-hidden="true">📄</span><b>Winter schedule</b><span class="small muted">Document</span></div></div></div>`,
    demoLock("10 more players, every review and timeline, team chat and the calendar come with your club.", "Start your club", "coach"));
}
const DEMO_TAC = [
  {name:"3-2-3", fit:92, why:"Every player starts in a position they play: Leo and Jay's speed on the wings, Gray and Theo passing in the middle."},
  {name:"3-4-1", fit:84, why:"Leo and Jay drop to wide mid, so there's less threat out wide, and Ollie is on his own up front."},
  {name:"2-3-2-1", fit:76, why:"Theo fits at attacking mid, but Eli has to fill in there and only two defenders stay back."}];
/* the example squad and the positions each player plays, best first */
const DEMO_SQUAD = [["Kai",["GK"]],["Sam",["CB"]],["Max",["LB","CB"]],["Eli",["RB","CB","RM"]],["Gray",["CM","CDM","CAM"]],["Theo",["CM","CAM","CDM"]],
  ["Leo",["RW","RM","ST"]],["Jay",["LW","LM","CAM"]],["Ollie",["ST","CAM"]]];
function demoLineup(slots){
  const name = slots.map(() => null), used = new Set();
  for(let r = 0; r < 3; r++) slots.forEach((p, i) => { if(name[i]) return; const q = DEMO_SQUAD.find(([n, pos]) => !used.has(n) && pos[r] === p.pos); if(q){ name[i] = q[0]; used.add(q[0]); } });
  slots.forEach((p, i) => { if(!name[i]){ const q = DEMO_SQUAD.find(([n]) => !used.has(n)); if(q){ name[i] = q[0]; used.add(q[0]); } } });
  return slots.map((p, i) => ({...p, name:name[i] || ""}));
}
function demoArrows(list){
  const f = codes => list.find(p => codes.includes(p.pos)), out = [];
  const mid = f(["CM","CDM"]), right = f(["RW","RM"]), left = f(["LW","LM"]), st = f(["ST"]);
  if(mid && right) out.push({kind:"pass", x1:mid.x, y1:mid.y, x2:right.x, y2:right.y});
  if(right) out.push({kind:"run", x1:right.x, y1:right.y, x2:right.x - 6, y2:Math.max(8, right.y - 20)});
  if(left) out.push({kind:"run", x1:left.x, y1:left.y, x2:left.x + 14, y2:Math.max(8, left.y - 18)});
  if(st) out.push({kind:"run", x1:st.x, y1:st.y, x2:st.x + 9, y2:Math.max(6, st.y - 17)});
  return out;
}
function demoTacticsHtml(){
  const cur = DEMO_TAC.find(x => x.name === S.demoTac) || DEMO_TAC[0];
  const home = demoLineup(formationPlayers("9v9", cur.name, "home"));
  const board = boardSvg({home, away:[], arrows:demoArrows(home), ball:null}, null, {still:true, id:"demo-tac", label:`${cur.name} with runs and a pass drawn on the board`});
  return demoBox("tac", "Training › Tactics", "Formations picked for your squad", "From each player's positions and latest review. Pick one to put it on the board.",
    `<div class="demo-tac">
      <div class="demo-board">${board}</div>
      <div class="stack" style="gap:10px">
        <ol class="tac-rec-list">${DEMO_TAC.map(x => `<li class="tac-rec${x === cur ? " cur" : ""}"><div class="row between"><b class="tac-rec-name">${esc(x.name)}</b><span class="pill ${x.fit >= 80 ? "good" : "plain"}">${x.fit}% fit</span></div>
          <p class="small">${esc(x.why)}</p>
          <div><button type="button" class="btn sm${x === cur ? "" : " primary"}" data-act="demoTac" data-id="${esc(x.name)}" aria-pressed="${x === cur}">${x === cur ? "On the board ✓" : "Put it on the board"}</button></div></li>`).join("")}</ol>
        <div class="row"><span class="pill good">Shared with team</span><span class="small muted">Players and parents see it on their Tactics page.</span></div>
        <div><button type="button" class="btn primary sm" data-act="demoTrain">Recommend a training session</button></div>
      </div></div>`,
    demoLock("Draw your own runs and passes, add the opposition, and turn your board into a slideshow for the team.", "Start your club", "coach"));
}
ACTS.demoTac = ds => { S.demoTac = ds.id; demoRender(`[data-act=demoTac][data-id="${ds.id}"]`); };
ACTS.demoTrain = () => {
  const cur = DEMO_TAC.find(x => x.name === S.demoTac) || DEMO_TAC[0];
  S.demoFocus = "passing"; S.demoFromTac = cur.name; location.hash = "team-drills";
  setTimeout(() => { const el = document.getElementById("demo-plan"); if(el) el.scrollIntoView({block:"start"}); }, 150);
};

/* Recruiting: what a college coach sees, and the family's switches */
const DEMO_REC = [["college","College","Approved college coaches see academics, division interest, video and references."],
  ["pro","Pro","Approved scouts see playing level and when Jordan is free for a trial."],
  ["youth","Youth clubs","Other clubs' coaches can invite Jordan to tryouts and guest playing."]];
function demoRecSwitches(){
  const on = S.demoRec || (S.demoRec = {college:true, pro:false, youth:true});
  const who = [on.college && "Approved college coaches", on.pro && "Approved pro scouts", on.youth && "Youth club coaches"].filter(Boolean);
  return demoBox("rec", "Recruiting", "The family decides who can find Jordan", "Recruiting is off until a parent turns it on. Try the switches.",
    `<div class="stack demo-switches">${DEMO_REC.map(([k, l, t]) => `<div class="demo-sw"><div class="stack" style="gap:2px"><b id="dsw-${k}">${l}</b><span class="small muted">${esc(t)}</span></div>
      <button type="button" class="sw" role="switch" aria-checked="${!!on[k]}" aria-labelledby="dsw-${k}" data-act="demoRec" data-id="${k}"><span aria-hidden="true"></span></button></div>`).join("")}</div>
    <div class="demo-note" role="status">${who.length ? `<b>Who can find Jordan</b><ul class="ticks small demo-who">${who.map(w => `<li>${w}</li>`).join("")}</ul>` : `<b>Nobody can find Jordan. The profile is private.</b>`}<span class="small muted">College coaches and scouts message the parents, never the player, and at most once a week.</span></div>
    ${on.college ? `<div class="stack" style="gap:6px"><b class="small">This month</b><ul class="ticks small"><li>3 college coaches viewed Jordan's profile</li><li>1 college coach added Jordan to a shortlist</li><li>1 message to Jordan's parents</li></ul></div>` : ""}`,
    demoLock("Build a Recruitment Profile with academics, video and your coach's references.", "Build a Recruitment Profile", "family"));
}
ACTS.demoRec = ds => { const on = S.demoRec || (S.demoRec = {college:true, pro:false, youth:true}); on[ds.id] = !on[ds.id]; demoRender(`[data-act=demoRec][data-id="${ds.id}"]`); };

/* ---------- the public site: home, audiences, safety and legal ---------- */
const AUD_ICONS = {select:`<path d="M8 21h8M12 16v5M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4M17 6h2.5a2.5 2.5 0 0 1-2.6 4"/>`,rec:`<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.8 2.8-1.4 4.4H9.6l-1.4-4.4z"/><path d="M12 3v4.5M20.6 9.3l-4.8 1M17.3 19.4l-2.9-4.7M6.7 19.4l2.9-4.7M3.4 9.3l4.8 1"/>`,trainers:`<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>`,coaches:`<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>`,parents:`<circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.3"/><path d="M15.5 14.4A4.5 4.5 0 0 1 21 19"/>`,players:`<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>`,college:`<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3.5 2.3 8.5 2.3 12 0v-5M22 9v6"/>`,scouts:`<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20.5 20.5l-5.4-5.4"/>`};
const audIcon = id => `<span class="aud-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${AUD_ICONS[id] || ""}</svg></span>`;
const AUDIENCES = [
  {id:"select", title:"Select & travel clubs", text:"One review standard for every coach and age group.", link:["/clubs","For clubs"]},
  {id:"rec", title:"Recreational leagues", text:"Reviews a volunteer coach can do in minutes.", link:["/clubs","For rec programs"]},
  {id:"trainers", title:"Trainers & academies", text:"Written feedback and homework for every group.", link:["/clubs","For trainers"]},
  {id:"coaches", title:"Coaches", text:"Review players, plan practices and assign drills.", link:["#coach","Start as a coach"]},
  {id:"parents", title:"Parents", text:"See the feedback and what to practice at home.", link:["#for-parents","For parents"]},
  {id:"players", title:"Players", text:"Home drills picked from your review.", link:["/drills","See the drills"]},
  {id:"college", title:"College coaches", text:`Search players ${RECRUIT_AGE}+ and message families.`, link:["#college","Join free"]},
  {id:"scouts", title:"Pro scouts", text:`Search players ${RECRUIT_AGE}+. Every scout is approved.`, link:["#pro","Ask for access"]}];
const HOME_FAQ = [
  ["Who owns a player's profile?", `The family. If the player changes clubs, the family keeps everything and the old club loses access.`],
  ["Is it safe for young players?", `Yes. Reviews are private to the family and their coaches, players under ${RECRUIT_AGE} never get a public link, and every scout is approved by hand. Chats are monitored by clubs and ${APP_NAME}. <a href="/safety">How we keep players safe</a>`],
  ["What does it cost?", `Clubs pay per team or one price for unlimited teams. College coaches and scouts are free. <a href="/pricing">See pricing</a>`],
  ["Do the drills need a team or a coach?", `No. Every solo drill needs only a ball, a few cones and a wall.`],
  ["Can a rec league or a private trainer use it?", `Yes. Each team or training group is set up the same way. <a href="/clubs">See how</a>`],
  ["Do we need to install anything?", `No. ${APP_NAME} works in any browser on a phone, tablet or computer. Add it to your home screen for one-tap access.`]];

function homeView(){
  const step = (n, t, x) => `<div class="hstep"><span class="step-n">${n}</span><div class="stack" style="gap:4px"><h3>${t}</h3><p class="muted">${x}</p></div></div>`;
  const facts = [[FIELD_SKILLS.length + " + " + GK_SKILLS.length, "field and keeper skills per review"], [String(BUILTIN_DRILLS.length), "solo home drills"], [String(TEAM_DRILLS.length), "team drills for practice"], ["3", "ways to get recruited"]];
  return `<section class="home-hero card">
    <div class="stack hh-copy">
      <span class="eyebrow">Youth soccer, from first touch to first offer</span>
      <h1>Develop every player.<br>Get every player seen.</h1>
      <p class="lead">Coach reviews, home training and recruiting for youth soccer, all in one place.</p>
    </div>
    <div class="hh-art">${introHtml()}</div>
    <div class="stack hh-signup">
      <div class="row hh-cta"><button type="button" class="btn primary lg" data-act="pickPortal" data-id="coach" data-mode="signup">Start your club</button><button type="button" class="btn lg" data-act="pickPortal" data-id="family" data-mode="signup">I'm a parent or player</button></div>
      <p class="small muted hh-alt">College coach? <a href="#college">Join free</a> · Scout? <a href="#pro">Ask for access</a> · <a href="#signin">Sign in</a></p>
    </div>
  </section>
  <section class="home-facts" aria-label="${APP_NAME} at a glance">${facts.map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join("")}</section>

  <section class="stack home-sec" aria-labelledby="h-who">
    <div class="sec-head"><span class="eyebrow">Who it's for</span><h2 id="h-who">Built for everyone in youth soccer</h2></div>
    <div class="aud-grid">${AUDIENCES.map(a => `<a class="aud card" href="${a.link[0]}">${audIcon(a.id)}<h3>${a.title}</h3><p class="muted small">${a.text}</p><span class="aud-go">${a.link[1]} →</span></a>`).join("")}</div>
  </section>

  <section class="stack home-sec" aria-labelledby="h-how">
    <div class="sec-head"><span class="eyebrow">How it works</span><h2 id="h-how">Review. Train. Get seen.</h2></div>
    <div class="grid3 hsteps">
      ${step(1, "The coach reviews", "Ratings, strengths and a short note after every review.")}
      ${step(2, "The player trains at home", "Short drills picked from what the coach flagged.")}
      ${step(3, "The right people notice", `Colleges and approved scouts can find players from age ${RECRUIT_AGE}, when a parent says yes.`)}
    </div>
  </section>

  ${exampleProfile()}

  <section class="card safety-band" aria-labelledby="h-safe">
    <div class="stack" style="gap:8px"><span class="eyebrow">Safety first</span><h2 id="h-safe">Built for children, run by their parents</h2>
      <p class="muted">Most players are kids, so every rule starts there.</p></div>
    <ul class="ticks safe-list">
      <li>Profiles belong to the family, not the club.</li>
      <li>Reviews stay private to the family and their coaches.</li>
      <li>Recruiting is off until a parent turns it on.</li>
      <li>No ads. We never sell anyone's data.</li>
    </ul>
    <div><a class="btn" href="/safety">How we keep players safe</a></div>
  </section>

  <section class="card stack" aria-labelledby="h-faq"><h2 id="h-faq">Questions</h2>
    ${HOME_FAQ.map(([q, a]) => `<details class="faq-d"><summary>${q}</summary><p class="muted">${a}</p></details>`).join("")}
  </section>

  <section class="final-cta card stack">
    <h2>Ready when you are</h2>
    <p class="lead" style="margin:0 auto">Start your club, or join your team.</p>
    ${cta("Start your club", "I'm a parent or player")}
    <p class="small muted" style="text-align:center">Want a walkthrough first? <a href="/contact">Talk to us</a></p>
  </section>`;
}

/* ---------- clubs: one page, four kinds of program ---------- */
const PROGRAMS = [
  {id:"select", title:"Select, travel & academy clubs", pill:"Most popular", lead:"One development standard across every age group.",
   points:["The same skills and five levels for every coach", "Progress timelines for families and your board", `Recruitment Profiles and references for players ${RECRUIT_AGE}+`],
   plan:`The price per team drops as you grow: Club Limited from 10 teams, Club Unlimited from 30.`},
  {id:"rec", title:"Recreational leagues", pill:"Volunteer friendly", lead:"Simple enough for a volunteer coach.",
   points:["A review takes about five minutes on a phone", "Home drills for every child", "Team chat instead of long email chains"],
   plan:`Small leagues start on Club; large programs choose Club Unlimited at the lowest price per team.`},
  {id:"trainers", title:"Private trainers & academies", pill:"Camps & small groups", lead:"Show families what each session builds toward.",
   points:["Set up each group, camp or clinic as a team", "Review after a block of sessions", "Assign homework and see who did it"],
   plan:`Most trainers start on Club, priced per team.`},
  {id:"school", title:"High school & middle school teams", pill:"Season-long", lead:"Keep players developing between seasons.",
   points:["Review at the start, middle and end of the season", "References go straight onto the Recruitment Profile", "Off-season drills for every player"],
   plan:`One team on Club, or a bigger plan for a whole program.`}];
function pageClubs(){
  return `<section class="page-hero stack"><span class="eyebrow">Clubs & Teams</span>
    <h1>Every player's development, in one place</h1>
    <p class="lead">The same review tools for every coach, and progress every family can see.</p></section>
  ${demoIntro("See it in action", "Two pages from the app, with an example team. Pick a formation to see the board change.")}
  ${demoTeamHtml()}
  ${demoTacticsHtml()}
  <nav class="prog-tabs" aria-label="Kinds of program">${PROGRAMS.map(p => `<a href="/clubs" data-act="progJump" data-id="${p.id}">${p.title}</a>`).join("")}</nav>
  <div class="prog-list">${PROGRAMS.map(p => `<section class="card prog" id="prog-${p.id}" aria-labelledby="ph-${p.id}">
      <div class="stack" style="gap:6px"><span class="pill ${p.id === "select" ? "warn" : "plain"}" style="align-self:flex-start">${p.pill}</span><h2 id="ph-${p.id}">${p.title}</h2><p class="lead" style="font-size:1.05rem">${p.lead}</p></div>
      <ul class="ticks">${p.points.map(x => `<li>${x}</li>`).join("")}</ul>
      <p class="small prog-plan"><b>Plan:</b> ${p.plan}</p>
    </section>`).join("")}</div>
  <div class="card stack"><h2>For club directors</h2>
    <div class="grid2" style="gap:16px">
      <div class="stack" style="gap:6px"><h3>See the whole club</h3><p class="muted">Every team, coach and player in one list.</p></div>
      <div class="stack" style="gap:6px"><h3>Stay in control</h3><p class="muted">You approve families and choose who sees each team.</p></div>
      <div class="stack" style="gap:6px"><h3>Show families the value</h3><p class="muted">Written feedback families remember at re-sign time.</p></div>
      <div class="stack" style="gap:6px"><h3>Recruit for tryouts</h3><p class="muted">Find players whose parents say they're looking.</p></div>
    </div>
  </div>
  <div class="card stack callout"><h2>Getting your club started</h2>
    <ol class="numbered"><li>Sign up and choose <b>Start a club</b>.</li><li>${APP_NAME} staff check and approve your club.</li><li>Share your club code with your coaches.</li><li>Add teams. Families ask to join; you approve.</li></ol>
    <div class="row cta-row"><button type="button" class="btn primary" data-act="pickPortal" data-id="coach">Start your club</button><a class="btn" href="/contact">Book a walkthrough</a></div></div>`;
}
ACTS.progJump = (ds, el, ev) => { if(ev) ev.preventDefault(); const t = document.getElementById("prog-" + ds.id); if(t){ t.scrollIntoView({behavior:"smooth", block:"start"}); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 1200); } };

/* ---------- safety and the legal pages ---------- */
const LEGAL_UPDATED = "December 8, 2026";
function pageSafety(){
  const row = (what, who) => `<tr><th scope="row">${what}</th><td>${who}</td></tr>`;
  return `<section class="page-hero stack"><span class="eyebrow">Safety</span>
    <h1>How we keep players safe</h1>
    <p class="lead">Most players are children. Here is who can see what, and the rules we built in.</p></section>
  <div class="card stack"><h2>Who can see what</h2>
    <div class="tbl-wrap"><table class="who-sees"><thead><tr><th scope="col">Information</th><th scope="col">Who can see it</th></tr></thead><tbody>
      ${row("Coach reviews and notes", "The family, their coaches and the club admin. Never public.")}
      ${row("Private messages", "The family, their coaches and the club admin. Monitored by the club and " + APP_NAME + " for safety.")}
      ${row("Team chat", "Families and coaches on that team. Monitored by the club and " + APP_NAME + " for safety.")}
      ${row("Team highlights (photos, videos, documents)", "Players, parents and coaches on that team, and the club admin. Posted by the team's coaches. Never public.")}
      ${row("Shared tactics and slideshows", "Players, parents and coaches on that team, and the club admin, once a coach shares them. Never public.")}
      ${row("Player profile", "The family and their club. Public only if the family chooses, from " + RECRUIT_AGE + ".")}
      ${row("Recruiting: College", `College coaches approved by ${APP_NAME} staff, if the parent turns it on. Ages ${RECRUIT_AGE}+.`)}
      ${row("Recruiting: Pro", `Approved scouts, if the parent turns it on. Ages ${RECRUIT_AGE}+.`)}
      ${row("Recruiting: Youth clubs", `Other clubs' coaches, if the parent turns it on. Under ${RECRUIT_AGE}: first name and last initial only.`)}
    </tbody></table></div>
  </div>
  <div class="grid2">
    <div class="card stack"><h2>Parents are in charge</h2><ul class="ticks">
      <li>Under-13 accounts are run by a parent.</li>
      <li>The profile belongs to the family.</li>
      <li>Recruiting starts off, with a switch per section.</li>
      <li>Families ask to join teams; coaches approve.</li></ul></div>
    <div class="card stack"><h2>Who can contact a player</h2><ul class="ticks">
      <li>Colleges and scouts message the family, never the player.</li>
      <li>At most one message a week per coach or scout.</li>
      <li>Coaches only message their own teams' families.</li>
      <li>Team chats and private messages are monitored by the club and ${APP_NAME}.</li>
      <li>Scouts who change organization are checked again.</li></ul></div>
  </div>
  <div class="card stack"><h2>Tips for families</h2><ul class="ticks">
    <li>Use a parent's email on the Recruitment Profile.</li>
    <li>Check a coach or scout on their school or club's staff page.</li>
    <li>Turn off recruiting sections you're not using.</li>
    <li>Want a team photo or video of your child taken down? Ask the team's coach, or contact us.</li></ul></div>
  <div class="card stack callout"><h2>Report a concern</h2>
    <p>If anyone makes you or your child uncomfortable, tell us straight away. If a child is in danger, call 911 first.</p>
    <div><a class="btn primary" href="/contact" data-act="contactTopic" data-id="Safety concern">Report a concern</a></div></div>`;
}
function pageAccessibility(){
  return `<section class="page-hero stack"><span class="eyebrow">Accessibility</span>
    <h1>${APP_NAME} for everyone</h1>
    <p class="lead">${APP_NAME} should work for everyone, on any device. We aim to meet WCAG 2.2 level AA.</p></section>
  <div class="grid2">
    <div class="card stack"><h2>What we've built in</h2><ul class="ticks">
      <li>Works with a keyboard alone, with a "Skip to content" link.</li>
      <li>Built for screen readers, with labelled buttons and fields.</li>
      <li>AA color contrast in light and dark mode.</li>
      <li>Works zoomed to 400% and on narrow phones.</li>
      <li>The home page video starts paused if you prefer reduced motion.</li></ul></div>
    <div class="card stack"><h2>Known limits</h2>
      <p>Videos families link to (YouTube, Hudl, Veo) may not have captions.</p></div>
  </div>
  <div class="card stack callout"><h2>Tell us what's not working</h2>
    <p>Tell us what you were trying to do and we'll fix it or help another way.</p>
    <div><a class="btn primary" href="/contact" data-act="contactTopic" data-id="Accessibility">Report an accessibility problem</a></div>
    <p class="small muted">Last reviewed ${LEGAL_UPDATED}.</p></div>`;
}
function legalPage(kind){
  const P = (h, ...ps) => `<h2>${h}</h2>${ps.map(x => x.startsWith("<") ? x : `<p>${x}</p>`).join("")}`;
  const L = (...xs) => `<ul>${xs.map(x => `<li>${x}</li>`).join("")}</ul>`;
  const body = kind === "privacy" ? [
    P("Who we are", `${APP_NAME} is a youth soccer development website for clubs, coaches, families, college coaches and scouts. This policy explains what information we collect, why, who can see it and the choices you have. Questions: <a href="/contact">contact us</a> and choose <b>Privacy request</b>.`),
    P("What we collect", L(
      "<b>Account details:</b> your email address, a password (stored in scrambled, hashed form by our sign-in provider, never in plain text) and your name.",
      "<b>Player information a family adds:</b> the player's name, date of birth, positions, photo, bio, club history, highlights, stats, videos and recruiting details such as school, GPA and test scores.",
      "<b>Information coaches add:</b> reviews, ratings, notes, comments, references and assigned drills; tactics and slideshows they share with a team; and photos, videos, documents and links they post to a team's highlights.",
      "<b>Messages:</b> team chat, private messages, meeting requests and messages from college coaches and scouts.",
      "<b>College coach and scout details:</b> name, title, school or organization, and how to confirm your role.",
      "<b>Contact form messages</b> you send us.")),
    P("What we don't do", L("We don't show ads.", "We don't sell or rent anyone's information.", "We don't use your information to build advertising profiles.")),
    P("How we use it", "To run the service: show reviews and drills to the right people, recommend drills, deliver messages, show Recruitment Profiles in the sections a family has turned on, check college coach and scout accounts, answer your questions, and keep the service secure. If you choose to get our newsletter, we also use your email address to send it. It is never on by default, and you can turn it off at any time in Account settings or with the unsubscribe link in any newsletter."),
    P("Monitoring of chats", `To keep players safe, team chats, private messages and meeting rooms are monitored by the club the team belongs to and by ${APP_NAME}. Messages that break our <a href="/terms">Terms of Use</a> can be removed, and concerns about a child's safety can be reported to the authorities.`),
    P("Who can see it", `Each part of a player's information is only shown to the people listed on our <a href="/safety">Safety page</a>. Recruiting listings are off until a parent turns them on. We share information with the companies that host and run ${APP_NAME} for us (database and file storage, and website hosting) only so they can provide that service, and we'd share it if the law required us to.`),
    P("Children", `Many players are under 13. Accounts for players under 13 must be created and managed by a parent or guardian, who gives consent for the information they add. Players under ${RECRUIT_AGE} never have a public profile link, and youth club coaches only see their first name, last initial and birth year. A parent can review, change or delete their child's information at any time from their account, or by contacting us.`),
    P("Your choices", L("Turn the newsletter on or off at any time in Account settings (the gear at the top).", "Edit your player's profile and recruiting details at any time.", "Turn each recruiting section on or off at any time.", "Make a profile private.", "Leave a team or club; the club loses access to your player's information.", "Ask your team's coach to take down a team photo or video of your child, or contact us and we will.", `Ask us to delete your account and your players' information: <a href="/contact">contact us</a> and choose <b>Privacy request</b>.`)),
    P("Cookies and storage", "We use your browser's storage to keep you signed in and to remember small preferences. We don't use advertising or tracking cookies."),
    P("Security", "Information is sent over encrypted connections, and the database only lets each person read what this policy says they can see. No system is perfectly secure, so please use a strong password and don't share it."),
    P("Changes", "If we change this policy in a way that matters, we'll tell you on the site before the change takes effect.")
  ] : [
    P("Agreeing to these terms", `By creating an account or using ${APP_NAME} you agree to these terms and our <a href="/privacy">Privacy Policy</a>. When you create an account we ask you to confirm this, and we keep a record of the date you agreed and which version you agreed to. If you're using ${APP_NAME} for a club or organization, you agree on its behalf.`),
    P("Accounts", L("Give accurate information and keep your password safe.", "Accounts for players under 13 must be created and run by a parent or guardian. Players aged 13 to 17 need a parent or guardian's permission.", "College coach accounts need a current school email address. Pro scout accounts are only active after we approve them, and we can remove that approval.", "You're responsible for what happens under your account.")),
    P("Your content", `Families own their players' profiles and the content they add. Coaches and clubs keep responsibility for the reviews, notes and references they write. You give ${APP_NAME} permission to store and show your content to the people allowed to see it, only to run the service.`),
    P("Acceptable use", "Don't use NextPass to:", L("harass, bully or embarrass anyone, especially a child;", "contact a player other than through their family, or ask a minor to move a conversation elsewhere;", "pretend to be someone you're not, or claim a role or organization you don't have;", "copy, scrape or collect other people's information;", "upload anything you don't have the right to share, or anything unlawful or sexual;", "try to break, overload or get around the security of the service."), "We can remove content or suspend accounts that break these rules, and report concerns about a child's safety to the authorities."),
    P("Plans and payment", `Prices are shown on our <a href="/pricing">Pricing page</a>. Paid plans are subscriptions, billed monthly or yearly in advance to the card you add at checkout. Payments are handled securely by Stripe. We'll always tell you the price and get your agreement before you're charged. College coach and approved scout accounts are free.`),
    P("Automatic renewal", `Every paid plan renews automatically at the end of each billing period (each month or each year) and your card is charged for the next period, unless you cancel before your renewal date. Your renewal date is shown on your billing page and in Manage billing. If a price changes, we'll tell you before the new price applies, and it starts at your next renewal.`),
    P("Free trials", `If your plan starts with a free trial, such as 1 month free, you won't be charged during the trial. When the trial ends, the plan turns into a paid subscription and your card is charged, unless you cancel before the trial ends.`),
    P("Cancelling", `You can cancel any time in <b>Manage billing</b>. Cancelling stops the next renewal: you keep your plan until the end of the period you've already paid for, and you won't be charged again.`),
    P("Refunds", `All payments are non-refundable. We don't give refunds or credits for partial billing periods, unused time, or a plan you cancel or stop using partway through a period. When a club adds teams or changes plans partway through a period, the difference for the rest of that period goes on the next bill; if a change lowers the price, the difference is credited toward future bills, not paid back. This doesn't limit any right to a refund that the law gives you.`),
    P("Recruiting", `${APP_NAME} helps families share information with college coaches, scouts and clubs. We don't act as an agent, we don't guarantee any offer, and we're not responsible for decisions made by schools, clubs or scouts. College coaches are responsible for following the recruiting rules that apply to them.`),
    P("Drills and physical activity", "Drills involve physical activity. Players should warm up, use a safe space and stop if something hurts. Parents decide which drills suit their child. Drills aren't medical or professional advice."),
    P("The service", `We work hard to keep ${APP_NAME} available and accurate, but it's provided as it is, and features may change. To the extent the law allows, we aren't liable for indirect losses, and our total liability is limited to what you paid us in the 12 months before a claim.`),
    P("Ending your account", "You can stop using NextPass and ask us to delete your account at any time. We can suspend or close accounts that break these terms."),
    P("Changes and contact", `If we change these terms in a way that matters, we'll tell you on the site first. These terms are governed by the laws of the State of Ohio. Questions: <a href="/contact">contact us</a>.`)
  ];
  return `<section class="page-hero stack"><span class="eyebrow">${kind === "privacy" ? "Privacy" : "Terms"}</span>
    <h1>${kind === "privacy" ? "Privacy Policy" : "Terms of Use"}</h1><p class="muted small">Last updated ${LEGAL_UPDATED}</p></section>
  <article class="card legal">${body.join("")}</article>`;
}
/* the browser tab title follows the page */
const PAGE_TITLES = {"how-it-works":"How it works", drills:"Solo soccer drills for ages 10 to 18", "team-drills":"Team soccer drills for practice", clubs:"For clubs, leagues and trainers", recruiting:"Recruiting: college, pro and youth clubs",
  "for-parents":"For parents and players", pricing:"Pricing", contact:"Contact us", safety:"How we keep players safe", privacy:"Privacy Policy", terms:"Terms of Use", accessibility:"Accessibility"};
function setTitle(){
  const t = S.publicPage ? PAGE_TITLES[S.publicPage] : S.publicSlug ? (S.pub && S.pub.player ? S.pub.player.name + " · Recruitment Profile" : "Recruitment Profile")
    : !S.uid ? (prelaunchGate() ? "Coming soon" : S.portal || S.wantSignin ? "Sign in" : "") : "";
  const want = t ? `${t} · ${APP_NAME}` : `${APP_NAME} · Youth soccer player development and recruiting`;
  if(!S.uid || S.publicPage || S.publicSlug){ if(document.title !== want) document.title = want; } else if(document.title !== APP_NAME) document.title = APP_NAME;
  const id = S.publicPage === "for-parents" ? "how-it-works" : S.publicPage, seo = id && PAGE_SEO[id];
  const meta = (sel, attr, v) => { const el = document.querySelector(sel); if(el && v && el.getAttribute(attr) !== v) el.setAttribute(attr, v); };
  if(!DEFAULT_META.desc){ const d = document.querySelector('meta[name="description"]'); DEFAULT_META.desc = d ? d.getAttribute("content") : ""; }
  meta('meta[name="description"]', "content", seo ? seo.desc : DEFAULT_META.desc);
  meta('link[rel="canonical"]', "href", SITE + (seo ? "/" + id : "/"));
  meta('meta[property="og:url"]', "content", SITE + (seo ? "/" + id : "/"));
}
const DEFAULT_META = {desc:""};
ACTS.skipMain = () => { const m = document.getElementById("main-content"); if(m) m.focus(); };
ACTS.contactTopic = ds => { S.contactTopic = ds.id; location.hash = "contact"; };

/* a made-up 17-year-old for the public Recruiting page */
const RECRUIT_EXAMPLE = {name:"Jordan Reyes", initials:"JR", clubLine:"Example FC · U17 ECNL", gradYear:"2027", age:17,
  facts:[["GPA","3.7"],["SAT / ACT","SAT 1310"],["Height","5'10\""],["Stronger foot","Left"],["Club league","ECNL"],["Intended major","Kinesiology"]],
  positions:["CDM","CM"], divisions:["NCAA D1","NCAA D2"],
  highlights:[{title:"ECNL Midwest conference all-conference", year:"2026"},{title:"Team captain", year:"2026"},{title:"High school all-district first team", year:"2025"}],
  stats:[{season:"2025–26", team:"U17 ECNL", games:24, goals:5, assists:11}],
  reference:{text:"Jordan controls the tempo of our games and is the first to organize the team when things get hard. A coachable, high-character player who will add value to a college program.", author:"Coach Rivera", title:"Director of Coaching, Example FC"}};
function demoCollegeHtml(){
  const J = RECRUIT_EXAMPLE;
  return demoBox("college", "Recruiting › Find players", "What a college coach sees", "College coaches search by class, position, division and academics.", `<div class="stack demo-profile"><div class="pcard"><div class="photo ph" style="width:96px;height:96px;font-size:2rem" aria-hidden="true">${esc(J.initials)}</div>
        <div class="stack" style="gap:6px"><h2>${esc(J.name)}</h2><p class="muted">Class of ${esc(J.gradYear)} · ${esc(J.clubLine)} · Age ${J.age}</p>
          <div class="chips">${J.positions.map((k,i) => posChip(k, i===0)).join("")}<span class="chip open-badge">Uncommitted</span>${J.divisions.map(d => `<span class="chip">${esc(d)}</span>`).join("")}</div></div></div>
      <div class="facts">${J.facts.map(([k,v]) => `<div class="fact"><span class="small muted">${k}</span><b>${esc(v)}</b></div>`).join("")}</div>
      <div class="list">${J.highlights.map(h => `<div class="hl"><div class="row between"><b>🏆 ${esc(h.title)}</b><span class="small muted num">${esc(h.year)}</span></div></div>`).join("")}</div>
      <div class="tbl-wrap"><table class="stats"><thead><tr><th>Season</th><th>Team</th><th class="num">GP</th><th class="num">G</th><th class="num">A</th></tr></thead><tbody>${J.stats.map(x => `<tr><td>${esc(x.season)}</td><td>${esc(x.team)}</td><td class="num">${x.games}</td><td class="num">${x.goals}</td><td class="num">${x.assists}</td></tr>`).join("")}</tbody></table></div>
      <div class="vid"><div class="vlink" style="aspect-ratio:16/7">▶ 2026 season highlights</div></div>
      <div class="ref reference"><blockquote>${esc(J.reference.text)}</blockquote><span class="small"><b>${esc(J.reference.author)}</b>, ${esc(J.reference.title)}</span></div></div>`,
    demoLock("Families build the profile in minutes. College coaches join free.", "College coach? Join free", "college"));
}
function pageRecruiting(){
  return `<section class="page-hero stack"><span class="eyebrow">Recruiting</span>
    <h1>Get seen by the right coaches</h1>
    <p class="lead">One profile, three sections. Families choose who can find their player.</p></section>
  <div class="grid3 sec-cards">
    <div class="card stack"><span class="pill plain" style="align-self:flex-start">Ages ${RECRUIT_AGE} and over</span><h2>College</h2>
      <p>Academics and division interest, seen by college coaches approved by ${APP_NAME} staff.</p>
      <div><button type="button" class="btn sm" data-act="pickPortal" data-id="college">College coach? Join free</button></div></div>
    <div class="card stack"><span class="pill plain" style="align-self:flex-start">Ages ${RECRUIT_AGE} and over</span><h2>Pro</h2>
      <p>Playing level and trial availability, seen only by approved scouts.</p>
      <div><button type="button" class="btn sm" data-act="pickPortal" data-id="pro">Pro scout? Ask for access</button></div></div>
    <div class="card stack"><span class="pill good" style="align-self:flex-start">All ages</span><h2>Youth clubs</h2>
      <p>For new clubs, tryouts or guest playing. Under-16s show first name only.</p>
      <div><button type="button" class="btn sm" data-act="pickPortal" data-id="coach">Club coach? Sign in</button></div></div>
  </div>
  ${demoIntro("See it in action", "What a college coach sees, and the switches a family uses. Example player, not a real person.")}
  <div class="grid2 demo-pair">
    ${demoCollegeHtml()}
    ${demoRecSwitches()}
  </div>
  <div class="row cta-row">
    <button type="button" class="btn primary" data-act="pickPortal" data-id="family">Build a Recruitment Profile</button>
    <button type="button" class="btn" data-act="pickPortal" data-id="college">College coach? Join free</button></div>`;
}

function pagePricing(){
  return `<section class="page-hero stack"><span class="eyebrow">Pricing</span>
    <h1>Simple plans for clubs and families</h1>
    <p class="lead">Every club plan includes everything for players and coaches, priced per team. The more teams you have, the less you pay per team. College coaches and pro scouts are free.</p></section>
  ${planTabs(false)}
  ${buyNotes()}
  ${clubIncludes()}
  <div class="grid2 plans3">
    <div class="card plan">
      <span class="pill good" style="align-self:flex-start">For players and parents</span>
      <h2>Full Access</h2>
      ${fullPrice()}
      <p class="small muted">Included free when your player's team is on a paid plan.</p>
      <ul>${FULL_ACCESS_LI}</ul>
      <p class="small muted">Always free: latest review, ratings, profile and team chat.</p>
      <button type="button" class="btn" data-act="pickPortal" data-id="family" style="align-self:flex-start;margin-top:auto">Sign up as a family</button>
    </div>
    <div class="card plan college-plan">
      <span class="pill plain" style="align-self:flex-start">For college coaches and pro scouts</span>
      <h2>Recruiting accounts</h2>
      <div><span class="price">Free</span> <span class="muted">approved by ${APP_NAME} staff</span></div>
      <p class="small muted">We check every college coach and pro scout before they can see any player.</p>
      <ul><li>Search players ${RECRUIT_AGE}+ who choose to be found</li><li>Private shortlist and notes</li><li>Message families directly</li><li>College coaches need a school .edu email</li></ul>
      <div class="row" style="margin-top:auto"><button type="button" class="btn" data-act="pickPortal" data-id="college">College coach sign-up</button><button type="button" class="btn" data-act="pickPortal" data-id="pro">Pro scout sign-up</button></div>
    </div>
  </div>
  <section class="card stack" aria-labelledby="h-pfaq"><h2 id="h-pfaq">Questions</h2>
    ${[["Do college coaches or scouts pay?", `No. Both are free. ${APP_NAME} staff approve every college coach and pro scout before they can search for players.`],
       ["How are club plans charged?", `Per team, each month, with unlimited players and coaches: ${PLANS.map(P => `${P.name} ${money(P.price)}${P.min > 1 ? ` (minimum ${P.min} teams)` : ""}`).join(", ")}. A club with fewer teams than a plan's minimum pays for the minimum.`],
       ["Which club plan is cheapest for us?", `${planRangesText()}. We show the cheapest plan for your number of teams when you choose.`],
       ["Is Full Access free if my club uses NextPass?", "Yes, when your player's team is on a paid plan. Every Team and Club plan includes Home Drills and Recruiting for every player on that team."],
       ["We have two children. Do we pay twice?", `Not if they play for a club on ${APP_NAME}. Without a club, Full Access is ${PRICES.family} a month for each player.`],
       ["What happens if we change clubs?", "You keep the profile and every review. The old club loses access."],
       ["Something else?", `<a href="/contact">Contact us</a> and we'll get back to you.`]].map(([q, a]) => `<details class="faq-d"><summary>${q}</summary><p class="muted">${a}</p></details>`).join("")}
  </section>
  ${planContact()}`;
}

function pageContact(){
  if(S.contactSent) return `<section class="page-hero stack"><span class="eyebrow">Contact</span><h1>Thanks, we got your message</h1>
    <p class="lead">We'll reply to ${esc(S.contactSent)} as soon as we can.</p><div><a class="btn" href="/how-it-works">See how ${APP_NAME} works</a></div></section>`;
  return `<section class="page-hero stack"><span class="eyebrow">Contact</span>
    <h1>Talk to us</h1>
    <p class="lead">Questions, a club walkthrough or help with your account. We reply by email.</p></section>
  <form class="card stack contact-form" data-form="contact" style="max-width:720px">
    <div class="grid2" style="gap:14px">
      <label class="f" for="ct-name">Your name<input type="text" id="ct-name" name="name" required maxlength="80" autocomplete="name"></label>
      <label class="f" for="ct-email">Email<input type="email" id="ct-email" name="email" required maxlength="120" autocomplete="email"></label>
      <label class="f" for="ct-role">I am a<select id="ct-role" name="role">${["Club director","Rec league organizer","Private trainer","Coach","Parent","Player","College coach","Pro scout","Other"].map(o => `<option>${o}</option>`).join("")}</select></label>
      <label class="f" for="ct-topic">Topic<select id="ct-topic" name="topic">${["Club walkthrough","Pricing","Recruiting","Help with my account","Accessibility","Safety concern","Privacy request","Feedback","Other"].map(o => `<option ${S.contactTopic === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>
    </div>
    <label class="f" for="ct-club">Club or team (optional)<input type="text" id="ct-club" name="club" maxlength="120"></label>
    <label class="f" for="ct-msg">Message<textarea id="ct-msg" name="message" required maxlength="2000" style="min-height:140px"></textarea></label>
    <div class="hp" aria-hidden="true"><label for="ct-web">Leave this empty<input type="text" id="ct-web" name="website" tabindex="-1" autocomplete="off"></label></div>
    <p class="small" id="ct-msg-status" role="status" style="color:var(--accent);font-weight:600"></p>
    <div><button class="btn primary" type="submit">Send message</button></div>
  </form>`;
}

FORMS.contact = async (fd, form) => {
  const status = form.querySelector("#ct-msg-status");
  if(String(fd.get("website") || "")){ S.contactSent = "you"; render(); return; }
  const row = {name:String(fd.get("name")).trim(), email:String(fd.get("email")).trim(), role:String(fd.get("role")||""), topic:String(fd.get("topic")||""),
    club:String(fd.get("club")||"").trim(), message:String(fd.get("message")).trim()};
  const {error} = await sb.from("contact_messages").insert(row);
  if(error){ console.error(error); status.textContent = "Your message couldn't be sent right now. Please try again in a moment."; return; }
  S.contactSent = row.email; render(); window.scrollTo(0,0);
};
ACTS.menu = () => { S.menuOpen = !S.menuOpen; render(); };
ACTS.home = () => { S.publicPage = null; S.menuOpen = false; if(!S.uid) S.wantSignin = false; if(S.me){ S.view = "dash"; S.calSession = null; } try { history.replaceState(null, "", location.pathname + location.search); } catch(_){} render(); window.scrollTo(0,0); };


/* ---------- before launch: the Coming soon page ----------
   While site_settings 'prelaunch' is on (update 049), signed-out visitors see this page and can leave
   their email for launch day. Existing accounts sign in from the link at the top; new accounts open at
   launch. Launch day: set 'prelaunch' to false in Supabase and the full site opens on the next visit. */
const PRELAUNCH_OPEN = ["privacy","terms","contact","safety","accessibility"];
function prelaunchGate(){ return !!S.prelaunch && !S.uid && !S.wantSignin && !(S.publicPage && PRELAUNCH_OPEN.includes(S.publicPage)); }
function preNav(){
  return `<nav class="pre-nav" aria-label="Site">${langToggle("navlink")}${S.wantSignin || S.publicPage ? `<a href="#" class="navlink" data-act="preHome">Coming soon</a>` : `<a href="#signin" class="btn sm pre-signin">Sign in</a>`}</nav>`;
}
function preFooter(){
  return `<footer class="app-foot"><div class="foot-in"><span class="small muted">© ${new Date().getFullYear()} ${APP_NAME}</span>
    <nav class="app-foot-links" aria-label="Footer"><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a><a href="/safety">Safety</a><a href="/contact">Contact</a></nav></div></footer>`;
}
ACTS.preHome = () => { S.wantSignin = false; S.publicPage = null; S.menuOpen = false; try { history.replaceState(null, "", "/"); } catch(_){} render(); window.scrollTo(0,0); };
const CS_FEATURES = [["Coach reviews","Rate every skill and show players how they're improving."],["Home drills","Practice picked by the coach, with step-by-step how-tos."],
  ["Session planner","Practice plans built from your team's latest reviews."],["Tactics board","Every position explained, with and without the ball."],
  ["Team chat","Coaches and families on the same page."],["Recruiting profiles","A profile that helps players get seen."]];
function comingSoonView(){
  const done = S.waitDone;
  return `<section class="cs" aria-labelledby="cs-h">
    <div class="cs-copy">
      <p class="cs-kicker">${APP_NAME} Soccer</p>
      <h1 id="cs-h" class="cs-h">Coming soon</h1>
      <p class="cs-sub">Coach reviews, home drills, session plans and recruiting for youth soccer, all in one place.</p>
      <div class="cs-trial"><span>Free trial</span><strong>First month free</strong></div>
      ${done ? `<div class="cs-done" role="status" tabindex="-1" id="cs-done"><strong>You're on the list.</strong> We'll email <b>${esc(done)}</b> when ${APP_NAME} opens.</div>`
      : `<form class="cs-form" data-form="waitlist" novalidate>
        <h2 class="cs-fh">Be first to know when we launch</h2>
        <div class="cs-row">
          <label class="f" for="cs-email"><span>Email</span><input type="email" id="cs-email" name="email" required autocomplete="email" placeholder="you@example.com" aria-describedby="cs-msg"></label>
          <label class="f" for="cs-role"><span>I'm a</span><select id="cs-role" name="role"><option value="coach">Coach</option><option value="club">Club director</option><option value="parent">Parent</option><option value="player">Player</option><option value="other">Something else</option></select></label>
        </div>
        <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="row" style="align-items:center;gap:14px"><button class="btn primary" type="submit">Notify me</button><span class="small cs-note">One email at launch. No spam.</span></div>
        <p class="small" id="cs-msg" role="status"></p>
      </form>`}
    </div>
    <div class="cs-phones" aria-hidden="true">
      <div class="cs-phone cs-p1"><img src="/brand/cs-player.jpg" alt="" width="390" height="844" loading="eager"></div>
      <div class="cs-phone cs-p2"><img src="/brand/cs-tactics.jpg" alt="" width="390" height="844" loading="eager"></div>
    </div>
  </section>
  <section class="cs-feats" aria-label="What's coming">${CS_FEATURES.map(([h, p]) => `<div class="cs-feat"><h2 class="h3">${h}</h2><p>${p}</p></div>`).join("")}</section>`;
}
FORMS.waitlist = async (fd, form) => {
  const msg = form.querySelector("#cs-msg"), btn = form.querySelector("button[type=submit]");
  if(String(fd.get("website") || "")) { S.waitDone = "you"; render(); return; }
  const email = String(fd.get("email") || "").trim();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ msg.textContent = "Enter a valid email address, like you@example.com."; form.querySelector("#cs-email").focus(); return; }
  btn.disabled = true;
  const {error} = await sb.rpc("join_waitlist", {p_email:email, p_role:String(fd.get("role") || "other"), p_lang:LANG === "es" ? "es" : "en"});
  btn.disabled = false;
  if(error){ console.error(error); msg.textContent = "We couldn't add you right now. Please try again in a moment."; return; }
  S.waitDone = email; render(); const d = document.getElementById("cs-done"); if(d) d.focus();
};
/* staff: the launch email list */
function waitlistCard(){
  if(!S.owner) return "";
  if(S.waitList === undefined && !S.waitLoading){ S.waitLoading = true;
    sb.rpc("waitlist_list").then(({data, error}) => { S.waitLoading = false; S.waitList = error ? null : (data || []); render(); }); }
  const n = S.waitList ? S.waitList.length : 0;
  return `<div class="card stack"><h2>Launch list</h2>
    ${S.waitList === undefined ? `<p class="small muted">Loading…</p>` : S.waitList === null ? `<p class="small">Couldn't load the list. Run update 049 in Supabase first.</p>`
      : `<p>${n === 1 ? "1 person wants to hear when NextPass launches." : `${n} people want to hear when NextPass launches.`}</p>${n ? `<div><button class="btn" data-act="waitCsv">Download the list (CSV)</button></div>` : ""}`}</div>`;
}
ACTS.waitCsv = () => {
  const q = v => '"' + String(v == null ? "" : v).split('"').join('""') + '"';
  const rows = [["Email","Role","Language","Signed up"]].concat((S.waitList || []).map(r => [r.email, r.role, r.lang, new Date(r.since).toISOString().slice(0, 10)]));
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(",")).join("\n")], {type:"text/csv"}));
  a.download = "nextpass-launch-list.csv"; document.body.appendChild(a); a.click(); a.remove();
};
/* ---------- private messages: coach / player / parent, plus a meeting room per player ---------- */
const MEETING_TOPICS = ["Discuss a review","Progress and goals","Playing time","Position","Training at home","Something else"];
const MEETING_STATUS = {requested:{label:"Requested",cls:"warn"}, scheduled:{label:"Scheduled",cls:"good"}, done:{label:"Done",cls:"plain"}, cancelled:{label:"Cancelled",cls:"plain"}};

const isAdmin = () => !!(S.me && S.me.role === "admin");
const coachesOfTeam = tid => S.teamCoaches.filter(tc => tc.team_id === tid).map(tc => S.members.find(m => m.id === tc.member_id)).filter(Boolean);
const teamsOfCoach = mid => S.teamCoaches.filter(tc => tc.member_id === mid).map(tc => S.teams.find(t => t.id === tc.team_id)).filter(Boolean);
const myCoachTeamIds = () => S.teamCoaches.filter(tc => tc.member_id === S.uid).map(tc => tc.team_id);
/* private chat & meetings: the player's own team coaches, the club admin, and the player's family */
function canMessage(p){
  if(!p || !S.me) return false;
  if(isAdmin()) return true;
  if(isStaff()) return !!p.teamId && myCoachTeamIds().includes(p.teamId);
  return (S.me.playerIds||[]).includes(p.id);
}
async function setTeamCoach(tid, mid, on){
  return save(async () => {
    const {error} = on ? await sb.from("team_coaches").insert({team_id:tid, member_id:mid})
                       : await sb.from("team_coaches").delete().eq("team_id", tid).eq("member_id", mid);
    if(error && !(on && /duplicate|unique/i.test(error.message||""))) throw dbErr(error);
    await loadKey("teamCoaches");
  });
}
function pmPlayers(){
  const list = S.players.filter(canMessage);
  const last = pid => { const m = S.pmessages.filter(x => x.playerId === pid); return m.length ? m[m.length-1].createdAt : 0; };
  return list.sort((a,b) => (last(b.id) - last(a.id)) || String(a.name).localeCompare(String(b.name)));
}
const pmThread = (pid, mid = null) => S.pmessages.filter(m => m.playerId === pid && (mid ? m.meetingId === mid : !m.meetingId) && !isBlocked(m.authorId));
const meetingsFor = pid => S.meetings.filter(m => m.playerId === pid);
/* ---------- meeting notifications ----------
   The bell lists what changed in your meetings since you last looked, plus reminders
   a day and an hour before. With permission, the same news shows as a phone or computer
   notification while NextPass is open in any tab. Who changed a meeting comes from
   updated_by (database update 021); without it, the person who created it. */
const DAY = 864e5, HOUR = 36e5;
const nKey = k => "np-" + k + "-" + (S.uid || "");
function lsGet(k, d){ try { const v = localStorage.getItem(nKey(k)); return v == null ? d : JSON.parse(v); } catch(_){ return d; } }
function lsSet(k, v){ try { localStorage.setItem(nKey(k), JSON.stringify(v)); } catch(_){} }
function meetingNotices(){
  if(!S.me || isScout() || isCollege()) return [];
  const now = Date.now(), out = [], mine = new Set(pmPlayers().map(p => p.id));
  for(const m of S.meetings){
    if(!mine.has(m.playerId)) continue;
    const p = S.players.find(x => x.id === m.playerId), who = m.createdByName || "Someone";
    const theirs = m.updatedBy ? m.updatedBy !== S.uid : (!isStaff() || m.createdBy !== S.uid);   /* only coaches schedule, so for families any change came from the coach */
    const base = {m, p, pname: p ? p.name : ""};
    if(m.status === "requested" && m.createdBy !== S.uid)
      out.push({...base, kind:"request", at:m.createdAt || 0, icon:"📩", text:`${who} asked for a meeting: ${m.topic}`});
    if(m.status === "scheduled" && theirs && m.scheduledAt > now - HOUR)
      out.push({...base, kind:"scheduled", at:m.updatedAt || 0, icon:"🗓", text:`Meeting scheduled: ${m.topic}`, sub:fmtWhen(m.scheduledAt)});
    if(m.status === "cancelled" && theirs && (m.updatedAt || 0) > now - 14 * DAY)
      out.push({...base, kind:"cancelled", at:m.updatedAt || 0, icon:"✖", text:`Meeting cancelled: ${m.topic}`});
    if(m.status === "scheduled" && m.scheduledAt > now){
      const left = m.scheduledAt - now;
      if(left <= HOUR) out.push({...base, kind:"soon1", at:Math.max(m.scheduledAt - HOUR, m.updatedAt || 0), icon:"⏰", text:`Meeting in less than an hour: ${m.topic}`, sub:fmtWhen(m.scheduledAt)});
      else if(left <= DAY) out.push({...base, kind:"soon24", at:Math.max(m.scheduledAt - DAY, m.updatedAt || 0), icon:"⏰", text:`Meeting coming up: ${m.topic}`, sub:fmtWhen(m.scheduledAt)});
    }
  }
  out.forEach(n => n.key = n.m.id + ":" + n.kind + ":" + n.at);
  return out.sort((a, b) => b.at - a.at);
}
/* for players and parents: new team highlights and tactics the coach shared, from the last 30 days.
   Several highlights posted within ten minutes of each other count as one notice. */
function teamNotices(){
  if(!S.me || isStaff() || isScout() || isCollege()) return [];
  const now = Date.now(), out = [], teams = new Set(calKids().filter(p => p.clubId && p.teamId).map(p => p.teamId));
  if(!teams.size) return out;
  const hl = (S.highlights || []).filter(h => teams.has(h.teamId) && h.createdBy !== S.uid && (h.createdAt || 0) > now - 30 * DAY).sort((a, b) => a.createdAt - b.createdAt);
  const groups = [];
  for(const h of hl){ const g = groups[groups.length - 1]; if(g && g.teamId === h.teamId && h.createdAt - g.first < 10 * 60000){ g.items.push(h); g.at = h.createdAt; } else groups.push({teamId:h.teamId, first:h.createdAt, at:h.createdAt, items:[h]}); }
  for(const g of groups){ const n = g.items.length, h0 = g.items[n - 1], title = h0.title || HL_KIND[h0.kind];
    out.push({id:h0.id, kind:"hl", at:g.at, teamId:g.teamId, icon:"📸", text:n === 1 ? `New team highlight: ${title}` : `${n} new team highlights`, sub:n === 1 ? "" : title, pname:teamName(g.teamId)}); }
  for(const x of tacFamilyList()){ const at = x.sharedAt || x.createdAt || 0, sl = ((x.board || {}).slides || []).length;
    if(teams.has(x.teamId) && at > now - 30 * DAY) out.push({id:x.id, kind:"tac", at, teamId:x.teamId, icon:"📋", text:`Your coach shared a tactic: ${x.title}`, sub:sl ? `With a slideshow (${sl} slide${sl === 1 ? "" : "s"})` : "", pname:teamName(x.teamId)}); }
  out.forEach(n => n.key = n.id + ":" + n.kind + ":" + n.at);
  return out;
}
const allNotices = () => meetingNotices().concat(teamNotices(), appNotices(), billNotices()).sort((a, b) => b.at - a.at);
const noticesUnread = list => { const seen = lsGet("notif-seen", 0); return list.filter(n => n.at > seen).length; };
/* the envelope: every chat in one place, with what's unread */
const inboxUnread = () => totalUnread() + totalPmUnread() + totalMeetingRequests() + (isStaff() ? netUnread() : 0);
function mailHtml(){
  if(!S.me || isScout() || isCollege()) return "";
  const n = inboxUnread(), cur = S.view === "messages" && !S.publicPage;
  return `<button type="button" class="mail-btn" data-act="openInbox" title="Messages" aria-label="${n ? `Messages, ${n} new` : "Messages"}"${cur ? ' aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>
      ${n ? `<span class="badge mail-badge">${n > 9 ? "9+" : n}</span>` : ""}</button>`;
}
function gearHtml(){
  if(!S.me) return "";
  const cur = S.view === "settings" && !S.publicPage;
  return `<button type="button" class="gear-btn" data-act="go" data-view="settings" title="Account settings" aria-label="Account settings"${cur ? ' aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>`;
}
function bellHtml(){
  if(!S.me || isScout() || isCollege()) return "";
  const list = allNotices(), n = noticesUnread(list), open = !!S.notifOpen;
  return `<div class="notif-wrap">
    <button type="button" class="bell-btn" data-act="notifToggle" aria-expanded="${open}" aria-controls="notif-panel" aria-label="Notifications${n ? ", " + n + " new" : ""}">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
      ${n ? `<span class="badge bell-badge">${n > 9 ? "9+" : n}</span>` : ""}</button>
    ${open ? notifPanel(list) : ""}
  </div>`;
}
function notifPanel(list){
  const seen = S.notifSeenBefore || 0;
  const perm = typeof Notification === "undefined" ? "none" : Notification.permission;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !window.navigator.standalone;
  const onOff = IN_APP ? (S.push ? `<div class="notif-perm">${pushStatusHtml()}</div>` : "") : perm === "default" ? `<div class="notif-perm"><p class="small">Get a notification on this device when a meeting is scheduled, changed or about to start${isStaff() ? "" : ", or your coach posts team highlights or shares a tactic"}.</p><button type="button" class="btn sm primary" data-act="notifAllow">Turn on notifications</button></div>`
    : perm === "denied" ? `<p class="small muted notif-perm">Notifications are blocked for this site. Turn them on in your browser's site settings.</p>`
    : perm === "none" && ios ? `<p class="small muted notif-perm">On iPhone, tap Share → Add to Home Screen and open NextPass from there to get notifications.</p>` : "";
  return `<div class="notif-panel" id="notif-panel" role="region" aria-label="Notifications">
    <div class="row between"><h2 class="h3" style="margin:0">Notifications</h2>${perm === "granted" && !IN_APP ? `<span class="small muted">🔔 On for this device</span>` : ""}</div>
    ${list.length ? `<ul class="notif-list">${list.map(n => `<li><button type="button" class="notif-item${n.at > seen ? " new" : ""}" data-act="notifOpen" data-key="${esc(n.key)}">
        <span class="ni-ic" aria-hidden="true">${n.icon}</span><span class="ni-body"><b>${esc(n.text)}</b>${n.sub ? `<span class="small">${esc(n.sub)}</span>` : ""}<span class="small muted">${esc(n.pname)}${n.at > seen ? ` · <span class="ni-new">New</span>` : ""}</span></span></button></li>`).join("")}</ul>`
      : `<p class="small muted">Nothing new. ${isStaff() ? "Meeting requests, scheduled times and reminders show up here." : "Meeting updates and reminders, new team highlights and tactics your coach shares show up here."}</p>`}
    ${onOff}
  </div>`;
}
ACTS.notifToggle = () => {
  S.notifOpen = !S.notifOpen;
  if(S.notifOpen){ S.notifSeenBefore = lsGet("notif-seen", 0); lsSet("notif-seen", Date.now()); }
  render(); const b = document.querySelector(".bell-btn"); if(b) b.focus();
};
ACTS.notifOpen = ds => {
  const n = ds.key ? allNotices().find(x => x.key === ds.key) : null; S.notifOpen = false; S.menuOpen = false;
  if(n && n.kind === "disc"){ ACTS.openBilling(); return; }
  if(n && n.kind === "hl"){
    const kid = calKids().find(p => p.teamId === n.teamId); if(kid) S.childId = kid.id;
    S.view = "dash"; render();
    const c = document.querySelector(".hl-card"); if(c){ c.scrollIntoView({block:"start"}); const b = c.querySelector(`[data-act="hlOpen"][data-id="${n.id}"]`) || c.querySelector("[data-act=hlOpen]"); if(b) b.focus({preventScroll:true}); }
    return;
  }
  if(n && n.kind === "tac"){ S.view = "tactics"; S.tacView = n.id; render(); window.scrollTo(0, 0); return; }
  if(n && n.kind === "app"){ S.view = "recruit"; render(); window.scrollTo(0, 0); const c = document.getElementById("myapps-h"); if(c) c.scrollIntoView({block:"start"}); return; }
  if(n && n.kind === "apps"){ S.view = "opps"; render(); window.scrollTo(0, 0); ACTS.oppApps({id:n.id}); return; }
  const m = S.meetings.find(x => x.id === (n && n.m ? n.m.id : ds.id)); if(!m) return render();
  S.view = "messages"; S.msgKind = "pm"; S.pmPlayer = m.playerId; S.pmTab = "meetings"; S.meetingId = m.id; S.menuOpen = false; render(); window.scrollTo(0, 0);
};
/* ---------- phone notifications (the NextPass iPhone and Android apps only) ----------
   The app registers this phone with Apple or Google and saves the phone's token (register_push).
   The database queues an event for each new message, meeting, review, application or recruiting
   message, and the send-push function delivers it (migration 046). Tapping one opens the right screen. */
const PUSH_TOKEN = "np-push-token";
function pushApi(){
  try { const C = window.Capacitor; if(!IN_APP || !C || !C.isPluginAvailable || !C.isPluginAvailable("PushNotifications")) return null;
    return (C.Plugins && C.Plugins.PushNotifications) || (C.registerPlugin ? C.registerPlugin("PushNotifications") : null); } catch(_){ return null; }
}
const pushPlatform = () => { try { return window.Capacitor.getPlatform() === "ios" ? "ios" : "android"; } catch(_){ return /iP(hone|ad|od)/.test(navigator.userAgent) ? "ios" : "android"; } };
const PUSH_ERR = "This phone couldn't be signed up for notifications. Try again later.";
let pushReady = false;
async function pushInit(){
  const P = pushApi(); if(!P || !S.uid){ S.push = null; return; }
  S.push = S.push || {perm:"unknown", on:false};
  if(!pushReady){ pushReady = true;
    try {
      await P.addListener("registration", async t => {
        const token = t && t.value; if(!token || !S.uid) return;
        try { await rpc("register_push", {p_token:token, p_platform:pushPlatform(), p_lang:LANG}); localStorage.setItem(PUSH_TOKEN, token); S.push.on = true; S.push.err = null; }
        catch(e){ S.push.err = PUSH_ERR; console.error("push", e); }
        render();
      });
      await P.addListener("registrationError", e => { if(S.push) S.push.err = PUSH_ERR; console.error("push", e); render(); });
      /* NextPass is open: iPhone shows its own banner; Android shows nothing, so show a toast. Fetch what changed either way. */
      await P.addListener("pushNotificationReceived", n => { if(pushPlatform() === "android") toast([n && n.title, n && n.body].filter(Boolean).join(": ") || "New update"); pushRefresh(pushData(n && n.data)); });
      await P.addListener("pushNotificationActionPerformed", a => { S.pushOpen = pushData(a && a.notification && a.notification.data); pushOpenNow(); });
    } catch(e){ console.error("push", e); }
  }
  if(pushPlatform() === "android"){ try { await P.createChannel({id:"nextpass", name:"Messages and updates", description:"New messages, meeting requests, reviews and application updates", importance:4, visibility:0}); } catch(_){} }
  let perm = "prompt"; try { perm = (await P.checkPermissions()).receive || "prompt"; } catch(_){}
  S.push.perm = perm === "granted" ? "granted" : perm === "denied" ? "denied" : "prompt";
  if(S.push.perm === "granted" && !lsGet("push-off", false)){ try { await P.register(); } catch(e){ S.push.err = PUSH_ERR; console.error("push", e); } }
  else S.push.on = false;
  render();
}
/* the data comes as an object on iPhone and as text on Android */
function pushData(raw){
  let d = raw && raw.np !== undefined ? raw.np : raw;
  if(typeof d === "string"){ try { d = JSON.parse(d); } catch(_){ d = null; } }
  return d && typeof d === "object" ? d : null;
}
function pushRefresh(d){
  const keys = {team:["messages"], pm:["pmessages"], meeting:["meetings","pmessages"], net:["net"], oppapps:["apps"], opps:["apps","opps"], recruit:["interest"], review:["reviews","profiles"], roster:["requests"], dash:["requests","players","club"]};
  ((d && keys[d.v]) || []).forEach(schedule);
}
/* open the screen a tapped notification is about, once the account has loaded */
function pushOpenNow(){
  const d = S.pushOpen; if(!d || !S.me) return;
  S.pushOpen = null; pushRefresh(d);
  closeModal(); S.publicPage = null; S.menuOpen = false; S.navOpen = null; S.notifOpen = false; S.preview = false;
  if(d.v === "team"){ S.view = "messages"; S.msgKind = "team"; if(d.team) S.chatTeam = d.team; }
  else if(d.v === "pm" || d.v === "meeting"){ S.view = "messages"; S.msgKind = "pm"; S.pmPlayer = d.player; S.pmTab = d.v === "meeting" ? "meetings" : "chat"; S.meetingId = d.v === "meeting" ? d.meeting || null : null; }
  else if(d.v === "net" && d.who){ ACTS.netOpen({id:d.who}); return; }
  else if(d.v === "oppapps"){ S.view = "opps"; fixView(); render(); window.scrollTo(0, 0); if(d.opp) ACTS.oppApps({id:d.opp}); return; }
  else if(d.v === "opps"){ S.view = "recruit"; fixView(); render(); window.scrollTo(0, 0); const c = document.getElementById("myapps-h"); if(c) c.scrollIntoView({block:"start"}); return; }
  else if(d.v === "recruit"){ S.view = "recruit"; if(d.sec) S.rsec = d.sec; }
  else if(d.v === "review"){ S.view = "home"; if(d.player) S.childId = d.player; S.ptab = "dev"; }
  else if(d.v === "roster"){ S.view = "roster"; S.teamFilter = "all"; }
  else S.view = "dash";
  fixView(); render(); window.scrollTo(0, 0);
}
ACTS.pushOn = async () => {
  const P = pushApi(); if(!P || !S.push) return;
  lsSet("push-off", false); lsSet("push-later", false);
  let perm = "denied"; try { perm = (await P.requestPermissions()).receive; } catch(_){}
  S.push.perm = perm === "granted" ? "granted" : perm === "denied" ? "denied" : "prompt";
  if(S.push.perm === "granted"){ try { await P.register(); toast("Notifications are on for this phone"); } catch(e){ S.push.err = PUSH_ERR; } }
  else if(S.push.perm === "denied") toast("Notifications are off for NextPass in your phone's settings.", true);
  render();
};
ACTS.pushOff = async () => { lsSet("push-off", true); await pushForget(); toast("Notifications are off for this phone"); render(); };
ACTS.pushLater = () => { lsSet("push-later", true); render(); };
/* take this phone off the account (turning off, signing out) */
async function pushForget(){
  let token = null; try { token = localStorage.getItem(PUSH_TOKEN); } catch(_){}
  if(S.push) S.push.on = false;
  if(!token || !sb) return;
  try { await rpc("unregister_push", {p_token:token}); localStorage.removeItem(PUSH_TOKEN); } catch(e){ console.error("push", e); }
}
const pushBanner = () => IN_APP && S.push && S.push.perm === "prompt" && !lsGet("push-later", false) && !lsGet("push-off", false)
  ? `<div class="banner push-banner" role="status"><span><b>Turn on notifications?</b> Get a notification when someone messages you, asks to meet, adds a review or answers an application.</span><span class="row"><button type="button" class="btn sm primary" data-act="pushOn">Turn on</button><button type="button" class="btn sm ghost" data-act="pushLater">Not now</button></span></div>` : "";
function pushStatusHtml(){
  if(!S.push) return "";
  if(S.push.perm === "denied") return `<p class="small muted">Notifications are off for NextPass in your phone's settings. To turn them on, open your phone's Settings, find NextPass and allow notifications.</p>`;
  if(S.push.on) return `<p class="small">🔔 On for this phone.</p><div><button type="button" class="btn sm" data-act="pushOff">Turn off on this phone</button></div>`;
  return `<p class="small muted">Off on this phone.</p><div><button type="button" class="btn sm primary" data-act="pushOn">Turn on notifications</button></div>`;
}
const pushCard = () => S.push ? `<div class="card stack"><h2>Notifications</h2>
  <p class="small muted">Get notified on this phone about messages, meetings, reviews and applications.</p>
  ${pushStatusHtml()}${S.push.err ? `<p class="small danger-text" role="alert">${esc(S.push.err)}</p>` : ""}</div>` : "";
ACTS.notifAllow = async () => {
  try { await Notification.requestPermission(); } catch(_){}
  if(typeof Notification !== "undefined" && Notification.permission === "granted"){ lsSet("notified", allNotices().map(n => n.key)); toast("Notifications are on for this device"); }
  render();
};
/* show a phone/computer notification (or a toast) for anything new since the last check */
function checkNotices(){
  if(!S.me || S.loading) return;
  const list = allNotices(), done = lsGet("notified", null), keys = list.map(n => n.key);
  if(done === null){ lsSet("notified", keys); return; }   /* first visit on this device: no flood of old news */
  const fresh = list.filter(n => !done.includes(n.key) && n.at > Date.now() - DAY);
  if(!fresh.length) return;
  lsSet("notified", Array.from(new Set(done.concat(keys))).slice(-300));
  const sys = typeof Notification !== "undefined" && Notification.permission === "granted";
  for(const n of fresh.slice(0, 3)){
    const title = window.npT ? window.npT(n.text) : n.text, body = [n.sub, n.pname].filter(Boolean).join(" · ");
    if(sys){
      try { const note = new Notification(title, {body, tag:n.key, icon:"/brand/mark.svg"}); note.onclick = () => { window.focus(); ACTS.notifOpen({key:n.key}); note.close(); }; } catch(_){ toast(title); }
    } else toast(title + (body ? " · " + body : ""));
  }
  const badge = document.querySelector(".bell-btn"); if(badge && !S.notifOpen) render();
}
setInterval(checkNotices, 60 * 1000);

/* add a scheduled meeting to the phone's or computer's calendar, with reminders a day and an hour before */
function icsEsc(t){ return String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
function icsDate(ms){ return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
ACTS.meetingIcs = ds => {
  const m = S.meetings.find(x => x.id === ds.id); if(!m || !m.scheduledAt) return;
  const p = S.players.find(x => x.id === m.playerId) || {}, video = /^https:/i.test(m.location || "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NextPass//Meetings//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    "UID:" + m.id + "@nextpasssoccer.com", "DTSTAMP:" + icsDate(Date.now()), "DTSTART:" + icsDate(m.scheduledAt), "DTEND:" + icsDate(m.scheduledAt + 30 * 60e3),
    "SUMMARY:" + icsEsc(APP_NAME + " meeting: " + m.topic + (p.name ? " (" + p.name + ")" : "")),
    "LOCATION:" + icsEsc(video ? "Video call" : m.location), "URL:" + (video ? m.location : APP_URL),
    "DESCRIPTION:" + icsEsc((m.details ? m.details + "\n\n" : "") + (video ? "Join: " + m.location + "\n" : "") + "Meeting room: " + APP_URL),
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(m.topic), "TRIGGER:-P1D", "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(m.topic), "TRIGGER:-PT1H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], {type:"text/calendar;charset=utf-8"}));
  const a = document.createElement("a"); a.href = url; a.download = "nextpass-meeting.ics"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast("Calendar file ready. Open it to add the meeting and its reminders.");
};

const readKey = (pid, mid) => mid ? "m:" + mid : "p:" + pid;
function unreadIn(pid, mid){
  const lr = (S.me && S.me.lastRead && S.me.lastRead[readKey(pid, mid)]) || 0;
  return pmThread(pid, mid).filter(m => m.createdAt > lr && m.authorId !== S.uid).length;
}
function pmUnreadFor(pid){ return unreadIn(pid, null) + meetingsFor(pid).reduce((n, mt) => n + unreadIn(pid, mt.id), 0); }
function totalPmUnread(){ if(!S.me) return 0; return pmPlayers().reduce((n, p) => n + pmUnreadFor(p.id), 0); }
const openMeetings = pid => meetingsFor(pid).filter(m => m.status === "requested" || m.status === "scheduled").length;
/* meeting requests waiting on you: coaches see every new request; families see requests the coach made */
const meetingRequests = pid => meetingsFor(pid).filter(m => m.status === "requested" && m.createdBy !== S.uid).length;
function totalMeetingRequests(){ if(!S.me) return 0; return pmPlayers().reduce((n, p) => n + meetingRequests(p.id), 0); }
const MONITOR_NOTE = `<p class="small muted chat-monitor">🛡 Chats are monitored by your club and ${APP_NAME} to keep players safe.</p>`;
const reqBadge = n => n ? `<span class="badge req-badge" aria-label="${n} meeting request${n>1?"s":""}">${n} request${n>1?"s":""}</span>` : "";

let pmReadPending = false;
async function markPmRead(){
  const pid = S.pmPlayer; if(!pid || pmReadPending) return;
  const mid = S.pmTab === "meetings" ? S.meetingId : null;
  if(S.pmTab === "meetings" && !mid) return;
  const ms = pmThread(pid, mid); if(!ms.length) return;
  const newest = ms[ms.length-1].createdAt || 0, key = readKey(pid, mid);
  const lr = (S.me.lastRead && S.me.lastRead[key]) || 0;
  if(newest <= lr || document.hidden) return;
  pmReadPending = true;
  try { await S.db.doc("members/" + S.uid).update({lastRead:{...(S.me.lastRead||{}), [key]:newest}}); } catch(_){}
  pmReadPending = false;
}
document.addEventListener("visibilitychange", () => { if(!document.hidden && S.view === "messages" && S.msgKind === "pm") markPmRead(); });

function bubblesHtml(ms, emptyText){
  if(!ms.length) return `<div class="muted" style="margin:auto;text-align:center;max-width:44ch">${emptyText}</div>`;
  let lastDay = "", lastAuthor = "", lastTs = 0, out = "";
  const ridx = reactIndex();
  for(const m of ms){
    const dl = dayLabel(m.createdAt);
    if(dl !== lastDay){ out += `<div class="day">${esc(dl)}</div>`; lastDay = dl; lastAuthor = ""; }
    const mine = m.authorId === S.uid, grouped = m.authorId === lastAuthor && m.createdAt - lastTs < 5*60*1000;
    const canDel = mine || (S.me && S.me.role === "admin");
    const tag = (m.role === "coach" || m.role === "admin") ? `<span class="pill good">Coach</span>` : `<span class="pill plain">Family</span>`;
    out += `<div class="msg${mine?" mine":""}">${grouped?"":`<div class="who">${mine?"":`<b>${esc(m.authorName||"Someone")}</b>${tag}`}<span>${msgTime(m.createdAt)}</span></div>`}<div class="bubble"${rAttr("private", m)}>${esc(m.text)}</div>${reactsHtml("private", m, ridx)}${canDel?`<button class="btn ghost sm del" data-act="delPm" data-id="${esc(m.id)}" aria-label="Delete message">Delete</button>`:""}${reportBtn("private", m)}</div>`;
    lastAuthor = m.authorId; lastTs = m.createdAt;
  }
  return out;
}
function composerHtml(placeholder, form, extra = ""){
  return `<form class="composer" data-form="${form}">
    <label for="pm-input" class="small muted">${placeholder}</label>
    <textarea id="pm-input" name="text" maxlength="2000" rows="2" placeholder="Write a message. Enter sends, Shift+Enter adds a line."></textarea>
    <div class="row"><span class="small muted">🔒 Private to this player's family, their team's coaches and the club admin.</span>${extra}<button class="btn primary" type="submit">Send</button></div>
    ${MONITOR_NOTE}
  </form>`;
}
function fmtWhen(ts){
  if(!ts) return "";
  const d = new Date(ts);
  return d.toLocaleDateString(LOC,{weekday:"short",month:"short",day:"numeric"}) + (LANG === "es" ? " a las " : " at ") + d.toLocaleTimeString(LOC,{hour:"numeric",minute:"2-digit"});
}
function locationHtml(loc){
  if(!loc) return "";
  return /^https:\/\/\S+$/i.test(loc) ? `<a class="btn primary sm" href="${esc(loc)}" target="_blank" rel="noopener noreferrer">Join video call</a> <span class="small muted">${esc(hostOf(loc))}</span>` : esc(loc);
}
function reviewMini(r){
  if(!r) return "";
  const rs = reviewsFor(r.playerId), i = rs.findIndex(x => x.id === r.id), prev = i > 0 ? rs[i-1] : null;
  const o = overall(r), po = overall(prev), ch = changesBetween(prev, r);
  return `<div class="review-mini stack" style="gap:6px">
    <div class="row between"><b>Review from ${fmtDate(r.date)}</b><span class="row">${lvlHtml(o, "score-word")}${o!=null&&po!=null?deltaHtml(o-po):""}</span></div>
    ${r.summary ? `<p class="tl-sum">“${esc(r.summary)}”</p>` : ""}
    ${ch.length ? `<div class="chips">${ch.map(changeChip).join("")}</div>` : ""}
    ${(r.improve||[]).length ? `<div class="chips">${r.improve.map(t=>`<span class="chip imp">Work on: ${esc(t)}</span>`).join("")}</div>` : ""}
  </div>`;
}

function messagesView(o = {}){
  const players = pmPlayers();
  if(!players.length){
    if(isStaff() && !isAdmin() && !myCoachTeamIds().length) return `<h1>Messages</h1><div class="locked"><h2>You're not assigned to a team yet</h2><p>Private conversations are only open to each player's own team coaches. Ask your club admin to add you to your teams on the Club page, or add yourself there.</p><button class="btn primary" data-act="go" data-view="club">Go to Club</button></div>`;
    return `<h1>Messages</h1><div class="locked"><h2>No players yet</h2><p>${isStaff() ? "Add players to your teams first. Each player gets a private chat with their family." : "Add your player and ask to join a team first. Private messages with the coaches open once you're on a team."}</p></div>`;
  }
  if(!players.find(p => p.id === S.pmPlayer)) S.pmPlayer = players[0].id;
  const p = players.find(x => x.id === S.pmPlayer);
  const fams = S.members.filter(m => m.role === "family" && (m.playerIds||[]).includes(p.id));
  const famNames = fams.map(m => m.name).filter(Boolean);
  const nReq = meetingRequests(p.id), mUnread = meetingsFor(p.id).reduce((n, mt) => n + unreadIn(p.id, mt.id), 0), cUnread = unreadIn(p.id, null);
  const side = o.side || `<aside class="chat-side" aria-label="Private conversations"><h2 class="side-h">${isStaff() ? "Players" : "Your player"}</h2>
    ${players.map(pl => { const last = pmThread(pl.id).slice(-1)[0], u = pmUnreadFor(pl.id), rq = meetingRequests(pl.id);
      return `<button data-act="pmPlayer" data-id="${esc(pl.id)}" aria-current="${pl.id===p.id}"><span class="tn"><span>${esc(pl.name)}${rq ? " " + reqBadge(rq) : ""}</span><span class="tp">${last ? esc((last.authorName||"") + ": " + last.text) : isStaff() ? esc(teamName(pl.teamId)) : "No messages yet"}</span></span>${u?`<span class="badge">${u}</span>`:""}</button>`; }).join("")}
  </aside>`;
  const head = `<div class="chat-head">
    <div class="stack" style="gap:0"><h2>${esc(p.name)}</h2><span class="small muted">🔒 ${(() => { const cs = coachesOfTeam(p.teamId).map(m => m.name).filter(Boolean); return cs.length ? esc(cs.join(", ")) + " (" + esc(teamName(p.teamId)) + " coaches)" : esc(teamName(p.teamId)) + " coaches"; })()} · club admin · ${famNames.length ? esc(famNames.join(", ")) : "family (not connected yet)"}</span></div>
    ${o.pick || `<select class="chat-pick" aria-label="Choose player" data-change="pmPlayer">${players.map(pl=>`<option value="${esc(pl.id)}" ${pl.id===p.id?"selected":""}>${esc(pl.name)}</option>`).join("")}</select>`}
  </div>
  <div class="subtabs pm-tabs" role="tablist">
    <button role="tab" data-act="pmTab" data-id="chat" aria-selected="${S.pmTab!=="meetings"}">Private chat${cUnread?` <span class="badge">${cUnread}</span>`:""}</button>
    <button role="tab" data-act="pmTab" data-id="meetings" aria-selected="${S.pmTab==="meetings"}">Meeting room${nReq ? " " + reqBadge(nReq) : ""}${mUnread?` <span class="badge">${mUnread}</span>`:""}</button>
  </div>`;
  let main;
  if(S.pmTab !== "meetings"){
    main = `<div class="thread" id="pm-thread" data-key="${esc(readKey(p.id,null))}" aria-live="polite">${bubblesHtml(pmThread(p.id), isStaff() ? `Start a private conversation with ${esc(p.name)}'s family. It's shared with them, ${esc(p.name)}'s team coaches and the club admin.` : `Message your coaches privately. It's shared with your family, your team's coaches and the club admin.`)}</div>
      ${p.clubId ? composerHtml("Message about " + esc(p.name), "pm") : `<p class="small muted composer">${esc(p.name)} isn't on a team right now, so new messages are paused. Your past messages stay here.</p>`}`;
  } else if(S.meetingId && meetingsFor(p.id).some(m => m.id === S.meetingId)){
    main = meetingRoom(p, S.meetings.find(m => m.id === S.meetingId));
  } else {
    S.meetingId = null;
    main = meetingList(p);
  }
  return `<h1 class="sr-only">Messages</h1><div class="chat pm">${side}<section class="chat-main" aria-label="Private conversation about ${esc(p.name)}">${head}${main}</section></div>`;
}

/* Messages: every team chat pinned at the top, then each private conversation,
   newest first by the last message sent or received */
function convLast(kind, id){
  if(kind === "team"){ const l = teamMsgs(id).slice(-1)[0]; return l ? l.createdAt || 0 : 0; }
  let t = 0; const a = pmThread(id).slice(-1)[0]; if(a) t = a.createdAt || 0;
  meetingsFor(id).forEach(mt => { const b = pmThread(id, mt.id).slice(-1)[0]; if(b && (b.createdAt || 0) > t) t = b.createdAt; });
  return t;
}
const PIN_SVG = `<svg class="conv-pin" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/></svg>`;
function inboxView(){
  const teams = myTeams().slice().sort((a, b) => convLast("team", b.id) - convLast("team", a.id));
  const players = pmPlayers().map((p, i) => ({p, i, t:convLast("pm", p.id)})).sort((a, b) => (b.t - a.t) || (a.i - b.i)).map(x => x.p);
  /* not on a team yet and nothing written: explain how chats open */
  if(!teams.length && !players.some(p => p.clubId || convLast("pm", p.id))) return isStaff() ? messagesView() : chatView({inbox:true});
  /* a private chat asked for before the players have loaded (e.g. the app opened from a notification):
     remember it and open it as soon as that player is there, instead of falling back to the team chat */
  if(S.pmWant && players.some(p => p.id === S.pmWant)){ S.msgKind = "pm"; S.pmPlayer = S.pmWant; S.pmWant = null; }
  if(S.msgKind === "team" && !teams.some(t => t.id === S.chatTeam)) S.msgKind = null;
  if(S.msgKind === "pm" && !players.some(p => p.id === S.pmPlayer)){ if(S.pmPlayer) S.pmWant = S.pmPlayer; S.msgKind = null; }
  if(!S.msgKind){
    if(teams.length){ S.msgKind = "team"; S.chatTeam = teams[0].id; }
    else if(players.length){ S.msgKind = "pm"; S.pmPlayer = players[0].id; }
    else return messagesView();
  }
  const on = (k, id) => S.msgKind === k && (k === "team" ? S.chatTeam : S.pmPlayer) === id;
  const side = `<aside class="chat-side inbox-side" aria-label="Conversations">
    ${teams.map(t => { const last = teamMsgs(t.id).slice(-1)[0], u = unreadFor(t.id);
      return `<button class="conv-team" data-act="chatTeam" data-id="${esc(t.id)}" aria-current="${on("team", t.id)}"><span class="tn"><span class="conv-name">${PIN_SVG}<span>${esc(t.name)}</span><span class="conv-tag">Team Chat</span></span><span class="tp">${last ? esc((last.authorName||"") + ": " + last.text) : "No messages yet"}</span></span>${u?`<span class="badge">${u}</span>`:""}</button>`; }).join("")}
    ${players.map(pl => { const last = pmThread(pl.id).slice(-1)[0], u = pmUnreadFor(pl.id), rq = meetingRequests(pl.id);
      return `<button data-act="pmPlayer" data-id="${esc(pl.id)}" aria-current="${on("pm", pl.id)}"><span class="tn"><span>${esc(pl.name)}${rq ? " " + reqBadge(rq) : ""}</span><span class="tp">${last ? esc((last.authorName||"") + ": " + last.text) : isStaff() ? esc(teamName(pl.teamId)) : "No messages yet"}</span></span>${u?`<span class="badge">${u}</span>`:""}</button>`; }).join("")}
  </aside>`;
  const pick = `<select class="chat-pick" aria-label="Choose a conversation" data-change="msgPick">
    ${teams.map(t => { const u = unreadFor(t.id); return `<option value="t:${esc(t.id)}" ${on("team", t.id)?"selected":""}>${esc(t.name)} · Team Chat${u?" ("+u+")":""}</option>`; }).join("")}
    ${players.map(pl => { const u = pmUnreadFor(pl.id); return `<option value="p:${esc(pl.id)}" ${on("pm", pl.id)?"selected":""}>${esc(pl.name)}${u?" ("+u+")":""}</option>`; }).join("")}
  </select>`;
  return S.msgKind === "team" ? chatView({side, pick}) : messagesView({side, pick});
}

function meetingList(p){
  const ms = meetingsFor(p.id).slice().sort((a,b) => (b.scheduledAt||b.createdAt) - (a.scheduledAt||a.createdAt));
  const open = ms.filter(m => m.status === "requested" || m.status === "scheduled"), past = ms.filter(m => !(m.status === "requested" || m.status === "scheduled"));
  const card = m => { const st = MEETING_STATUS[m.status] || MEETING_STATUS.requested, u = unreadIn(p.id, m.id), r = S.reviews.find(x => x.id === m.reviewId);
    return `<button class="meeting-card" data-act="openMeeting" data-id="${esc(m.id)}">
      <span class="row between"><b>${esc(m.topic)}</b><span class="row" style="gap:6px">${u?`<span class="badge">${u}</span>`:""}<span class="pill ${st.cls}">${st.label}</span></span></span>
      <span class="small muted">${m.status==="scheduled" && m.scheduledAt ? "🗓 " + esc(fmtWhen(m.scheduledAt)) + (m.location && !/^https:/i.test(m.location) ? " · " + esc(m.location) : m.location ? " · video call" : "") : m.status==="requested" ? "Requested by " + esc(m.createdByName||"someone") + (m.preferredTimes ? " · prefers " + esc(m.preferredTimes) : "") : fmtDate(new Date(m.updatedAt||m.createdAt).toLocaleDateString("en-CA"))}</span>
      ${r ? `<span class="small">About the review from ${fmtDate(r.date)}</span>` : ""}
    </button>`; };
  return `<div class="meetings stack">
    <div class="row between"><div class="stack" style="gap:2px"><h3>Meeting room</h3><span class="small muted">Talk through a review or anything else, privately, then meet in person, by phone or on a video call.</span></div>
      <button class="btn primary sm" data-act="modal" data-m="meetingNew" data-player="${esc(p.id)}">${isStaff() ? "Set up a meeting" : "Request a meeting"}</button></div>
    ${open.length ? `<div class="stack" style="gap:10px">${open.map(card).join("")}</div>` : `<p class="muted">No open meetings.${isStaff() ? "" : " Want to talk through a review with your coach? Request a meeting."}</p>`}
    ${past.length ? `<details><summary class="small">Past meetings (${past.length})</summary><div class="stack" style="gap:10px;margin-top:10px">${past.map(card).join("")}</div></details>` : ""}
  </div>`;
}

function meetingRoom(p, m){
  const st = MEETING_STATUS[m.status] || MEETING_STATUS.requested, r = S.reviews.find(x => x.id === m.reviewId);
  const staff = isStaff(), mineReq = m.createdBy === S.uid, active = m.status === "requested" || m.status === "scheduled";
  return `<div class="meeting-room">
    <div class="meeting-info stack">
      <button class="btn ghost sm back" data-act="closeMeeting">← All meetings</button>
      <div class="row between"><h3>${esc(m.topic)}</h3><span class="pill ${st.cls}">${st.label}</span></div>
      <div class="meeting-facts">
        <div><span class="small muted">When</span><div>${m.scheduledAt ? esc(fmtWhen(m.scheduledAt)) : m.preferredTimes ? "Not set yet · prefers " + esc(m.preferredTimes) : "Not set yet"}</div></div>
        <div><span class="small muted">Where</span><div>${m.location ? locationHtml(m.location) : "Not set yet"}</div></div>
        <div><span class="small muted">Requested by</span><div>${esc(m.createdByName || "—")}</div></div>
      </div>
      ${m.details ? `<p style="white-space:pre-wrap">${esc(m.details)}</p>` : ""}
      ${r ? reviewMini(r) : ""}
      ${m.notes ? `<div class="note"><b>Meeting notes</b><p style="white-space:pre-wrap;margin-top:4px">${esc(m.notes)}</p></div>` : ""}
      <div class="row">
        ${m.status === "scheduled" && m.scheduledAt > Date.now() ? `<button class="btn sm" data-act="meetingIcs" data-id="${esc(m.id)}">🗓 Add to calendar</button>` : ""}
        ${staff && active ? `<button class="btn primary sm" data-act="modal" data-m="meetingSchedule" data-id="${esc(m.id)}">${m.status === "scheduled" ? "Change time or place" : "Schedule it"}</button>` : ""}
        ${staff && m.status !== "cancelled" ? `<button class="btn sm" data-act="modal" data-m="meetingNotes" data-id="${esc(m.id)}">${m.status === "done" ? "Edit notes" : "Add notes & mark done"}</button>` : ""}
        ${active && (staff || mineReq) ? `<button class="btn ghost sm" data-act="cancelMeeting" data-id="${esc(m.id)}">Cancel meeting</button>` : ""}
      </div>
    </div>
    <div class="thread" id="pm-thread" data-key="${esc(readKey(p.id, m.id))}" aria-live="polite">${bubblesHtml(pmThread(p.id, m.id), "This is the meeting room. Share questions or an agenda before you meet, and follow up afterwards.")}</div>
    ${composerHtml("Meeting room: " + esc(m.topic), "pmMeeting")}
  </div>`;
}

/* modals */
MODALS.teamCoaches = ds => {
  const t = S.teams.find(x => x.id === ds.id); if(!t) return "<p>Team not found.</p>";
  const staff = S.members.filter(m => m.role === "coach" || m.role === "admin");
  const on = new Set(coachesOfTeam(t.id).map(m => m.id));
  return `<h2>Coaches for ${esc(t.name)}</h2>
  <p class="small muted">Assigned coaches can see the private conversations and meetings of players on this team. You (club admin) see every team's.</p>
  <form data-form="teamCoaches" data-id="${esc(t.id)}">
    <div class="stack" style="gap:8px">${staff.map(m => `<label class="choice" for="tc-${esc(m.id)}"><input type="checkbox" id="tc-${esc(m.id)}" name="coach" value="${esc(m.id)}" ${on.has(m.id)?"checked":""}><span><b>${esc(m.name||"Coach")}</b> <span class="small muted">${m.role==="admin"?"Club admin":"Coach"}</span></span></label>`).join("") || '<p class="muted">No coaches have joined yet. Share your club code.</p>'}</div>
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div>
  </form>`;
};
FORMS.teamCoaches = async (fd, form) => {
  const tid = form.dataset.id, want = new Set(fd.getAll("coach")), have = new Set(coachesOfTeam(tid).map(m => m.id));
  closeModal();
  for(const mid of want) if(!have.has(mid)) await setTeamCoach(tid, mid, true);
  for(const mid of have) if(!want.has(mid)) await setTeamCoach(tid, mid, false);
  toast("Team coaches updated");
};
ACTS.selfCoach = async ds => { const ok = await setTeamCoach(ds.id, S.uid, ds.on === "1"); if(ok) toast(ds.on === "1" ? "You're now a coach on this team" : "You left this team"); };
MODALS.meetingNew = ds => {
  const p = S.players.find(x => x.id === ds.player); if(!p) return "<p>Player not found.</p>";
  const rs = reviewsFor(p.id).slice().reverse(), pre = ds.review || "";
  const topic = pre ? "Discuss a review" : "";
  return `<h2>${isStaff() ? "Set up a meeting" : "Request a meeting"} about ${esc(p.name)}</h2>
  <form data-form="meetingNew" data-player="${esc(p.id)}">
    <label class="f" for="mt-topic">Topic<select id="mt-topic" name="topic">${MEETING_TOPICS.map(t=>`<option ${t===topic?"selected":""}>${t}</option>`).join("")}</select></label>
    <label class="f" for="mt-review">Review to discuss (optional)<select id="mt-review" name="reviewId"><option value="">None</option>${rs.map(r=>`<option value="${esc(r.id)}" ${r.id===pre?"selected":""}>${fmtDate(r.date)}${r.summary?" · " + esc(String(r.summary).slice(0,60)):""}</option>`).join("")}</select></label>
    <label class="f" for="mt-details">What would you like to talk about?<textarea id="mt-details" name="details" maxlength="2000" required placeholder="${isStaff() ? "e.g. I'd like to go through the latest review and set goals for the spring." : "e.g. We'd like to understand the shooting rating and what to work on at home."}"></textarea></label>
    ${isStaff() ? `<div class="grid2" style="gap:14px">
        <label class="f" for="mt-when">When (optional)<input type="datetime-local" id="mt-when" name="when"></label>
        <label class="f" for="mt-where">Where or video link (optional)<input type="text" id="mt-where" name="where" maxlength="300" placeholder="Field 2, phone, or https://meet…"></label></div>`
      : `<label class="f" for="mt-times">Times that work for you (optional)<input type="text" id="mt-times" name="times" maxlength="300" placeholder="e.g. Weekday evenings after 6, or before Saturday practice"></label>`}
    <div class="row"><button class="btn primary" type="submit">${isStaff() ? "Create meeting" : "Send request"}</button><button class="btn" type="button" data-act="close">Cancel</button></div>
  </form>`;
};
const toLocalInput = ts => { if(!ts) return ""; const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0,16); };
MODALS.meetingSchedule = ds => {
  const m = S.meetings.find(x => x.id === ds.id); if(!m) return "<p>Meeting not found.</p>";
  return `<h2>Schedule: ${esc(m.topic)}</h2>${m.preferredTimes ? `<p class="small muted">They prefer: ${esc(m.preferredTimes)}</p>` : ""}
  <form data-form="meetingSchedule" data-id="${esc(m.id)}">
    <label class="f" for="ms-when">Date and time<input type="datetime-local" id="ms-when" name="when" required value="${toLocalInput(m.scheduledAt)}"></label>
    <label class="f" for="ms-where">Where<input type="text" id="ms-where" name="where" maxlength="300" value="${esc(m.location||"")}" placeholder="e.g. Oakley field after practice, by phone, or a video link (https://…)"></label>
    <p class="small muted">Paste a Google Meet, Zoom or Teams link to give everyone a "Join video call" button.</p>
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="close">Cancel</button></div>
  </form>`;
};
MODALS.meetingNotes = ds => {
  const m = S.meetings.find(x => x.id === ds.id); if(!m) return "<p>Meeting not found.</p>";
  return `<h2>Meeting notes: ${esc(m.topic)}</h2>
  <form data-form="meetingNotes" data-id="${esc(m.id)}">
    <label class="f" for="mn-notes">What did you agree?<textarea id="mn-notes" name="notes" maxlength="4000" required style="min-height:160px" placeholder="e.g. Agreed 3 shooting sessions a week at home; re-review in 6 weeks; try a new position in the next two games.">${esc(m.notes||"")}</textarea></label>
    <p class="small muted">The family sees these notes in the meeting room.</p>
    <div class="row"><button class="btn primary" type="submit">Save & mark done</button><button class="btn" type="button" data-act="close">Cancel</button></div>
  </form>`;
};

/* actions */
ACTS.setVis = async ds => {
  const p = S.players.find(x => x.id === ds.player); if(!p) return;
  if(visOf(profileFor(p.id)) === ds.v) return;
  await saveProfile(p, {visibility: ds.v === "public" ? "public" : "private"}, ds.v === "public" ? "The Recruitment Profile is public. Use Copy profile link to share it." : "The Recruitment Profile is private. Others only see the name, club and age.");
};
ACTS.previewPublic = ds => { S.previewAsOutsider = true; location.hash = "profile-" + ds.slug; };
ACTS.pmPlayer = ds => { S.pmWant = null; S.pmPlayer = ds.id; S.msgKind = "pm"; S.meetingId = null; render(); };
ACTS.openInbox = () => { S.msgKind = null; S.notifOpen = false; ACTS.go({view:"messages"}); };
ACTS.pmTab = ds => { S.pmTab = ds.id; S.meetingId = null; render(); };
ACTS.openMeeting = ds => { S.meetingId = ds.id; render(); };
ACTS.closeMeeting = () => { S.meetingId = null; render(); };
ACTS.delPm = async ds => { await save(() => S.db.doc("pmessages/" + ds.id).delete(), "Message deleted"); };
ACTS.cancelMeeting = async (ds, el) => {
  if(!el.dataset.armed){ el.dataset.armed = "1"; el.textContent = "Click again to cancel"; return; }
  await save(() => S.db.doc("meetings/" + ds.id).update({status:"cancelled", updatedAt:Date.now()}), "Meeting cancelled");
};
ACTS.messageFamily = ds => { S.view = "messages"; S.msgKind = "pm"; S.pmPlayer = ds.id; S.pmTab = "chat"; S.meetingId = null; window.scrollTo(0,0); render(); };
ACTS.discussReview = ds => {
  S.view = "messages"; S.msgKind = "pm"; S.pmPlayer = ds.player; S.pmTab = "meetings"; S.meetingId = null; window.scrollTo(0,0); render();
  openModal(MODALS.meetingNew({player:ds.player, review:ds.review}));
};

/* forms */
async function sendPm(fd, form, meetingId){
  const text = String(fd.get("text")||"").trim(); if(!text || !S.pmPlayer) return;
  const pl = S.players.find(x => x.id === S.pmPlayer);
  if(!pl || !pl.clubId){ toast("Messages open again once " + (pl ? pl.name : "your player") + " is on a team.", true); return; }
  const ta = form.querySelector("#pm-input"); if(ta) ta.value = "";
  const ok = await save(() => S.db.collection("pmessages").doc().set({clubId:pl.clubId, playerId:S.pmPlayer, meetingId: meetingId || null, authorId:S.uid, authorName:S.me.name||"", role:S.me.role, text:cleanText(text).slice(0,2000), createdAt:Date.now()}));
  const t2 = document.getElementById("pm-input"); if(t2){ if(!ok && !t2.value) t2.value = text; t2.focus(); }
}
FORMS.pm = (fd, form) => sendPm(fd, form, null);
FORMS.scoutSearch = async fd => {
  const n = k => { const v = parseFloat(fd.get(k)); return isNaN(v) ? null : v; };
  S.scout = {...(S.scout || {}), f:{q:String(fd.get("q") || "").trim(), pos:fd.get("pos") || "", grad:n("grad"), gpa:n("gpa"), div:fd.get("div") || "", league:fd.get("league") || "",
    foot:fd.get("foot") || "", loc:String(fd.get("loc") || "").trim(), uncommitted:fd.get("uncommitted") === "on", video:fd.get("video") === "on",
    amin:n("amin"), amax:n("amax"), by:n("by"), level:fd.get("level") || "", status:fd.get("status") || "", looking:fd.get("looking") || ""}};
  await runScout();
};
FORMS.interest = async (fd, form) => {
  const pid = form.dataset.player; closeModal();
  const ok = await save(() => rpc("send_interest", {pid, p_message:String(fd.get("message") || "").trim()}), SCOUT_COPY[mySection()].sent);
  if(ok){ if(S.pub && S.pub.player && S.pub.player.id === pid) S.pub.contacted = true; markScout(pid, {contacted:true}); schedule("shortlist"); schedule("interest"); render(); }
};
FORMS.slSave = async (fd, form) => {
  await save(() => S.db.doc("shortlist/" + form.dataset.id).update({status:fd.get("status"), note:String(fd.get("note") || "").trim(), updatedAt:Date.now()}), "Shortlist updated");
  schedule("shortlist");
};
FORMS.collegeStart = async fd => {
  const g = k => String(fd.get(k) || "").trim();
  const ok = await save(() => rpc("start_college", {my_name:g("name"), p_title:g("title"), p_school:g("school"), p_program:g("program"), p_division:g("division")}));
  if(ok){ toast("Thanks! We'll check your details. You can search for players once you're approved."); S.view = "scout"; await loadMe(); }
};
FORMS.collegeEdit = async fd => {
  const g = k => String(fd.get(k) || "").trim();
  const ok = await save(() => rpc("update_college", {my_name:g("name"), p_title:g("title"), p_school:g("school"), p_program:g("program"), p_division:g("division")}), "Saved");
  if(ok){ schedule("college"); loadMe(); }
};
const proArgs = fd => { const g = k => String(fd.get(k) || "").trim(); return {my_name:g("name"), p_title:g("title"), p_org:g("org"), p_org_type:g("orgType"), p_region:g("region"), p_about:g("about")}; };
FORMS.proStart = async fd => {
  const ok = await save(() => rpc("start_pro", proArgs(fd)));
  if(ok){ toast("Thanks. We'll check your details and let you in."); S.view = "scout"; await loadMe(); }
};
FORMS.proEdit = async fd => {
  const ok = await save(() => rpc("update_pro", proArgs(fd)), "Saved");
  if(ok){ schedule("pro"); loadMe(); }
};
FORMS.opp = async (fd, form) => {
  const g = k => String(fd.get(k) || "").trim();
  const start = g("start"), end = g("end"), link = g("link");
  if(end && end < start){ toast("The last day can't be before the first day.", true); return; }
  if(link && !/^https?:\/\/\S+$/i.test(link)){ toast("Use a full link that starts with https://", true); return; }
  const id = form.dataset.id || crypto.randomUUID(), editing = !!form.dataset.id;
  const row = {kind:g("kind"), gender:g("gender") || "Any", title:g("title"), startsOn:start, endsOn:end || null, timeNote:g("time"), ages:g("ages"),
    location:g("location"), cost:g("cost"), contact:g("contact"), link, details:g("details")};
  closeModal();
  const ok = await save(() => editing ? S.db.doc("opps/" + id).update(row) : S.db.collection("opps").doc(id).set({...row, createdBy:S.uid}), editing ? "Changes saved" : "Added. Families see it on their Recruiting page.");
  if(ok) schedule("opps");
};
FORMS.report = async (fd, form) => {
  const it = reportItem(form.dataset.k, form.dataset.id); if(!it) return closeModal();
  const reason = String(fd.get("reason") || "other"), block = !!fd.get("block");
  closeModal();
  const ok = await save(async () => {
    const {error} = await sb.from("content_reports").insert({reporter:S.uid, kind:form.dataset.k, item_id:form.dataset.id, reported_user:it.userId || null, reported_name:String(it.name || "").slice(0, 120),
      reason, details:String(fd.get("details") || "").trim().slice(0, 1000), excerpt:String(it.text || "").slice(0, 600), club_id:it.clubId || null, status:"open"});
    if(error) throw error;
    if(block && it.userId){ const r = await sb.from("user_blocks").upsert({blocker:S.uid, blocked:it.userId, blocked_name:String(it.name || "").slice(0, 120)}, {onConflict:"blocker,blocked"}); if(r.error) throw r.error;
      S.blocks = (S.blocks || []).concat({blocker:S.uid, blocked:it.userId, blockedName:it.name || ""}); }
  }, block ? "Thanks. We'll look at it, and you won't see their messages." : "Thanks. NextPass staff will look at it.");
  if(ok){ render(); schedule("blocks"); }
};
FORMS.deleteAccount = async (fd, form) => {
  const msg = form.querySelector("#del-msg");
  if(String(fd.get("confirm") || "").trim().toUpperCase() !== "DELETE"){ if(msg) msg.textContent = "Type DELETE to confirm."; return; }
  const btn = form.querySelector("button[type=submit]"); if(btn) btn.disabled = true;
  try { await rpc("delete_my_account", {}); }
  catch(e){ if(msg) msg.textContent = errMsg(e); if(btn) btn.disabled = false; return; }
  closeModal();
  try { await sb.auth.signOut(); } catch(_){}
  toast("Your account has been deleted.");
};
FORMS.applyOpp = async (fd, form) => {
  const pid = String(fd.get("player") || ""), note = String(fd.get("note") || "").trim();
  closeModal();
  const ok = await save(() => rpc("apply_to_opp", {p_opp:form.dataset.id, p_player:pid, p_note:note}), "Application sent. The host's answer shows up on Recruiting.");
  if(ok) schedule("apps");
};
FORMS.netSearch = async fd => {
  S.netQ = String(fd.get("q") || "").trim();
  try { S.netFound = ((await rpc("network_people", {q:S.netQ, ids:null})) || []); } catch(e){ toast(errMsg(e), true); S.netFound = []; }
  render(); const el = document.getElementById("net-q"); if(el) el.focus();
};
FORMS.netSend = async (fd, form) => {
  const body = String(fd.get("body") || "").trim(), to = form.dataset.id; if(!body || !to) return;
  const btn = form.querySelector("button[type=submit]"); if(btn) btn.disabled = true;
  const ok = await save(async () => { const {data, error} = await sb.from("network_messages").insert({sender:S.uid, recipient:to, body:cleanText(body)}).select().maybeSingle(); if(error) throw error;
    if(data) S.net = (S.net || []).concat(camel(data)); }, null);
  if(btn) btn.disabled = false;
  if(ok){ render(); const list = document.querySelector(".net-msgs"); if(list) list.scrollTop = list.scrollHeight; const t = document.getElementById("net-body"); if(t){ t.value = ""; t.focus({preventScroll:true}); } schedule("net"); }
};
FORMS.myDetails = async (fd, form) => {
  const names = form.dataset.names === "1";
  const first = String(fd.get("first") || "").trim(), last = String(fd.get("last") || "").trim();
  const phone = String(fd.get("phone") || "").trim(), email = String(fd.get("email") || "").trim().toLowerCase();
  if(names && !first){ toast("Add your first name.", true); return; }
  if(phone && !/^[0-9+()\-. ]{7,25}$/.test(phone)){ toast("Check the phone number: digits, spaces, + ( ) - only.", true); return; }
  const emailChange = email && email !== String(S.email || "").toLowerCase();
  if(emailChange && S.me.role === "college" && !/\.edu$/.test(email)){ toast("College coach accounts need a school email ending in .edu.", true); return; }
  const btn = form.querySelector("button[type=submit]"); if(btn) btn.disabled = true;
  try {
    const name = names ? (first + " " + last).trim().slice(0, 60) : null;
    if(names && name !== S.me.name){ const {error} = await sb.from("members").update({name}).eq("id", S.uid); if(error) throw dbErr(error); S.me.name = name; schedule("members"); }
    const data = {phone}; if(names){ data.first_name = first; data.last_name = last; }
    const r1 = await sb.auth.updateUser({data}); if(r1.error) throw r1.error;
    S.meta = {...(S.meta || {}), ...data};
    if(emailChange){
      const r2 = await sb.auth.updateUser({email}, {emailRedirectTo: APP_URL});
      if(r2.error) throw r2.error;
      S.pendingEmail = email;
      toast(`Saved. We emailed a confirmation link to ${email}. Your email changes once you open it.`);
    } else toast("Details saved");
  } catch(e){
    console.error(e);
    const m = String((e && e.message) || "");
    toast(/already.*(registered|exists)|in use/i.test(m) ? "That email already has a NextPass account." : /rate|seconds/i.test(m) ? "Please wait a minute before trying again." : /invalid/i.test(m) && emailChange ? "That email address doesn't look right." : "Couldn't save your details. Try again.", true);
  }
  render();
};
FORMS.editMine = async (fd, form) => {
  const p = S.players.find(x => x.id === form.dataset.id); if(!p) return;
  const name = (String(fd.get("first") || "").trim() + " " + String(fd.get("last") || "").trim()).trim().slice(0, 60);
  if(!name){ toast("Add the player's first name.", true); return; }
  closeModal();
  let ok = true;
  if(name !== p.name || (fd.get("dob") || null) !== (p.birthDate || null)) ok = await save(() => rpc("edit_player", {pid:p.id, p_name:name, p_birth_date: fd.get("dob") || null}));
  const pr = profileFor(p.id) || {}, cur = pr.positions || [], main = fd.get("main") || "", foot = fd.get("foot") || "";
  if(ok && (main !== (cur[0] || "") || foot !== (pr.foot || ""))){
    const positions = main ? [main].concat(cur.filter(x => x !== main)) : cur.slice(1);
    ok = await saveProfile(p, {positions, foot});
  }
  if(ok){ toast("Saved"); schedule("players"); }
};
FORMS.findClub = async fd => {
  if(!S.find) return;
  S.find.q = String(fd.get("q") || "").trim(); S.find.pick = null;
  if(S.find.q.length < 2){ S.find.results = []; S.find.short = true; openModal(findTeamModal()); return; }
  S.find.short = false;
  try { S.find.results = (await rpc("find_clubs", {q:S.find.q})) || []; }
  catch(e){ toast(e.userMessage || "Search didn't work. Try again.", true); return; }
  openModal(findTeamModal()); const q = document.getElementById("fc-q"); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
};
FORMS.requestTeam = async fd => {
  const f = S.find; if(!f || !f.pick) return;
  closeModal();
  if(fd.get("pid") && (f.choose || []).includes(fd.get("pid"))) f.pid = fd.get("pid");
  const ok = await save(() => rpc("request_team", {pid:f.pid, tid:f.pick.teamId, p_note:String(fd.get("note") || "").trim()}), "Request sent to " + f.pick.clubName);
  if(ok){ S.find = null; S.view = "home"; S.childId = f.pid; refreshAll(); }
};
FORMS.approveReq = async (fd, form) => {
  let name;
  const ok = await save(async () => { name = await rpc("decide_request", {rid:form.dataset.id, approve:true, tid:fd.get("teamId") || null}); });
  if(ok){ toast((name || "Player") + " is on your roster"); refreshAll(); }
};
FORMS.pmMeeting = (fd, form) => sendPm(fd, form, S.meetingId);
FORMS.meetingNew = async (fd, form) => {
  const pid = form.dataset.player, when = fd.get("when"), where = String(fd.get("where")||"").trim();
  const id = crypto.randomUUID();
  const row = {clubId:(S.players.find(x => x.id === pid) || {}).clubId || S.me.clubId, playerId:pid, topic:String(fd.get("topic")||"Meeting"), reviewId: fd.get("reviewId") || null,
    details:String(fd.get("details")||"").trim(), preferredTimes:String(fd.get("times")||"").trim(),
    status: when ? "scheduled" : "requested", scheduledAt: when ? new Date(when).getTime() : null, location: where,
    createdBy:S.uid, createdByName:S.me.name||"", createdAt:Date.now(), updatedAt:Date.now()};
  closeModal();
  const ok = await save(() => S.db.collection("meetings").doc(id).set(row), isStaff() ? "Meeting created" : "Meeting requested. Your coach will see it in the meeting room.");
  if(ok){ await loadKey("meetings"); S.view = "messages"; S.msgKind = "pm"; S.pmPlayer = pid; S.pmTab = "meetings"; S.meetingId = id; render(); }
};
FORMS.meetingSchedule = async (fd, form) => {
  const when = fd.get("when"); closeModal();
  await save(() => S.db.doc("meetings/" + form.dataset.id).update({status:"scheduled", scheduledAt:new Date(when).getTime(), location:String(fd.get("where")||"").trim(), updatedAt:Date.now()}), "Meeting scheduled. The family gets a notification.");
};
FORMS.meetingNotes = async (fd, form) => {
  closeModal();
  await save(() => S.db.doc("meetings/" + form.dataset.id).update({status:"done", notes:String(fd.get("notes")||"").trim(), updatedAt:Date.now()}), "Notes saved");
};


/* ---------- drill library organised by skill (dropdowns) ---------- */
const SKILL_GROUPS = (() => {
  const groups = [];
  for(const sk of FIELD_SKILLS){ let g = groups.find(x => x.name === sk.group && !x.gk); if(!g){ g = {name:sk.group, gk:false, skills:[]}; groups.push(g); } g.skills.push(sk); }
  groups.push({name:"Goalkeepers", gk:true, skills:GK_SKILLS});
  return groups;
})();
if(!S.openSkills) S.openSkills = new Set();
function drillMatches(d, q){
  if(!q) return true;
  const hay = (d.title + " " + d.category + " " + (d.equipment||"") + " " + (d.goal||"") + " " + (d.tags||[]).join(" ") + " " + (d.skills||[]).map(k => SKILL_LABEL[k] || "").join(" ")).toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}
const LEVELS = ["Beginner","Intermediate","Advanced"];
const LEVEL_NOTE = {Beginner:"Core technique: clean touches, simple passing and striking. A good start for ages 10 and up, and a warm-up for everyone.",
  Intermediate:"Combines skills and adds speed: receiving on the half-turn, turns, finishing and footwork.", Advanced:"Game-speed technique and decisions: switching play, long passing, finishing first time and position-specific work."};
/* every drill sits in exactly one level; older club drills marked "All levels" count as Beginner */
const levelOf = d => LEVELS.includes(d.level) ? d.level : "Beginner";
function drillLibraryHtml(list, opts = {}){
  const q = (S.drillSearch || "").trim();
  const lvl = LEVELS.includes(S.drillLevel) ? S.drillLevel : "Beginner";
  const matching = list.filter(d => drillMatches(d, q));
  const count = l => matching.filter(d => levelOf(d) === l).length;
  const shown = matching.filter(d => levelOf(d) === lvl);
  const tabs = `<div class="subtabs level-tabs" role="tablist" aria-label="Drill level">${LEVELS.map(l => `<button role="tab" data-act="drillLevel" data-id="${l}" aria-selected="${l===lvl}"><span class="lvl-dot lvl-${l.toLowerCase()}" aria-hidden="true"></span>${l} <span class="small muted">${count(l)}</span></button>`).join("")}</div>
    <p class="small muted lvl-note">${esc(LEVEL_NOTE[lvl])}</p>`;
  if(opts.tabsOnly) return tabs;
  const section = (key, label, drills, sub) => {
    const n = drills.length; if(!n) return "";
    const free = drills.filter(d => d.free && stepsLocked()).length;
    const open = q ? true : S.openSkills.has(key);
    return `<details class="skill-dd" data-skill="${esc(key)}" ${open ? "open" : ""}>
      <summary><span class="sk-name">${esc(label)}</span>${sub ? `<span class="small muted">${esc(sub)}</span>` : ""}<span class="sk-count">${n} drill${n===1?"":"s"}${free ? ` · ${free} free` : ""}</span><span class="chev" aria-hidden="true"></span></summary>
      <div class="dgrid">${drills.slice().sort((a,b) => (b.free?1:0) - (a.free?1:0) || a.title.localeCompare(b.title)).map(d => drillCard(d, {assignable:opts.assignable})).join("")}</div>
    </details>`;
  };
  const custom = shown.filter(d => d.custom);
  let html = custom.length ? `<div class="skill-group"><h3 class="sg-title">Your club's drills</h3>${section("club", "Club drills", custom, "Added by your coaches")}</div>` : "";
  for(const g of SKILL_GROUPS){
    const parts = g.skills.map(sk => section(sk.k, sk.k === "shooting" ? "Finishing" : sk.label, shown.filter(d => !d.custom && (!!d.gk === g.gk) && (d.skills||[]).includes(sk.k)))).join("");
    if(parts) html += `<div class="skill-group"><h3 class="sg-title">${g.gk ? "🧤 Goalkeepers" : esc(g.name)}${g.gk ? "" : ` <span class="small muted">· field players</span>`}</h3>${parts}</div>`;
  }
  const total = shown.length;
  return `${opts.noTabs ? "" : tabs}<div class="lib-tools row between">
      <label class="f small search-f" for="drill-search">Find a drill<input type="search" id="drill-search" data-input="drillSearch" value="${esc(S.drillSearch || "")}" placeholder="Search by name, skill or equipment, e.g. wall, shooting, cones"></label>
      <div class="row" style="gap:6px"><button type="button" class="btn sm" data-act="skillsAll" data-open="1">Open all</button><button type="button" class="btn sm" data-act="skillsAll" data-open="0">Close all</button></div>
    </div>
    <p class="small muted lib-note">${q ? `${total} ${lvl.toLowerCase()} drill${total===1?"":"s"} match “${esc(q)}”.${matching.length > total ? ` ${matching.length - total} more in the other levels.` : ""}` : `Pick a skill to see the ${lvl.toLowerCase()} drills that train it. Some drills train more than one skill, so they appear under each.`}</p>
    ${html || (q ? `<p class="muted">No ${lvl.toLowerCase()} drills match “${esc(q)}”.${matching.length ? " Try the other levels." : " Try another word."}</p>` : `<p class="muted">No ${lvl.toLowerCase()} drills yet.</p>`)}`;
}
ACTS.drillLevel = ds => { S.drillLevel = ds.id; render(); };
ACTS.skillsAll = ds => {
  const keys = ["club"].concat(FIELD_SKILLS.map(s => s.k), GK_SKILLS.map(s => s.k));
  S.openSkills = ds.open === "1" ? new Set(keys) : new Set();
  render();
};
/* opening a skill section closes the one that was open before (not while searching, and "Open all" still opens every one) */
document.addEventListener("click", ev => {
  const sm = ev.target.closest && ev.target.closest("details.skill-dd > summary"); if(!sm || (S.drillSearch||"").trim()) return;
  const d = sm.parentElement; if(d.open) return;
  const top = sm.getBoundingClientRect().top;
  document.querySelectorAll("details.skill-dd[open]").forEach(o => { if(o !== d){ o.open = false; S.openSkills.delete(o.dataset.skill); } });
  /* keep the section that is opening where the click was, even if a section above it just closed */
  requestAnimationFrame(() => { const shift = sm.getBoundingClientRect().top - top; if(Math.abs(shift) > 1) window.scrollBy(0, shift); });
}, true);
document.addEventListener("toggle", ev => {
  const d = ev.target;
  if(d.classList && d.classList.contains("sess-others")){ S.sessOthers = d.open; return; }   /* Team Drills: Other skills stays as the coach left it */
  if(!d.classList || !d.classList.contains("skill-dd") || (S.drillSearch||"").trim()) return;
  if(d.open) S.openSkills.add(d.dataset.skill); else S.openSkills.delete(d.dataset.skill);
}, true);
document.addEventListener("input", ev => {
  if(!ev.target.dataset || ev.target.dataset.input !== "oppSearch") return;
  S.oppQ = ev.target.value;
  clearTimeout(S.oppQT); S.oppQT = setTimeout(() => { if(S.view !== "opps") return; const cur = document.getElementById("opp-q"), pos = cur ? cur.selectionStart : null, had = cur && document.activeElement === cur;
    render(); const el = document.getElementById("opp-q"); if(el && had){ el.focus(); try{ el.setSelectionRange(pos, pos); }catch(_){} } }, 150);
});
document.addEventListener("keydown", ev => {   /* Escape closes the Filter by panel */
  if(ev.key !== "Escape" || !S.oppFiltOpen || !ev.target.closest || !ev.target.closest(".opp-filt, .opp-filt-btn")) return;
  ev.preventDefault(); ACTS.oppFiltToggle();
});
document.addEventListener("input", ev => {
  if(!ev.target.dataset || ev.target.dataset.input !== "drillSearch") return;
  S.drillSearch = ev.target.value;
  const pos = ev.target.selectionStart;
  render();
  const el = document.getElementById("drill-search"); if(el){ el.focus(); try{ el.setSelectionRange(pos, pos); }catch(_){} }
});

/* ---------- team training sessions ---------- */
const TD_SKILLS = FIELD_SKILLS.filter(s => !MINDSET_ONLY.includes(s.k));
const SESS_LENGTHS = [45, 60, 75, 90, 105, 120];
const ageOfTeam = t => { const m = String((t && t.ageGroup) || (t && t.name) || "").match(/U-?\s?(\d{1,2})\b/i) || String((t && t.ageGroup) || "").match(/(\d{1,2})/); return m ? Number(m[1]) : null; };
const tdAgeOk = (dr, age) => age == null || (dr.minAge || 0) <= age;
/* the level that usually suits a team's age group */
const levelForAge = age => age == null ? null : age <= 10 ? "Beginner" : age <= 13 ? "Intermediate" : "Advanced";
function levelFit(dr, age){
  const want = levelForAge(age); if(!want) return 0;
  const diff = TD_LEVELS.indexOf(dr.level) - TD_LEVELS.indexOf(want);
  return diff === 0 ? 1.5 : diff === 1 ? -1 : diff >= 2 ? -3 : diff === -1 ? 0 : -1;
}
const lvlPill = dr => `<span class="pill plain lvl-pill"><span class="lvl-dot lvl-${String(dr.level).toLowerCase()}" aria-hidden="true"></span>${esc(dr.level)}</span>`;
const blockDrill = b => b && !b.custom ? teamDrillById(b.drillId) : null;
const blockTitle = b => b.custom ? (b.title || "Your activity") : (blockDrill(b) || {}).title || "Drill no longer in the library";
const blockPhase = b => b.custom ? "Your activity" : (blockDrill(b) || {}).phase || "";
const sessTotal = blocks => (blocks || []).reduce((n, b) => n + (Number(b.minutes) || 0), 0);
const draftKey = () => "np-session-draft-" + (S.uid || "");

function sessTeamId(){
  const ts = myTeams();
  if(S.sessTeam === "all" || ts.some(t => t.id === S.sessTeam)) return S.sessTeam;
  return ts.length ? ts[0].id : "all";
}
/* team picture from each player's latest review: lowest team averages, players at Getting started or Developing, and the coach's "Work on" tags */
function teamFocus(teamId){
  const players = S.players.filter(p => teamId === "all" || p.teamId === teamId);
  const vals = {}, low = {}, tagged = {};
  let reviewed = 0, keepers = 0;
  for(const p of players){
    const rs = reviewsFor(p.id), last = rs[rs.length - 1]; if(!last || !last.ratings) continue;
    reviewed++; const form = reviewForm(last); if(form === "gk") keepers++;
    for(const sk of skillsFor(form)){
      const v = validRating(last.ratings[sk.k]); if(v == null) continue;
      (vals[sk.k] = vals[sk.k] || []).push(v);
      if(v <= 2) (low[sk.k] = low[sk.k] || []).push(p);
    }
    for(const t of (last.improve || [])) for(const k of (TAG_SKILLS[t] || [])) (tagged[k] = tagged[k] || new Set()).add(p.id);
  }
  const skills = Object.keys(vals).filter(k => !MINDSET_ONLY.includes(k)).map(k => {
    const v = vals[k], avg = v.reduce((a, b) => a + b, 0) / v.length, gk = k.startsWith("gk_");
    const pool = Math.max(1, gk ? keepers : reviewed - keepers);
    const tags = tagged[k] ? tagged[k].size : 0, lows = low[k] || [];
    const need = Math.max(0, 4 - avg) * 2 + (tags / pool) * 2 + (lows.length / v.length) * 2;
    return {k, label:SKILL_LABEL[k] || k, avg, n:v.length, gk, need, low:lows, tags};
  }).sort((a, b) => b.need - a.need || a.avg - b.avg);
  return {players, reviewed, keepers, skills, field:skills.filter(s => !s.gk), gk:skills.filter(s => s.gk), need:Object.fromEntries(skills.map(s => [s.k, s.need]))};
}
const defaultFocus = F => F.field.filter(s => s.need > 0.5).slice(0, 3).map(s => s.k);

function newDraft(teamId){
  const F = teamFocus(teamId);
  return {id:null, title:"", teamId, date:"", time:"", location:"", onCal:true, minutes:75, focus:defaultFocus(F), blocks:[], notes:"", focusTouched:false};
}
function draft(){
  const tid = sessTeamId();
  if(!S.draft){
    try { const j = JSON.parse(localStorage.getItem(draftKey()) || "null"); if(j && Array.isArray(j.blocks)) S.draft = j; } catch(_){}
    if(!S.draft) S.draft = newDraft(tid);
  }
  return S.draft;
}
function keepDraft(){ try { localStorage.setItem(draftKey(), JSON.stringify(S.draft)); } catch(_){} }

function scoreTeamDrill(dr, F, focus, age){
  const hits = (dr.skills || []).filter(k => focus.includes(k));
  const base = (dr.skills || []).reduce((s, k) => s + (F.need[k] || 0), 0) / Math.sqrt((dr.skills || []).length || 1) + hits.length * 3;
  return {score: base > 0 ? base + levelFit(dr, age) : 0, hits};
}
function whyDrill(dr, F, focus){
  const fs = Object.fromEntries(F.skills.map(s => [s.k, s]));
  const ks = (dr.skills || []).filter(k => focus.includes(k) || (fs[k] && fs[k].need > 1)).sort((a, b) => (focus.includes(b) - focus.includes(a)) || ((fs[b] || {}).need || 0) - ((fs[a] || {}).need || 0)).slice(0, 2);
  return ks.map(k => fs[k] ? `${SKILL_LABEL[k]} (team average: ${levelWord(fs[k].avg)})` : `${SKILL_LABEL[k]} (your focus)`);
}
function recommendTeamDrills(F, focus, age, n = 5){
  const used = new Set((S.draft ? S.draft.blocks : []).map(b => b.drillId));
  return TEAM_DRILLS.filter(d => tdAgeOk(d, age) && d.id !== "t-cooldown" && !used.has(d.id))
    .map(d => ({d, ...scoreTeamDrill(d, F, focus, age)})).filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score).slice(0, n);
}
/* a full session: warm-up, a technical or possession practice, an opposed practice, a game, and a cool-down for longer sessions */
function autoBuild(minutes, F, focus, age, extra = () => 0){
  const ok = TEAM_DRILLS.filter(d => tdAgeOk(d, age) && d.id !== "t-cooldown");
  const sc = d => scoreTeamDrill(d, F, focus, age).score + (focus.length || F.skills.length ? 0 : levelFit(d, age)) + extra(d);
  const pick = (phases, not) => ok.filter(d => phases.includes(d.phase) && !not.includes(d.id)).sort((a, b) => sc(b) - sc(a) || a.minutes - b.minutes)[0];
  const warm = pick(["Warm-up"], []);
  const m1 = pick(["Technical", "Possession"], [warm && warm.id]);
  const m2 = pick(["Possession", "Finishing", "Defending", "Transition"], [warm && warm.id, m1 && m1.id]);
  const game = pick(["Game"], []);
  const cool = minutes >= 75 ? teamDrillById("t-cooldown") : null;
  const r5 = x => Math.max(5, Math.round(x / 5) * 5);
  const wMin = minutes >= 75 ? 15 : 10, cMin = cool ? 5 : 0, rem = Math.max(15, minutes - wMin - cMin);
  const a = r5(rem * 0.3), b = r5(rem * 0.33), c = Math.max(5, rem - a - b);
  return [[warm, wMin], [m1, a], [m2, b], [game, c], [cool, cMin]].filter(([d, m]) => d && m > 0).map(([d, m]) => ({drillId:d.id, minutes:m, notes:""}));
}

function tipsHtml(dr){ return (dr.tips || []).map(t => `<span class="tips-b" title="Ajax TIPS: ${TIPS_LABEL[t]}">${TIPS_LABEL[t]}</span>`).join(""); }
function teamDrillDetails(dr, open){
  const m = METHODS[dr.method] || {};
  return `<details class="drill-how" ${open ? "open" : ""}><summary>How it works</summary>
    <p class="dh-row"><b>Set up</b>${esc(dr.setup)}</p>
    <p class="dh-row"><b>Equipment</b>${esc(dr.equipment)}</p>
    <div class="dh-row"><b>How to run it</b><ol>${dr.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol></div>
    <div class="dh-points"><b>Coaching points</b><ul>${dr.points.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>
    <p class="dh-row"><b>Make it harder</b>${esc(dr.progress)}</p>
    <p class="dh-row"><b>Make it easier</b>${esc(dr.regress)}</p>
    ${dr.note ? `<p class="dh-row note-safe"><b>Safety</b>${esc(dr.note)}</p>` : ""}
    ${m.name ? `<p class="dh-row method"><b>Where this comes from: ${esc(m.name)}</b>${esc(m.from)}</p>` : ""}
  </details>`;
}
function teamDrillCard(dr, opts = {}){
  const d0 = S.draft, inPlan = d0 && d0.blocks.some(b => b.drillId === dr.id);
  return `<article class="drill tdrill">
    <div class="row between top-al"><h3>${esc(dr.title)}</h3><span class="row td-pills">${lvlPill(dr)}<span class="pill plain">${esc(dr.phase)}</span></span></div>
    <div class="tdiag-w">${diagramSvg(dr)}</div>
    <div class="dmeta"><span>${esc(dr.minutes)} min</span><span>· ${esc(playersText(dr))}</span><span>· ${esc(dr.area)}</span><span>· Ages ${esc(dr.minAge)}+</span></div>
    <p class="dgoal">${esc(dr.summary)}</p>
    <div class="trains small"><span class="muted">Works on:</span> ${(dr.skills || []).map(k => esc(SKILL_LABEL[k] || k)).join(" · ")}</div>
    <div class="tips-row small"><span class="muted">TIPS:</span> ${tipsHtml(dr)}</div>
    ${opts.why && opts.why.length ? `<p class="small rec-why"><b>Why for this team:</b> works on ${esc(opts.why.join("; "))}</p>` : ""}
    ${teamDrillDetails(dr)}
    <div class="row"><button class="btn sm ${inPlan ? "" : "primary"}" data-act="sessAdd" data-id="${esc(dr.id)}" aria-label="Add ${esc(dr.title)} to your session">${inPlan ? "Add again" : "Add to session"}</button>${inPlan ? `<span class="small good-t">✓ In your session</span>` : ""}</div>
  </article>`;
}

function sessionsView(){
  const tab = ["plan", "library", "saved"].includes(S.sessTab) ? S.sessTab : "plan";
  const n = (S.sessions || []).length;
  const head = `<div class="stack" style="gap:4px"><h1>Team Drills</h1>
    <p class="muted small">Plan team practices from the team drill library. Recommendations come from your players' latest reviews.</p></div>
    <div class="subtabs" role="tablist" aria-label="Session sections">
      <button role="tab" data-act="sessTab" data-id="plan" aria-selected="${tab === "plan"}">Plan a session</button>
      <button role="tab" data-act="sessTab" data-id="library" aria-selected="${tab === "library"}">Team drill library</button>
      <button role="tab" data-act="sessTab" data-id="saved" aria-selected="${tab === "saved"}">Saved sessions${n ? ` (${n})` : ""}</button>
    </div>
    ${S.sessionsMissing ? `<div class="banner" role="status"><b>One step left:</b> run database update 018 (or <code>supabase/all_updates.sql</code>) in Supabase so sessions can be saved. You can still plan and print.</div>` : ""}`;
  if(tab === "library") return head + teamLibraryHtml();
  if(tab === "saved") return head + savedSessionsHtml();
  return head + sessionPlanHtml();
}

function sessionPlanHtml(){
  const d = draft(), teams = myTeams(), tid = sessTeamId();
  if(d.teamId !== tid && !d.blocks.length && !d.id){ S.draft = newDraft(tid); return sessionPlanHtml(); }
  const team = teams.find(t => t.id === d.teamId), age = ageOfTeam(team);
  const F = teamFocus(d.teamId || "all");
  const focus = d.focus || [];
  const chip = s => `<button type="button" class="fchip" data-act="sessFocus" data-id="${esc(s.k)}" aria-pressed="${focus.includes(s.k)}">${esc(s.label)}${s.n ? `<span class="fc-avg">${levelWord(s.avg)}</span>` : ""}</button>`;
  const ranked = F.field.slice(0, 6);
  const others = TD_SKILLS.filter(s => !ranked.some(r => r.k === s.k)).map(s => ({k:s.k, label:s.label, n:0}));
  const watch = F.field.filter(s => focus.includes(s.k) && s.low.length);
  const focusCard = `<section class="card stack" aria-labelledby="tf-h">
    <div class="row between"><h2 id="tf-h">Team focus</h2>
      <label class="f small inline-f" for="sess-team">Team<select id="sess-team" data-sd="teamId">
        ${teams.map(t => `<option value="${esc(t.id)}" ${t.id === d.teamId ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
        <option value="all" ${d.teamId === "all" ? "selected" : ""}>All players in the club</option></select></label></div>
    ${F.reviewed ? `<p class="small muted">From the latest reviews of ${F.reviewed} of ${F.players.length} player${F.players.length === 1 ? "" : "s"}. Lowest team averages first; the word is the team's average level. Pick up to 4 to focus on.</p>
      <div class="fchips" role="group" aria-label="Focus skills, lowest team average first">${ranked.map(chip).join("")}</div>
      <details class="small sess-others"${S.sessOthers || others.some(s => focus.includes(s.k)) ? " open" : ""}><summary>Other skills</summary><div class="fchips" style="margin-top:8px">${others.map(chip).join("")}</div></details>
      ${F.gk.length ? `<p class="small"><b>Keepers:</b> ${F.gk.slice(0, 2).map(s => `${esc(s.label)}: ${levelWord(s.avg)}`).join(" · ")}</p>` : ""}
      ${watch.length ? `<div class="small watch"><b>Players to watch</b>${watch.map(s => `<p>${esc(s.label)}: ${s.low.map(p => esc(p.name)).join(", ")} (Getting started or Developing)</p>`).join("")}</div>` : ""}`
    : `<p class="small">${F.players.length ? "No reviews yet for this team." : "No players on this team yet."} Review players under My Teams and recommendations will follow. For now, pick what you want to work on:</p>
      <div class="fchips" role="group" aria-label="Focus skills">${TD_SKILLS.map(s => chip({k:s.k, label:s.label, n:0})).join("")}</div>`}
    <div class="row"><button class="btn primary" data-act="${d.blocks.length ? "sessAutoReplace" : "sessAuto"}">Build a ${esc(d.minutes || 75)}-minute session for me</button></div>
  </section>`;
  const recs = recommendTeamDrills(F, focus, age, 4);
  const recCard = `<section class="card stack" aria-labelledby="tr-h"><h2 id="tr-h">Recommended for ${esc(team ? team.name : "your players")}</h2>
    ${age != null ? `<p class="small muted">Suitable for ${esc(team.ageGroup || "U" + age)}. ${focus.length ? "Matched to your focus: " + focus.map(k => esc(SKILL_LABEL[k])).join(", ") + "." : ""}</p>` : ""}
    ${recs.length ? `<ul class="rec-list">${recs.map(x => `<li><div class="stack" style="gap:2px"><b>${esc(x.d.title)}</b><span class="small muted">${esc(x.d.level)} · ${esc(x.d.phase)} · ${esc(x.d.minutes)} min · ${esc(playersText(x.d))}</span>
      ${whyDrill(x.d, F, focus).length ? `<span class="small">Works on ${esc(whyDrill(x.d, F, focus).join("; "))}</span>` : ""}</div>
      <div class="row nowrap"><button class="btn sm" data-act="modal" data-m="tdrill" data-id="${esc(x.d.id)}" aria-label="Details for ${esc(x.d.title)}">Details</button><button class="btn sm primary" data-act="sessAdd" data-id="${esc(x.d.id)}" aria-label="Add ${esc(x.d.title)} to your session">Add</button></div></li>`).join("")}</ul>`
      : `<p class="small muted">Pick a focus above to see recommendations.</p>`}
    <button class="btn ghost sm" data-act="sessTab" data-id="library">Browse all ${TEAM_DRILLS.length} team drills</button>
  </section>`;
  const fromTac = d.fromTac ? `<section class="card stack sess-from-tac" aria-labelledby="sft-h" role="status">
    <div class="row between"><h2 id="sft-h" class="h3">Recommended for your tactic: ${esc(d.fromTac.name)}</h2><button type="button" class="btn ghost sm" data-act="sessFromTacHide">Hide</button></div>
    <p class="small muted">Built from the formation, the opposition, the runs and passes on your board, the squad level and your players' latest reviews. Change any drill below before you save it.</p>
    <ul class="ticks small">${(d.fromTac.why || []).map(x => `<li>${esc(x)}</li>`).join("")}${(d.fromTac.need || []).length ? `<li>From your players' reviews: ${esc(d.fromTac.need.join(", "))}.</li>` : ""}</ul>
  </section>` : "";
  return fromTac + `<div class="grid2 sess-grid"><div class="stack">${focusCard}${recCard}</div>${builderHtml(d)}</div>`;
}

function builderHtml(d){
  const total = sessTotal(d.blocks), plan = Number(d.minutes) || 0;
  const lens = SESS_LENGTHS.includes(plan) ? SESS_LENGTHS : SESS_LENGTHS.concat(plan).sort((a, b) => a - b);
  const blk = (b, i) => { const dr = blockDrill(b), last = i === d.blocks.length - 1, t = blockTitle(b);
    return `<li class="blk">
      <div class="blk-h"><span class="blk-n num" aria-hidden="true">${i + 1}</span><div class="stack" style="gap:2px;min-width:0"><b>${esc(t)}</b>
        <span class="small muted">${esc(blockPhase(b))}${dr ? ` · ${esc(dr.level)} · ${esc(playersText(dr))} · ${esc(dr.area)}` : ""}</span></div></div>
      <div class="blk-f">
        <label class="f small min-f" for="blk-m-${i}">Minutes<input type="number" id="blk-m-${i}" min="1" max="120" inputmode="numeric" data-blk="${i}" data-k="minutes" value="${esc(b.minutes)}"></label>
        <label class="f small grow" for="blk-n-${i}">Notes for this block<input type="text" id="blk-n-${i}" maxlength="300" data-blk="${i}" data-k="notes" value="${esc(b.notes || "")}" placeholder="e.g. Focus on body shape"></label>
      </div>
      <div class="row blk-a">
        <button class="btn ghost sm" data-act="sessMove" data-i="${i}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Move ${esc(t)} up">↑ Up</button>
        <button class="btn ghost sm" data-act="sessMove" data-i="${i}" data-dir="1" ${last ? "disabled" : ""} aria-label="Move ${esc(t)} down">↓ Down</button>
        ${dr ? `<button class="btn ghost sm" data-act="modal" data-m="tdrill" data-id="${esc(dr.id)}" aria-label="Details for ${esc(t)}">Details</button>` : ""}
        <button class="btn ghost sm" data-act="sessRemove" data-i="${i}" aria-label="Remove ${esc(t)}">Remove</button>
      </div></li>`; };
  return `<section class="card stack sess-builder" aria-labelledby="sb-h">
    <div class="row between"><h2 id="sb-h">${d.id ? "Edit session" : "Session plan"}</h2><span class="row" style="gap:6px"><span class="pill plain sess-tot-pill" id="sess-total-pill">${total} min planned</span>${d.id ? `<span class="pill good">Saved</span>` : ""}</span></div>
    <label class="f" for="sd-title">Title<input type="text" id="sd-title" maxlength="100" data-sd="title" value="${esc(d.title)}" placeholder="e.g. Tuesday: playing through pressure"></label>
    <div class="row wrap-f">
      <label class="f" for="sd-date">Date<input type="date" id="sd-date" data-sd="date" value="${esc(d.date || "")}"></label>
      ${S.calReady ? `<label class="f" for="sd-time">Start time<input type="time" id="sd-time" data-sd="time" value="${esc(d.time || "")}"></label>` : ""}
      <label class="f" for="sd-min">Planned length<select id="sd-min" data-sd="minutes">${lens.map(m => `<option value="${m}" ${m === plan ? "selected" : ""}>${m} minutes</option>`).join("")}</select></label>
    </div>
    ${S.calReady ? `<label class="f" for="sd-loc">Place<input type="text" id="sd-loc" maxlength="120" data-sd="location" value="${esc(d.location || "")}" placeholder="e.g. Field 2, Oakley"></label>
    <label class="check-row small" for="sd-cal"><input type="checkbox" id="sd-cal" data-sd="onCal" ${d.onCal !== false ? "checked" : ""}> Show on the team calendar. Families see the date, time, place and drill plan. Your session notes stay private to coaches.</label>` : ""}
    <p class="sess-total small" id="sess-total" aria-live="polite">${totalText(total, plan)}</p>
    ${d.blocks.length ? `<ol class="blocks">${d.blocks.map(blk).join("")}</ol>
      <p class="sess-sum" id="sess-total-2" aria-hidden="true">${sumText(total, plan)}</p>`
      : `<div class="empty small"><p><b>No drills yet.</b> Use “Build a session for me”, add a recommended drill, or browse the team drill library.</p></div>`}
    <details class="add-own"><summary>Add your own activity</summary>
      <form data-form="sessCustom" class="row wrap-f" style="margin-top:8px">
        <label class="f grow" for="own-t">Activity<input type="text" id="own-t" name="title" required maxlength="80" placeholder="e.g. Set pieces: corners"></label>
        <label class="f min-f" for="own-m">Minutes<input type="number" id="own-m" name="minutes" min="1" max="120" value="10" required></label>
        <button class="btn" type="submit">Add</button>
      </form></details>
    <label class="f" for="sd-notes">Notes for the session<textarea id="sd-notes" rows="3" maxlength="4000" data-sd="notes" placeholder="Equipment to bring, who's missing, reminders">${esc(d.notes || "")}</textarea></label>
    <div class="row">
      <button class="btn primary" data-act="sessSave">${d.id ? "Save changes" : "Save session"}</button>
      <button class="btn" data-act="sessPrint" ${d.blocks.length ? "" : "disabled"}>Print or save as PDF</button>
      <button class="btn ghost" data-act="${d.blocks.length || d.id ? "sessNewConfirm" : "sessNew"}">Start a new plan</button>
    </div>
  </section>`;
}
function totalText(total, plan){
  const diff = plan - total;
  return `<b class="num">${total}</b> of ${plan} minutes planned` + (total && diff > 0 ? ` · ${diff} left` : total && diff < 0 ? ` · <span class="over">${-diff} over</span>` : "");
}
const sumText = (total, plan) => `Total: <b class="num">${total} minutes</b> planned${plan ? ` of a ${plan}-minute session` : ""}`;
function updSessTotal(){
  if(!S.draft) return; const t = sessTotal(S.draft.blocks), p = Number(S.draft.minutes) || 0;
  const el = document.getElementById("sess-total"); if(el) el.innerHTML = totalText(t, p);
  const pill = document.getElementById("sess-total-pill"); if(pill) pill.textContent = `${t} min planned`;
  const sum = document.getElementById("sess-total-2"); if(sum) sum.innerHTML = sumText(t, p);
}

function teamLibraryHtml(){
  const d = draft(), team = myTeams().find(t => t.id === d.teamId), age = S.tdAllAges ? null : ageOfTeam(team);
  const q = (S.tdSearch || "").trim().toLowerCase(), ph = S.tdPhase || "All", sk = S.tdSkill || "";
  const lvl = TD_LEVELS.includes(S.tdLevel) ? S.tdLevel : (levelForAge(ageOfTeam(team)) || "Beginner");
  const matching = TEAM_DRILLS.filter(dr => (ph === "All" || dr.phase === ph) && (!sk || dr.skills.includes(sk)) && tdAgeOk(dr, age)
    && (!q || [dr.title, dr.summary, dr.phase, dr.level, (METHODS[dr.method] || {}).name, ...dr.skills.map(k => SKILL_LABEL[k])].join(" ").toLowerCase().includes(q)));
  const list = matching.filter(dr => dr.level === lvl);
  const levelTabs = `<div class="subtabs level-tabs" role="tablist" aria-label="Drill level">${TD_LEVELS.map(l => `<button role="tab" data-act="tdLevel" data-id="${l}" aria-selected="${l === lvl}"><span class="lvl-dot lvl-${l.toLowerCase()}" aria-hidden="true"></span>${l} <span class="small muted">(${matching.filter(dr => dr.level === l).length})</span></button>`).join("")}</div>
    <p class="small muted lvl-note">${esc(TD_LEVEL_NOTE[lvl])}${levelForAge(ageOfTeam(team)) === lvl ? ` Suggested for ${esc(team.ageGroup || team.name)}.` : ""}</p>`;
  return `<div class="panel-note small"><p>Academy-style team practices, written by NextPass in plain language. Each drill notes the publicly documented coaching method it comes from: rondos and positional play (Ajax and Barcelona), the Ajax TIPS model, Dutch 4v4, Funino, FIFA 11+ and U.S. Soccer's Play-Practice-Play. They aren't any club's own curriculum, and no club endorses NextPass.</p></div>
    ${levelTabs}
    <div class="lib-tools stack">
      <div class="fchips" role="group" aria-label="Part of the session">${["All", ...PHASES].map(p => `<button type="button" class="fchip" data-act="tdPhase" data-id="${esc(p)}" aria-pressed="${p === ph}">${esc(p === "All" ? "All parts" : p)}</button>`).join("")}</div>
      <div class="row wrap-f">
        <label class="f small search-f" for="td-search">Find a drill<input type="search" id="td-search" data-input="tdSearch" value="${esc(S.tdSearch || "")}" placeholder="e.g. rondo, pressing, finishing"></label>
        <label class="f small" for="td-skill">Works on<select id="td-skill" data-td="skill"><option value="">Any skill</option>${TD_SKILLS.concat(GK_SKILLS).map(s => `<option value="${esc(s.k)}" ${s.k === sk ? "selected" : ""}>${esc(s.label)}</option>`).join("")}</select></label>
        ${ageOfTeam(team) != null ? `<label class="chk small"><input type="checkbox" data-td="allAges" ${S.tdAllAges ? "checked" : ""}> Show drills for all ages (now: suitable for ${esc(team.ageGroup || team.name)})</label>` : ""}
      </div>
    </div>
    ${DIAGRAM_KEY}
    ${ph !== "All" ? `<p class="small muted">${esc(PHASE_NOTE[ph])}</p>` : ""}
    <h2 class="sr-only">${esc(lvl)} drills</h2><p class="small muted" aria-live="polite">${list.length} ${esc(lvl.toLowerCase())} drill${list.length === 1 ? "" : "s"}${matching.length > list.length ? ` · ${matching.length - list.length} more in the other levels` : ""}</p>
    ${list.length ? `<div class="dgrid tdgrid">${list.map(dr => teamDrillCard(dr)).join("")}</div>` : `<div class="empty"><p>No ${esc(lvl.toLowerCase())} drills match. Try another level, part of the session or skill${age != null ? ", or show drills for all ages" : ""}.</p></div>`}`;
}

function savedSessionsHtml(){
  const list = (S.sessions || []).slice().sort((a, b) => String(b.sessionDate || "").localeCompare(String(a.sessionDate || "")) || (b.updatedAt || 0) - (a.updatedAt || 0));
  if(!list.length) return `<div class="empty"><p><b>No saved sessions yet.</b> Plan one on the “Plan a session” tab and save it to reuse or share with your coaches.</p></div>`;
  return `<div class="list sess-list">${list.map(s => `<article class="card sess-item">
    <div class="row between"><div class="stack" style="gap:2px"><h2 class="h3">${esc(s.title)}</h2>
      <span class="small muted">${[s.teamId ? teamName(s.teamId) : "All players", s.sessionDate ? fmtDate(s.sessionDate) : "No date", `${sessTotal(s.blocks)} min`, `${(s.blocks || []).length} block${(s.blocks || []).length === 1 ? "" : "s"}`].map(esc).join(" · ")}</span></div></div>
    ${(s.focus || []).length ? `<p class="small"><span class="muted">Focus:</span> ${(s.focus).map(k => esc(SKILL_LABEL[k] || k)).join(" · ")}</p>` : ""}
    <p class="small muted">${(s.blocks || []).map(b => esc(blockTitle(b))).join(" → ")}</p>
    <div class="row"><button class="btn sm primary" data-act="sessOpen" data-id="${esc(s.id)}" aria-label="Open ${esc(s.title)}">Open</button>
      <button class="btn sm" data-act="sessPrint" data-id="${esc(s.id)}" aria-label="Print ${esc(s.title)}">Print</button>
      <button class="btn sm" data-act="sessCopy" data-id="${esc(s.id)}" aria-label="Copy ${esc(s.title)} into a new plan">Use as template</button>
      ${s.createdBy === S.uid || isAdmin() ? `<button class="btn ghost sm" data-act="sessDel" data-id="${esc(s.id)}" aria-label="Delete ${esc(s.title)}">Delete</button>` : ""}</div>
  </article>`).join("")}</div>`;
}

function printSessionHtml(s){
  const blocks = s.blocks || [];
  let t = 0;
  return `<div class="sess-print">
    <h2>${esc(s.title || "Training session")}</h2>
    <p class="small muted">${[s.teamId ? teamName(s.teamId) : "All players", s.sessionDate ? fmtDate(s.sessionDate) : "", `${sessTotal(blocks)} minutes`].filter(Boolean).map(esc).join(" · ")}${(s.focus || []).length ? ` · Focus: ${s.focus.map(k => esc(SKILL_LABEL[k] || k)).join(", ")}` : ""}</p>
    ${s.notes ? `<p class="small" style="white-space:pre-wrap">${esc(s.notes)}</p>` : ""}
    ${blocks.map((b, i) => { const dr = blockDrill(b), from = t; t += Number(b.minutes) || 0;
      return `<section class="pblk"><h3>${i + 1}. ${esc(blockTitle(b))} <span class="small muted">· ${esc(b.minutes)} min (${from}–${t})</span></h3>
        ${b.notes ? `<p class="small"><b>Notes:</b> ${esc(b.notes)}</p>` : ""}
        ${dr ? `<div class="pblk-in"><div class="pdiag">${diagramSvg(dr)}</div><div class="stack small" style="gap:6px">
          <p><b>Set up:</b> ${esc(dr.setup)} <span class="muted">(${esc(playersText(dr))}; ${esc(dr.equipment)})</span></p>
          <ol>${dr.how.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
          <p><b>Coaching points:</b> ${dr.points.map(esc).join(" ")}</p>
          <p><b>Harder:</b> ${esc(dr.progress)} <b>Easier:</b> ${esc(dr.regress)}</p></div></div>` : ""}
      </section>`; }).join("")}
    <div class="row no-print"><button class="btn primary" type="button" data-act="printNow">Print or save as PDF</button><button class="btn" type="button" data-act="close">Close</button></div>
  </div>`;
}

MODALS.tdrill = ds => { const dr = teamDrillById(ds.id); if(!dr) return `<h2>Drill not found</h2>`;
  return `<h2>${esc(dr.title)}</h2>${teamDrillCard(dr).replace('<article class="drill tdrill">', '<article class="tdrill in-modal">').replace(/<h3>[\s\S]*?<\/h3>/, "").replace('<details class="drill-how" >', '<details class="drill-how" open>')}`; };
MODALS.sessPrint = () => printSessionHtml(S.printSess || {});

Object.assign(CONFIRM, {
  sessDel: ["Delete this session?", "It's removed for every coach in your club. This can't be undone.", "Delete session"],
  sessAutoReplace: ["Replace your current plan?", "The drills in your plan are replaced with a new recommended session. Your title, date and notes stay.", "Replace drills"],
  sessNewConfirm: ["Start a new plan?", "Anything you haven't saved in the current plan is cleared.", "Start new plan"]
});
Object.assign(ACTS, {
  sessTab: ds => { S.sessTab = ds.id; render(); },
  sessFocus: ds => { const d = draft(), f = d.focus || (d.focus = []); const i = f.indexOf(ds.id);
    if(i >= 0) f.splice(i, 1); else { if(f.length >= 4) return toast("Pick up to 4 focus skills. Remove one first.", true); f.push(ds.id); }
    d.focusTouched = true; keepDraft(); render(); },
  sessAuto: () => { const d = draft(), team = myTeams().find(t => t.id === d.teamId);
    const F = teamFocus(d.teamId || "all"); d.blocks = autoBuild(Number(d.minutes) || 75, F, d.focus || [], ageOfTeam(team));
    if(!d.title) d.title = (team ? team.name + ": " : "") + ((d.focus || []).length ? d.focus.slice(0, 2).map(k => SKILL_LABEL[k]).join(" and ") : "Training");
    keepDraft(); render(); toast(`Session built: ${d.blocks.length} blocks, ${sessTotal(d.blocks)} minutes. Change anything you like.`);
    const el = document.getElementById("sb-h"); if(el){ el.tabIndex = -1; el.focus(); } },
  sessAdd: ds => { const dr = teamDrillById(ds.id); if(!dr) return; const d = draft();
    if(d.blocks.length >= 30) return toast("A session can have up to 30 blocks.", true);
    d.blocks.push({drillId:dr.id, minutes:dr.minutes, notes:""}); keepDraft(); if(document.querySelector("#modal .tdrill")) closeModal(); render();
    toast(`Added “${dr.title}” (${dr.minutes} min). Total: ${sessTotal(d.blocks)} of ${d.minutes} minutes.`); },
  sessMove: ds => { const d = draft(), i = +ds.i, j = i + (+ds.dir); if(j < 0 || j >= d.blocks.length) return;
    [d.blocks[i], d.blocks[j]] = [d.blocks[j], d.blocks[i]]; keepDraft(); render();
    const b = document.querySelector(`[data-act="sessMove"][data-i="${j}"][data-dir="${ds.dir}"]:not([disabled])`) || document.querySelector(`[data-act="sessMove"][data-i="${j}"]:not([disabled])`); if(b) b.focus(); },
  sessRemove: ds => { const d = draft(), b = d.blocks[+ds.i]; if(!b) return; d.blocks.splice(+ds.i, 1); keepDraft(); render(); toast(`Removed “${blockTitle(b)}”.`);
    const h = document.getElementById("sb-h"); if(h){ h.tabIndex = -1; h.focus(); } },
  sessNew: () => { S.draft = newDraft(sessTeamId()); keepDraft(); render(); },
  sessSave: async () => {
    const d = draft(); if(!d.blocks.length) return toast("Add at least one drill before saving.", true);
    const team = S.teams.find(t => t.id === d.teamId);
    const title = (d.title || "").trim() || `${team ? team.name : "Team"} session${d.date ? " · " + fmtDate(d.date) : ""}`;
    const id = d.id || crypto.randomUUID();
    const row = {clubId:S.me.clubId, teamId:team ? team.id : null, title:title.slice(0, 100), sessionDate:d.date || null, minutes:Number(d.minutes) || 0,
      focus:(d.focus || []).slice(0, 4), notes:(d.notes || "").slice(0, 4000), updatedAt:Date.now(),
      ...(S.calReady ? {startTime:d.time || null, location:(d.location || "").slice(0, 120), onCalendar:d.onCal !== false} : {}),
      blocks:d.blocks.slice(0, 30).map(b => b.custom ? {custom:true, title:String(b.title || "").slice(0, 80), minutes:Math.max(0, Math.min(120, Number(b.minutes) || 0)), notes:String(b.notes || "").slice(0, 300)}
        : {drillId:b.drillId, minutes:Math.max(0, Math.min(120, Number(b.minutes) || 0)), notes:String(b.notes || "").slice(0, 300)})};
    if(!d.id){ row.createdBy = S.uid; row.createdAt = Date.now(); }
    const ok = await save(() => S.db.collection("sessions").doc(id).set(row), d.id ? "Session updated" : "Session saved. Find it under Saved sessions.");
    if(ok){ d.id = id; d.title = row.title; keepDraft(); render(); }
  },
  sessOpen: ds => { const s = (S.sessions || []).find(x => x.id === ds.id); if(!s) return;
    S.draft = {id:s.id, title:s.title, teamId:s.teamId || "all", date:s.sessionDate || "", time:String(s.startTime || "").slice(0, 5), location:s.location || "", onCal:s.onCalendar !== false, minutes:s.minutes || sessTotal(s.blocks), focus:(s.focus || []).slice(), blocks:JSON.parse(JSON.stringify(s.blocks || [])), notes:s.notes || "", focusTouched:true};
    S.sessTeam = S.draft.teamId; S.sessTab = "plan"; keepDraft(); render(); window.scrollTo(0, 0); },
  sessCopy: ds => { ACTS.sessOpen(ds); if(S.draft){ S.draft.id = null; S.draft.date = ""; S.draft.title = S.draft.title + " (copy)"; keepDraft(); render(); toast("Copied into a new plan. Save it when you're ready."); } },
  sessDel: async ds => { const ok = await save(() => S.db.doc("sessions/" + ds.id).delete(), "Session deleted");
    if(ok && S.draft && S.draft.id === ds.id){ S.draft.id = null; keepDraft(); render(); } },
  sessPrint: ds => { const s = ds.id ? (S.sessions || []).find(x => x.id === ds.id) : (() => { const d = draft(); return {...d, teamId:d.teamId === "all" ? null : d.teamId, sessionDate:d.date}; })();
    if(!s) return; S.printSess = s; openModal(printSessionHtml(s)); },
  printNow: () => window.print(),
  tdPhase: ds => { S.tdPhase = ds.id; render(); },
  tdLevel: ds => { S.tdLevel = ds.id; render(); const b = document.querySelector(`[data-act="tdLevel"][data-id="${ds.id}"]`); if(b) b.focus(); }
});
ACTS.sessAutoReplace = ACTS.sessAuto;
ACTS.sessNewConfirm = ACTS.sessNew;
FORMS.sessCustom = async fd => {
  const d = draft(), title = String(fd.get("title") || "").trim(); if(!title) return;
  if(d.blocks.length >= 30) return toast("A session can have up to 30 blocks.", true);
  d.blocks.push({custom:true, title:title.slice(0, 80), minutes:Math.max(1, Math.min(120, Number(fd.get("minutes")) || 10)), notes:""});
  keepDraft(); render(); toast(`Added “${title}”.`);
};
document.addEventListener("input", ev => {
  const t = ev.target; if(!t.dataset || !S.draft) return;
  if(t.dataset.sd && t.dataset.sd !== "teamId"){ const k = t.dataset.sd; S.draft[k] = k === "minutes" ? Number(t.value) || 0 : k === "onCal" ? t.checked : t.value; if(k === "minutes") updSessTotal(); keepDraft(); }
  else if(t.dataset.blk != null){ const b = S.draft.blocks[+t.dataset.blk]; if(!b) return; const k = t.dataset.k;
    b[k] = k === "minutes" ? Math.max(0, Math.min(120, Number(t.value) || 0)) : t.value; if(k === "minutes") updSessTotal(); keepDraft(); }
  else if(t.dataset.input === "tdSearch"){ S.tdSearch = t.value; const pos = t.selectionStart; render();
    const el = document.getElementById("td-search"); if(el){ el.focus(); try { el.setSelectionRange(pos, pos); } catch(_){} } }
});
document.addEventListener("change", ev => {
  const t = ev.target; if(!t.dataset) return;
  if(t.dataset.sd === "teamId" && S.draft){ S.sessTeam = t.value;
    if(S.draft.blocks.length || S.draft.id){ S.draft.teamId = t.value; if(!S.draft.focusTouched) S.draft.focus = defaultFocus(teamFocus(t.value)); }
    else S.draft = newDraft(t.value);
    keepDraft(); render(); const el = document.getElementById("sess-team"); if(el) el.focus(); }
  if(t.dataset.sd === "minutes" && S.draft){ render(); const el = document.getElementById("sd-min"); if(el) el.focus(); }
  if(t.dataset.td === "skill"){ S.tdSkill = t.value; render(); const el = document.getElementById("td-skill"); if(el) el.focus(); }
  if(t.dataset.td === "allAges"){ S.tdAllAges = t.checked; render(); const el = document.querySelector('[data-td="allAges"]'); if(el) el.focus(); }
});

/* ---------- sign-in screens ---------- */
function setupView(){
  return `<div class="card stack" style="max-width:640px">
    <h1>Almost there</h1>
    <p>This copy of ${APP_NAME} isn't connected to its database yet. Open <b>config.js</b> and paste in your Supabase project URL and publishable key.</p>
  </div>`;
}
function authView(){
  if(!S.portal && S.wantSignin) return `<section class="stack" style="gap:20px"><div class="stack" style="gap:6px"><h1>Sign in to ${APP_NAME}</h1><p class="muted">Choose how you use ${APP_NAME}.</p></div>${portalCards("pickPortal")}</section>`;
  if(!S.portal && IN_APP) return `<section class="stack app-welcome" style="gap:20px"><div class="stack" style="gap:6px"><h1>Welcome to ${APP_NAME}</h1><p class="muted">Choose how you use ${APP_NAME} to sign in or create an account.</p></div>${portalCards("pickPortal")}</section>`;
  if(!S.portal) return homeView();
  const coach = S.portal === "coach", college = S.portal === "college", pro = S.portal === "pro";
  const mode = S.prelaunch && S.authMode === "signup" ? "signin" : S.authMode || "signin";
  const title = mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Sign in";
  let side = pro
    ? `<span class="pill plain" style="align-self:flex-start">Pro scout</span>
       <h1>${mode==="signup"?"Scout the next generation":"Welcome back"}</h1>
       <p style="max-width:52ch">Search Recruitment Profiles of players aged ${RECRUIT_AGE} and over by position, age, playing status and level. Keep a private shortlist and message families directly.</p>
       <div class="card stack"><h2 class="h3">Approved scouts only</h2><p class="small">Create an account and tell us which club, academy or agency you work for. ${APP_NAME} checks every scout before they can see players. It's free.</p></div>`
    : college
    ? `<span class="pill plain" style="align-self:flex-start">College coach</span>
       <h1>${mode==="signup"?"Find your next recruits":"Welcome back, coach"}</h1>
       <p style="max-width:52ch">Search Recruitment Profiles of players aged ${RECRUIT_AGE} and over by position, class, GPA, league and division interest. Keep a private shortlist and message families directly.</p>
       <div class="card stack"><h2 class="h3">Free for college coaches</h2><p class="small">Search, shortlist and messaging are free once ${APP_NAME} staff approve your account. Use your school email address ending in <b>.edu</b>; families see it when you message them.</p></div>`
    : coach
    ? `<span class="pill warn" style="align-self:flex-start">Coach</span>
       <h1>${mode==="signup"?"Bring your club onto "+APP_NAME:"Welcome back, coach"}</h1>
       <p style="max-width:52ch">Track every player's development, assign home drills, write references for scouts and keep your teams in the loop.</p>
       <div class="card stack"><h2 class="h3">New club?</h2><p class="small">Create an account, then start your club. You'll get a club code to share with your other coaches.</p></div>`
    : `<span class="pill good" style="align-self:flex-start">Parent / Player</span>
       <h1>${mode==="signup"?"Follow your player's progress":"Welcome back"}</h1>
       <p style="max-width:52ch">See your coach's reviews, practice the drills they pick for you, build a highlight profile and chat with your team.</p>
       <div class="card stack"><h2 class="h3">First time here?</h2><p class="small">Create an account with your email and set up your player's profile. Then find your club and ask to join your team.</p></div>`;
  if(S.prelaunch){ const cut = side.lastIndexOf('<div class="card stack">'); if(cut > 0) side = side.slice(0, cut); }   /* no sign-up tips before launch */
  if(S.invite && (coach || S.portal === "family")) side = inviteBanner() + side;
  return `<button class="btn ghost back" data-act="pickPortal" data-id="">← ${pro ? "Not a pro scout? Go back" : college ? "Not a college coach? Go back" : coach?"Not a coach? Switch to Parent / Player":"Not a parent or player? Switch to Coach"}</button>
  <section class="hero">
    <div class="stack">${side}</div>
    <form class="card stack auth-${coach||college||pro?"coach":"family"}" data-form="auth" style="align-self:start">
      <h2>${title}</h2>
      ${S.prelaunch ? `<p class="small muted">${APP_NAME} opens to new accounts at launch. Signing in is for existing accounts. <a href="#">Get launch news</a></p>` : ""}
      ${S.appleOn && !college && mode !== "reset" && !S.prelaunch ? `<button type="button" class="btn apple-btn" data-act="oauthApple">${mode === "signup" ? "Sign up with Apple" : "Sign in with Apple"}</button>
      ${mode === "signup" ? `<p class="small muted">With Apple, you agree to the Terms of Use and Privacy Policy on the next screen.</p>` : ""}
      <div class="or-line" role="presentation"><span>or with your email</span></div>` : ""}
      <label class="f" for="au-email">Email<input type="email" id="au-email" name="email" required autocomplete="email"></label>
      ${mode !== "reset" ? `<label class="f" for="au-pass">Password<input type="password" id="au-pass" name="password" required minlength="8" autocomplete="${mode==="signup"?"new-password":"current-password"}"></label>` : ""}
      ${mode === "signup" ? `<label class="f" for="au-pass2">Confirm password<input type="password" id="au-pass2" name="password2" required minlength="8" autocomplete="new-password"></label>
      <p class="small muted">At least 8 characters. Type it twice so we know it's right.</p>
      <fieldset class="consent stack"><legend class="sr-only">Agreements</legend>
        <label class="check consent-row" for="au-terms"><input type="checkbox" id="au-terms" name="terms" required aria-describedby="auth-msg" ${S.ticks["au-terms"] ? "checked" : ""}> <span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Use</a> and the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>. <span class="muted">(required)</span></span></label>
        <label class="check consent-row" for="au-news"><input type="checkbox" id="au-news" name="newsletter" ${S.ticks["au-news"] ? "checked" : ""}> <span>Send me the ${APP_NAME} newsletter with news and training tips. <span class="muted">(optional, unsubscribe any time)</span></span></label>
      </fieldset>` : ""}
      <p class="small" id="auth-msg" role="status" style="color:var(--accent);font-weight:600"></p>
      <div><button class="btn primary" type="submit">${mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</button></div>
      <div class="row small">
        ${mode !== "signin" ? `<button type="button" class="btn ghost sm" data-act="authMode" data-id="signin">I have an account</button>` : S.prelaunch ? "" : `<button type="button" class="btn ghost sm" data-act="authMode" data-id="signup">New here? Create an account</button>`}
        ${mode === "signin" ? `<button type="button" class="btn ghost sm" data-act="authMode" data-id="reset">Forgot password?</button>` : ""}
      </div>
    </form>
  </section>`;
}


/* illustrated headshot for the fictional example player (original artwork) */
const GRAY_AVATAR = `<svg viewBox="0 0 200 200" class="avatar-art-svg" role="img" aria-label="Cartoon headshot of the example player, Gray Patchett">
  <defs>
    <linearGradient id="gp-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6fd6"/><stop offset="1" stop-color="#16408f"/></linearGradient>
    <linearGradient id="gp-kit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ec6a37"/><stop offset="1" stop-color="#c94a1f"/></linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#gp-bg)"/>
  <rect x="0" width="33" height="200" fill="#ffffff" opacity=".06"/><rect x="67" width="33" height="200" fill="#ffffff" opacity=".06"/><rect x="134" width="33" height="200" fill="#ffffff" opacity=".06"/>
  <circle cx="100" cy="236" r="78" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="3"/>
  <path d="M26 200 C30 160 60 144 100 144 C140 144 170 160 174 200 Z" fill="url(#gp-kit)"/>
  <path d="M38 190 C44 170 56 160 72 154" stroke="#ffffff" stroke-width="4" fill="none" opacity=".85" stroke-linecap="round"/>
  <path d="M162 190 C156 170 144 160 128 154" stroke="#ffffff" stroke-width="4" fill="none" opacity=".85" stroke-linecap="round"/>
  <path d="M86 128 h28 v20 c-7 7 -21 7 -28 0z" fill="#c4875b"/>
  <path d="M80 147 L100 170 L120 147" fill="none" stroke="#14213a" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>
  <text x="141" y="191" font-family="Inter Display, Inter, Arial, sans-serif" font-weight="700" font-size="24" fill="#ffffff">8</text>
  <ellipse cx="61" cy="96" rx="8" ry="11" fill="#d29a6b"/><ellipse cx="139" cy="96" rx="8" ry="11" fill="#d29a6b"/>
  <ellipse cx="100" cy="92" rx="39" ry="45" fill="#dca678"/>
  <path d="M60 88 C56 52 80 38 103 40 C128 41 146 56 140 88 C137 74 128 64 114 64 C101 56 84 58 73 68 C66 73 62 80 60 88Z" fill="#3b2a1f"/>
  <path d="M74 60 C86 50 104 48 118 54" stroke="#56402f" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
  <path d="M76 80 q9 -6 18 -1" stroke="#3b2a1f" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M106 79 q9 -5 18 1" stroke="#3b2a1f" stroke-width="4" fill="none" stroke-linecap="round"/>
  <g class="gp-eyes"><ellipse cx="86" cy="93" rx="5" ry="6.2" fill="#1f1a17"/><ellipse cx="114" cy="93" rx="5" ry="6.2" fill="#1f1a17"/>
    <circle cx="87.8" cy="90.8" r="1.7" fill="#ffffff"/><circle cx="115.8" cy="90.8" r="1.7" fill="#ffffff"/></g>
  <path d="M100 98 q-4 10 0 13 q3 1 5 -1" stroke="#b47a50" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="75" cy="110" r="6.5" fill="#e07a5f" opacity=".28"/><circle cx="125" cy="110" r="6.5" fill="#e07a5f" opacity=".28"/>
  <path d="M85 117 q15 13 30 0" stroke="#7a3b2a" stroke-width="4" fill="none" stroke-linecap="round"/>
</svg>`;
/* ---------- example profile on the front page (fictional player) ---------- */
const EXAMPLE = {
  name:"Gray Patchett", club:"Example FC", team:"U14 Boys Premier", positions:["CM","CAM"], foot:"Right",
  strengths:["Passing range","Scanning","Work rate","Composure"],
  bio:"Central midfielder who likes to get on the ball, switch play and set the tempo.",
  reviews:[
    {date:"2026-08-22", coachName:"Coach Rivera", baseline:"age", summary:"Composed passer with a great attitude. Needs to win more duels and track back.",
     ratings:{first_touch:3,passing:4,shooting:2,dribbling:3,physicality:2,handling_speed:3,separation_speed:2,positional_awareness:3,decision_making:3,defending:2,tactical_understanding:3,communication:3,coachability:5,weak_foot:2,skill_moves:2,sprint_speed:2,stamina:3,vision:3,attitude:5},
     strengths:["Passing range","Work rate"], improve:["1v1 defending","Strength in duels"], note:""},
    {date:"2026-10-03", coachName:"Coach Rivera", baseline:"age", summary:"Checking his shoulder before receiving has made his first touch much cleaner. Defending is improving.",
     ratings:{first_touch:4,passing:4,shooting:2,dribbling:3,physicality:3,handling_speed:3,separation_speed:3,positional_awareness:4,decision_making:3,defending:3,tactical_understanding:3,communication:3,coachability:5,weak_foot:2,skill_moves:3,sprint_speed:3,stamina:3,vision:4,attitude:5},
     strengths:["Scanning","Passing range"], improve:["Finishing","Weak foot"], note:""},
    {date:"2026-11-07", coachName:"Coach Rivera", baseline:"age", summary:"Now dictating the tempo in midfield. Next step: arrive in the box and shoot with confidence.",
     ratings:{first_touch:4,passing:5,shooting:3,dribbling:3,physicality:3,handling_speed:4,separation_speed:3,positional_awareness:4,decision_making:4,defending:3,tactical_understanding:4,communication:4,coachability:5,weak_foot:3,skill_moves:3,sprint_speed:3,stamina:4,vision:5,attitude:5},
     strengths:["Passing range","Scanning","Communication"], improve:["Finishing","Weak foot","Staying goal-side"],
     note:"Gray, your range of passing has been the best in the group this month, and you're talking much more to organise the midfield. To take the next step:\n1. When the shooting window opens, take it instead of looking for one more pass.\n2. Keep working your left foot so defenders can't force you back inside.\n3. When we lose the ball, get goal-side first, then press.\nGreat attitude every session. Keep it up."}
  ],
  drills:[{title:"Laces strike at a wall target", meta:"Finishing · 10 min", per:3, done:2, note:"Pick your corner before you strike. Keep it below knee height."},
          {title:"Weak-foot only", meta:"Passing · 12 min", per:2, done:1, note:"Left foot only, every touch."}],
  reference:{text:"Gray is one of the most coachable players I've worked with. He reads the game early, keeps the ball moving and has become a real voice in our midfield. He takes feedback on board and turns it into progress week after week.", author:"Coach Rivera", title:"Head Coach, U14 Boys Premier"},
  history:[{club:"Example FC", team:"U14 Boys Premier", from:"2023", to:"Present", notes:"League runners-up, fall 2026"},
           {club:"Northside Rec", team:"U10 Coed", from:"2020", to:"2023", notes:"Started playing"}],
  recruit:{gradYear:"2031", height:"5'4\"", school:"Example Middle School", gpa:"3.8",
    highlights:[{title:"League runners-up", year:"2026", details:"Started every game in midfield."},{title:"Team captain", year:"2026", details:""}],
    stats:[{season:"Fall 2026", team:"U14 Boys Premier", games:14, goals:4, assists:9}]}
};
const EX_P = {uGroup:14};
function exampleProfile(){
  const E = EXAMPLE, rs = E.reviews, last = rs[rs.length-1], prev = rs[rs.length-2];
  const o = overall(last), po = overall(prev);
  return `<section class="example stack" aria-labelledby="ex-h">
    <div class="row between">
      <div class="stack" style="gap:4px"><h2 id="ex-h">See what a player profile looks like</h2>
        <p class="muted small">What a family sees after a few months of reviews.</p></div>
      <span class="pill warn">Example player, not a real person</span>
    </div>
    <div class="card pcard">
      <div class="photo avatar-art">${GRAY_AVATAR}</div>
      <div class="stack">
        <div class="stack" style="gap:2px"><h2 style="font-size:1.9rem">${esc(E.name)}</h2><p class="muted">${esc(E.club)} · ${esc(E.team)} · ${esc(E.foot)} footed</p></div>
        <div class="chips">${E.positions.map((k,i)=>posChip(k,i===0)).join("")}</div>
        <div class="chips">${E.strengths.map(t=>`<span class="chip">${esc(t)}</span>`).join("")}</div>
        <p style="max-width:65ch">${esc(E.bio)}</p>
      </div>
    </div>
    <div class="grid2">
      <div class="stack" style="gap:20px">
        <div class="card stack">
          <div class="row between"><h3>Coach's latest review</h3><span class="small muted">${fmtDate(last.date)} · ${esc(last.coachName)}</span></div>
          <div class="overall">${lvlHtml(o, "big")}<span class="muted">overall</span>${deltaHtml(o-po)}</div>
          <p class="tl-sum">“${esc(last.summary)}”</p>
          <div class="stack" style="gap:6px"><b class="small">Strengths</b><div class="chips">${last.strengths.map(t=>`<span class="chip str">${esc(t)}</span>`).join("")}</div></div>
          <div class="stack" style="gap:6px"><b class="small">Work on</b><div class="chips">${last.improve.map(t=>`<span class="chip imp">${esc(t)}</span>`).join("")}</div></div>
          <div class="note" style="white-space:pre-wrap">${esc(last.note)}</div>
          ${reviewHistoryHtml(rs, {player:EX_P})}
        </div>
      </div>
      <div class="stack" style="gap:20px">
        <div class="card stack"><h3>Skill ratings</h3>${ratingsHtml(last, prev, EX_P)}</div>
      </div>
    </div>
    <details class="ex-more">
      <summary>See home drills, recruiting and progress</summary>
      <div class="grid2">
        <div class="stack" style="gap:20px">
        <div class="card stack">
          <h3>Home drills this week</h3>
          ${E.drills.map(d=>`<div class="drill"><div class="row between"><b>${esc(d.title)}</b><span class="small muted">${esc(d.meta)}</span></div>
            <div class="row small"><span class="num"><b>${d.done} of ${d.per}</b> this week</span><div class="progress" aria-hidden="true"><i style="width:${Math.round(d.done/d.per*100)}%"></i></div></div>
            <p class="small"><b>Coach:</b> ${esc(d.note)}</p></div>`).join("")}
        </div>
        <div class="card stack">
          <div class="row between"><h3>College recruiting</h3><span class="pill plain">From age ${RECRUIT_AGE}</span></div>
          <p class="small muted">From ${RECRUIT_AGE}, a Recruitment Profile adds academics, highlights and references like this one.</p>
          <div class="ref reference"><blockquote>${esc(E.reference.text)}</blockquote><span class="small"><b>${esc(E.reference.author)}</b>, ${esc(E.reference.title)}</span></div>
          <div><a class="btn sm" href="/recruiting">How college recruiting works</a></div>
        </div>
        </div>
        <div class="stack" style="gap:20px">
          <div class="card stack"><h3>Progress over time</h3>${progressSummary(rs)}</div>
        </div>
      </div>
    </details>
  </section>`;
}
ACTS.oauthApple = async () => {
  const msg = document.getElementById("auth-msg");
  if(S.portal) savePortal(S.portal);   /* remembered across the trip to Apple, so the right setup opens on return */
  try { const {error} = await sb.auth.signInWithOAuth({provider:"apple", options:{redirectTo:APP_URL}}); if(error) throw error; }
  catch(e){ if(msg) msg.textContent = "Sign in with Apple isn't available right now. Use your email and password instead."; console.error(e); }
};
function savePortal(p){ S.portal = p || null; try { if(p) localStorage.setItem("np.portal", p); else localStorage.removeItem("np.portal"); } catch(_){} }
ACTS.markInterest = async ds => { const ok = await save(() => rpc("mark_interest", {iid:ds.id, p_status:ds.status}), ds.status === "archived" ? "Archived" : null); if(ok) schedule("interest"); };
ACTS.pickPortal = ds => {
  savePortal(ds.id); S.publicPage = null; S.menuOpen = false;
  S.authMode = ds.mode === "signup" ? "signup" : "signin";
  try { history.replaceState(null, "", location.pathname + location.search + (ds.id ? "#" + (ds.id === "coach" ? "coach" : ds.id === "college" ? "college" : ds.id === "pro" ? "pro" : "parent") : "")); } catch(_){}
  render(); const e = document.getElementById("au-email"); if(e) e.focus();
};
ACTS.setPortal = ds => { savePortal(ds.id); render(); };
/* the agreement boxes keep their ticks when the page redraws (new messages and notices redraw it) */
document.addEventListener("change", ev => { const id = ev.target && ev.target.id; if(["au-terms", "au-news", "tg-terms", "tg-news"].includes(id)) S.ticks[id] = ev.target.checked; });
/* accounts made before sign-up asked for it agree to the Terms and Privacy Policy once, at their next sign-in */
async function checkTerms(uid){
  const {data, error} = await sb.from("account_consents").select("terms_version, newsletter").eq("user_id", uid);
  if(error || S.uid !== uid) return;   /* not set up yet (update 042): never lock anyone out */
  const row = (data || [])[0];
  S.consent = {newsletter:!!(row && row.newsletter)};
  if(!row || !row.terms_version){ S.needTerms = true; render(); }
}
function termsGateView(){
  return `<form class="card stack terms-gate" data-form="acceptTerms" style="max-width:560px;margin:24px auto">
    <h1 class="h2">Before you continue</h1>
    <p>We've added our Terms of Use and Privacy Policy to sign-up. Please read them and agree to keep using ${APP_NAME}.</p>
    <fieldset class="consent stack"><legend class="sr-only">Agreements</legend>
      <label class="check consent-row" for="tg-terms"><input type="checkbox" id="tg-terms" name="terms" required ${S.ticks["tg-terms"] ? "checked" : ""}> <span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Use</a> and the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>. <span class="muted">(required)</span></span></label>
      <label class="check consent-row" for="tg-news"><input type="checkbox" id="tg-news" name="newsletter" ${(S.ticks["tg-news"] ?? (S.consent && S.consent.newsletter)) ? "checked" : ""}> <span>Send me the ${APP_NAME} newsletter with news and training tips. <span class="muted">(optional, unsubscribe any time)</span></span></label>
    </fieldset>
    <p class="small" id="tg-msg" role="status" style="color:var(--accent);font-weight:600"></p>
    <div class="row"><button class="btn primary" type="submit">Agree and continue</button><button type="button" class="btn ghost" data-act="signOut">Sign out</button></div>
  </form>`;
}
function newPasswordView(){
  return `<form class="card stack" data-form="newPassword" style="max-width:480px">
    <h2>Choose a new password</h2>
    <label class="f" for="np-pass">New password<input type="password" id="np-pass" name="password" required minlength="8" autocomplete="new-password"></label>
    <label class="f" for="np-pass2">Confirm new password<input type="password" id="np-pass2" name="password2" required minlength="8" autocomplete="new-password"></label>
    <p class="small" id="auth-msg" role="status" style="color:var(--accent);font-weight:600"></p>
    <div><button class="btn primary" type="submit">Save password</button></div>
  </form>`;
}
ACTS.authMode = ds => { S.authMode = ds.id; render(); const e = document.getElementById("au-email"); if(e) e.focus(); };

/* ---------- start ---------- */
async function onSession(session, event){
  if(event === "PASSWORD_RECOVERY") S.recovery = true;
  const uid = session && session.user ? session.user.id : null;
  S.email = session && session.user ? (session.user.email || "") : "";
  S.meta = session && session.user ? (session.user.user_metadata || {}) : {};
  S.pendingEmail = session && session.user ? (session.user.new_email || "") : "";
  if(S.authChecked && uid === S.uid){ render(); return; }
  S.uid = uid; S.authChecked = true; S.consent = undefined; S.newsList = undefined; S.needTerms = false;
  if(uid) checkTerms(uid);
  if(!uid){
    subscribeClub(null); S.drillSteps = {}; S.stepsLoaded = false; S.push = null; S.pushUid = null;
    S.me = undefined; S.loading = false; S.view = null; S.menuOpen = false; S.find = null; S.childId = null; S.authMode = "signin"; S.ptab = "dev"; S.playerId = null; S.chatTeam = null; S.pub = S.publicSlug ? S.pub : null;
    render();
    if(S.publicSlug && !S.pub) loadPublic(S.publicSlug);
    return;
  }
  S.loading = true; render();
  await loadMe();
  if(S.me && S.me.role){
    const actual = S.me.role === "family" ? "family" : S.me.role === "college" ? "college" : S.me.role === "pro" ? "pro" : "coach";
    if(S.portal && S.portal !== actual && event === "SIGNED_IN") toast(actual === "family" ? "This is a parent / player account, so we opened the family view." : actual === "college" ? "This is a college coach account, so we opened college recruiting." : actual === "pro" ? "This is a pro scout account, so we opened pro recruiting." : "This is a coach account, so we opened the coach view.");
    savePortal(actual);
  }
  if(S.publicSlug && !S.pub) loadPublic(S.publicSlug);
}

(async () => {
  const cfg = window.NEXTPASS_CONFIG || window.NEXTPLAY_CONFIG || {}; /* NEXTPLAY_CONFIG: older config.js files */
  const m = /^profile-([a-z0-9]+)$/.exec(location.hash.slice(1));
  if(m) S.publicSlug = m[1];
  try { S.portal = localStorage.getItem("np.portal") || null; } catch(_){}
  S.prelaunch = false;   /* launched Dec 11, 2026; site_status (update 049) can still switch Coming soon back on */
  if(PAGE_IDS.includes(location.hash.slice(1))) S.publicPage = location.hash.slice(1);
  else if(!location.hash && pagePath()) S.publicPage = pagePath();   /* nextpasssoccer.com/pricing */
  if(NO_PRICES && S.publicPage === "pricing") S.publicPage = null;   /* no prices in the apps */
  S.routed = true;
  if(location.hash === "#for-parents"){ let n = 0; const go = () => { const sec = document.getElementById("for-parents-sec"); if(sec){ sec.scrollIntoView({block:"start"}); sec.focus({preventScroll:true}); } else if(++n < 30) setTimeout(go, 150); }; setTimeout(go, 150); }
  if(location.hash === "#coach") savePortal("coach");
  if(location.hash === "#parent") savePortal("family");
  if(location.hash === "#college") savePortal("college");
  if(location.hash === "#pro") savePortal("pro");
  try { S.invite = JSON.parse(localStorage.getItem("np-invite") || "null"); } catch(_){ S.invite = null; }
  if(readInviteHash(location.hash.slice(1))){ S.authMode = "signup"; try { history.replaceState(null, "", location.pathname + location.search); } catch(_){} }
  { const bm = /^#billing=(done|cancel|back|club)$/.exec(location.hash); if(bm){ S.billingBack = bm[1]; try { history.replaceState(null, "", location.pathname + location.search); } catch(_){} } }
  if(!cfg.supabaseUrl || !cfg.supabaseKey || /YOUR_/.test(cfg.supabaseUrl + cfg.supabaseKey)){
    S.loading = false; S.noConfig = true; render(); return;
  }
  /* back from Sign in with Apple with an error (Supabase adds ?error=...&error_description=...): say so instead of a silent sign-in page */
  try { const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const oerr = q.get("error_description") || h.get("error_description") || q.get("error") || h.get("error");
    if(oerr){ S.notice = "Sign in with Apple didn't work. Try again in a moment, or sign in with your email and password.";
      console.warn("Sign-in error:", oerr); history.replaceState(null, "", location.pathname); } } catch(_){}
  sb = createClient(cfg.supabaseUrl, cfg.supabaseKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}});
  S.db = DB; S.assets = ASSETS;
  sb.rpc("site_status").then(({data, error}) => { if(error) return; const v = !!(data && data.prelaunch); if(v !== S.prelaunch){ S.prelaunch = v; render(); } });
  loadInviteInfo();
  render();
  loadTimer = setTimeout(() => { if(S.loading){ S.notice = "Still connecting. Check your internet connection."; render(); } }, 10000);
  sb.auth.onAuthStateChange((event, session) => { setTimeout(() => onSession(session, event), 0); });
  /* Sign in with Apple shows up by itself once Apple is switched on in Supabase (Authentication -> Providers) */
  if(window.__NP_APPLE) S.appleOn = true;
  else try { fetch(cfg.supabaseUrl + "/auth/v1/settings", {headers:{apikey:cfg.supabaseKey}}).then(r => r.ok ? r.json() : null)
    .then(j => { if(j && j.external && j.external.apple){ S.appleOn = true; if(!S.uid) render(); } }).catch(() => {}); } catch(_){}
  const {data} = await sb.auth.getSession();
  await onSession(data.session, "INITIAL");
})();

/* ---------- calendar: team sessions, meetings and at-home sessions ----------
   The calendar icon sits left of the envelope. Coaches see their teams' sessions
   and scheduled meetings; families also see and plan their player's home sessions. */
function calPad(n){ return String(n).padStart(2, "0"); }
function calKey(d){ return d.getFullYear() + "-" + calPad(d.getMonth() + 1) + "-" + calPad(d.getDate()); }
function calDate(k){ return new Date(k + "T12:00:00"); }
function calKids(){ return isStaff() ? [] : S.players.filter(p => (S.me.playerIds || []).includes(p.id)); }
function calTime(ms){ return new Date(ms).toLocaleTimeString(LOC, {hour:"numeric", minute:"2-digit"}); }
function calLong(k){ return calDate(k).toLocaleDateString(LOC, {weekday:"long", month:"long", day:"numeric"}); }
function calShort(k){ return calDate(k).toLocaleDateString(LOC, {weekday:"short", month:"short", day:"numeric"}); }
/* every event the signed-in person can see, filtered by the team or player picked on the page */
function calEvents(scope){
  const ev = [], all = scope === "cal";
  if(isStaff()){
    const teams = myTeams().filter(t => all || !S.calTeam || S.calTeam === "all" || S.calTeam === t.id).map(t => t.id);
    (S.sessions || []).filter(s => s.sessionDate && s.teamId && teams.includes(s.teamId)).forEach(s => {
      const t = String(s.startTime || "").slice(0, 5);
      ev.push({kind:"team", id:s.id, day:s.sessionDate, at:new Date(s.sessionDate + "T" + (t || "00:00")).getTime(), timed:!!t, title:s.title, teamId:s.teamId,
        minutes:s.minutes || sessTotal(s.blocks || []), location:s.location || "", focus:s.focus || [], blocks:s.blocks || [], notes:s.notes || "", hidden:s.onCalendar === false});
    });
    const pids = new Set(pmPlayers().filter(p => teams.includes(p.teamId) || all || !S.calTeam || S.calTeam === "all").map(p => p.id));
    (S.meetings || []).filter(m => m.status === "scheduled" && m.scheduledAt && pids.has(m.playerId)).forEach(m =>
      ev.push({kind:"meet", id:m.id, day:calKey(new Date(m.scheduledAt)), at:m.scheduledAt, timed:true, title:m.topic, playerId:m.playerId, minutes:30}));
  } else {
    const kids = calKids().filter(k => all || !S.calKid || S.calKid === "all" || S.calKid === k.id);
    const teamIds = new Set(kids.map(k => k.teamId).filter(Boolean)), kidIds = new Set(kids.map(k => k.id));
    (S.teamCal || []).filter(s => teamIds.has(s.teamId)).forEach(s => {
      const t = String(s.startTime || "").slice(0, 5);
      ev.push({kind:"team", id:s.id, day:s.sessionDate, at:new Date(s.sessionDate + "T" + (t || "00:00")).getTime(), timed:!!t, title:s.title, teamId:s.teamId, minutes:s.minutes || 0, location:s.location || "", focus:s.focus || [], blocks:Array.isArray(s.blocks) ? s.blocks : []});
    });
    (S.homeSessions || []).filter(h => kidIds.has(h.playerId)).forEach(h =>
      ev.push({kind:"home", id:h.id, day:calKey(new Date(h.startsAt)), at:h.startsAt, timed:true, playerId:h.playerId, minutes:h.minutes, drills:h.drillIds || [], note:h.note || "", done:!!h.done}));
    (S.meetings || []).filter(m => m.status === "scheduled" && m.scheduledAt && kidIds.has(m.playerId)).forEach(m =>
      ev.push({kind:"meet", id:m.id, day:calKey(new Date(m.scheduledAt)), at:m.scheduledAt, timed:true, title:m.topic, playerId:m.playerId, minutes:30}));
  }
  return ev.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) || (a.timed - b.timed) || (a.at - b.at));
}
function calTodayCount(){ if(!S.me || isScout()) return 0; const k = calKey(new Date()); return calEvents("cal").filter(e => e.day === k && !(e.kind === "home" && e.done)).length; }
function calHtml(){
  if(!S.me || isScout() || (isStaff() && clubWaiting())) return "";
  const cur = S.view === "calendar" && !S.publicPage, n = calTodayCount();
  return `<button type="button" class="cal-btn" data-act="go" data-view="calendar" title="Calendar" aria-label="${n ? `Calendar, ${n} today` : "Calendar"}"${cur ? ' aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
      ${n ? `<span class="badge mail-badge cal-badge">${n > 9 ? "9+" : n}</span>` : ""}</button>`;
}
const CAL_KIND = {team:"Team session", home:"Home session", meet:"Meeting"};
/* every team gets its own colour; home sessions and meetings have theirs */
const CAL_COLORS = ["#ef5350", "#a879e6", "#43a047", "#ffa726", "#29b6f6", "#ec407a", "#c0ca33", "#26a69a", "#ff7043", "#7986cb"];
const CAL_KIND_COLOR = {home:"#2dd4bf", meet:"#fbbf24"};
function calTeamList(){
  if(isStaff()) return myTeams();
  return [...new Map(calKids().filter(k => k.teamId).map(k => [k.teamId, {id:k.teamId, name:teamName(k.teamId)}])).values()];
}
function calTeamColor(id){ const i = calTeamList().findIndex(t => t.id === id); return CAL_COLORS[(i < 0 ? 0 : i) % CAL_COLORS.length]; }
function calColor(e){ return e.kind === "team" ? calTeamColor(e.teamId) : CAL_KIND_COLOR[e.kind]; }
/* the page's view (month, week or list) and its filters stay as the person left them */
function calPrefs(){
  if(!S.calPrefs || S.calPrefs.uid !== S.uid){
    let p = {}; S.calDay = null; S.calListN = 40;   /* someone else signed in: start from today */
    try { p = JSON.parse(localStorage.getItem("np-cal-" + S.uid) || "{}") || {}; } catch(_){ p = {}; }
    S.calPrefs = {uid:S.uid, view:["month", "week", "list"].includes(p.view) ? p.view : (window.matchMedia("(max-width:700px)").matches ? "list" : "month"),
      teams:Array.isArray(p.teams) ? p.teams : [], kinds:Array.isArray(p.kinds) ? p.kinds : [], kids:Array.isArray(p.kids) ? p.kids : []};
  }
  return S.calPrefs;
}
function calSavePrefs(){ const {uid, ...p} = S.calPrefs; try { localStorage.setItem("np-cal-" + S.uid, JSON.stringify(p)); } catch(_){} }
/* the events the calendar page shows, after its filters */
function calShown(){
  const p = calPrefs(), hideT = new Set(p.teams), hideK = new Set(p.kinds), hideP = new Set(p.kids), staff = isStaff();
  const kidTeam = staff ? {} : Object.fromEntries(calKids().map(k => [k.id, k.teamId]));
  const teamOfPlayer = id => staff ? (S.players.find(x => x.id === id) || {}).teamId : kidTeam[id];
  const kidsOnTeam = tid => calKids().filter(k => k.teamId === tid).map(k => k.id);
  return calEvents("cal").filter(e => {
    if(hideK.has(e.kind)) return false;
    if(e.kind === "team"){ if(hideT.has(e.teamId)) return false; if(!staff){ const ks = kidsOnTeam(e.teamId); if(ks.length && ks.every(k => hideP.has(k))) return false; } return true; }
    if(e.playerId){ if(hideP.has(e.playerId)) return false; const tid = teamOfPlayer(e.playerId); if(tid && hideT.has(tid)) return false; }
    return true;
  });
}
function calEnd(e){ return e.at + (Number(e.minutes) || 0) * 60000; }
function calRange(e){ return e.timed ? (e.minutes ? `${calTime(e.at)} – ${calTime(calEnd(e))}` : calTime(e.at)) : "Time not set"; }
function calTitle(e){
  if(e.kind === "home"){ const names = (e.drills || []).map(id => (drillById(id) || {}).title).filter(Boolean); return names.length ? names.join(", ") : "Home training"; }
  return e.title || (e.kind === "meet" ? "Meeting" : "Team session");
}
function calWho(e){
  const kids = calKids();
  if(e.kind === "team") return teamName(e.teamId);
  const p = e.playerId && (isStaff() || kids.length > 1) ? (S.players.find(x => x.id === e.playerId) || {}).name || "" : "";
  return e.kind === "meet" ? [p, "Meeting"].filter(Boolean).join(" · ") : p;
}
/* the event's name: a team session's title, "Home session", or a meeting's topic */
function calName(e){ return e.kind === "team" ? e.title : e.kind === "home" ? "Home session" : (e.title || "Meeting"); }
function calDrills(e){
  const n = e.kind === "team" ? (e.blocks || []).length : e.kind === "home" ? (e.drills || []).length : -1;
  if(n < 0) return "";
  return `<span class="cal-tag">${n === 0 ? "No drills yet" : n === 1 ? "1 drill" : n + " drills"}</span>`;
}
const CAL_PIN = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>`;
function calBadge(k){ const d = calDate(k); return `<span class="cal-ticket" aria-hidden="true"><span class="cal-ticket-m">${esc(d.toLocaleDateString(LOC, {month:"short"}).replace(".", ""))}</span><b>${d.getDate()}</b><span class="cal-ticket-w">${esc(d.toLocaleDateString(LOC, {weekday:"short"}).replace(".", ""))}</span></span>`; }
/* one event as a row in the list view: the whole row opens the event */
function calRowHtml(e){
  const who = calWho(e);
  return `<li><button type="button" class="cal-row k-${e.kind}${e.done ? " is-done" : ""}" style="--c:${calColor(e)}" data-act="calOpen" data-k="${e.kind}" data-id="${esc(e.id)}">
    ${calBadge(e.day)}
    <span class="cal-row-main">
      <span class="cal-row-meta">${esc(calRange(e))}${e.location ? `<span class="cal-row-at">${CAL_PIN}${esc(e.location)}</span>` : ""}</span>
      <b class="cal-row-t">${esc(calName(e))}</b>
      ${e.kind === "home" ? `<span class="small cal-row-sub">${esc(calTitle(e))}</span>` : ""}
      <span class="cal-tags">${who ? `<span class="cal-tag cal-tag-c"><i aria-hidden="true"></i>${esc(who)}</span>` : ""}${calDrills(e)}${e.hidden ? `<span class="cal-tag">Coaches only</span>` : ""}${e.done ? `<span class="cal-tag ok">Done</span>` : ""}</span>
    </span>
    <span class="cal-row-go" aria-hidden="true">›</span>
  </button></li>`;
}
/* one event as a small coloured line in the month grid, or a card in the week */
function calChipHtml(e){
  return `<button type="button" class="cal-chip2${e.done ? " is-done" : ""}" style="--c:${calColor(e)}" data-act="calOpen" data-k="${e.kind}" data-id="${esc(e.id)}" title="${esc(calName(e))}"><i aria-hidden="true"></i>${e.timed ? `<span class="cal-chip-t">${esc(calTime(e.at).replace(":00", "").replace(/\s/g, "").toLowerCase())}</span>` : ""}<span class="cal-chip-n">${esc(calName(e))}</span></button>`;
}
function calCardHtml(e){
  return `<button type="button" class="cal-card k-${e.kind}${e.done ? " is-done" : ""}" style="--c:${calColor(e)}" data-act="calOpen" data-k="${e.kind}" data-id="${esc(e.id)}">
    <span class="small cal-card-time">${esc(calRange(e))}</span>
    <b>${esc(calName(e))}</b>
    ${calWho(e) ? `<span class="small cal-card-who"><i aria-hidden="true"></i>${esc(calWho(e))}</span>` : ""}
    ${e.location ? `<span class="small cal-card-place">${CAL_PIN}<span>${esc(e.location)}</span></span>` : ""}
  </button>`;
}
function calWeekFirst(){ return LANG === "es" ? 1 : 0; }   /* weeks start on Sunday in English, Monday in Spanish */
function calWeekStart(k){ const d = calDate(k); d.setDate(d.getDate() - ((d.getDay() - calWeekFirst() + 7) % 7)); return d; }
function calAddDays(d, n){ const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return x; }
const CAL_WEEKDAYS = () => [...Array(7)].map((_, i) => new Date(2026, 10, 1 + calWeekFirst() + i, 12));   /* Nov 1 2026 is a Sunday */
function calendarView(){
  if(S.calSession){ const e = calEvents("cal").find(x => x.kind === "team" && x.id === S.calSession); if(e) return calSessionView(e); S.calSession = null; }
  const today = calKey(new Date()), fam = !isStaff(), kids = calKids(), p = calPrefs(), view = p.view;
  if(!S.calDay) S.calDay = today;
  const addBtn = fam ? (kids.length && !S.calMissing ? `<button class="btn primary" data-act="modal" data-m="homeSess" data-day="${S.calDay >= today ? S.calDay : today}">Add home session</button>` : "")
    : `<button class="btn primary" data-act="calPlan">Add team session</button>`;
  const head = `<div class="row between"><div class="stack" style="gap:4px"><h1>Calendar</h1><p class="muted">${fam ? "Team sessions, meetings and the home sessions you plan." : "Your teams' sessions and scheduled meetings."}</p></div>
    <div class="row cal-head-btns">${kids.length || !fam ? `<button class="btn" data-act="calIcs" title="Download your events as a calendar file for your phone or computer">Add to my calendar</button>` : ""}${addBtn}</div></div>`;
  if(fam && !kids.length) return head + `<div class="locked"><h2>Add your player</h2><p>Create your player's profile first. Then you can find your club and ask to join your team.</p><button class="btn primary" data-act="go" data-view="home">Go to My player</button></div>`;
  const missing = S.calMissing ? `<div class="card stack"><h2>The calendar isn't switched on yet</h2><p class="muted">${isAdmin() ? "Run database update 029 in Supabase. Then sessions show up here." : "Your club admin needs to run the latest database update. Then sessions show up here."}</p></div>` : "";
  const evs = calShown(), byDay = {};
  evs.forEach(e => (byDay[e.day] = byDay[e.day] || []).push(e));
  /* toolbar: view switch, back / forward, today, go to a date; filters as chips underneath */
  const label = {month:"Month", week:"Week", list:"List"};
  const views = `<div class="cal-views" role="group" aria-label="Calendar view">${["month", "week", "list"].map(v => `<button type="button" class="cal-vbtn" data-act="calSetView" data-id="${v}" aria-pressed="${v === view}">${label[v]}</button>`).join("")}</div>`;
  let range = "";
  if(view === "month") range = calDate(S.calDay).toLocaleDateString(LOC, {month:"long", year:"numeric"});
  else if(view === "week"){ const a = calWeekStart(S.calDay), b = calAddDays(a, 6); range = `${a.toLocaleDateString(LOC, {month:"short", day:"numeric"})} – ${b.toLocaleDateString(LOC, {month:"short", day:"numeric", year:"numeric"})}`; }
  const nav = view === "list" ? "" : `<button type="button" class="btn ghost sm cal-arrow" data-act="calNav" data-d="-1" aria-label="${view === "month" ? "Previous month" : "Previous week"}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 6l-6 6 6 6"/></svg></button>
      <button type="button" class="btn ghost sm cal-arrow" data-act="calNav" data-d="1" aria-label="${view === "month" ? "Next month" : "Next week"}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6l6 6-6 6"/></svg></button>
      <h2 class="cal-range" id="cal-range" aria-live="polite">${esc(range)}</h2>`;
  const pill = (g, v, name, color) => { const on = !p[g].includes(v); return `<button type="button" class="cal-pill" data-act="calToggle" data-g="${g}" data-id="${esc(v)}" aria-pressed="${on}" style="--c:${color}"><i aria-hidden="true"></i>${esc(name)}</button>`; };
  const teams = calTeamList(), kinds = ["team", fam ? "home" : null, "meet"].filter(Boolean);
  const kindName = {team:"Team sessions", home:"Home sessions", meet:"Meetings"};
  const filt = `<div class="cal-filt" role="group" aria-label="Calendar filters">
      ${fam && kids.length > 1 ? `<div class="cal-fgrp"><span class="cal-flbl">Players</span>${kids.map(k => pill("kids", k.id, k.name, "var(--brand-rule)")).join("")}</div>` : ""}
      ${teams.length > 1 ? `<div class="cal-fgrp"><span class="cal-flbl">Teams</span>${teams.map(t => pill("teams", t.id, t.name, calTeamColor(t.id))).join("")}</div>` : ""}
      <div class="cal-fgrp"><span class="cal-flbl">Show</span>${kinds.map(k => pill("kinds", k, kindName[k], k === "team" ? (teams.length === 1 ? calTeamColor(teams[0].id) : "#e8edf5") : CAL_KIND_COLOR[k])).join("")}</div>
    </div>`;
  const bar = `<div class="card cal-bar"><div class="cal-bar-row">${views}<div class="cal-navgrp">${nav}</div><div class="cal-bar-end"><button type="button" class="btn sm cal-todaybtn" data-act="calToday">Today</button>
      <label class="cal-jump small" for="cal-jump"><span>Go to date</span><input type="date" id="cal-jump" data-change="calJump" value="${esc(S.calDay)}"></label></div></div>${filt}</div>`;
  let main = "";
  if(view === "month"){
    const d0 = calDate(S.calDay), first = new Date(d0.getFullYear(), d0.getMonth(), 1, 12), start = calWeekStart(calKey(first));
    let rows = "";
    for(let w = 0; w < 6; w++){
      let cells = "";
      for(let d = 0; d < 7; d++){
        const day = calAddDays(start, w * 7 + d), k = calKey(day), es = byDay[k] || [], out = day.getMonth() !== first.getMonth();
        cells += `<td class="${out ? "out" : ""}${k === today ? " today" : ""}">
          <button type="button" class="cal-dn" data-act="calDayOpen" data-id="${k}" aria-label="${esc(calLong(k))}${es.length ? `, ${es.length} ${es.length > 1 ? "events" : "event"}` : ", nothing planned"}">${day.getDate()}</button>
          <div class="cal-cell">${es.slice(0, 3).map(calChipHtml).join("")}${es.length > 3 ? `<button type="button" class="cal-more2" data-act="calDayOpen" data-id="${k}">+${es.length - 3} more</button>` : ""}</div>
          ${es.length ? `<span class="cal-dots2" aria-hidden="true">${es.slice(0, 4).map(e => `<i style="--c:${calColor(e)}"></i>`).join("")}</span>` : ""}</td>`;
      }
      rows += `<tr>${cells}</tr>`;
      if(calAddDays(start, (w + 1) * 7).getMonth() !== first.getMonth() && w >= 3) break;
    }
    main = `<table class="cal-mgrid"><caption class="sr-only">${esc(range)}</caption><thead><tr>${CAL_WEEKDAYS().map(d => `<th scope="col"><abbr title="${esc(d.toLocaleDateString(LOC, {weekday:"long"}))}">${esc(d.toLocaleDateString(LOC, {weekday:"short"}))}</abbr></th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
  } else if(view === "week"){
    const a = calWeekStart(S.calDay);
    main = `<div class="cal-week">${[...Array(7)].map((_, i) => { const day = calAddDays(a, i), k = calKey(day), es = byDay[k] || [];
      return `<section class="cal-wcol${k === today ? " today" : ""}" aria-label="${esc(calLong(k))}">
        <h3 class="cal-wh"><span>${esc(day.toLocaleDateString(LOC, {weekday:"short"}))}</span><button type="button" class="cal-dn" data-act="calDayOpen" data-id="${k}" aria-label="${esc(calLong(k))}">${day.getDate()}</button></h3>
        <div class="cal-wbody">${es.map(calCardHtml).join("") || `<span class="cal-wnone">Nothing planned</span>`}</div></section>`; }).join("")}</div>`;
  } else {
    const from = S.calDay, list = evs.filter(e => e.day >= from), n = S.calListN || 40, shown = list.slice(0, n);
    let html = "", mon = "";
    shown.forEach(e => { const m = calDate(e.day).toLocaleDateString(LOC, {month:"long", year:"numeric"});
      if(m !== mon){ html += `${mon ? "</ul>" : ""}<h3 class="cal-mh">${esc(m)}</h3><ul class="cal-rows">`; mon = m; }
      html += calRowHtml(e); });
    if(mon) html += "</ul>";
    main = `<p class="small muted cal-from">${from === today ? "From today" : `From ${esc(calLong(from))}`}</p>`
      + (html || `<div class="empty"><p>Nothing planned from this day on.${fam && !S.calMissing ? " Add a home session to get started." : ""}</p></div>`)
      + (list.length > n ? `<div><button class="btn" data-act="calMoreList">Show more</button></div>` : "");
  }
  return `${head}${missing}${bar}<section class="card cal-main cal-v-${view}" aria-labelledby="${view === "list" ? "cal-lh" : "cal-range"}">${view === "list" ? `<h2 class="sr-only" id="cal-lh">Upcoming events</h2>` : ""}${main}</section>`;
}
/* pop-ups: one event, or everything on a day */
function calFind(ds){ return calEvents("cal").find(e => e.kind === ds.k && e.id === ds.id); }
function calActsHtml(e){
  const fam = !isStaff();
  if(e.kind === "team") return `${(e.blocks || []).length ? `<button class="btn primary sm" data-act="calView" data-id="${esc(e.id)}">View session</button>` : ""}${isStaff() ? `<button class="btn sm" data-act="calOpenPlan" data-id="${esc(e.id)}">Open plan</button>` : ""}`;
  if(e.kind === "home") return fam ? `<button class="btn sm${e.done ? " primary" : ""}" data-act="homeDone" data-id="${esc(e.id)}" aria-pressed="${e.done}">${e.done ? "✓ Done" : "Mark done"}</button>
      <button class="btn ghost sm" data-act="modal" data-m="homeSess" data-id="${esc(e.id)}">Edit</button>
      <button class="btn ghost sm" data-act="homeDel" data-id="${esc(e.id)}">Delete</button>` : "";
  return `<button class="btn sm" data-act="calMeet" data-id="${esc(e.id)}">Open meeting room</button>`;
}
const CAL_ICO = {
  day:`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  time:`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  drills:`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l6 17H6z"/><path d="M8.5 14h7"/></svg>`};
MODALS.calEvent = ds => {
  const e = calFind(ds);
  if(!e) return `<h2>Event not found</h2><p class="muted">It may have been moved or deleted.</p>`;
  const acts = calActsHtml(e), who = calWho(e);
  const n = e.kind === "team" ? (e.blocks || []).length : e.kind === "home" ? (e.drills || []).length : -1;
  return `<div class="cal-pop" style="--c:${calColor(e)}">
    <span class="cal-tag cal-tag-c"><i aria-hidden="true"></i>${esc(who || CAL_KIND[e.kind])}</span>
    <h2>${esc(calName(e))}</h2>
    <ul class="cal-pop-meta">
      <li>${CAL_ICO.day}<span>${esc(calLong(e.day))}</span></li>
      <li>${CAL_ICO.time}<span>${esc(calRange(e))}${e.minutes ? ` <span class="muted">(${e.minutes} min)</span>` : ""}</span></li>
      ${e.location ? `<li>${CAL_PIN}<span>${esc(e.location)}</span></li>` : ""}
      ${n >= 0 ? `<li>${CAL_ICO.drills}<span>${n === 0 ? "No drills yet" : esc(e.kind === "home" ? calTitle(e) : (n === 1 ? "1 drill" : n + " drills"))}</span></li>` : ""}
    </ul>
    ${(e.focus || []).length ? `<div class="chips"><span class="small muted">Focus:</span>${e.focus.map(k => `<span class="chip">${esc(SKILL_LABEL[k] || k)}</span>`).join("")}</div>` : ""}
    ${e.note ? `<p class="small muted">${esc(e.note)}</p>` : ""}
    ${e.hidden ? `<p class="small muted">Only coaches see this session. Families don't.</p>` : ""}
    ${acts ? `<div class="row cal-ev-acts">${acts}</div>` : ""}
  </div>`;
};
MODALS.calDay = ds => {
  const k = ds.id, es = calShown().filter(e => e.day === k), today = calKey(new Date()), fam = !isStaff();
  return `<h2>${esc(calLong(k))}</h2>
    ${es.length ? `<ul class="cal-rows">${es.map(calRowHtml).join("")}</ul>` : `<p class="muted">Nothing planned for this day.</p>`}
    <div class="row">${fam && calKids().length && k >= today && !S.calMissing ? `<button class="btn sm primary" data-act="modal" data-m="homeSess" data-day="${k}">Add home session</button>` : ""}${!fam && k >= today ? `<button class="btn sm" data-act="calPlanDay" data-id="${k}">Add team session</button>` : ""}<button class="btn sm ghost" data-act="close">Close</button></div>`;
};
ACTS.calOpen = ds => openModal(MODALS.calEvent(ds));
ACTS.calDayOpen = ds => openModal(MODALS.calDay(ds));
ACTS.calSetView = ds => { calPrefs().view = ds.id; S.calListN = 40; calSavePrefs(); render(); const b = document.querySelector(`[data-act="calSetView"][data-id="${ds.id}"]`); if(b) b.focus(); };
ACTS.calNav = ds => { const d = calDate(S.calDay), n = Number(ds.d);
  if(calPrefs().view === "month") S.calDay = calKey(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); else S.calDay = calKey(calAddDays(d, 7 * n));
  render(); const b = document.querySelector(`[data-act="calNav"][data-d="${ds.d}"]`); if(b) b.focus(); };
ACTS.calToday = () => { S.calDay = calKey(new Date()); render(); const b = document.querySelector('[data-act="calToday"]'); if(b) b.focus(); };
ACTS.calToggle = ds => { const p = calPrefs(), g = ds.g, v = ds.id; p[g] = p[g].includes(v) ? p[g].filter(x => x !== v) : [...p[g], v]; calSavePrefs(); render();
  const b = document.querySelector(`[data-act="calToggle"][data-g="${g}"][data-id="${CSS.escape(v)}"]`); if(b) b.focus(); };
ACTS.calMoreList = () => { S.calListN = (S.calListN || 40) + 40; render(); };
ACTS.calMeet = ds => { closeModal(); ACTS.notifOpen(ds); };
ACTS.calPlanDay = ds => { closeModal(); S.calDay = ds.id; ACTS.calPlan(); };
/* "Add to my calendar": a calendar file (.ics) with the events shown, for a phone or computer calendar */
ACTS.calIcs = () => {
  const from = calKey(calAddDays(new Date(), -30)), z = n => calPad(n);
  const stamp = d => `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}T${z(d.getHours())}${z(d.getMinutes())}00`;
  const txt = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const now = new Date(), utc = `${now.getUTCFullYear()}${z(now.getUTCMonth() + 1)}${z(now.getUTCDate())}T${z(now.getUTCHours())}${z(now.getUTCMinutes())}00Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NextPass//Calendar//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:NextPass"];
  calShown().filter(e => e.day >= from).forEach(e => {
    lines.push("BEGIN:VEVENT", `UID:${e.kind}-${e.id}@nextpasssoccer.com`, `DTSTAMP:${utc}`);
    if(e.timed){ lines.push(`DTSTART:${stamp(new Date(e.at))}`, `DTEND:${stamp(new Date(calEnd(e) > e.at ? calEnd(e) : e.at + 3600000))}`); }
    else { const n = calAddDays(calDate(e.day), 1); lines.push(`DTSTART;VALUE=DATE:${e.day.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${calKey(n).replace(/-/g, "")}`); }
    const who = calWho(e);
    lines.push(`SUMMARY:${txt(calName(e) + (e.kind === "home" ? ": " + calTitle(e) : "") + (who ? ` (${who})` : ""))}`);
    if(e.location) lines.push(`LOCATION:${txt(e.location)}`);
    if(e.kind === "team" && (e.blocks || []).length) lines.push(`DESCRIPTION:${txt(e.blocks.map((b, i) => `${i + 1}. ${blockTitle(b)} (${Number(b.minutes) || 0} min)`).join("\n"))}`);
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], {type:"text/calendar"}), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "nextpass-calendar.ics"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("Calendar file downloaded. Open it to add the events to your calendar.");
};
/* a team session's plan, read-only: what players will do at practice */
function calSessionView(e, back){
  const sum = (e.blocks || []).reduce((n, b) => n + (Number(b.minutes) || 0), 0);
  const when = [calLong(e.day), e.timed ? calTime(e.at) : "", sum ? `${sum} min planned` : e.minutes ? e.minutes + " min" : ""].filter(Boolean).join(" · ");
  const kids = calKids(), team = isStaff() ? myTeams().length > 1 : new Set(kids.map(k => k.teamId)).size > 1;
  let start = 0;
  const blocks = (e.blocks || []).map((b, i) => {
    const dr = b.custom ? null : blockDrill(b), from = start; start += Number(b.minutes) || 0;
    return `<li class="card stack vs-block">
      <div class="row between top-al"><h2 class="vs-t"><span class="vs-n">${i + 1}</span>${esc(blockTitle(b))}</h2>
        <span class="row td-pills">${dr ? `${lvlPill(dr)}<span class="pill plain">${esc(dr.phase)}</span>` : ""}<span class="pill plain">${esc(String(Number(b.minutes) || 0))} min</span></span></div>
      ${b.notes ? `<p class="vs-note"><b>Coach's note:</b> ${esc(b.notes)}</p>` : ""}
      ${dr ? `<div class="vs-body"><div class="tdiag-w">${diagramSvg(dr)}</div>
        <div class="stack" style="gap:8px"><p class="dgoal">${esc(dr.summary)}</p>
          <div class="trains small"><span class="muted">Works on:</span> ${(dr.skills || []).map(k => esc(SKILL_LABEL[k] || k)).join(" · ")}</div>
          ${teamDrillDetails(dr)}</div></div>` : ""}
    </li>`; }).join("");
  return `<button class="btn ghost back" data-act="${back ? back.act : "calBack"}">${back ? back.label : "← Calendar"}</button>
  <div class="stack vs-head" style="gap:6px">
    <span class="cal-kind">Team session</span>
    <h1>${esc(e.title)}</h1>
    <p class="muted">${esc(when)}${team && e.teamId ? " · " + esc(teamName(e.teamId)) : ""}</p>
    ${e.location ? `<p class="cal-place"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(e.location)}</p>` : ""}
    ${(e.focus || []).length ? `<div class="chips"><span class="small muted">Focus:</span>${e.focus.map(k => `<span class="chip">${esc(SKILL_LABEL[k] || k)}</span>`).join("")}</div>` : ""}
  </div>
  ${isStaff() && e.notes ? `<div class="card stack"><h2>Session notes</h2><p class="small muted">Only coaches see these.</p><p>${esc(e.notes)}</p></div>` : ""}
  <ol class="vs-blocks" aria-label="Session plan">${blocks}</ol>
  ${sum ? `<p class="sess-sum">Total: <b class="num">${sum} minutes</b> planned${e.minutes && e.minutes !== sum ? ` of a ${e.minutes}-minute session` : ""}</p>` : ""}
  ${isStaff() ? `<div><button class="btn" data-act="calOpenPlan" data-id="${esc(e.id)}">Open plan</button></div>` : ""}`;
}
ACTS.calView = ds => { closeModal(); S.view = "calendar"; S.calSession = ds.id; render(); window.scrollTo(0, 0); const h = document.querySelector("main h1"); if(h){ h.tabIndex = -1; h.focus({preventScroll:true}); } };
/* families: Team Training, the practices the coach has planned for the team and put on the calendar */
function trainSessCard(e, next){
  const d = new Date(e.day + "T12:00:00"), kids = calKids(), multi = new Set(kids.map(k => k.teamId)).size > 1;
  const when = [calLong(e.day), e.timed ? calTime(e.at) : "Time not set"].filter(Boolean).join(" · ");
  const blocks = e.blocks || [], mins = blocks.reduce((n, b) => n + (Number(b.minutes) || 0), 0) || e.minutes || 0;
  const plan = !blocks.length ? `<p class="small muted">Your coach hasn't added the drills yet.</p>`
    : next ? `<ol class="tr-blocks" aria-label="Session plan">${blocks.slice(0, 12).map(b => `<li><span>${esc(blockTitle(b))}</span><span class="muted small">${esc(String(Number(b.minutes) || 0))} min</span></li>`).join("")}</ol>`
    : `<p class="small tr-drills"><span class="muted">${blocks.length === 1 ? "1 drill" : blocks.length + " drills"}</span> · ${esc(blocks.slice(0, 3).map(blockTitle).join(" · "))}${blocks.length > 3 ? ` <span class="muted">+${blocks.length - 3} more</span>` : ""}</p>`;
  return `<li class="card tr-sess${next ? " tr-next" : ""}">
    <div class="tr-date" aria-hidden="true"><span>${esc(d.toLocaleDateString(LOC, {weekday:"short"}))}</span><b>${d.getDate()}</b><span>${esc(d.toLocaleDateString(LOC, {month:"short"}))}</span></div>
    <div class="stack tr-body">
      ${next ? `<span class="cal-kind">Next practice</span>` : ""}
      <div class="row between top-al"><h2 class="h3">${esc(e.title)}</h2>${mins ? `<span class="pill plain">${mins} min</span>` : ""}</div>
      <p class="small muted">${esc(when)}${multi && e.teamId ? " · " + esc(teamName(e.teamId)) : ""}</p>
      ${e.location ? `<p class="small cal-place"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(e.location)}</p>` : ""}
      ${(e.focus || []).length ? `<div class="chips"><span class="small muted">Focus:</span>${e.focus.map(k => `<span class="chip">${esc(SKILL_LABEL[k] || k)}</span>`).join("")}</div>` : ""}
      ${plan}
      ${next && blocks.length ? `<p class="small tr-total">Total: <b>${mins} minutes</b> planned</p>` : ""}
      ${blocks.length ? `<div class="row"><button class="btn sm${next ? " primary" : ""}" data-act="trainView" data-id="${esc(e.id)}" aria-label="View session: ${esc(e.title)}">View session</button></div>` : ""}
    </div>
  </li>`;
}
function trainingView(){
  if(famLocked()) return famLockedView("Team Training", "See the practices your coach plans, with every drill you'll do and how long each one takes.");
  if(S.trainSession){ const e = calEvents().find(x => x.kind === "team" && x.id === S.trainSession); if(e) return calSessionView(e, {act:"trainBack", label:"← Team Training"}); S.trainSession = null; }
  const kids = calKids(), today = calKey(new Date());
  const head = `<div class="row between"><div class="stack" style="gap:4px"><h1>Team Training</h1><p class="muted">Your team's upcoming practices and the drills you'll do. Your coach plans these.</p></div>
    ${kids.length ? `<button class="btn" data-act="go" data-view="calendar">Open calendar</button>` : ""}</div>`;
  if(!kids.length) return head + `<div class="locked"><h2>Add your player</h2><p>Create your player's profile first. Then you can find your club and ask to join your team.</p><button class="btn primary" data-act="go" data-view="home">Go to My player</button></div>`;
  if(!kids.some(k => k.teamId)) return head + `<div class="empty"><p><b>Join your team first.</b> Once your player is on a team, the practices your coach plans show up here.</p><button class="btn primary" data-act="go" data-view="home">Go to My player</button></div>`;
  if(S.calMissing) return head + `<div class="card stack"><h2>Team sessions aren't switched on yet</h2><p class="muted">Your club admin needs to run the latest database update. Then your team's practices show up here.</p></div>`;
  const filt = kids.length > 1 ? `<div class="row cal-filters"><label class="f cal-filter" for="cal-kid">Player<select id="cal-kid" data-change="calKid"><option value="all">All players</option>${kids.map(k => `<option value="${esc(k.id)}" ${S.calKid === k.id ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></label></div>` : "";
  const evs = calEvents().filter(e => e.kind === "team");
  const up = evs.filter(e => e.day >= today), past = evs.filter(e => e.day < today).reverse().slice(0, 10);
  const upHtml = up.length ? `<ul class="tr-list" aria-label="Upcoming practices">${trainSessCard(up[0], true)}</ul>
      ${up.length > 1 ? `<h2 class="tr-h">Coming up</h2><ul class="tr-list">${up.slice(1, 13).map(e => trainSessCard(e, false)).join("")}</ul>` : ""}`
    : `<div class="empty"><p><b>No practices planned yet.</b> When your coach plans a practice and puts it on the calendar, it shows up here with the drills you'll do.</p></div>`;
  const pastHtml = past.length ? `<details class="card tr-past"><summary><b>Recent practices</b> <span class="muted small">(${past.length})</span></summary><ul class="tr-list">${past.map(e => trainSessCard(e, false)).join("")}</ul></details>` : "";
  return head + filt + upHtml + pastHtml;
}
ACTS.trainView = ds => { S.trainSession = ds.id; render(); window.scrollTo(0, 0); const h = document.querySelector("main h1"); if(h){ h.tabIndex = -1; h.focus({preventScroll:true}); } };
ACTS.trainBack = () => { const id = S.trainSession; S.trainSession = null; render(); const b = document.querySelector(`[data-act="trainView"][data-id="${CSS.escape(id || "")}"]`); if(b) b.focus(); };
ACTS.calBack = () => { const id = S.calSession; S.calSession = null; render(); const b = document.querySelector(`[data-act="calOpen"][data-k="team"][data-id="${CSS.escape(id || "")}"]`) || document.querySelector("main h1"); if(b){ if(b.tagName === "H1") b.tabIndex = -1; b.focus(); } };
ACTS.calDay = ds => { S.calDay = ds.id; render(); };
ACTS.calPlan = () => { S.draft = newDraft(S.calTeam && S.calTeam !== "all" ? S.calTeam : sessTeamId()); const t = calKey(new Date()); S.draft.date = S.calDay && S.calDay >= t ? S.calDay : ""; keepDraft(); S.sessTab = "plan"; ACTS.go({view:"sessions"}); };
ACTS.calOpenPlan = ds => { closeModal(); ACTS.go({view:"sessions"}); ACTS.sessOpen({id:ds.id}); };
ACTS.homeDone = async ds => { const h = (S.homeSessions || []).find(x => x.id === ds.id); if(!h) return; const pop = !!document.querySelector("#modal .cal-pop");
  const ok = await save(() => S.db.collection("homeSessions").doc(h.id).update({done:!h.done, updatedAt:Date.now()}), h.done ? "Marked as not done" : "Nice work. Marked as done.");
  if(ok){ h.done = !h.done; render(); if(pop) openModal(MODALS.calEvent({k:"home", id:h.id})); const b = document.querySelector(`[data-act="homeDone"][data-id="${CSS.escape(ds.id)}"]`); if(b) b.focus(); } };
ACTS.homeDel = async ds => { const ok = await save(() => S.db.collection("homeSessions").doc(ds.id).delete(), "Home session deleted");
  if(ok){ S.homeSessions = (S.homeSessions || []).filter(x => x.id !== ds.id); closeModal(); render(); const h = document.querySelector("main h1"); if(h){ h.tabIndex = -1; h.focus(); } } };
CONFIRM.homeDel = ["Delete this home session?", "It's removed from your calendar.", "Delete"];
/* a home drill's full steps (opened from "How to do it" on its box) */
MODALS.drillHow = ds => {
  const d = drillById(ds.id) || (BUILTIN_DRILLS || []).find(x => x.id === ds.id);
  if(!d) return `<h2>Drill not found</h2>`;
  return `<h2>${esc(d.title)}</h2>
    <div class="dmeta">${[d.category, d.minutes ? d.minutes + " min" : "", d.equipment, levelOf(d)].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("<span aria-hidden=\"true\"> · </span>")}</div>
    ${d.goal ? `<p>${esc(d.goal)}</p>` : ""}
    ${d.feet ? `<p class="feet-line small">${d.feet === "sides" ? "<b>Both sides:</b> work to your left and your right equally, and kick with both feet." : "<b>Both feet:</b> do every set with your strong foot, then repeat it with your weak foot."}</p>` : ""}
    <div class="hdrill d-modal-v">${drillVideo(d)}</div>
    <div class="drill-how-m">${drillStepsHtml(d, {open:true})}</div>
    <div class="row"><button class="btn" data-act="close">Close</button></div>`;
};
MODALS.homeSess = ds => {
  const kids = calKids(), h = ds.id ? (S.homeSessions || []).find(x => x.id === ds.id) : null;
  const today = calKey(new Date());
  const pid = ds.pid || (h && h.playerId) || (S.calKid && S.calKid !== "all" ? S.calKid : (kids.find(k => k.id === S.childId) || kids[0] || {}).id);
  const at = h ? new Date(h.startsAt) : null;
  const day = ds.date || (at ? calKey(at) : ds.day || today), time = ds.time || (at ? calPad(at.getHours()) + ":" + calPad(at.getMinutes()) : "17:00");
  const mins = Number(ds.minutes || (h && h.minutes) || 30), picked = new Set(ds.drills ? ds.drills.split(",").filter(Boolean) : (h ? h.drillIds || [] : []));
  const assigned = assignmentsFor(pid).map(a => drillById(a.drillId)).filter(Boolean);
  const aIds = new Set(assigned.map(d => d.id));
  const box = d => `<label class="check-row small"><input type="checkbox" name="drill" value="${esc(d.id)}" ${picked.has(d.id) ? "checked" : ""}> ${esc(d.title)} <span class="muted">· ${d.minutes} min</span></label>`;
  const lib = BUILTIN_DRILLS.filter(d => !aIds.has(d.id));
  const levels = ["Beginner", "Intermediate", "Advanced"];
  return `<h2>${h ? "Edit home session" : "Schedule a home session"}</h2>
  <form data-form="homeSess" class="stack" data-id="${h ? esc(h.id) : ""}">
    ${kids.length > 1 ? `<label class="f" for="hs-kid">Player<select id="hs-kid" name="pid" data-change="hsKid">${kids.map(k => `<option value="${esc(k.id)}" ${k.id === pid ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></label>` : `<input type="hidden" name="pid" value="${esc(pid || "")}">`}
    <div class="row wrap-f">
      <label class="f" for="hs-date">Date<input type="date" id="hs-date" name="date" required value="${esc(day)}" ${h ? "" : `min="${today}"`}></label>
      <label class="f" for="hs-time">Start time<input type="time" id="hs-time" name="time" required value="${esc(time)}"></label>
      <label class="f" for="hs-min">Length<select id="hs-min" name="minutes">${[15, 20, 30, 45, 60, 90].map(m => `<option value="${m}" ${m === mins ? "selected" : ""}>${m} minutes</option>`).join("")}</select></label>
    </div>
    <fieldset class="hs-drills"><legend>Drills to do <span class="muted small">(up to 10)</span></legend>
      ${assigned.length ? `<p class="small muted">From your coach</p>${assigned.map(box).join("")}` : `<p class="small muted">No drills assigned by the coach yet. Pick any from the Home Drills library below.</p>`}
      <details ${assigned.length ? "" : "open"}><summary>More from the Home Drills library</summary>
        ${levels.map(lv => { const ds2 = lib.filter(d => d.level === lv); return ds2.length ? `<p class="small muted hs-lv">${lv}</p>${ds2.map(box).join("")}` : ""; }).join("")}
      </details>
    </fieldset>
    ${h ? "" : `<label class="f" for="hs-rep">Repeat<select id="hs-rep" name="repeat"><option value="1">Just this once</option><option value="4">Every week for 4 weeks</option><option value="8">Every week for 8 weeks</option></select></label>`}
    <label class="f" for="hs-note">Note <span class="muted small">(optional)</span><textarea id="hs-note" name="note" rows="2" maxlength="500" placeholder="e.g. In the backyard after homework">${esc(h ? h.note || "" : ds.note || "")}</textarea></label>
    <div class="row"><button class="btn primary" type="submit">${h ? "Save changes" : "Save home session"}</button><button class="btn" type="button" data-act="close">Cancel</button></div>
  </form>`;
};
FORMS.homeSess = async (fd, form) => {
  const pid = fd.get("pid"), date = String(fd.get("date") || ""), time = String(fd.get("time") || "");
  if(!pid) return toast("Add your player first.", true);
  if(!date || !time) return toast("Pick a date and a start time.", true);
  const drills = fd.getAll("drill").map(String);
  if(drills.length > 10) return toast("Pick up to 10 drills for one session.", true);
  const startsAt = new Date(date + "T" + time).getTime(); if(isNaN(startsAt)) return toast("Pick a date and a start time.", true);
  const editId = form && form.dataset.id, rep = editId ? 1 : Math.max(1, Math.min(8, Number(fd.get("repeat")) || 1));
  const base = {playerId:pid, minutes:Number(fd.get("minutes")) || 30, drillIds:drills, note:String(fd.get("note") || "").trim().slice(0, 500), updatedAt:Date.now()};
  closeModal();
  const ok = await save(async () => {
    if(editId) return S.db.collection("homeSessions").doc(editId).update({...base, startsAt});
    for(let i = 0; i < rep; i++){ const d = new Date(startsAt); d.setDate(d.getDate() + 7 * i);
      await S.db.collection("homeSessions").doc(crypto.randomUUID()).set({...base, startsAt:d.getTime(), done:false, createdBy:S.uid, createdAt:Date.now()}); }
  }, editId ? "Home session updated" : rep > 1 ? `${rep} home sessions added to the calendar` : "Home session added to the calendar");
  if(ok){ await loadKey("homeSessions"); S.calDay = date; S.calMonth = date.slice(0, 7); render(); }
};

/* ---------- home screens: one simple page per role, the logo brings you back ----------
   Each card answers one question (what's next, what to work on, how am I doing,
   who wrote to me) and has one or two plain actions. */
const HOME_IC = {
  cal:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  ball:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M21 10l-5 0M3 10l5 0M7 19l2.5-4.5M17 19l-2.5-4.5"/></svg>`,
  chart:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
  chat:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>`,
  star:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>`,
  search:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>`,
  clip:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>`,
  user:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>`,
  flag:`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>`
};
function homeCard(id, ic, title, body, acts, tone){
  return `<section class="card stack home-card${tone ? " hc-" + tone : ""}" aria-labelledby="hc-${id}">
    <h2 id="hc-${id}" class="hc-h"><span class="hc-ic" aria-hidden="true">${HOME_IC[ic]}</span>${title}</h2>
    ${body}
    ${acts ? `<div class="row hc-acts">${acts}</div>` : ""}
  </section>`;
}
/* the next few things on the calendar, short */
function homeComing(n){
  const now = Date.now(), today = calKey(new Date());
  const evs = calEvents().filter(e => (e.timed ? e.at >= now - 3600e3 : e.day >= today) && !(e.kind === "home" && e.done)).slice(0, n);
  if(!evs.length) return `<p class="muted">Nothing on the calendar yet.</p>`;
  return `<ul class="home-list">${evs.map(e => {
    const when = [e.day === today ? "Today" : calShort(e.day), e.timed ? calTime(e.at) : ""].filter(Boolean).join(" · ");
    const what = e.kind === "home" ? ((e.drills || []).map(id => (drillById(id) || {}).title).filter(Boolean).slice(0, 2).join(", ") || "Home training") : e.title || CAL_KIND[e.kind];
    return `<li class="home-ev k-${e.kind}"><span class="cal-kind">${CAL_KIND[e.kind]}</span><span class="home-ev-t">${esc(what)}</span><span class="small muted">${esc(when)}</span>
      ${e.kind === "team" && (e.blocks || []).length ? `<button class="btn ghost sm" data-act="calView" data-id="${esc(e.id)}" aria-label="View session: ${esc(e.title)}">View session</button>` : ""}</li>`; }).join("")}</ul>`;
}
function homeMessages(){
  const n = inboxUnread(), t = myTeams()[0], last = t ? teamMsgs(t.id).slice(-1)[0] : null;
  return `<p class="home-big">${n ? `<b>${n}</b> new` : "No new messages"}</p>
    ${last ? `<p class="small muted home-clip">${esc(t.name)}: ${esc((last.authorName || "") + ": " + last.text)}</p>` : ""}`;
}
function homeHead(line){ return `<div class="stack" style="gap:4px"><h1>Home</h1>${line ? `<p class="muted">${esc(line)}</p>` : ""}</div>`; }

function dashView(){
  if(isScout()) return scoutHome();
  return isStaff() ? coachHome() : familyDash();
}

/* players and parents */
function familyDash(){
  const kids = calKids();
  if(!kids.length) return homeHead(S.me.name || "") + `<div class="home-grid">${homeCard("add", "user", "Add your player",
    `<p>Create your player's profile first. Then you can find your club and ask to join your team.</p>`,
    `<button class="btn primary" data-act="modal" data-m="addChild">Add player</button>`)}</div>`;
  const p = kids.find(k => k.id === S.childId) || kids[0];
  const line = [p.name, p.clubId ? teamName(p.teamId) : "", clubNameOf(p)].filter(Boolean).join(" · ");
  /* this week's drills: from the coach first, otherwise picked from the latest review */
  const as = assignmentsFor(p.id).map(a => ({a, d:drillById(a.drillId)})).filter(x => x.d);
  const rec = as.length ? null : recommendFor(p.id, 3);
  const drills = as.length
    ? `<ul class="home-list">${as.slice(0, 4).map(({a, d}) => { const n = doneThisWeek(a), t = a.perWeek || 3;
        return `<li class="home-dr"><span class="home-ev-t">${esc(d.title)}</span><span class="small ${n >= t ? "good-t" : "muted"}">${n >= t ? "✓ " : ""}${n} of ${t} this week</span></li>`; }).join("")}</ul>
       ${as.length > 4 ? `<p class="small muted">and ${as.length - 4} more</p>` : ""}`
    : rec && rec.picks.length
      ? `<p class="small muted">Picked from the latest review.</p><ul class="home-list">${rec.picks.map(x => `<li class="home-dr"><span class="home-ev-t">${esc(x.drill.title)}</span><span class="small muted">${esc(x.drill.minutes)} min · ${esc(x.drill.level)}</span></li>`).join("")}</ul>`
      : `<p class="muted">No drills yet. Your coach can assign some, or pick any from the Home Drills library.</p>`;
  /* latest review */
  const rs = reviewsFor(p.id), last = rs[rs.length - 1], o = overall(last);
  const review = last
    ? `<div class="overall">${lvlHtml(o, "big")}<span class="muted">overall</span></div>
       <p class="small muted">${fmtDate(last.date)}${last.coachName ? " · " + esc(last.coachName) : ""}</p>
       ${(last.strengths || []).length ? `<div class="chips"><span class="small muted">Strengths:</span>${last.strengths.slice(0, 3).map(t => `<span class="chip str">${esc(t)}</span>`).join("")}</div>` : ""}
       ${(last.improve || []).length ? `<div class="chips"><span class="small muted">Work on:</span>${last.improve.slice(0, 3).map(t => `<span class="chip imp">${esc(t)}</span>`).join("")}</div>` : ""}`
    : `<p class="muted">No review yet. Once your coach reviews ${esc(p.name.split(" ")[0])}, it shows up here.</p>`;
  const ni = newInterest().length;
  return homeHead(line) + `${kids.length > 1 ? `<div class="row">${playerSelect(kids, p, false)}</div>` : ""}
  ${p.clubId ? "" : teamStatusHtml(p)}
  <div class="home-grid">
    ${homeCard("cal", "cal", "Coming up", homeComing(3), `<button class="btn primary" data-act="go" data-view="calendar">Open calendar</button>${S.calMissing ? "" : `<button class="btn" data-act="modal" data-m="homeSess">Schedule a home session</button>`}`)}
    ${homeCard("drills", "ball", "This week's drills", drills, `<button class="btn primary" data-act="go" data-view="drills">Open Home Drills</button>`, "turf")}
    ${homeCard("review", "chart", "Latest review", review, last ? `<button class="btn" data-act="homeReview">See full review and progress</button>` : "")}
    ${homeCard("msg", "chat", "Messages", homeMessages(), `<button class="btn" data-act="openInbox">Open messages</button>`)}
    ${homeCard("rec", "flag", "Recruiting", `<p class="home-big">${ni ? `<b>${ni}</b> new from coaches and scouts` : "No new interest yet"}</p>`, `<button class="btn" data-act="go" data-view="recruit">Open Recruiting</button>`, "rust")}
  </div>
  ${p.clubId && p.teamId ? hlGallery(p.teamId, {limit:6}) : ""}`;
}

/* coaches and club admins */
function coachHome(){
  const teams = myTeams(), ids = new Set(teams.map(t => t.id));
  const players = S.players.filter(p => ids.has(p.teamId));
  const due = players.map(p => ({p, st:reviewStatus(p.id)})).filter(x => x.st.cls !== "good")
    .sort((a, b) => (a.st.cls === "bad" ? 0 : 1) - (b.st.cls === "bad" ? 0 : 1) || String(a.p.name).localeCompare(String(b.p.name)));
  const req = pendingRequests().length;
  const team = teams.find(t => t.id === S.homeTeam) || teams.find(t => myCoachTeamIds().includes(t.id)) || teams[0];
  let recs = [], F = null;
  if(team){ F = teamFocus(team.id); const saved = S.draft, age = ageOfTeam(team); S.draft = null; recs = recommendTeamDrills(F, defaultFocus(F), age, 3); S.draft = saved;
    /* no reviews yet: a warm-up, a main practice and a game that suit the team's age */
    if(!recs.length) recs = [["Warm-up"], ["Technical", "Possession"], ["Game"]].map(ph => TEAM_DRILLS.filter(d => ph.includes(d.phase) && tdAgeOk(d, age) && d.id !== "t-cooldown")
      .sort((x, y) => levelFit(y, age) - levelFit(x, age) || x.minutes - y.minutes)[0]).filter(Boolean).map(d => ({d})); }
  const tile = (n, l, warn) => `<div class="card tile"><div class="big num"${warn && n ? ' style="color:var(--warn)"' : ""}>${n}</div><div class="lbl">${l}</div></div>`;
  const reviews = due.length
    ? `<ul class="home-list">${due.slice(0, 5).map(({p, st}) => `<li class="home-pl"><span class="home-ev-t">${esc(p.name)}</span><span class="small muted">${esc(teamName(p.teamId))}</span><span class="pill ${st.cls}">${st.txt}</span>
        <button class="btn sm" data-act="open" data-id="${esc(p.id)}" aria-label="Review ${esc(p.name)}">Review</button></li>`).join("")}</ul>
       ${due.length > 5 ? `<p class="small muted">and ${due.length - 5} more</p>` : ""}`
    : `<p class="muted">${players.length ? "Everyone's reviews are up to date." : "No players on your teams yet. Share your team's invite link from My Teams."}</p>`;
  const drills = team
    ? `${teams.length > 1 ? `<label class="f small inline-f" for="home-team">Team<select id="home-team" data-change="homeTeam">${teams.map(t => `<option value="${esc(t.id)}" ${t.id === team.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label>` : ""}
       <p class="small muted">${F && F.reviewed ? "Matched to what the latest reviews show this team needs." : "Suited to the team's age. Review players for sharper picks."}</p>
       ${recs.length ? `<ul class="home-list">${recs.map(x => `<li class="home-dr"><span class="home-ev-t">${esc(x.d.title)}</span><span class="small muted">${esc(x.d.phase)} · ${esc(x.d.minutes)} min</span>
         <button class="btn ghost sm" data-act="modal" data-m="tdrill" data-id="${esc(x.d.id)}" aria-label="Details for ${esc(x.d.title)}">Details</button></li>`).join("")}</ul>` : ""}`
    : `<p class="muted">Add a team to get drill picks.</p>`;
  /* tabs: Getting started (until it's all done) · Overview · Teams (club admins) · Reviews to do · Team drills (not for directors) */
  const overviewHtml = () => `<div class="grid3 tiles-row">${tile(teams.length, teams.length === 1 ? "Team" : "Teams")}${tile(players.length, players.length === 1 ? "Player" : "Players")}${tile(due.length, "Need a review", true)}</div>
  <div class="home-grid">
    ${homeCard("cal", "cal", "Coming up", homeComing(3), `<button class="btn primary" data-act="go" data-view="calendar">Open calendar</button><button class="btn" data-act="calPlan">Plan a team session</button>`)}
    ${homeCard("msg", "chat", "Messages", homeMessages(), `<button class="btn" data-act="openInbox">Open messages</button>`)}
  </div>`;
  const setup = setupCard(true), admin = isAdmin(), dir = isDirector();
  const tabs = [setup ? "setup" : null, "overview", admin ? "teams" : null, "reviews", dir ? null : "drills"].filter(Boolean);
  const tab = tabs.includes(S.homeTab) ? S.homeTab : setup && !setupHidden() ? "setup" : "overview";
  const alert = req ? `<div class="card home-alert row between"><p><b>${req}</b> ${req === 1 ? "player asked" : "players asked"} to join a team.</p><button class="btn primary" data-act="go" data-view="roster">See requests</button></div>` : "";
  const body = tab === "setup" ? setup
    : tab === "teams" ? clubTeamsCard()
    : tab === "overview" && admin ? clubAttention() + overviewHtml()
    : tab === "reviews" ? `<div class="home-grid one">${homeCard("rev", "clip", "Reviews to do", reviews, `<button class="btn" data-act="go" data-view="roster">See all players</button>`, due.length ? "rust" : "")}</div>`
    : tab === "drills" ? `<div class="home-grid one">${homeCard("drills", "ball", "Recommended team drills", drills, `<button class="btn primary" data-act="homeDrills">Open Team Drills</button>`, "turf")}</div>`
    : overviewHtml();
  return homeHead((S.club || {}).name || "")
    + tabRow("Home sections", "homeTab", tab, [setup ? ["setup", "Getting started"] : null, ["overview", "Overview"], admin ? ["teams", `Teams (${S.teams.length})`] : null, ["reviews", `Reviews to do${due.length ? ` (${due.length})` : ""}`], dir ? null : ["drills", "Team drills"]])
    + alert + body;
}

/* college coaches and pro scouts */
function scoutHome(){
  const sec = mySection(), all = S.shortlist || [], c = S.college || {}, ps = S.pro || {};
  const who = sec === "college" ? [c.school, c.program, c.division].filter(Boolean).join(" · ") : [ps.org, ps.orgType].filter(Boolean).join(" · ");
  const counts = SL_STATUS.map(([k, l]) => [l, all.filter(x => x.status === k).length]).filter(([, n]) => n);
  const recent = all.slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)).slice(0, 3);
  return homeHead(who) + `<div class="home-grid">
    ${homeCard("find", "search", "Find players", `<p>${SCOUT_COPY[sec].intro}</p>`, `<button class="btn primary" data-act="go" data-view="scout">Find players</button>`)}
    ${homeCard("sl", "star", "Shortlist", all.length
      ? `<p class="home-big"><b>${all.length}</b> ${all.length === 1 ? "player" : "players"}</p>
         ${counts.length ? `<div class="chips">${counts.map(([l, n]) => `<span class="chip">${esc(l)} ${n}</span>`).join("")}</div>` : ""}
         <ul class="home-list">${recent.map(x => `<li class="home-dr"><span class="home-ev-t">${esc(x.name)}</span></li>`).join("")}</ul>`
      : `<p class="muted">Your shortlist is empty. Use ☆ Shortlist on any player in Find players.</p>`,
      `<button class="btn" data-act="go" data-view="shortlist">Open shortlist</button>`, "turf")}
    ${sec === "college" ? homeCard("opps", "flag", "Opportunities", `<p>Post camps, ID days and open spots for players to see.</p>`, `<button class="btn" data-act="go" data-view="opps">Open Opportunities</button>`, "rust") : ""}
    ${homeCard("acct", "user", "Account settings", `<p>${esc(who || (S.me.name || ""))}</p>`, `<button class="btn" data-act="go" data-view="settings">Open settings</button>`)}
  </div>`;
}
ACTS.homeReview = () => { S.ptab = "dev"; ACTS.go({view:"home"}); };
ACTS.homeTab = ds => { S.homeTab = ds.id; render(); };
ACTS.rosterTab = ds => { S.rosterTab = ds.id; render(); };
ACTS.planTab = ds => { S.planTab = ds.id; render(); };
ACTS.homeDrills = () => { S.sessTab = "plan"; ACTS.go({view:"sessions"}); };


/* ---------- payments with Stripe ----------
   Checkout, the billing page and plan changes run in the "billing" Supabase function; only
   Stripe's webhook turns paid access on and off (database update 031). Clubs get a 30-day
   trial; an unpaid club is read-only. Prices: monthly, or yearly (clubs save 10%, Full Access $44.99 a year). */
const LIVE_BILL = ["active", "trialing", "past_due"];
/* launch offer (the billing function gives it): plans started by March 31, 2027 get the first month free;
   Club Unlimited gets the first 3 months free, also when a club switches onto it */
const OFFER_ENDS = Date.parse("2027-04-01T00:00:00-04:00");
const offerOn = () => Date.now() < OFFER_ENDS;
/* shown next to every way to buy: auto-renewal and refunds, said up front */
function renewNote(){
  return `<p class="small muted renew-note">Plans renew automatically every month or year until you cancel. Cancel any time before your renewal date in Manage billing. Payments are non-refundable. See the <a href="/terms">Terms of Use</a>.</p>`;
}
function buyNotes(){ return offerNote() + renewNote(); }
function offerNote(){
  if(!offerOn()) return "";
  return `<div class="banner offer-note" role="note"><span><b>Through March 31: your first month is free${S.uid && !isStaff() ? "" : " (the first 3 months on Club Unlimited)"}.</b> Add a card at checkout. You won't be charged until your free time ends, and if you cancel before then you pay nothing. For new plans; one offer per club or family.</span></div>`;
}
const FULL_YEAR = 44.99;
/* every price is shown per month */
const cents = n => "$" + n.toFixed(2);
/* club plans: yearly is 10% off, shown per month */
const clubYear = (k, n) => Math.round(planBilled(k, n) * planOf(k).year * 100) / 100;
const clubPerMonth = (k, n, yearly) => yearly ? Math.round(clubYear(k, n) / 12 * 100) / 100 : planCost(k, n);
const teamRate = (k, yearly) => yearly ? Math.round(planOf(k).year / 12 * 100) / 100 : planOf(k).price;
/* Full Access: $4.99 a month or $44.99 a year, per player */
const fullPerMonth = yearly => yearly ? Math.round(FULL_YEAR / 12 * 100) / 100 : 4.99;
const fullPrice = () => `<div class="price-row"><span class="price">${money(fullPerMonth(S.billInt === "year"))}</span> <span class="muted">per player / month</span></div>
  <p class="small muted bill-how">${S.billInt === "year" ? `Billed ${money(FULL_YEAR)} per player yearly · save 25%` : "Billed monthly"}</p>`;
function clubBill(){
  const c = S.club || {}, end = c.trialEndsAt ? new Date(c.trialEndsAt).getTime() : 0;
  const comped = c.billingStatus === "comped", subLive = LIVE_BILL.includes(c.billingStatus);
  const trialLeft = end > Date.now() ? Math.ceil((end - Date.now()) / 864e5) : 0;
  return {c, comped, subLive, trialLeft, trialEnd:end, interval:c.billingInterval || "month", pastDue:c.billingStatus === "past_due",
    ending:!!c.cancelAtPeriodEnd, periodEnd:c.currentPeriodEnd ? new Date(c.currentPeriodEnd).getTime() : 0,
    known:"billingStatus" in c, paid:c.status !== "approved" || !("billingStatus" in c) || comped || subLive || end > Date.now()};
}
const billDate = ms => fmtDate(new Date(ms).toLocaleDateString("en-CA"));
function intervalToggle(save = "Save 10%"){
  const y = S.billInt === "year";
  return `<div class="bill-int" role="group" aria-label="Billing period">
    <button type="button" class="btn sm${y ? "" : " on"}" data-act="billInt" data-id="month" aria-pressed="${!y}">Monthly</button>
    <button type="button" class="btn sm${y ? " on" : ""}" data-act="billInt" data-id="year" aria-pressed="${y}">Yearly <span class="bill-save">${save}</span></button></div>`;
}
/* ---------- paying per team (updates 051 and 052) ----------
   Every team is paid for by one of its coaches or the club admin, with their own card, at the Team price.
   A club with 10 (or 30) teams can move every team onto the admin's account at the Club Limited
   (or Club Unlimited) price; the admin is told by email and in NextPass when the club gets there.
   Settings > Billing is where all of it happens. */
const memberById = id => id === S.uid ? S.me : (S.members || []).find(m => m.id === id);
const payerLive = id => { const m = id && memberById(id); return !!m && LIVE_BILL.includes(m.teamBillingStatus); };
const mySubLive = () => !!S.me && LIVE_BILL.includes(S.me.teamBillingStatus);
const myTier = () => S.club && S.club.clubPayer === S.uid && ["t20", "t50"].includes(S.club.plan) ? S.club.plan : "team";
const canPayTeam = t => isStaff() && !NO_PRICES && (isAdmin() || myCoachTeamIds().includes(t.id));
function teamPay(t){
  const b = clubBill(), live = payerLive(t.paidBy), m = live ? memberById(t.paidBy) : null;
  return {live, mine:live && t.paidBy === S.uid, by:live ? (t.paidBy === S.uid ? "you" : (m && m.name) || "a coach") : "", comped:b.comped,
    trialLeft:b.trialLeft, trialEnd:b.trialEnd, ok:b.paid || live};
}
function teamPayPill(t){
  const x = teamPay(t);
  if(x.comped) return "";
  if(x.live) return `<span class="pill good">Paid by ${esc(x.by)}</span>`;
  if(x.trialLeft) return `<span class="pill plain">Free trial · ${x.trialLeft} day${x.trialLeft === 1 ? "" : "s"} left</span>`;
  return x.ok ? "" : `<span class="pill warn">🔒 Not paid · read-only</span>${S.view === "settings" ? "" : " " + unlockBtn("btn sm")}`;
}
const payBtn = (t, cls = "") => canPayTeam(t) && !teamPay(t).live && !teamPay(t).comped ? `<button class="btn${cls}" data-act="payTeam" data-id="${esc(t.id)}">Pay for this team</button>` : "";
const paidTeamsOf = mid => (S.teams || []).filter(t => t.paidBy === mid);
const yrPrice = (k, yr) => yr ? `${money(planOf(k).year)} per team, paid in full yearly · save 10%` : `${money(planOf(k).price)} per team / month`;

/* the pay window: one click when you already pay for a team, otherwise one step to Stripe */
ACTS.payTeam = ds => {
  const ids = String(ds.ids || ds.id || "").split(",").filter(Boolean), teams = ids.map(id => S.teams.find(t => t.id === id)).filter(Boolean);
  if(!teams.length) return;
  const names = teams.map(t => t.name).join(", "), n = teams.length, b = clubBill();
  if(mySubLive()){
    const yr = S.me.teamInterval === "year", k = myTier();
    openModal(`<h2>Add ${esc(names)} to your subscription?</h2>
      <p>${n === 1 ? "It's" : "They're"} added to the teams you already pay for: <b>${yr ? money(planOf(k).year) + " a year" : money(planOf(k).price) + " a month"}</b> per team${k === "team" ? "" : ` (${esc(planName(k))})`}.</p>
      <p class="small muted">Stripe adjusts your next payment for the part of this period that's left. Stop any time in Settings > Billing.</p>
      <div class="row"><button class="btn primary" data-act="payTeamGo" data-ids="${esc(ids.join(","))}">Add to my subscription</button><button class="btn" data-act="close">Cancel</button></div>`);
    return;
  }
  const yr = S.billInt === "year", free = b.trialLeft ? b.trialEnd : 0;
  openModal(`<h2>Pay for ${esc(names)}</h2>
    ${intervalToggle()}
    <p class="pay-price"><b>${yrPrice("team", yr)}</b>${n > 1 ? ` · ${n} teams` : ""}</p>
    ${offerOn() ? `<p class="small"><b>Your first month is free</b> (through March 31). Add a card now; nothing is charged until it ends.</p>` : free ? `<p class="small">Nothing is charged until your club's free trial ends on ${billDate(free)}.</p>` : ""}
    <p class="small muted">It's billed to you, with your card, and renews until you cancel in Settings > Billing. Payments are non-refundable (<a href="/terms">Terms</a>).</p>
    <div class="row"><button class="btn primary" data-act="payTeamGo" data-ids="${esc(ids.join(","))}">Continue to secure checkout</button><button class="btn" data-act="close">Cancel</button></div>`);
  S.reModal = () => ACTS.payTeam(ds);
};
ACTS.payTeamGo = async (ds, el) => {
  if(el){ el.disabled = true; el.dataset.label = el.textContent; el.textContent = "One moment…"; }
  try {
    const r = await billing({action:"teams_pay", teams:String(ds.ids).split(","), interval:S.billInt === "year" ? "year" : "month"});
    if(r.url){ goPay(r.url); return; }
    closeModal(); toast("Done. The team is paid for."); await Promise.all([loadMe(), loadKey("teams"), loadKey("members")]); render();
  } catch(e){ toast(errMsg(e), true); if(el){ el.disabled = false; el.textContent = el.dataset.label; } }
};
ACTS.unpayTeam = ds => {
  const t = S.teams.find(x => x.id === ds.id); if(!t) return;
  openModal(`<h2>Stop paying for ${esc(t.name)}?</h2>
    <p>${esc(t.name)} comes off your subscription now. ${clubBill().trialLeft ? "It keeps working during the club's free trial." : "Unless someone else pays for it, the team becomes read-only: everyone can still see everything, but nothing new can be added."}</p>
    <p class="small muted">${paidTeamsOf(S.uid).length === 1 && t.paidBy === S.uid ? "It's your only team, so your subscription stops at the end of the period you've paid for." : "Stripe lowers your next payment."}</p>
    <div class="row"><button class="btn danger" data-act="unpayTeamGo" data-id="${esc(t.id)}">Stop paying</button><button class="btn" data-act="close">Cancel</button></div>`);
};
ACTS.unpayTeamGo = async (ds, el) => {
  if(el) el.disabled = true;
  const ok = await save(() => billing({action:"team_unpay", team:ds.id}), "Done");
  closeModal(); if(ok){ await Promise.all([loadMe(), loadKey("teams"), loadKey("members")]); render(); }
};
/* the club admin: every team onto one club plan */
ACTS.consolidate = ds => {
  const k = ds.id, P = planOf(k), n = S.teams.length, yr = S.billInt === "year", billed = Math.max(n, P.min);
  const others = [...new Set(S.teams.map(t => t.paidBy).filter(id => id && id !== S.uid && payerLive(id)))].map(id => (memberById(id) || {}).name || "a coach");
  openModal(`<h2>Move every team onto ${esc(P.name)}?</h2>
    ${intervalToggle()}
    <p>All ${n} teams on one subscription in your name: <b>${yr ? `${money(P.year)} per team a year (${money(Math.round(billed * P.year * 100) / 100)} a year)` : `${money(P.price)} per team a month (${money(Math.round(billed * P.price * 100) / 100)} a month)`}</b>${billed > n ? `, billed for ${P.min} teams, the plan's minimum` : ""}.</p>
    ${others.length ? `<p>${esc(others.join(", "))} ${others.length === 1 ? "pays" : "pay"} for some teams now. ${others.length === 1 ? "That subscription ends" : "Those subscriptions end"} when you switch, and Stripe credits any unused paid time to ${others.length === 1 ? "their" : "each coach's"} Stripe account.</p>` : ""}
    ${k === "t50" && offerOn() ? `<p><b>The first 3 months are free.</b> Nothing is charged until they end${mySubLive() ? "; Stripe credits any unused time you've already paid for" : ""}. One offer per club admin, through March 31.</p>` : ""}
    <p class="small muted">You can manage or cancel it any time in Settings > Billing.</p>
    <div class="row"><button class="btn primary" data-act="consolidateGo" data-id="${k}">${mySubLive() ? `Switch to ${esc(P.name)}` : "Continue to secure checkout"}</button><button class="btn" data-act="close">Cancel</button></div>`);
  S.reModal = () => ACTS.consolidate(ds);
};
ACTS.consolidateGo = async (ds, el) => {
  if(el){ el.disabled = true; }
  try {
    const r = await billing({action:"consolidate", plan:ds.id, interval:S.billInt === "year" ? "year" : "month"});
    if(r.url){ goPay(r.url); return; }
    closeModal(); toast(`Done. Your club is on ${planName(ds.id)}.`); await Promise.all([loadMe(), loadKey("club"), loadKey("teams"), loadKey("members")]); render();
  } catch(e){ toast(errMsg(e), true); if(el) el.disabled = false; }
};

/* Settings > Billing */
function billingSettings(){
  if(!isStaff()) return familyBilling();
  const b = clubBill(), teams = (S.teams || []).slice().sort((a, c) => String(a.name).localeCompare(String(c.name)));
  const mine = paidTeamsOf(S.uid), me = S.me, live = mySubLive(), yr = me.teamInterval === "year", k = myTier(), P = planOf(k);
  const end = me.teamPeriodEnd ? new Date(me.teamPeriodEnd).getTime() : 0;
  const status = b.comped ? `<div class="card stack"><h2>${APP_NAME} has made ${esc(S.club.name)} free</h2><p>No payment needed for any team.</p></div>`
    : b.trialLeft ? `<div class="banner" role="note"><span><b>Free trial: ${b.trialLeft} day${b.trialLeft === 1 ? "" : "s"} left</b> (until ${billDate(b.trialEnd)}). Every team works until then. Pay for your teams before it ends to keep them running.</span></div>` : "";
  const billed = live ? Math.max(mine.length, P.min) : 0;
  const subCard = NO_PRICES ? `<div class="card stack"><h2>Your subscription</h2><p>${live ? `You pay for ${mine.length} team${mine.length === 1 ? "" : "s"}.` : "You don't pay for any teams."}</p></div>`
    : `<div class="card stack"><h2>Your subscription</h2>
    ${live ? `<p><b>${mine.length} team${mine.length === 1 ? "" : "s"}</b>${k === "team" ? "" : ` on ${esc(P.name)}`} · ${yr ? `${money(Math.round(billed * P.year * 100) / 100)} a year` : `${money(Math.round(billed * P.price * 100) / 100)} a month`}${billed > mine.length ? ` (billed for ${P.min} teams, the plan's minimum)` : ""}</p>
      <p class="small muted">${me.teamBillingStatus === "past_due" ? `<span style="color:var(--warn)">Your last payment didn't go through. Update your card.</span>` : me.teamBillingStatus === "trialing" && end > Date.now() ? `Free until ${billDate(end)}${me.teamCancelAtPeriodEnd ? ". You cancelled, so you won't be charged." : `, then ${yr ? "yearly" : "monthly"}.`}` : end ? `${me.teamCancelAtPeriodEnd ? "Ends" : "Renews"} on ${billDate(end)}.` : ""}</p>
      <div class="row"><button class="btn${me.teamBillingStatus === "past_due" ? " primary" : ""}" data-act="billPortal">Manage billing</button></div>
      <p class="small muted">Manage billing opens Stripe: change your card, see invoices, or cancel.</p>`
      : `<p>You don't pay for any teams yet. Pick a team below: ${money(planOf("team").price)} per team a month, or ${money(planOf("team").year)} a year (save 10%).</p>${me.stripeCustomerId ? `<div class="row"><button class="btn" data-act="billPortal">Past invoices</button></div>` : ""}`}
  </div>`;
  const myUnpaid = teams.filter(t => canPayTeam(t) && !teamPay(t).live && myCoachTeamIds().includes(t.id));
  const rows = teams.map(t => { const x = teamPay(t), coach = myCoachTeamIds().includes(t.id);
    return `<div class="bill-team row between"><span><b>${esc(t.name)}</b>${coach ? ` <span class="small muted">· you coach</span>` : ""}<br>${teamPayPill(t) || `<span class="small muted">Included</span>`}</span>
      <span class="row">${x.mine && !NO_PRICES ? `<button class="btn ghost sm" data-act="unpayTeam" data-id="${esc(t.id)}">Stop paying</button>` : ""}${!x.mine && x.live && isAdmin() && !NO_PRICES ? `<button class="btn ghost sm" data-act="unpayTeam" data-id="${esc(t.id)}">Remove payer</button>` : ""}${payBtn(t, " sm" + (x.ok ? "" : " primary"))}</span></div>`; }).join("");
  const teamsCard = `<div class="card stack"><h2>Teams in ${esc(S.club.name)}</h2>
    <p class="small muted">Each team is paid for by one of its coaches or the club admin. ${isAdmin() ? "You can pay for any team." : "You can pay for the teams you coach."}</p>
    <div class="list">${rows || `<p class="muted">No teams yet.</p>`}</div>
    ${myUnpaid.length > 1 ? `<div><button class="btn primary" data-act="payTeam" data-ids="${esc(myUnpaid.map(t => t.id).join(","))}">Pay for all ${myUnpaid.length} of my unpaid teams</button></div>` : ""}</div>`;
  return status + `<div class="grid2 settings-grid">${subCard}${isAdmin() ? clubPlanOffer() : ""}</div>` + teamsCard
    + `<p class="plan-contact">Questions? <a href="/contact">Contact us</a> for more information.</p>`;
}
/* the club admin: the club plan offer, from 10 teams */
function clubPlanOffer(){
  const n = (S.teams || []).length, c = S.club || {}, onPlan = c.clubPayer === S.uid && ["t20", "t50"].includes(c.plan) && mySubLive();
  if(NO_PRICES) return "";
  if(onPlan) return `<div class="card stack"><h2>Club plan: ${esc(planName(c.plan))}</h2><p>You pay for every team at ${money(planOf(c.plan).price)} per team a month.${c.plan === "t20" && n >= 30 ? "" : ""}</p>
    ${c.plan === "t20" && n >= 30 ? `<p><b>Your club has ${n} teams.</b> Club Unlimited is ${money(planOf("t50").price)} per team.</p>${offerOn() ? `<p class="small"><b>The first 3 months on Club Unlimited are free</b> when you switch by March 31.</p>` : ""}<div><button class="btn primary" data-act="consolidate" data-id="t50">Switch to Club Unlimited</button></div>` : ""}</div>`;
  const k = n >= 30 ? "t50" : n >= 10 ? "t20" : "", save = P => Math.round((1 - P.price / planOf("team").price) * 100);
  if(!k) return `<div class="card stack"><h2>Club plans</h2><p>At <b>10 teams</b> your club can switch to Club Limited: ${money(planOf("t20").price)} per team a month (save ${save(planOf("t20"))}%), with every team on your account. At 30 teams, Club Unlimited is ${money(planOf("t50").price)} per team.</p><p class="small muted">Your club has ${n} team${n === 1 ? "" : "s"}. We'll email you when you get there.</p></div>`;
  const P = planOf(k);
  return `<div class="card stack bill-offer"><h2>Your club qualifies for ${esc(P.name)}</h2>
    <p><b>${n} teams</b>: switch to ${money(P.price)} per team a month instead of ${money(planOf("team").price)} (save ${save(P)}%).</p>
    ${k === "t50" && offerOn() ? `<p class="small"><b>The first 3 months are free</b> when you switch by March 31.</p>` : ""}
    <p class="small muted">Every team moves onto one subscription in your name, and your coaches' own team subscriptions end. Nothing changes until you choose to.</p>
    <div><button class="btn primary" data-act="consolidate" data-id="${k}">Switch to ${esc(P.name)}</button></div></div>`;
}
function familyBilling(){
  const m = S.me || {}, on = !!m.familyPlan, end = m.familyPeriodEnd ? new Date(m.familyPeriodEnd).getTime() : 0;
  if(NO_PRICES) return `<div class="card stack"><h2>Full Access</h2><p>${on ? "Full Access is on." : "Full Access is off."}</p></div>`;
  return `<div class="card stack"><h2>Full Access</h2>
    ${on ? `<p><b>Full Access is on</b>, billed ${m.familyInterval === "year" ? "yearly" : "monthly"}.</p><p class="small muted">${m.familyBillingStatus === "trialing" && end > Date.now() ? `Free until ${billDate(end)}.` : end ? `${m.familyCancelAtPeriodEnd ? "Ends" : "Renews"} on ${billDate(end)}.` : ""}</p>
      <div class="row"><button class="btn" data-act="billPortal">Manage billing</button></div>`
      : `<p>Full Access is included free when your player's team is on a paid ${APP_NAME} plan. Otherwise: ${money(4.99)} per player a month, or ${money(FULL_YEAR)} a year.</p><div class="row"><button class="btn primary" data-act="go" data-view="plans">See Full Access</button>${m.stripeCustomerId ? `<button class="btn" data-act="billPortal">Past invoices</button>` : ""}</div>`}
  </div><p class="plan-contact">Questions? <a href="/contact">Contact us</a> for more information.</p>`;
}

/* ---------- club admins who run the club but don't coach (update 053) ----------
   They aren't made coach of the teams they add; Home gives them a Teams tab and things to sort out. */
const isDirector = () => isAdmin() && !!S.me && S.me.coachesTeams === false;
const coachlessTeams = () => (S.teams || []).filter(t => !coachesOfTeam(t.id).length);
const unpaidTeams = () => clubBill().comped ? [] : (S.teams || []).filter(t => !payerLive(t.paidBy));
function directorSetup(full){
  const b = clubBill(), cl = coachlessTeams(), up = unpaidTeams(), t0 = S.teams.slice().sort((a, c) => String(a.name).localeCompare(String(c.name)))[0];
  const steps = [
    [S.teams.length > 0, "Add your teams", "One for each team, training group or camp. Each holds up to 25 players and 3 coaches.", `<button class="btn sm" data-act="modal" data-m="team">Add a team</button>`],
    [S.teams.length > 0 && !cl.length, "Give every team a coach", cl.length && S.teams.length ? `${cl.length === 1 ? `${esc(cl[0].name)} has` : `${cl.length} teams have`} no coach yet. Send each team its coach invite link: the coach joins straight onto that team.` : "Send each team its coach invite link: the coach joins straight onto that team.", S.teams.length ? `<button class="btn sm" data-act="homeTab" data-id="teams">Invite coaches</button>` : ""],
    [S.players.length > 0, "Get families to join", "Each team's coach (or you) shares the team's family invite link. Families sign up with the team already picked.", setupFamBtn()],
    [b.comped || (S.teams.length > 0 && !up.length), "Set up payment", `Each team is ${money(planOf("team").price)} a month. Pay for every team yourself, or let each team's coach pay for their own team.${S.teams.length >= 10 ? " With 10 teams or more, a club plan costs less per team." : ""}`, NO_PRICES ? "" : `<button class="btn sm" data-act="openBilling">Open Billing</button>`]];
  const done = steps.filter(x => x[0]).length;
  if(done === steps.length) return "";
  const bar = `<div class="setup-bar" role="progressbar" aria-label="Getting started" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${done}"><i style="width:${done / steps.length * 100}%"></i></div>`;
  if(!full && setupHidden()) return `<section class="card setup-card setup-mini" aria-labelledby="setup-h"><div class="row between"><div class="stack" style="gap:6px;flex:1;min-width:180px"><h2 id="setup-h" class="h3">Getting started <span class="small muted">· ${done} of ${steps.length} done</span></h2>${bar}</div><button type="button" class="btn sm" data-act="showSetup" aria-expanded="false">Show steps</button></div></section>`;
  return `<section class="card stack setup-card" aria-labelledby="setup-h">
    <div class="row between"><div class="stack" style="gap:2px"><h2 id="setup-h">Getting started</h2><p class="small muted">Set up ${esc(S.club.name)}: ${done} of ${steps.length} done</p></div>
      <button type="button" class="btn ghost sm" data-act="hideSetup" aria-expanded="true">Hide steps</button></div>
    ${bar}
    <ol class="setup-list">${steps.map(([ok, t, x, btn], i) => `<li class="${ok ? "done" : ""}"><span class="tick" aria-hidden="true">${ok ? "✓" : i + 1}</span>
      <span class="what"><b>${t}</b><span class="sr-only">${ok ? " (done)" : " (to do)"}</span><br><span class="small muted">${x}</span></span>${ok ? "" : btn}</li>`).join("")}</ol>
  </section>`;
}
/* the club admin's Home: what needs sorting out */
function clubAttention(){
  const cl = coachlessTeams(), up = clubBill().paid ? [] : unpaidTeams(), b = clubBill();
  const soon = b.trialLeft && b.trialLeft <= 14 ? unpaidTeams() : [], items = [];
  if(cl.length) items.push(`<li><b>${cl.length === 1 ? `${esc(cl[0].name)} has no coach` : `${cl.length} teams have no coach`}</b> <button class="btn sm" data-act="homeTab" data-id="teams">Invite coaches</button></li>`);
  if(up.length && !NO_PRICES) items.push(`<li><b>${up.length === 1 ? `${esc(up[0].name)} isn't paid for` : `${up.length} teams aren't paid for`}</b> and ${up.length === 1 ? "is" : "are"} read-only ${unlockBtn("btn sm primary")}</li>`);
  else if(soon.length && !NO_PRICES) items.push(`<li><b>Free trial ends in ${b.trialLeft} day${b.trialLeft === 1 ? "" : "s"}:</b> ${soon.length} team${soon.length === 1 ? "" : "s"} still need a payer <button class="btn sm" data-act="openBilling">Open Billing</button></li>`);
  const full = (S.teams || []).filter(t => S.players.filter(p => p.teamId === t.id).length >= TEAM_MAX);
  if(full.length) items.push(`<li><b>${esc(full.map(t => t.name).join(", "))}</b> ${full.length === 1 ? "is" : "are"} full (${TEAM_MAX} players)</li>`);
  return items.length ? `<section class="card stack club-attn" aria-labelledby="attn-h"><h2 id="attn-h" class="h3">Needs your attention</h2><ul class="attn-list">${items.join("")}</ul></section>` : "";
}
/* every team in one list: coaches, players, who pays, and the next thing to do */
function clubTeamsCard(){
  const teams = (S.teams || []).slice().sort((a, c) => String(a.name).localeCompare(String(c.name)));
  const rows = teams.map(t => {
    const cs = coachesOfTeam(t.id), np = S.players.filter(p => p.teamId === t.id).length;
    return `<div class="team-row">
      <div class="tr-main"><button type="button" class="linkish tr-name" data-act="go" data-view="roster" data-team="${esc(t.id)}">${esc(t.name)}</button>${t.ageGroup ? ` <span class="small muted">${esc(t.ageGroup)}</span>` : ""}
        <div class="small ${cs.length ? "muted" : "warn-t"}">${cs.length ? `Coach${cs.length === 1 ? "" : "es"}: ${esc(cs.map(m => m.name || "Coach").join(", "))} (${cs.length} of ${COACH_MAX})` : "No coach yet"}</div>
        <div class="small muted">${np} of ${TEAM_MAX} players</div>
        <div>${teamPayPill(t) || `<span class="small muted">Included</span>`}</div></div>
      <div class="tr-acts">${cs.length < COACH_MAX ? `<button class="btn sm${cs.length ? "" : " primary"}" data-act="copy" data-text="${esc(coachInviteUrl(t))}" data-label="Coach invite link for ${esc(t.name)}">Copy coach invite link</button>` : ""}
        <button class="btn sm" data-act="copy" data-text="${esc(teamInviteUrl(t))}" data-label="Family invite link for ${esc(t.name)}">Copy family link</button>
        ${payBtn(t, " sm")}</div>
    </div>`; }).join("");
  return `<section class="card stack" aria-labelledby="ct-h">
    <div class="row between"><h2 id="ct-h">Teams in ${esc(S.club.name)}</h2><button class="btn primary" data-act="modal" data-m="team">Add team</button></div>
    <p class="small muted">Send a coach their team's coach invite link: they join ${esc(S.club.name)} straight onto that team. Each team holds up to ${TEAM_MAX} players and ${COACH_MAX} coaches.</p>
    <div class="team-rows">${rows || `<p class="muted">No teams yet. Add your first team.</p>`}</div></section>`;
}
/* after a director adds a team: its coach link right away (and paying, when it's needed) */
function teamAddedModal(id){
  const t = S.teams.find(x => x.id === id); if(!t) return;
  const b = clubBill(), pay = !NO_PRICES && !b.comped && (mySubLive() || !b.paid);
  openModal(`<h2>${esc(t.name)} is ready</h2>
    <p>Next, send its coach this link. They join ${esc(S.club.name)} straight onto ${esc(t.name)}.</p>
    <div class="invite-row"><label class="f" for="ta-coach">Coach invite link<input type="text" readonly id="ta-coach" value="${esc(coachInviteUrl(t))}" data-select-all></label>
      <button type="button" class="btn" data-act="copy" data-text="${esc(coachInviteUrl(t))}" data-label="Coach invite link for ${esc(t.name)}">Copy link</button></div>
    ${pay ? `<p class="small muted">${b.trialLeft ? "" : "The team is read-only until someone pays for it."} You can pay for it, or let its coach pay.</p>` : b.trialLeft ? `<p class="small muted">Free during your club's trial, until ${billDate(b.trialEnd)}. Then you or its coach pays for it.</p>` : ""}
    <div class="row">${pay ? `<button class="btn primary" data-act="payTeam" data-id="${esc(t.id)}">Pay for this team</button>` : ""}<button class="btn${pay ? "" : " primary"}" data-act="close">Done</button></div>`);
}
/* Settings: do I coach? */
function adminRoleCard(){
  if(!isAdmin()) return "";
  const on = !isDirector();
  return `<div class="card stack"><h2>Your role</h2><p>You're the club admin of <b>${esc(S.club.name)}</b>.</p>
    <label class="check" for="set-coaches"><input type="checkbox" id="set-coaches" data-change="coachesTeams" ${on ? "checked" : ""}> I also coach teams</label>
    <p class="small muted">${on ? "Teams you add list you as a coach." : "You run the club: teams you add don't list you as a coach, and Home shows what the club needs. You can still coach any team from its team page."}</p></div>`;
}
/* one line on the Club page */
function billLine(){
  const b = clubBill(); if(!b.known) return "";
  const paid = (S.teams || []).filter(t => payerLive(t.paidBy)).length, n = (S.teams || []).length;
  const txt = b.comped ? `Billing: <b>free</b>, set by ${APP_NAME}` : b.trialLeft ? `Free trial: <b>${b.trialLeft} day${b.trialLeft === 1 ? "" : "s"} left</b> · ${paid} of ${n} teams paid for`
    : `Billing: <b>${paid} of ${n} team${n === 1 ? "" : "s"} paid for</b>${paid < n ? ` <span style="color:var(--warn)">(the others are read-only)</span> ${unlockBtn("btn sm")}` : ""}`;
  return `<p>${txt} <button class="btn ghost sm" data-act="openBilling">Billing</button></p>`;
}
/* the Pricing page, for coaches: where to pay */
function billingCard(){
  if(NO_PRICES) return "";
  return `<section class="card row between bill-card" aria-label="Billing"><p><b>Pay for your teams</b> and manage billing in Settings > Billing.</p><button class="btn primary" data-act="openBilling">Open Billing</button></section>`;
}
ACTS.openBilling = () => { S.setTab = "billing"; ACTS.go({view:"settings"}); };
ACTS.unlock = () => { S.planTab = null; ACTS.go({view:"plans"}); window.scrollTo(0, 0); };
ACTS.setTab = ds => { S.setTab = ds.id; render(); };
/* top-of-page notices: teams not paid for, trial ending, payment failed */
function billBanner(){
  if(isScout()) return "";
  if(!isStaff()){
    const ro = (S.clubs || []).filter(c => c.readOnly);
    return ro.length ? `<div class="banner bill-banner" role="status"><span><b>Read-only right now:</b> ${esc(ro.map(c => c.name).join(", "))}. You can still see everything, but nothing new can be added until the team is paid for.</span></div>` : "";
  }
  if(!S.club || S.club.status !== "approved") return "";
  const b = clubBill(); if(!b.known || b.comped) return "";
  if(mySubLive() && S.me.teamBillingStatus === "past_due") return `<div class="banner bill-banner warn" role="status"><span><b>Your last payment didn't go through.</b> Update your card to keep your teams running.</span>${NO_PRICES ? "" : ` <button class="btn sm" data-act="billPortal">Update card</button>`}</div>`;
  const mineUnpaid = (S.teams || []).filter(t => myCoachTeamIds().includes(t.id) && !payerLive(t.paidBy));
  if(!b.paid && mineUnpaid.length) return `<div class="banner bill-banner warn" role="status"><span><b>${esc(mineUnpaid.map(t => t.name).join(", "))} ${mineUnpaid.length === 1 ? "isn't" : "aren't"} paid for, so ${mineUnpaid.length === 1 ? "it's" : "they're"} read-only.</b> ${NO_PRICES ? "" : "Pay to add reviews, drills, sessions and messages again."}</span>${unlockBtn("btn sm primary")}</div>`;
  if(b.trialLeft && b.trialLeft <= 7 && mineUnpaid.length) return `<div class="banner bill-banner" role="status"><span><b>Your free trial ends in ${b.trialLeft} day${b.trialLeft === 1 ? "" : "s"}.</b> Pay for your teams to keep them running.</span>${unlockBtn("btn sm")}</div>`;
  return "";
}
/* the club admin's notice: the club reached 10 or 30 teams (also emailed by the billing function) */
function billNotices(){
  if(!isAdmin() || !S.club || NO_PRICES) return [];
  const c = S.club, n = (S.teams || []).length, k = n >= 30 ? "t50" : n >= 10 ? "t20" : "";
  if(!k || (c.clubPayer === S.uid && (c.plan === "t50" || c.plan === k) && mySubLive())) return [];
  const id = "disc-" + c.id + "-" + k; let at = lsGet(id, 0); if(!at){ at = Date.now(); lsSet(id, at); }
  const P = planOf(k), save = Math.round((1 - P.price / planOf("team").price) * 100);
  return [{id, kind:"disc", at, icon:"💰", text:`${c.name} has ${n} teams: switch to ${P.name} and save ${save}% per team`, sub:"Open Settings > Billing", pname:"", key:id + ":disc:" + at}];
}
/* the billing function */
async function billing(body){
  if(!sb || !sb.functions) throw Object.assign(new Error("x"), {userMessage:"Payments aren't switched on yet."});
  const {data, error} = await sb.functions.invoke("billing", {body});
  if(error){
    let msg = "";
    try { const j = await error.context.json(); msg = j && j.error; } catch(_){}
    throw Object.assign(new Error(msg || error.message), {userMessage: msg || `Payments aren't switched on yet. The ${APP_NAME} team is finishing the connection to Stripe.`});
  }
  if(data && data.error) throw Object.assign(new Error(data.error), {userMessage:data.error});
  return data || {};
}
ACTS.billInt = ds => {
  S.billInt = ds.id === "year" ? "year" : "month"; S.billIntPicked = true;
  const inModal = S.reModal && document.getElementById("modal").innerHTML;
  render();
  if(inModal) S.reModal();
  const b = document.querySelector(`${inModal ? "#modal " : ""}[data-act="billInt"][data-id="${S.billInt}"]`); if(b) b.focus();
};
ACTS.checkout = async (ds, el) => {
  if(el){ el.disabled = true; el.dataset.label = el.textContent; el.textContent = "Opening secure checkout…"; }
  try { const r = await billing({action:"checkout", kind:ds.kind, plan:ds.plan, interval:S.billInt === "year" ? "year" : "month"}); if(r.url) goPay(r.url); }
  catch(e){ toast(errMsg(e), true); if(el){ el.disabled = false; el.textContent = el.dataset.label; } }
};
ACTS.billPortal = async (ds, el) => {
  if(el){ el.disabled = true; }
  try { const r = await billing({action:"portal"}); if(r.url) goPay(r.url); }
  catch(e){ toast(errMsg(e), true); if(el) el.disabled = false; }
};
ACTS.planChange = ds => {
  const P = planOf(ds.id), yr = S.billInt === "year", n = (S.teams || []).length;
  const cost = money(clubPerMonth(P.k, n, yr)) + " / month" + (yr ? `, billed ${money(clubYear(P.k, n))} yearly` : "");
  openModal(`<h2>Switch to ${esc(P.name)}, billed ${yr ? "yearly" : "monthly"}?</h2>
    <p>For your ${n} team${n === 1 ? "" : "s"}: <b>${cost}</b>.${n < P.min ? ` ${esc(P.name)} is billed for at least ${P.min} teams.` : ""}</p>
    <p class="small muted">Stripe adjusts your next invoice for the part of this billing period that's left.</p>
    <div class="row"><button class="btn primary" data-act="planChangeGo" data-id="${P.k}">Switch plan</button><button class="btn" data-act="close">Cancel</button></div>`);
};
ACTS.planChangeGo = async (ds, el) => {
  if(el) el.disabled = true;
  const ok = await save(() => billing({action:"change", plan:ds.id, interval:S.billInt === "year" ? "year" : "month"}), "Plan changed");
  closeModal(); if(ok){ await loadKey("club"); render(); }
};
/* per-team plans: keep the number of teams on the subscription in step (quietly) */
/* after teams are added or deleted: every subscription in the club in step, and the 10/30-team check (quietly) */
function billSync(){ if(isStaff() && !NO_PRICES) billing({action:"sync"}).then(() => Promise.all([loadMe(), loadKey("club")])).then(render).catch(() => {}); }
/* back from Stripe: the webhook can take a few seconds */
function billingReturn(kind){
  if(kind === "cancel"){ toast("Checkout cancelled. Nothing was charged."); return; }
  if(kind === "done") toast("Thanks! You're all set. It can take a few seconds to show here, with the date of your first payment.");
  S.view = "settings"; S.setTab = "billing"; render();
  if(kind === "club") return;
  let n = 0;
  const again = async () => { n++; await loadMe(); if(isStaff()){ await Promise.all([loadKey("club"), loadKey("teams"), loadKey("members")]); if(n === 2) billSync(); } render(); if(n < 6) setTimeout(again, 2500); };
  setTimeout(again, 1500);
}
/* NextPass staff: who pays for what, and making a club free */
function clubBillingList(){
  const all = S.clubBilling || []; if(!all.length) return "";
  const st = c => c.billingStatus === "comped" ? "Free" : LIVE_BILL.includes(c.billingStatus) ? `${planName(c.plan)} · ${c.billingInterval === "year" ? "yearly" : "monthly"}${c.billingStatus === "past_due" ? " · payment failed" : c.billingStatus === "trialing" ? " · trial" : ""}`
    : c.trialEndsAt && new Date(c.trialEndsAt).getTime() > Date.now() ? `Trial until ${billDate(new Date(c.trialEndsAt).getTime())}` : c.status === "approved" ? "No plan (read-only)" : "Not approved";
  return `<details><summary class="small">Club plans and payments (${all.length})</summary><div class="list" style="margin-top:8px">${all.map(c => `<div class="row between"><span><b>${esc(c.name)}</b> <span class="small muted">· ${c.teams} team${c.teams === 1 ? "" : "s"} · ${esc(st(c))}</span></span>
      <button class="btn ghost sm" data-act="clubFree" data-id="${esc(c.id)}" data-free="${c.billingStatus === "comped" ? "0" : "1"}">${c.billingStatus === "comped" ? "Remove free" : "Make free"}</button></div>`).join("")}</div></details>`;
}
ACTS.clubFree = async ds => { if(await save(() => rpc("set_club_free", {cid:ds.id, free:ds.free === "1"}), ds.free === "1" ? "Club made free" : "Free removed")){ await loadKey("clubBilling"); if(S.club && S.club.id === ds.id) await loadKey("club"); render(); } };

/* ---------- Training -> Tactics ----------
   A soccer field with a formation. The top bar picks the team, format, formation and the squad's
   level, and draws runs (arrows) and passes (dotted arrows). Clicking a jersey fades the others and
   opens that position's objective, tasks and movements on the right; clicking one of those draws it
   on the field (still, no animation). Coaches can move jerseys (a new formation), draw lines, edit a
   position's instructions and save it all to Saved tactics. A team's saved tactics are seen only by
   its coaches, the club admin and its players and parents (database update 033). */
function tacKey(){ return "np-tactic-draft-" + (S.uid || ""); }
function tacTeams(){ const ts = myTeams(); if(isAdmin()) return ts; const mine = myCoachTeamIds(); return ts.filter(t => mine.includes(t.id)); }
function newTac(format, teamId, level){
  format = FORMATS.includes(format) ? format : "11v11";
  const formation = DEFAULT_FORMATION[format], teams = tacTeams();
  return {id:null, title:"", teamId:teamId ?? (teams[0] ? teams[0].id : ""), format, formation, base:formation,
    level:level || "intermediate", home:formationPlayers(format, formation, "home"), arrows:[], notes:"", opp:"", oppBase:"", away:[]};
}
/* the opposition (blue): when it's on, both teams line up in their own half, like at kick-off */
function tacHome(t, format = t.format, name = t.base){ return formationPlayers(format, name, "home", !!t.opp); }
function tacKeep(old, list){ return list.map((q, j) => old[j] ? {...q, ...(old[j].name ? {name:old[j].name, playerId:old[j].playerId} : {}), ...(old[j].custom ? {custom:old[j].custom} : {}), ...(old[j].level ? {level:old[j].level} : {})} : q); }
function tacFormLabel(t){ return t.opp ? `${t.formation} vs ${t.opp}` : t.formation; }
function tacFix(j){
  const away = Array.isArray(j.away) ? j.away.map(p => ({pos:p.pos, x:p.x, y:p.y})) : [];
  return {id:null, title:"", teamId:"", notes:"", arrows:[], level:"intermediate", ...j, base:j.base || j.formation,
    home:(j.home || []).map(p => ({...p})), arrows:(j.arrows || []).filter(a => a.kind !== "opp"),
    away, opp:away.length ? (j.opp || "Opposition") : "", oppBase:away.length ? (j.oppBase || j.opp || "") : "",
    slides:Array.isArray(j.slides) ? j.slides.filter(x => x && Array.isArray(x.home)).slice(0, 20) : []};
}
function tac(){
  if(!S.tac){
    try { const j = JSON.parse(localStorage.getItem(tacKey()) || "null"); if(j && Array.isArray(j.home) && FORMATS.includes(j.format)) S.tac = tacFix(j); } catch(_){}
    if(!S.tac) S.tac = newTac("11v11");
  }
  return S.tac;
}
function keepTac(){ try { localStorage.setItem(tacKey(), JSON.stringify(S.tac)); } catch(_){} }
function tacLevel(k){ return TAC_LEVELS.find(x => x.k === k) || TAC_LEVELS[1]; }
function tacRow2Tac(x){ const b = x.board || {};
  return tacFix({id:x.id, title:x.title, teamId:x.teamId || "", format:FORMATS.includes(x.format) ? x.format : "11v11", formation:x.formation, base:b.base || x.formation,
    level:TAC_LEVELS.some(l => l.k === b.level) ? b.level : "intermediate", home:b.home || [], arrows:b.arrows || [], notes:x.notes || "",
    away:b.away || [], opp:x.oppFormation || "", oppBase:b.oppBase || x.oppFormation || "", shared:x.shared === true, slides:b.slides || []}); }
/* the board being looked at: the coach's working board, or the saved one a family opened */
function tacNow(){
  if(isStaff() || tacMine()) return tac();
  const list = tacFamilyList(), x = list.find(y => y.id === S.tacView) || list[0];
  return x ? tacRow2Tac(x) : tac();
}
/* players and parents: "My board" is their own board to try things on (kept on this device);
   the tactics the coach shares with the team are view-only */
function tacMine(){ return !isStaff() && (S.tacView === "mine" || !tacFamilyList().length); }
function tacEditable(){ return isStaff() || tacMine(); }
function tacPickHtml(t){
  const list = tacFamilyList(), mine = tacMine();
  return `<label class="f small" for="tac-pick">Board<select id="tac-pick" data-tac="view"><option value="mine" ${mine ? "selected" : ""}>My board (only you see it)</option>${list.length ? `<optgroup label="${LANG === "es" ? "De tu entrenador" : "From your coach"}">${list.map(x => `<option value="${esc(x.id)}" ${!mine && x.id === t.id ? "selected" : ""}>${esc(x.title)} (${esc(teamName(x.teamId))})</option>`).join("")}</optgroup>` : ""}</select></label>`;
}
function tacFamilyList(){ return (S.tactics || []).filter(x => !isSetRow(x) && x.teamId && x.shared === true).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); }
function tacRefocus(i, side = "home"){ const el = document.querySelector(`#tac-board .tac-p[data-side="${side}"][data-i="${i}"]`); if(el) el.focus({preventScroll:true}); }
function tacOppEdited(t){ if(t.opp && FORMATIONS[t.format][t.opp]) t.opp = t.oppBase + " (edited)"; }

/* a position's instructions: the coach's own wording, or the standard ones for its level */
function tacTeamStd(teamId, pos, level){ return teamId ? (S.teamInstr || []).find(x => x.teamId === teamId && x.pos === pos && x.level === level) || null : null; }
function tacInstr(p, level, teamId){
  const d = roleTasks(p.pos, level) || {goal:"", ball:[], noBall:[], moves:[]}, std = tacTeamStd(teamId, p.pos, level);
  const b = std ? {goal:std.goal, ball:std.ball || [], noBall:std.noBall || [], moves:std.moves || []} : d, c = p.custom || {};
  return {goal:c.goal ?? b.goal, ball:c.ball ?? b.ball, noBall:c.noBall ?? b.noBall, moves:c.moves ?? b.moves, def:d, base:b, edited:!!p.custom, std};
}
function tacShown(t){
  const sel = S.tacSel;
  return {b:{home:t.home, away:t.away || [], arrows:t.arrows}, full:sel != null && t.home[sel] ? new Set(["home:" + sel]) : null};
}

function tacticsView(){
  if(famLocked()) return famLockedView("Tactics", "See your team's formations, your position's jobs with and without the ball, and the set pieces your coach shares.");
  const staff = isStaff(), tab = S.tacTab === "set" ? "set" : "board";
  const tabBtn = (k, l) => `<button type="button" data-act="tacTab" data-id="${k}" class="${tab === k ? "on" : ""}" aria-pressed="${tab === k}">${l}</button>`;
  const tabs = tacTabRow(tacNow(), staff, tab === "set" ? "set" : null);
  if(tab === "set") return `<div class="stack" style="gap:4px"><h1>Tactics</h1>
    <p class="muted small">${staff ? "Plan corners, free kicks, throw-ins and penalties. Drag players and the ball, draw runs and passes, give each player a job and save it for your team." : "Your coach's set pieces: where everyone stands at corners, free kicks, throw-ins and penalties, and what each player does."}</p></div>
    ${S.tacticsMissing ? `<div class="banner" role="status"><b>One step left:</b> run database updates 032 to 037 (or <code>supabase/all_updates.sql</code>) in Supabase so set pieces can be saved.</div>` : ""}` + tabs + setPiecesView(staff);
  const t = tacNow();
  const head = `<div class="stack" style="gap:4px"><h1>Tactics</h1>
    <p class="muted small">${staff ? "Pick a formation and your squad's level. Click a jersey to see that position's tasks, objectives and movements. Move jerseys to make your own formation, add and remove runs and passes, and save it as a tactic for your team." : "Your own board to try formations, runs and passes, and the tactics your coach shares with your team. Click a jersey to see what that position does."}</p></div>
    ${S.tacticsMissing ? `<div class="banner" role="status"><b>One step left:</b> run database updates 032 to 037 (or <code>supabase/all_updates.sql</code>) in Supabase so tactics can be saved.</div>` : ""}`;
  const edit = tacEditable();
  return head + tabs + (staff ? tacTopBar(t) : edit ? tacTopBar(t, true) : tacFamilyBar(t)) + `<div class="tac-grid">${tacBoardCard(t, edit)}<div class="stack" id="tac-panel">${tacSidebar(t, staff)}</div></div>`;
}
function tacTopBar(t, fam){
  const teams = fam ? [] : tacTeams();
  const built = Object.keys(FORMATIONS[t.format]);
  const own = fam ? [] : [...new Map((S.tactics || []).filter(x => !isSetRow(x) && x.teamId === t.teamId && x.format === t.format && !built.includes(x.formation)).map(x => [x.formation, x])).values()];
  const cur = built.includes(t.formation) || own.some(x => x.formation === t.formation) ? "" : `<option value="" selected>${esc(t.formation)}</option>`;
  return `<section class="card tac-top" aria-label="Board settings">
    ${fam ? tacPickHtml(t) : `<label class="f small" for="tac-team">Team${teams.length ? `<select id="tac-team" data-tac="teamId">${teams.map(x => `<option value="${esc(x.id)}" ${x.id === t.teamId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : `<span class="muted">Ask your club admin to assign you to a team to save tactics.</span>`}</label>`}
    <div class="f small"><span id="tac-fmt-l">Format</span><div class="seg" role="group" aria-labelledby="tac-fmt-l">${FORMATS.map(f => `<button type="button" data-act="tacFormat" data-id="${f}" class="${t.format === f ? "on" : ""}" aria-pressed="${t.format === f}">${f}</button>`).join("")}</div></div>
    <label class="f small" for="tac-form">Formation<select id="tac-form" data-tac="formation">${cur}${built.map(k => `<option value="${k}" ${k === t.formation ? "selected" : ""}>${k}</option>`).join("")}${own.length ? `<optgroup label="${LANG === "es" ? "Tus sistemas" : "Your formations"}">${own.map(x => `<option value="saved:${esc(x.id)}" ${x.formation === t.formation ? "selected" : ""}>${esc(x.formation)}</option>`).join("")}</optgroup>` : ""}</select></label>
    <label class="f small" for="tac-opp">Opposition<select id="tac-opp" data-tac="opp"><option value="" ${t.opp ? "" : "selected"}>None</option>${t.opp && !built.includes(t.opp) ? `<option value="${esc(t.opp)}" selected>${esc(t.opp)}</option>` : ""}${built.map(k => `<option value="${k}" ${k === t.opp ? "selected" : ""}>${k}</option>`).join("")}</select></label>
    <label class="f small" for="tac-level">Squad level<select id="tac-level" data-tac="level">${TAC_LEVELS.map(l => `<option value="${l.k}" ${l.k === t.level ? "selected" : ""}>${l.label}</option>`).join("")}</select></label>
    <div class="tac-top-btns">
      <button type="button" class="btn sm" data-act="tacReset">Reset</button>
      <button type="button" class="btn sm" data-act="tacNew">New</button>
      ${fam ? "" : `<button type="button" class="btn sm primary" data-act="tacSaveOpen" ${teams.length ? "" : "disabled"}>${t.id ? "Save" : "Save tactics"}</button>`}
    </div>
  </section>`;
}
function tacFamilyBar(t){
  const list = tacFamilyList();
  return `<section class="card tac-top" aria-label="Saved tactics">
    ${tacPickHtml(t)}
    <div class="f small"><span>Formation</span><b>${esc(t.format)} · ${esc(t.formation)}</b></div>
    ${t.opp ? `<div class="f small"><span>Opposition</span><b>${esc(t.opp)}</b></div>` : ""}
    ${(() => { const x = tacFamilyList().find(y => y.id === t.id), at = x && (x.sharedAt || x.updatedAt); return at ? `<div class="f small"><span>Shared by your coach</span><b>${esc(new Date(at).toLocaleDateString(LOC, {month:"short", day:"numeric"}))}</b></div>` : ""; })()}
    <div class="f small"><span>Squad level</span><b>${esc(tacLevel(t.level).label)}</b></div>
  </section>`;
}
function tacBoardCard(t, staff){
  const {b, full} = tacShown(t), tool = staff ? (S.tacTool || "move") : "move";
  const sel = S.tacSel != null ? {side:"home", i:S.tacSel} : null;
  const help = !staff ? "Click a jersey to see that position's tasks." : tool === "pass" ? "Drag on the field to add a pass (dotted arrow)." : tool === "run" ? "Drag on the field to add a run (arrow)." : tool === "erase" ? (t.arrows.length ? "Click an arrow to remove it. With the keyboard: Tab to an arrow, then Enter." : "There are no arrows to remove.") : (t.opp ? "Click an orange jersey to see its tasks. Drag any jersey, orange or blue, to move it. With the keyboard: Tab to a jersey, Enter to open it, arrow keys to move it." : "Click a jersey to see its tasks. Drag a jersey to move it. With the keyboard: Tab to a jersey, Enter to open it, arrow keys to move it.");
  return `<section class="card stack tac-board-card" aria-labelledby="tac-board-h">
    <div class="row between"><h2 id="tac-board-h" class="h3">${esc(t.title || (tacMine() ? "My board" : "Tactics board"))}${staff && t.id ? ` <span class="pill ${tacRowShared(t.id) ? "good" : "plain"} tac-share-pill">${tacRowShared(t.id) ? "Shared with team" : "Not shared"}</span>` : ""}</h2><span class="small muted">${esc(t.format)} · ${esc(tacFormLabel(t))} · ${esc(tacLevel(t.level).label)}</span></div>
    ${staff ? tacArrowTools(t, tool) : ""}
    <p class="small muted">${help}</p>
    <div class="tac-wrap${staff ? "" : " view"}">${boardSvg(b, sel, {tool, full, label:t.opp ? `Tactics board, ${t.format} ${t.formation} against ${t.opp}. Your team (orange) attacks up the field; the opposition is blue.` : `Tactics board, ${t.format} ${t.formation}. Your team attacks up the field.`})}</div>
    ${t.arrows.length || t.opp ? `<p class="tac-key small muted">${t.opp ? `<span><span class="tac-dot home" aria-hidden="true"></span>Your team</span><span><span class="tac-dot away" aria-hidden="true"></span>Opposition (${esc(t.opp)})</span>` : ""}${t.arrows.length ? `<span><span class="tac-line run" aria-hidden="true"></span>Run</span><span><span class="tac-line pass" aria-hidden="true"></span>Pass</span>` : ""}</p>` : ""}
  </section>`;
}
/* the arrow editor, on the board card above the field */
function tacArrowTools(t, tool){
  const toolBtn = (k, l) => `<button type="button" data-act="tacTool" data-id="${k}" class="${tool === k ? "on" : ""}" aria-pressed="${tool === k}">${l}</button>`;
  return `<div class="row tac-tools" role="group" aria-label="Arrows">
    <div class="seg" role="group" aria-label="Arrow tool">${toolBtn("move", "Move")}${toolBtn("run", "Run")}${toolBtn("pass", "Pass")}${toolBtn("erase", "Erase")}</div>
    <button type="button" class="btn sm" data-act="tacUndo" ${t.arrows.length ? "" : "disabled"}>Undo line</button>
    <button type="button" class="btn sm" data-act="tacClearLines" ${t.arrows.length ? "" : "disabled"}>Clear lines</button>
    ${isStaff() ? `<button type="button" class="btn sm tac-add-slide" data-act="tacSlideNew" ${(t.slides || []).length >= TAC_MAX_SLIDES ? "disabled" : ""}>Add as slide</button>` : ""}
  </div>`;
}
/* ---------- formation picks for the team's players ----------
   Each player's positions come from their profile (main position first), or else the coach's
   position (Goalkeeper / Defender / Midfielder / Forward), and a keeper review marks a keeper.
   Every formation gets its best lineup (each player in at most one spot), scored by how well
   the players fit their spots, nudged by the skills that spot needs in their latest review. */
const TAC_COARSE = {Goalkeeper:["gk"], Defender:["cb", "fb", "wb"], Midfielder:["cdm", "cm", "cam", "wm"], Forward:["st", "cf", "w"]};
const TAC_NEAR = {gk:[], cb:["fb", "cdm"], fb:["wb", "cb", "wm"], wb:["fb", "wm", "w"], cdm:["cm", "cb"], cm:["cdm", "cam", "wm"], cam:["cm", "cf", "w"],
  wm:["w", "wb", "fb", "cm"], w:["wm", "cf", "st", "wb"], cf:["st", "cam", "w"], st:["cf", "w"]};
/* the traits each spot needs: the recommended-position traits (POS_TRAITS); wingbacks share the full backs' */
const TAC_ROLE_SKILLS = {...Object.fromEntries(POS_TRAITS.map(g => [g.k, g.skills])), wb:POS_TRAITS[0].skills};
function tacSquad(teamId){
  return S.players.filter(p => p.teamId === teamId).slice(0, 40).map(p => {
    const pr = profileFor(p.id) || {}, own = (pr.positions || []).filter(k => ROLE_OF[k]);
    const rs = reviewsFor(p.id), last = rs[rs.length - 1], gkRev = !!last && reviewForm(last) === "gk";
    const coarse = TAC_COARSE[p.position] ? p.position : "";
    /* no position anywhere: use the recommended positions from the latest review's traits */
    const rec = !own.length && !coarse && !gkRev ? recommendedPositions(p.id) : null;
    const codes = own.length ? own : rec && rec.list.length ? rec.list.slice(0, 3).flatMap(g => g.codes) : [];
    return {p, codes, coarse, gk:codes[0] === "GK" || coarse === "Goalkeeper" || gkRev, ratings:(last && last.ratings) || null,
      known:own.length ? "profile" : coarse ? "coach" : gkRev || codes.length ? "review" : ""};
  });
}
/* does this player play this spot (their own position, or the same role on the other side)? */
function tacNatural(q, code){
  const role = ROLE_OF[code];
  if(role === "gk") return q.gk;
  if(q.codes.length) return q.codes.some(c => ROLE_OF[c] === role);
  return !!q.coarse && TAC_COARSE[q.coarse].includes(role);
}
function tacFit(q, code){
  const role = ROLE_OF[code]; let f;
  if(role === "gk") f = q.gk ? 1 : q.known ? .03 : .1;
  else if(q.codes.length){
    const main = q.codes[0], mr = ROLE_OF[main], others = q.codes.slice(1);
    f = main === code ? 1 : mr === role ? .92 : others.includes(code) ? .82 : others.some(c => ROLE_OF[c] === role) ? .76
      : (TAC_NEAR[mr] || []).includes(role) ? .55 : others.some(c => (TAC_NEAR[ROLE_OF[c]] || []).includes(role)) ? .45 : .2;
    if(mr === "gk" && !others.length) f = .05;
  } else if(q.coarse) f = q.coarse === "Goalkeeper" ? .05 : TAC_COARSE[q.coarse].includes(role) ? .62 : .2;
  else f = q.gk ? .05 : .35;
  if(q.ratings && role !== "gk"){
    const v = (TAC_ROLE_SKILLS[role] || []).map(k => validRating(q.ratings[k])).filter(x => x != null);
    if(v.length) f += (v.reduce((a, b) => a + b, 0) / v.length - 3) / 2 * .12;
  }
  return Math.max(.01, f);
}
/* the best lineup for these spots: each player fills at most one spot */
function tacLineup(slots, qs){
  const n = slots.length, M = 1 << n, NEG = -1e9, fit = qs.map(q => slots.map(sl => tacFit(q, sl.pos)));
  let dp = new Float64Array(M).fill(NEG); dp[0] = 0;
  const par = [];
  for(let k = 0; k < qs.length; k++){
    const nd = Float64Array.from(dp), pk = new Int8Array(M).fill(-1);
    for(let m = 0; m < M; m++){ if(dp[m] === NEG) continue;
      for(let j = 0; j < n; j++){ if(m & (1 << j)) continue; const v = dp[m] + fit[k][j], m2 = m | (1 << j); if(v > nd[m2] + 1e-9){ nd[m2] = v; pk[m2] = j; } } }
    par.push(pk); dp = nd;
  }
  let best = 0, bestKey = -1;
  for(let m = 0; m < M; m++){ if(dp[m] === NEG) continue; let c = 0; for(let x = m; x; x &= x - 1) c++; const key = c * 100 + dp[m]; if(key > bestKey){ bestKey = key; best = m; } }
  const who = new Array(n).fill(null); let mask = best;
  for(let k = qs.length - 1; k >= 0 && mask; k--){ const j = par[k][mask]; if(j >= 0){ who[j] = qs[k]; mask ^= 1 << j; } }
  return {who, score:dp[best] / n};
}
function tacRecs(t){
  if(!t.teamId) return null;
  const qs = tacSquad(t.teamId);
  const key = [t.teamId, t.format, S.reviews.length, (S.profiles || []).length, qs.map(q => q.p.id + q.p.position + q.codes.join("")).join(",")].join("|");
  if(S.tacRecCache && S.tacRecCache.key === key) return S.tacRecCache.val;
  const known = qs.filter(q => q.known);
  const list = !known.length ? [] : Object.keys(FORMATIONS[t.format]).map(name => {
    const slots = FORMATIONS[t.format][name], L = tacLineup(slots, qs);
    const spots = slots.map((sl, j) => ({pos:sl.pos, q:L.who[j], natural:!!L.who[j] && tacNatural(L.who[j], sl.pos)}));
    return {name, score:L.score, spots, natural:spots.filter(x => x.natural).length};
  }).sort((a, b) => b.score - a.score);
  const val = {qs, known:known.length, fromProfile:qs.filter(q => q.known === "profile").length, fromCoach:qs.filter(q => q.known === "coach").length, fromReview:qs.filter(q => q.known === "review").length, list};
  S.tacRecCache = {key, val};
  return val;
}
const tacPosOf = q => q.codes.length ? q.codes[0] : q.coarse ? q.coarse : "";
function tacRecsCard(t){
  if(!t.teamId) return "";
  const R = tacRecs(t), team = teamName(t.teamId), n = (FORMATIONS[t.format][DEFAULT_FORMATION[t.format]] || []).length;
  const head = `<div class="stack" style="gap:2px"><h2 id="tac-rec-h" class="h3">Formations for your squad</h2>`;
  if(!R.qs.length) return `<section class="card stack" aria-labelledby="tac-rec-h">${head}</div><p class="small muted">Add players to ${esc(team)} to get formation picks for your squad.</p></section>`;
  if(!R.known) return `<section class="card stack" aria-labelledby="tac-rec-h">${head}</div><p class="small muted">None of ${esc(team)}'s players have a position yet. Add positions (on each player's profile, or the coach's position on the player page), or review players so their recommended positions count, to get formation picks.</p></section>`;
  const fit = x => Math.round(Math.min(1, x.score) * 100);
  const item = x => {
    const cur = x.name === t.base && FORMATIONS[t.format][t.formation];
    const gaps = x.spots.filter(sp => !sp.natural).slice(0, 3);
    return `<li class="tac-rec${cur ? " cur" : ""}">
      <div class="row between"><b class="tac-rec-name">${esc(x.name)}</b><span class="pill ${fit(x) >= 80 ? "good" : "plain"}">${fit(x)}% fit</span></div>
      <p class="small">${x.natural} of ${x.spots.length} positions go to players who play there.</p>
      ${gaps.length ? `<ul class="small muted tac-gaps">${gaps.map(sp => `<li>${sp.q ? `${esc(sp.pos)}: ${esc(shortName(sp.q.p.name))} fills in${tacPosOf(sp.q) ? ` (usually ${esc(tacPosOf(sp.q))})` : ""}` : `${esc(sp.pos)}: no player yet`}</li>`).join("")}</ul>` : ""}
      <details class="small"><summary>Suggested lineup</summary><p class="tac-lineup">${x.spots.map(sp => `<span><b>${esc(sp.pos)}</b> ${sp.q ? esc(shortName(sp.q.p.name)) : "–"}</span>`).join("")}</p></details>
      <div class="row">${cur ? `<span class="small good-t">In use on the board</span>` : ""}<button type="button" class="btn sm${cur ? "" : " primary"}" data-act="tacUseRec" data-id="${esc(x.name)}">${cur ? "Put this lineup on the board" : "Use with this lineup"}</button></div>
    </li>`;
  };
  const top = R.list.slice(0, 3), curRank = R.list.findIndex(x => x.name === t.base);
  return `<section class="card stack" aria-labelledby="tac-rec-h">${head}
      <p class="small muted">From ${R.qs.length} player${R.qs.length === 1 ? "" : "s"} on ${esc(team)}: ${R.fromProfile} with positions on their profile${R.fromCoach ? `, ${R.fromCoach} with the coach's position` : ""}${R.fromReview ? `, ${R.fromReview} from their recommended positions` : ""}${R.qs.length - R.known ? `, ${R.qs.length - R.known} without a position` : ""}. Latest reviews count too.${R.qs.length < n ? ` With ${R.qs.length} players, some positions stay empty.` : ""}</p></div>
    <ol class="tac-rec-list">${top.map(item).join("")}</ol>
    ${curRank > 2 && FORMATIONS[t.format][t.base] ? `<p class="small muted">Your ${esc(t.base)} is a ${fit(R.list[curRank])}% fit (${curRank + 1} of ${R.list.length} for ${esc(t.format)}).</p>` : ""}
  </section>`;
}
ACTS.tacUseRec = ds => {
  const t = tac(), R = tacRecs(t), x = R && R.list.find(y => y.name === ds.id); if(!x) return;
  t.formation = t.base = x.name; t.home = tacHome(t).map((p, j) => { const q = x.spots[j] && x.spots[j].q; return q ? {...p, playerId:q.p.id, name:shortName(q.p.name)} : p; });
  tacSelect(null); keepTac(); render(); toast(`${x.name} is on the board with the suggested lineup.`);
  const b = document.getElementById("tac-board"); if(b) b.scrollIntoView({block:"nearest"});
};

/* ---------- a training session for this tactic ----------
   What the shape asks of the players (wide play, a back three, one or two strikers, the
   midfield), the runs and passes drawn on the board, the opposition and the squad level,
   plus what the players' latest reviews flagged. It opens in Team Drills as a session plan. */
function tacTrainPlan(t){
  const roles = {}; for(const p of t.home){ const r = ROLE_OF[p.pos]; if(r) roles[r] = (roles[r] || 0) + 1; }
  const w = {}, why = [], methods = new Set();
  const add = (ks, text, m) => { for(const [k, v] of ks) w[k] = (w[k] || 0) + v; if(text) why.push(text); if(m) methods.add(m); };
  const wide = (roles.w || 0) + (roles.wb || 0) + (roles.wm || 0), fwd = (roles.st || 0) + (roles.cf || 0);
  if((roles.w || 0) >= 2) add([["dribbling", 1], ["separation_speed", .8], ["shooting", .4]], "Your wingers attack 1v1 and get into the box.", "wave");
  else if(wide >= 2) add([["stamina", .6], ["passing", .7], ["dribbling", .5]], "Your wide players cover the whole flank and deliver crosses.", "wave");
  if((roles.cb || 0) >= 3) add([["passing", .8], ["positional_awareness", 1]], "A back three builds out with short passes and keeps its shape.", "positional");
  if(fwd >= 2) add([["shooting", 1], ["separation_speed", .6]], "Two up front: combine and finish.", "finishing");
  else if(fwd === 1) add([["first_touch", .8], ["shooting", .7], ["physicality", .4]], "A lone striker holds the ball up and finishes chances.", "finishing");
  if(roles.cdm || roles.cam) add([["vision", .8], ["passing", .6]], "The midfield links defense and attack through the middle.", "rondo");
  const passes = t.arrows.filter(a => a.kind === "pass").length, runs = t.arrows.length - passes;
  if(passes >= 2) add([["passing", .9], ["vision", .6]], `Your board has ${passes} passes to rehearse.`, "positional");
  if(runs >= 2) add([["separation_speed", .8], ["positional_awareness", .6]], `Your board has ${runs} runs off the ball.`, "");
  if(t.opp) add([["defending", .9], ["positional_awareness", .6], ["tactical_understanding", .5]], `Against their ${t.opp}: defend as a unit and win the ball back.`, "pressing");
  if(t.level === "advanced") add([["decision_making", .7], ["tactical_understanding", .7]], "Advanced squad: decisions at game speed.", "");
  else if(t.level === "beginner") add([["first_touch", .6], ["passing", .5]], "Beginner squad: clean first touch and simple passing first.", "");
  return {w, why, methods:[...methods], ranked:Object.entries(w).sort((a, b) => b[1] - a[1]).map(([k]) => k)};
}
function tacTrainFocus(t){
  const F = teamFocus(t.teamId || "all"), P = tacTrainPlan(t), ok = k => TD_SKILLS.some(s => s.k === k);
  const need = F.field.filter(s => s.need > .5 && ok(s.k)).map(s => s.k);
  const focus = [...new Set([...P.ranked.filter(ok).slice(0, 2), ...need.slice(0, 2), ...P.ranked.filter(ok).slice(2)])].slice(0, 4);
  return {F, P, need, focus};
}
function tacTrainCard(t){
  const {focus} = tacTrainFocus(t);
  return `<section class="card stack" aria-labelledby="tac-tr-h"><h2 id="tac-tr-h" class="h3">Training for this tactic</h2>
    <p class="small muted">A practice built from this formation, the opposition, your runs and passes, the squad level and your players' latest reviews. It opens in Team Drills, ready to change and save.</p>
    ${focus.length ? `<p class="small"><b>Focus:</b> ${focus.map(k => esc(SKILL_LABEL[k] || k)).join(" · ")}</p>` : ""}
    <div class="row"><button type="button" class="btn primary sm" data-act="tacTrain">Recommend a training session</button></div></section>`;
}
ACTS.tacTrain = () => {
  const d = S.draft || (() => { try { return JSON.parse(localStorage.getItem(draftKey()) || "null"); } catch(_){ return null; } })();
  if(d && Array.isArray(d.blocks) && d.blocks.length) return openModal(`<h2>Replace your session plan?</h2>
    <p>Team Drills has a session plan in progress (${d.blocks.length} drill${d.blocks.length === 1 ? "" : "s"}). The recommended session replaces it. Saved sessions stay as they are.</p>
    <div class="confirm-actions"><button type="button" class="btn primary" data-act="tacTrainGo">Replace with the recommended session</button><button type="button" class="btn" data-act="close">Cancel</button></div>`);
  ACTS.tacTrainGo();
};
ACTS.tacTrainGo = () => {
  if(document.getElementById("modal").innerHTML) closeModal();
  const t = tac(), {F, P, need, focus} = tacTrainFocus(t), team = S.teams.find(x => x.id === t.teamId), age = ageOfTeam(team);
  const extra = dr => (P.methods.includes(dr.method) ? 1.5 : 0) + (dr.skills || []).reduce((sum, k) => sum + (P.w[k] || 0), 0) * .6;
  const name = t.title || `${t.format} ${t.formation}${t.opp ? ` vs ${t.opp}` : ""}`;
  const d0 = newDraft(t.teamId || "all");
  S.sessTeam = t.teamId || "all";
  S.draft = {...d0, focus, focusTouched:true, title:`Practice: ${name}`.slice(0, 80), blocks:autoBuild(d0.minutes || 75, F, focus, age, extra),
    notes:("Training for " + name + ". " + P.why.join(" ")).slice(0, 600), fromTac:{name, why:P.why.slice(0, 5), need:need.slice(0, 2).map(k => SKILL_LABEL[k] || k)}};
  keepDraft(); S.sessTab = "plan";
  ACTS.go({view:"sessions"});
  toast("Here's a practice for your tactic. Change any drill, then save it.");
};
ACTS.sessFromTacHide = () => { if(S.draft){ delete S.draft.fromTac; keepDraft(); } render(); };

/* ---------- slideshows: board pictures with a title and a note, in order ---------- */
const TAC_MAX_SLIDES = 20;
function tacSnap(t){ return {format:t.format, formation:t.formation, opp:t.opp || "", home:t.home.map(p => ({pos:p.pos, x:p.x, y:p.y, ...(p.name ? {name:p.name} : {})})),
  away:(t.away || []).map(p => ({pos:p.pos, x:p.x, y:p.y})), arrows:t.arrows.map(a => ({kind:a.kind, x1:a.x1, y1:a.y1, x2:a.x2, y2:a.y2}))}; }
function tacSlideClean(sl, r1){
  const pl = (xs, named) => (xs || []).slice(0, 11).map(p => ({pos:String(p.pos).slice(0, 4), x:r1(p.x), y:r1(p.y), ...(named && p.name ? {name:String(p.name).slice(0, 30)} : {})}));
  return {title:String(sl.title || "").slice(0, 80), note:String(sl.note || "").slice(0, 600), format:FORMATS.includes(sl.format) ? sl.format : "11v11",
    formation:String(sl.formation || "").slice(0, 30), opp:String(sl.opp || "").slice(0, 30), home:pl(sl.home, true), away:pl(sl.away, false),
    arrows:(sl.arrows || []).slice(0, 40).map(a => ({kind:a.kind === "pass" ? "pass" : "run", x1:Math.round(a.x1), y1:Math.round(a.y1), x2:Math.round(a.x2), y2:Math.round(a.y2)}))};
}
const tacSlideSvg = (sl, id, label) => boardSvg({home:sl.home || [], away:sl.away || [], arrows:sl.arrows || []}, null, {id, still:true, label});
function tacSlidesCard(t, staff){
  const sl = t.slides || [];
  if(!staff && !sl.length) return "";
  const head = `<div class="row between"><h2 id="tac-sl-h" class="h3">Slideshow${sl.length ? ` <span class="muted">(${sl.length})</span>` : ""}</h2>${sl.length ? `<button type="button" class="btn sm primary" data-act="tacPresent" data-i="0">${staff ? "Present" : "Play slideshow"}</button>` : ""}</div>`;
  if(!staff) return `<section class="card stack" aria-labelledby="tac-sl-h">${head}<ol class="small tac-slide-titles">${sl.map((x, i) => `<li><button type="button" class="linkish" data-act="tacPresent" data-i="${i}">${esc(x.title || "Slide " + (i + 1))}</button></li>`).join("")}</ol></section>`;
  const li = (x, i) => `<li class="tac-slide${S.tacSlideOn === i ? " on" : ""}">
      <div class="tac-thumb">${tacSlideSvg(x, "tac-th-" + i, "")}</div>
      <div class="stack" style="gap:4px;min-width:0"><b>${i + 1}. ${esc(x.title || "Slide " + (i + 1))}</b>${x.note ? `<span class="small muted tac-clamp">${esc(x.note)}</span>` : ""}
        <div class="row tac-slide-btns">
          <button type="button" class="btn ghost sm" data-act="tacSlideLoad" data-i="${i}" aria-label="Show slide ${i + 1} on the board">Show on board</button>
          <button type="button" class="btn ghost sm" data-act="tacSlideSet" data-i="${i}" aria-label="Update slide ${i + 1} from the board">Update from board</button>
          <button type="button" class="btn ghost sm" data-act="tacSlideEdit" data-i="${i}" aria-label="Edit the title and note of slide ${i + 1}">Edit</button>
          <button type="button" class="btn ghost sm" data-act="tacSlideMove" data-i="${i}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Move slide ${i + 1} up">Up</button>
          <button type="button" class="btn ghost sm" data-act="tacSlideMove" data-i="${i}" data-dir="1" ${i === sl.length - 1 ? "disabled" : ""} aria-label="Move slide ${i + 1} down">Down</button>
          <button type="button" class="btn ghost sm" data-act="tacSlideDel" data-i="${i}" aria-label="Delete slide ${i + 1}">Delete</button>
        </div></div></li>`;
  return `<section class="card stack" aria-labelledby="tac-sl-h">${head}
    ${sl.length ? `<div class="row"><button type="button" class="btn sm" data-act="tacPdf" aria-describedby="tac-pdf-h">Download PDF</button><span class="small muted" id="tac-pdf-h">Opens your print window: choose <b>Save as PDF</b>. One slide per page.</span></div>` : ""}
    <p class="small muted">Set up the board, then add it as a slide: your shape, building out, pressing, set pieces. Slides are saved with the tactic, and players and parents can play them when you share it.</p>
    ${sl.length ? `<ol class="tac-slide-list">${sl.map(li).join("")}</ol>` : ""}
    <div class="row"><button type="button" class="btn sm" data-act="tacSlideNew" ${sl.length >= TAC_MAX_SLIDES ? "disabled" : ""}>Add the board as a slide</button>${sl.length >= TAC_MAX_SLIDES ? `<span class="small muted">Up to ${TAC_MAX_SLIDES} slides.</span>` : ""}</div>
    ${sl.length && !t.id ? `<p class="small muted">Save the tactic to keep its slides.</p>` : ""}
  </section>`;
}
function tacSlideForm(i){
  const t = tac(), x = i == null ? {title:`Slide ${(t.slides || []).length + 1}`, note:""} : t.slides[i];
  return `<h2>${i == null ? "Add a slide" : `Edit slide ${i + 1}`}</h2>
    ${i == null ? `<p class="small muted">The slide is a picture of the board as it is now: jerseys, opposition, runs and passes.</p>` : ""}
    <label class="f" for="tac-sl-title">Title<input id="tac-sl-title" maxlength="80" value="${esc(x.title || "")}"></label>
    <label class="f" for="tac-sl-note">Note for the team <span class="muted">(optional)</span><textarea id="tac-sl-note" rows="4" maxlength="600" placeholder="e.g. Full backs push up when the center backs split.">${esc(x.note || "")}</textarea></label>
    <div class="row"><button type="button" class="btn primary" data-act="tacSlideSave" data-i="${i == null ? "" : i}">${i == null ? "Add slide" : "Save"}</button><button type="button" class="btn" data-act="close">Cancel</button></div>`;
}
ACTS.tacSlideNew = () => openModal(tacSlideForm(null));
ACTS.tacSlideEdit = ds => openModal(tacSlideForm(+ds.i));
ACTS.tacSlideSave = ds => {
  const t = tac(), v = id => String((document.getElementById(id) || {}).value || "").trim();
  const title = v("tac-sl-title").slice(0, 80), note = v("tac-sl-note").slice(0, 600);
  t.slides = t.slides || [];
  if(ds.i === ""){ if(t.slides.length >= TAC_MAX_SLIDES) return; t.slides.push({...tacSnap(t), title:title || `Slide ${t.slides.length + 1}`, note}); S.tacSlideOn = t.slides.length - 1; }
  else { const x = t.slides[+ds.i]; if(!x) return; x.title = title || x.title; x.note = note; }
  closeModal(); keepTac(); render(); toast(ds.i === "" ? "Slide added" : "Slide updated");
};
ACTS.tacSlideLoad = ds => {
  const t = tac(), x = (t.slides || [])[+ds.i]; if(!x) return;
  const fresh = tacFix({...t, format:FORMATS.includes(x.format) ? x.format : t.format, formation:x.formation || t.formation, home:x.home, away:x.away, arrows:x.arrows, opp:x.opp || ""});
  Object.assign(t, {format:fresh.format, formation:fresh.formation, base:FORMATIONS[fresh.format][fresh.formation] ? fresh.formation : t.base, home:fresh.home, away:fresh.away, arrows:fresh.arrows, opp:fresh.opp, oppBase:fresh.away.length ? (t.oppBase || fresh.opp) : ""});
  S.tacSlideOn = +ds.i; tacSelect(null); keepTac(); render(); toast(`Slide ${+ds.i + 1} is on the board`);
  const b = document.getElementById("tac-board"); if(b) b.scrollIntoView({block:"nearest"});
};
ACTS.tacSlideSet = ds => { const t = tac(), x = (t.slides || [])[+ds.i]; if(!x) return; Object.assign(x, tacSnap(t)); S.tacSlideOn = +ds.i; keepTac(); render(); toast(`Slide ${+ds.i + 1} now matches the board`); };
ACTS.tacSlideMove = ds => {
  const t = tac(), i = +ds.i, j = i + Number(ds.dir), sl = t.slides || []; if(j < 0 || j >= sl.length) return;
  [sl[i], sl[j]] = [sl[j], sl[i]]; if(S.tacSlideOn === i) S.tacSlideOn = j; else if(S.tacSlideOn === j) S.tacSlideOn = i;
  keepTac(); render(); const b = document.querySelector(`[data-act="tacSlideMove"][data-i="${j}"][data-dir="${ds.dir}"]`) || document.querySelector(`[data-act="tacSlideMove"][data-i="${j}"]`); if(b && !b.disabled) b.focus();
};
ACTS.tacSlideDel = ds => { const t = tac(), i = +ds.i; if(!(t.slides || [])[i]) return; t.slides.splice(i, 1); if(S.tacSlideOn === i) S.tacSlideOn = null; else if(S.tacSlideOn > i) S.tacSlideOn--; keepTac(); render(); toast("Slide deleted"); };
CONFIRM.tacSlideDel = ["Delete this slide?", "The board isn't changed. Save the tactic afterwards to keep the change.", "Delete"];
/* the slideshow: one slide at a time, Previous / Next, arrow keys */
function tacShowHtml(){
  const t = tacNow(), sl = (t && t.slides) || [], n = sl.length; if(!n) return "";
  const i = Math.max(0, Math.min(n - 1, S.tacShowI || 0)), x = sl[i], title = x.title || `Slide ${i + 1}`;
  return `<div class="tac-show">
    <div class="row between"><h2>${esc(title)}</h2><span class="small muted">Slide ${i + 1} of ${n}</span></div>
    <div class="tac-show-b">${tacSlideSvg(x, "tac-show-svg", `${title}: ${x.format || t.format} ${x.formation || ""}${x.opp ? ` against ${x.opp}` : ""}. Your team is orange and attacks up the field.`)}</div>
    ${x.note ? `<p class="tac-show-note">${esc(x.note)}</p>` : ""}
    <div class="row tac-show-nav">
      <button type="button" class="btn" data-act="tacShowGo" data-dir="-1" ${i === 0 ? "disabled" : ""}>Previous</button>
      <div class="tac-dots" role="group" aria-label="Slides">${sl.map((y, k) => `<button type="button" data-act="tacShowTo" data-i="${k}" aria-label="Slide ${k + 1}: ${esc(y.title || "")}" ${k === i ? `aria-current="true"` : ""}></button>`).join("")}</div>
      ${i < n - 1 ? `<button type="button" class="btn primary" data-act="tacShowGo" data-dir="1">Next</button>` : `<button type="button" class="btn primary" data-act="close">Done</button>`}
    </div></div>`;
}
/* the slideshow as a PDF: every slide on its own page, through the browser's print window (Save as PDF) */
ACTS.tacPdf = () => {
  const t = tac(), sl = t.slides || []; if(!sl.length) return;
  let box = document.getElementById("print-slides"); if(!box){ box = document.createElement("div"); box.id = "print-slides"; document.body.appendChild(box); }
  const name = t.title || `${t.format} ${t.formation}`, team = t.teamId ? teamName(t.teamId) : "";
  box.innerHTML = sl.map((x, i) => { const title = x.title || `Slide ${i + 1}`;
    return `<section class="ps-page"><header><p class="ps-kicker">${esc(name)}${team ? ` · ${esc(team)}` : ""}</p><h1>${esc(title)}</h1></header>
      <div class="ps-board">${tacSlideSvg(x, "ps-" + i, `${title}: ${x.format || t.format} ${x.formation || ""}`)}</div>
      ${x.note ? `<p class="ps-note">${esc(x.note)}</p>` : ""}
      <footer>Orange: your team, attacking up the page${x.opp ? ` · Blue: opposition (${esc(x.opp)})` : ""} · Slide ${i + 1} of ${sl.length} · ${APP_NAME}</footer></section>`; }).join("");
  document.body.classList.add("print-slides");
  const done = () => { document.body.classList.remove("print-slides"); box.innerHTML = ""; window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  setTimeout(() => window.print(), 60);
};
ACTS.tacPresent = ds => { S.tacShowI = +ds.i || 0; const h = tacShowHtml(); if(h) openModal(h); };
ACTS.tacShowGo = ds => { S.tacShowI = (S.tacShowI || 0) + Number(ds.dir); openModal(tacShowHtml()); };
ACTS.tacShowTo = ds => { S.tacShowI = +ds.i; openModal(tacShowHtml()); const b = document.querySelector(`.tac-dots [data-i="${+ds.i}"]`); if(b) b.focus(); };
document.addEventListener("keydown", ev => {
  if(!document.querySelector("#modal .tac-show") || !["ArrowLeft", "ArrowRight"].includes(ev.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
  const t = tacNow(), n = ((t && t.slides) || []).length, j = (S.tacShowI || 0) + (ev.key === "ArrowRight" ? 1 : -1);
  if(j < 0 || j >= n) return;
  ev.preventDefault(); S.tacShowI = j; openModal(tacShowHtml());
});
/* the panel beside the board, in tabs: Positions · Formations · Training · Slideshow · Saved (coaches);
   Positions · Slideshow · From your coach (players and parents). Clicking a jersey opens Positions. */
function tacSidebar(t, staff, opts){
  const picked = S.tacSel != null && t.home[S.tacSel];
  const hint = `<section class="card stack"><h2 class="h3">Positions</h2><p class="small muted">Click a jersey on the field to see that position's objective, tasks and movements.</p></section>`;
  let parts;
  if(!staff){
    const list = tacFamilyList(), mine = tacMine();
    const row = x => `<button type="button" class="tac-saved-row${!mine && x.id === t.id ? " on" : ""}" data-act="tacView" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><span class="small muted">${esc(teamName(x.teamId))} · ${esc(x.format)} · ${esc(x.formation)}${x.oppFormation ? ` vs ${esc(x.oppFormation)}` : ""}</span></button>`;
    const coach = `<section class="card stack" aria-labelledby="tac-coach-h"><h2 id="tac-coach-h" class="h3">From your coach</h2>
      ${list.length ? `<div class="list">${list.map(row).join("")}${mine ? "" : `<button type="button" class="tac-saved-row" data-act="tacView" data-id="mine"><b>My board</b><span class="small muted">Your own board. Only you see it.</span></button>`}</div>`
        : `<p class="small muted">When your coach saves tactics and shares them with your team, they show up here.</p>`}</section>`;
    parts = [["pos", "Positions", picked ? tacPanelHtml(t, staff) : hint + (mine ? `<section class="card stack"><h2 class="h3">My board</h2><p class="small muted">Try formations, move players and draw runs and passes. Your board stays on this device, and only you see it.</p></section>` : "")],
      ["slides", "Slideshow", tacSlidesCard(t, false)],
      ["coach", "From your coach", (!mine && t.notes ? `<section class="card stack"><h2 class="h3">Coach's notes</h2><p class="small">${esc(t.notes)}</p></section>` : "") + coach]];
  } else {
    const list = (S.tactics || []).filter(x => !isSetRow(x) && x.teamId && x.teamId === t.teamId).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const saved = `<section class="card stack" aria-labelledby="tac-saved-h"><h2 id="tac-saved-h" class="h3">Saved tactics${t.teamId ? ` <span class="muted">· ${esc(teamName(t.teamId))}</span>` : ""}</h2>
    <p class="small muted">Only this team's coaches and your club admin see a saved tactic. Click <b>Share with team</b> to put it on the Tactics page for this team's players and parents.</p>
    ${list.length ? `<div class="list">${list.map(x => `<div class="tac-saved-row${x.id === t.id ? " on" : ""}"><div class="stack" style="gap:2px"><b>${esc(x.title)} <span class="pill ${x.shared ? "good" : "plain"} tac-share-pill">${x.shared ? "Shared" : "Not shared"}</span></b><span class="small muted">${esc(x.format)} · ${esc(x.formation)}${x.oppFormation ? ` vs ${esc(x.oppFormation)}` : ""} · ${esc(tacLevel((x.board || {}).level).label)}</span></div>
      <div class="row"><button type="button" class="btn sm" data-act="tacOpen" data-id="${esc(x.id)}" aria-label="Open ${esc(x.title)}">Open</button><button type="button" class="btn sm${x.shared ? "" : " primary"}" data-act="tacShare" data-id="${esc(x.id)}" data-on="${x.shared ? "" : "1"}" aria-label="${x.shared ? `Stop sharing ${esc(x.title)}` : `Share ${esc(x.title)} with the team`}">${x.shared ? "Stop sharing" : "Share with team"}</button>${x.createdBy === S.uid || isAdmin() ? `<button type="button" class="btn ghost sm" data-act="tacDel" data-id="${esc(x.id)}" aria-label="Delete ${esc(x.title)}">Delete</button>` : ""}</div></div>`).join("")}</div>`
      : `<p class="small">Nothing saved for this team yet. Set up the board and click Save tactics.</p>`}
  </section>`;
    parts = [["pos", "Positions", picked ? tacPanelHtml(t, staff) : hint], ["recs", "Best formations", tacRecsCard(t)], ["train", "Training", tacTrainCard(t)],
      ["slides", "Slideshow", tacSlidesCard(t, true)], ["saved", `Saved${list.length ? ` (${list.length})` : ""}`, saved]];
  }
  parts = parts.filter(x => x[2]);
  const cur = picked ? "pos" : parts.some(x => x[0] === S.tacSide) ? S.tacSide : "pos";
  return opts && opts.list ? {parts, cur} : parts.find(x => x[0] === cur)[2];
}
/* the Tactics tabs, under the page header: the board panels, then Set pieces */
function tacTabRow(t, staff, set){
  const {parts, cur} = tacSidebar(t, staff, {list:true});
  return tabRow("Tactics sections", "tacSide", set || cur, parts.map(x => [x[0], x[1]]).concat([["set", "Set pieces"]]));
}
ACTS.tacSide = ds => {
  if(ds.id === "set"){ S.tacTab = "set"; S.spSel = null; render(); return; }
  const was = S.tacTab; S.tacTab = "board"; S.tacSide = ds.id; if(ds.id !== "pos") S.tacSel = null; render();
  /* on a phone the panel sits under the board: bring it into view */
  const pnl = document.getElementById("tac-panel");
  if(was !== "set" && pnl && innerWidth <= 820) pnl.scrollIntoView({behavior:"smooth", block:"start"});
};
function tacPanelHtml(t, staff){
  const i = S.tacSel, p = t.home[i], lv = p.level || t.level, T = tacInstr(p, lv, t.teamId);
  const head = `<div class="row between"><h2 id="tac-pos-h" class="h3"><span>${esc(positionLabel(p.pos))}</span> <span class="muted">(${esc(p.pos)})</span></h2><button type="button" class="btn ghost sm" data-act="tacDeselect">Close</button></div>`;
  if(staff && S.tacEdit){
    const area = (k, label, xs) => `<label class="f small" for="tac-e-${k}">${label} <span class="muted">(one per line)</span><textarea id="tac-e-${k}" rows="4" maxlength="900">${esc(xs.join("\n"))}</textarea></label>`;
    return `<section class="card stack tac-pos" aria-labelledby="tac-pos-h">${head}
      <p class="small muted">Write this position's instructions in your own words.</p>
      <p class="small muted"><b>Use on this board</b> keeps them with these tactics. <b>Save as the team's standard</b> makes them the ${esc(p.pos)} instructions (${esc(tacLevel(lv).label)}) for every ${t.teamId ? esc(teamName(t.teamId)) : "team"} board, without saving the tactics.</p>
      <label class="f small" for="tac-e-goal">Objective<textarea id="tac-e-goal" rows="2" maxlength="200">${esc(T.goal)}</textarea></label>
      ${area("ball", "With the ball", T.ball)}${area("noBall", "Without the ball", T.noBall)}${area("moves", "Movements", T.moves)}
      <div class="row"><button type="button" class="btn primary sm" data-act="tacStdSave" ${t.teamId ? "" : "disabled"}>Save as the team's standard</button><button type="button" class="btn sm" data-act="tacEditDone">Use on this board</button><button type="button" class="btn ghost sm" data-act="tacEditCancel">Cancel</button></div>
      ${T.edited || T.std ? `<div class="row">${T.edited ? `<button type="button" class="btn ghost sm" data-act="tacEditReset">${T.std ? "Use the team's standard" : "Use the standard instructions"}</button>` : ""}${T.std ? `<button type="button" class="btn ghost sm" data-act="tacStdDel">Remove the team's standard</button>` : ""}</div>` : ""}
    </section>`;
  }
  const list = (h, xs) => xs.length ? `<div><h4>${h}</h4><ul class="ticks">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
  const team = t.teamId ? S.players.filter(x => x.teamId === t.teamId).sort((a, b) => String(a.name).localeCompare(String(b.name))) : [];
  return `<section class="card stack tac-pos" aria-labelledby="tac-pos-h">${head}
    ${staff ? `<div class="tac-fields">
      <label class="f small" for="tac-pos">Position<select id="tac-pos" data-tac="pos">${FIELD_POSITIONS.map(([k, l]) => `<option value="${k}" ${k === p.pos ? "selected" : ""}>${k} – ${esc(l)}</option>`).join("")}</select></label>
      <label class="f small" for="tac-player">Player<select id="tac-player" data-tac="player"><option value="">No name</option>${team.map(x => `<option value="${esc(x.id)}" ${x.id === p.playerId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <label class="f small" for="tac-plevel">Level for this position<select id="tac-plevel" data-tac="plevel"><option value="">Same as the squad</option>${TAC_LEVELS.map(l => `<option value="${l.k}" ${l.k === p.level ? "selected" : ""}>${l.label}</option>`).join("")}</select></label>
    </div>` : (p.name ? `<p class="small"><b>${esc(p.name)}</b></p>` : "")}
    <p class="small"><span class="pill plain">${esc(tacLevel(lv).label)}</span>${T.edited ? ` <span class="pill plain">For this board</span>` : T.std ? ` <span class="pill plain">Team's instructions</span>` : ""}</p>
    <div class="tac-tasks">
      <p class="tac-goal"><b>Objective</b> <span>${esc(T.goal)}</span></p>
      ${list("With the ball", T.ball)}${list("Without the ball", T.noBall)}${list("Movements", T.moves)}
    </div>
    ${staff ? `<div class="row"><button type="button" class="btn sm" data-act="tacEdit">Edit instructions</button></div>` : ""}
  </section>`;
}

/* ---- actions ---- */
function tacSelect(i){ S.tacSel = i; S.tacEdit = false; }
ACTS.tacFormat = ds => { const t = tac(); if(t.format === ds.id) return;
  t.format = ds.id; t.formation = t.base = DEFAULT_FORMATION[ds.id]; t.arrows = [];
  if(t.opp){ t.opp = t.oppBase = DEFAULT_FORMATION[ds.id]; t.away = formationPlayers(t.format, t.opp, "away"); }
  t.home = tacHome(t);
  tacSelect(null); keepTac(); render(); const b = document.querySelector(`[data-act="tacFormat"][data-id="${ds.id}"]`); if(b) b.focus(); };
ACTS.tacTool = ds => { S.tacTool = ds.id; render(); const b = document.querySelector(`[data-act="tacTool"][data-id="${ds.id}"]`); if(b) b.focus(); };
ACTS.tacUndo = () => { const t = tac(); t.arrows.pop(); keepTac(); render(); };
ACTS.tacReset = () => { const t = tac(), built = FORMATIONS[t.format][t.base];
  if(built){ t.home = tacKeep(t.home, tacHome(t)); t.formation = t.base; }
  if(t.opp && FORMATIONS[t.format][t.oppBase]){ t.away = formationPlayers(t.format, t.oppBase, "away"); t.opp = t.oppBase; }
  keepTac(); render(); toast("Players back in formation"); };
ACTS.tacNew = () => { const t = tac(); S.tac = newTac(t.format, t.teamId, t.level);
  if(t.opp){ const n = S.tac; n.opp = n.oppBase = DEFAULT_FORMATION[n.format]; n.away = formationPlayers(n.format, n.opp, "away"); n.home = tacHome(n); } tacSelect(null); keepTac(); render(); toast("New board"); };
ACTS.tacDeselect = () => { const i = S.tacSel; tacSelect(null); render(); if(i != null) tacRefocus(i); };
ACTS.tacClearLines = () => { const t = tac(); t.arrows = []; keepTac(); render(); toast("All arrows removed"); };
function tacErase(n){ const t = tac(); if(!t.arrows[n]) return; t.arrows.splice(n, 1); keepTac(); render(); toast("Arrow removed");
  const next = document.querySelector(`#tac-board .tac-hit[data-arrow="${Math.min(n, t.arrows.length - 1)}"][tabindex]`); if(next) next.focus({preventScroll:true}); }
ACTS.tacView = ds => { S.tacView = ds.id; tacSelect(null); render(); };
ACTS.tacEdit = () => { S.tacEdit = true; render(); const a = document.getElementById("tac-e-goal"); if(a) a.focus(); };
ACTS.tacEditCancel = () => { S.tacEdit = false; render(); };
ACTS.tacEditReset = () => { const t = tac(), p = t.home[S.tacSel]; if(p) delete p.custom; S.tacEdit = false; keepTac(); render(); toast("Standard instructions back"); };
/* save the edited instructions as the team's standard for this position and level */
function tacEditValues(){
  const lines = id => String((document.getElementById(id) || {}).value || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 8).map(x => x.slice(0, 160));
  return {goal:String((document.getElementById("tac-e-goal") || {}).value || "").trim().slice(0, 200), ball:lines("tac-e-ball"), noBall:lines("tac-e-noBall"), moves:lines("tac-e-moves")};
}
ACTS.tacStdSave = async () => {
  const t = tac(), p = t.home[S.tacSel]; if(!p || !t.teamId) return;
  const level = p.level || t.level, c = tacEditValues(), old = tacTeamStd(t.teamId, p.pos, level), id = old ? old.id : crypto.randomUUID();
  const row = {clubId:S.me.clubId, teamId:t.teamId, pos:p.pos, level, goal:c.goal, ball:c.ball, noBall:c.noBall, moves:c.moves, updatedAt:Date.now()};
  if(!old){ row.updatedBy = S.uid; row.createdAt = Date.now(); }
  const ok = await save(() => S.db.collection("teamInstr").doc(id).set(row), `Saved as ${teamName(t.teamId)}'s standard ${p.pos} instructions (${tacLevel(level).label})`);
  if(ok){
    S.teamInstr = (S.teamInstr || []).filter(x => x.id !== id).concat([{...row, id}]);
    t.home.forEach(q => { if(q.pos === p.pos && (q.level || t.level) === level) delete q.custom; });
    S.tacEdit = false; keepTac(); render();
  }
};
ACTS.tacStdDel = async () => {
  const t = tac(), p = t.home[S.tacSel]; if(!p) return;
  const std = tacTeamStd(t.teamId, p.pos, p.level || t.level); if(!std) return;
  const ok = await save(() => S.db.doc("teamInstr/" + std.id).delete(), "Team's standard removed. Back to the built-in instructions.");
  if(ok){ S.teamInstr = (S.teamInstr || []).filter(x => x.id !== std.id); S.tacEdit = false; render(); }
};
ACTS.tacEditDone = () => {
  const t = tac(), p = t.home[S.tacSel]; if(!p) return;
  const lines = id => String((document.getElementById(id) || {}).value || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 8).map(x => x.slice(0, 160));
  const d = tacInstr({pos:p.pos}, p.level || t.level, t.teamId).base;
  const c = {goal:String((document.getElementById("tac-e-goal") || {}).value || "").trim().slice(0, 200), ball:lines("tac-e-ball"), noBall:lines("tac-e-noBall"), moves:lines("tac-e-moves")};
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const custom = {};
  if(c.goal !== d.goal) custom.goal = c.goal;
  for(const k of ["ball", "noBall", "moves"]) if(!same(c[k], d[k])) custom[k] = c[k];
  if(Object.keys(custom).length) p.custom = custom; else delete p.custom;
  S.tacEdit = false; keepTac(); render(); toast("Instructions updated. Save tactics to keep them.");
};
ACTS.tacSaveOpen = () => {
  const t = tac();
  openModal(`<h2>${t.id ? "Save tactics" : "Save tactics for " + esc(teamName(t.teamId))}</h2>
    <p class="small muted">Only ${esc(teamName(t.teamId))}'s coaches and your club admin see it until you share it with the team.</p>
    <label class="f" for="tac-sv-title">Name<input type="text" id="tac-sv-title" maxlength="100" value="${esc(t.title)}" placeholder="e.g. Saturday vs Kings"></label>
    <label class="f" for="tac-sv-form">Formation name<input type="text" id="tac-sv-form" maxlength="20" value="${esc(t.formation)}"></label>
    <label class="f" for="tac-sv-notes">Notes for the team <span class="muted">(optional)</span><textarea id="tac-sv-notes" rows="3" maxlength="2000">${esc(t.notes)}</textarea></label>
    <label class="check"><input type="checkbox" id="tac-sv-share" ${t.id && tacRowShared(t.id) ? "checked" : ""}> Share with team <span class="small muted">(shows on the Tactics page for ${esc(teamName(t.teamId))}'s players and parents)</span></label>
    <div class="row"><button type="button" class="btn primary" data-act="tacSaveGo" data-mode="${t.id ? "update" : "new"}">${t.id ? "Save changes" : "Save tactics"}</button>${t.id ? `<button type="button" class="btn" data-act="tacSaveGo" data-mode="new">Save as new</button>` : ""}<button type="button" class="btn ghost" data-act="close">Cancel</button></div>`);
  const n = document.getElementById("tac-sv-title"); if(n) n.focus();
};
ACTS.tacSaveGo = async ds => {
  const t = tac(), v = id => String((document.getElementById(id) || {}).value || "").trim();
  if(!t.teamId) return toast("Pick a team first.", true);
  const shareEl = document.getElementById("tac-sv-share"), shared = !!(shareEl && shareEl.checked), wasShared = !(ds.mode === "new" || !t.id) && tacRowShared(t.id);
  const formation = (v("tac-sv-form") || t.formation).slice(0, 20), title = (v("tac-sv-title") || `${teamName(t.teamId)}: ${formation}`).slice(0, 100), notes = v("tac-sv-notes").slice(0, 2000);
  const asNew = ds.mode === "new" || !t.id, id = asNew ? crypto.randomUUID() : t.id;
  const r1 = n => Math.round(n * 10) / 10;
  const home = t.home.slice(0, 11).map(p => ({pos:String(p.pos).slice(0, 4), x:r1(p.x), y:r1(p.y),
    ...(p.name ? {name:String(p.name).slice(0, 30), playerId:p.playerId || null} : {}), ...(p.level ? {level:p.level} : {}), ...(p.custom ? {custom:p.custom} : {})}));
  const row = {clubId:S.me.clubId, teamId:t.teamId, title, format:t.format, formation, oppFormation:t.opp ? String(t.opp).slice(0, 20) : null, shared, ...(shared && !wasShared ? {sharedAt:Date.now()} : {}), attackStyle:"build", defendStyle:"mid", notes, updatedAt:Date.now(),
    board:{home, arrows:t.arrows.slice(0, 40).map(a => ({kind:a.kind === "pass" ? "pass" : "run", x1:Math.round(a.x1), y1:Math.round(a.y1), x2:Math.round(a.x2), y2:Math.round(a.y2)})), level:t.level, base:t.base,
      ...(t.opp ? {away:(t.away || []).slice(0, 11).map(p => ({pos:String(p.pos).slice(0, 4), x:r1(p.x), y:r1(p.y)})), oppBase:t.oppBase || t.opp} : {}),
      ...((t.slides || []).length ? {slides:t.slides.slice(0, TAC_MAX_SLIDES).map(sl => tacSlideClean(sl, r1))} : {})}};
  if(asNew){ row.createdBy = S.uid; row.createdAt = Date.now(); }
  const ok = await save(() => S.db.collection("tactics").doc(id).set(row), asNew ? (shared ? `Tactics saved for ${teamName(t.teamId)} and shared with the team` : "Tactics saved for " + teamName(t.teamId)) : (shared ? "Tactics updated and shared with the team" : "Tactics updated"));
  if(ok){ closeModal(); t.id = id; t.title = title; t.formation = formation; t.notes = notes; t.shared = shared;
    S.tactics = (S.tactics || []).filter(x => x.id !== id).concat([{...((S.tactics || []).find(x => x.id === id) || {}), ...row, id}]); keepTac(); render(); }
};
function tacRowShared(id){ const x = (S.tactics || []).find(y => y.id === id); return !!(x && x.shared === true); }
/* share a saved tactic with the team's players and parents, or stop sharing it */
ACTS.tacShare = async ds => {
  const x = (S.tactics || []).find(y => y.id === ds.id); if(!x) return;
  const on = ds.on === "1", patch = on ? {shared:true, sharedAt:Date.now()} : {shared:false};
  const ok = await save(() => S.db.doc("tactics/" + x.id).update(patch), on ? `"${x.title}" is shared with ${teamName(x.teamId)}. Players and parents see it on their Tactics page.` : `"${x.title}" is no longer shared. Players and parents can't see it.`);
  if(ok){ Object.assign(x, patch); render(); const b = document.querySelector(`[data-act="tacShare"][data-id="${x.id}"]`); if(b) b.focus(); }
};
ACTS.tacOpen = ds => { const x = (S.tactics || []).find(y => y.id === ds.id); if(!x) return; S.tac = tacRow2Tac(x); tacSelect(null); keepTac(); render(); window.scrollTo(0, 0); };
ACTS.tacDel = async ds => { const ok = await save(() => S.db.doc("tactics/" + ds.id).delete(), "Tactics deleted");
  if(ok && S.tac && S.tac.id === ds.id){ S.tac.id = null; keepTac(); render(); } };

document.addEventListener("change", ev => {
  const el = ev.target, k = el.dataset && el.dataset.tac; if(!k) return;
  if(k === "view"){ S.tacView = el.value; tacSelect(null); render(); const s2 = document.getElementById("tac-pick"); if(s2) s2.focus(); return; }
  const t = tac(), p = S.tacSel != null ? t.home[S.tacSel] : null;
  if(k === "formation"){
    if(el.value.startsWith("saved:")){ const x = (S.tactics || []).find(y => y.id === el.value.slice(6)); if(x){ const b = x.board || {};
      t.home = (b.home || []).map(q => ({pos:q.pos, x:q.x, y:q.y, ...(q.custom ? {custom:q.custom} : {})})); t.formation = x.formation; t.base = b.base || t.base; } }
    else if(el.value){ t.formation = t.base = el.value; const old = t.home;
      t.home = tacHome(t).map((q, j) => old[j] && old[j].name ? {...q, name:old[j].name, playerId:old[j].playerId} : q); }
    t.arrows = []; tacSelect(null);
  }
  else if(k === "level"){ t.level = el.value; }
  else if(k === "opp"){
    if(el.value === t.opp) return;
    const was = !!t.opp, unmoved = !!FORMATIONS[t.format][t.formation];
    if(!el.value){ t.opp = t.oppBase = ""; t.away = []; }
    else if(FORMATIONS[t.format][el.value]){ t.opp = t.oppBase = el.value; t.away = formationPlayers(t.format, el.value, "away"); }
    else return;
    /* your team moves into its own half when the opposition comes on, and back when it goes (unless you moved jerseys) */
    if(unmoved && was !== !!t.opp) t.home = tacKeep(t.home, tacHome(t));
    toast(t.opp ? `Opposition on: ${t.opp}` : "Opposition off");
  }
  else if(k === "teamId"){ t.teamId = el.value; t.home = t.home.map(({name, playerId, ...rest}) => rest); t.id = null; }
  else if(k === "pos" && p){ p.pos = el.value; delete p.custom; }
  else if(k === "plevel" && p){ if(el.value) p.level = el.value; else delete p.level; }
  else if(k === "player" && p){ const pl = S.players.find(x => x.id === el.value); if(pl){ p.playerId = pl.id; p.name = shortName(pl.name); } else { delete p.playerId; delete p.name; } }
  else return;
  keepTac(); render();
  const again = document.querySelector(`[data-tac="${k}"]`); if(again) again.focus();
});

/* dragging jerseys (coaches), drawing runs and passes, clicking a jersey to open it */
let tacDrag = null;
document.addEventListener("pointerdown", ev => {
  const svg = ev.target.closest && ev.target.closest("#tac-board"); if(!svg || ev.button > 0) return;
  const staff = tacEditable(), t = tacNow(); if(!t) return;
  const tool = staff ? (S.tacTool || "move") : "move", pt = boardPoint(svg, ev), g = ev.target.closest(".tac-p");
  const side = g ? g.dataset.side : null, i = side === "home" || side === "away" ? +g.dataset.i : null;
  if(tool === "erase"){ const a = ev.target.closest("[data-arrow]"); ev.preventDefault(); if(a) tacErase(+a.dataset.arrow); return; }
  if(tool === "move"){
    const list = side === "away" ? t.away || [] : t.home;
    tacDrag = {mode:"move", side, i, start:pt, moved:false, svg, g, canDrag:staff && i != null && !!list[i]};
    if(tacDrag.canDrag){ const it = list[i]; tacDrag.off = {x:it.x - pt.x, y:it.y - pt.y}; }
  } else {
    const line = svg.querySelector(".tac-draft"), [x, y] = toPx(pt.x, pt.y);
    line.setAttribute("x1", x); line.setAttribute("y1", y); line.setAttribute("x2", x); line.setAttribute("y2", y); line.setAttribute("visibility", "visible");
    line.setAttribute("stroke", tool === "pass" ? "#fff" : "#ffb38a"); line.setAttribute("stroke-dasharray", tool === "pass" ? ".05 1.4" : "");
    tacDrag = {mode:"draw", start:pt, end:pt, line, svg, kind:tool};
  }
  try { svg.setPointerCapture(ev.pointerId); } catch(_){}
  ev.preventDefault();
});
document.addEventListener("pointermove", ev => {
  if(!tacDrag) return;
  const pt = boardPoint(tacDrag.svg, ev);
  if(tacDrag.mode === "move"){
    if(!tacDrag.canDrag) return;
    if(!tacDrag.moved && Math.hypot(pt.x - tacDrag.start.x, pt.y - tacDrag.start.y) < 1.2) return;
    tacDrag.moved = true;
    const x = Math.max(2, Math.min(98, pt.x + tacDrag.off.x)), y = Math.max(1, Math.min(99, pt.y + tacDrag.off.y));
    tacDrag.pos = {x, y}; const [sx, sy] = toPx(x, y); tacDrag.g.setAttribute("transform", `translate(${sx} ${sy})`);
  } else { tacDrag.end = pt; const [x, y] = toPx(pt.x, pt.y); tacDrag.line.setAttribute("x2", x); tacDrag.line.setAttribute("y2", y); }
});
function tacDragEnd(ev){
  const d = tacDrag; if(!d) return; tacDrag = null;
  if(ev.type === "pointercancel"){ render(); return; }
  if(d.mode === "move"){
    if(d.moved && d.pos){ const t = tac();
      if(d.side === "away"){ const it = (t.away || [])[d.i]; if(it){ it.x = d.pos.x; it.y = d.pos.y; tacOppEdited(t); } keepTac(); render(); tacRefocus(d.i, "away"); return; }
      const it = t.home[d.i];
      if(it){ it.x = d.pos.x; it.y = d.pos.y; if(FORMATIONS[t.format][t.formation]) t.formation = t.base + " (edited)"; }
      tacSelect(d.i); keepTac(); render(); tacRefocus(d.i); return; }
    if(d.i == null || d.side === "away"){ tacSelect(null); render(); if(d.i != null) tacRefocus(d.i, "away"); return; }
    if(S.tacSel === d.i) tacSelect(null); else tacSelect(d.i);
    render(); tacRefocus(d.i); return;
  }
  const t = tac();
  if(Math.hypot(d.end.x - d.start.x, d.end.y - d.start.y) > 3){
    if(t.arrows.length >= 40){ toast("A board can have up to 40 lines.", true); render(); return; }
    t.arrows.push({kind:d.kind, x1:d.start.x, y1:d.start.y, x2:d.end.x, y2:d.end.y}); keepTac();
  }
  render();
}
document.addEventListener("pointerup", tacDragEnd);
document.addEventListener("pointercancel", tacDragEnd);
document.addEventListener("keydown", ev => {
  const hit = ev.target.closest && ev.target.closest("#tac-board .tac-hit[tabindex]");
  if(hit && (ev.key === "Enter" || ev.key === " " || ev.key === "Delete" || ev.key === "Backspace")){ ev.preventDefault(); tacErase(+hit.dataset.arrow); return; }
  const g = ev.target.closest && ev.target.closest("#tac-board .tac-p"); if(!g) return;
  if(g.dataset.side === "away"){
    const j = +g.dataset.i, step = ev.shiftKey ? 5 : 2, d = {ArrowLeft:[-step, 0], ArrowRight:[step, 0], ArrowUp:[0, -step], ArrowDown:[0, step]}[ev.key];
    if(!d || !tacEditable()) return; const t = tac(), it = (t.away || [])[j]; if(!it) return;
    ev.preventDefault(); it.x = Math.max(2, Math.min(98, it.x + d[0])); it.y = Math.max(1, Math.min(99, it.y + d[1])); tacOppEdited(t);
    keepTac(); render(); tacRefocus(j, "away"); return;
  }
  if(g.dataset.side !== "home") return;
  const i = +g.dataset.i, t = tacNow(); if(!t || !t.home[i]) return;
  if(ev.key === "Enter" || ev.key === " "){ ev.preventDefault(); if(S.tacSel === i) tacSelect(null); else tacSelect(i); render(); tacRefocus(i); return; }
  const step = ev.shiftKey ? 5 : 2, d = {ArrowLeft:[-step, 0], ArrowRight:[step, 0], ArrowUp:[0, -step], ArrowDown:[0, step]}[ev.key];
  if(!d || !tacEditable()) return;
  ev.preventDefault();
  const it = tac().home[i]; it.x = Math.max(2, Math.min(98, it.x + d[0])); it.y = Math.max(1, Math.min(99, it.y + d[1]));
  const tt = tac(); if(FORMATIONS[tt.format][tt.formation]) tt.formation = tt.base + " (edited)";
  keepTac(); render(); tacRefocus(i);
});

/* ---------- Training -> Tactics -> Set pieces ----------
   Corners, free kicks, throw-ins and penalties, attacking and defending (layouts in setpieces.js).
   The field shows the half where it happens; your team is orange. Coaches drag players and the ball,
   draw runs and passes, give a player a name and a note, and save it to the team like tactics
   (a team_tactics row with board.kind = "set"). Shared ones show for the team's players and parents. */
const isSetRow = x => !!(x && x.board && x.board.kind === "set");
const SP_SCALE = .75;   /* smaller jerseys: the set-piece field shows half the pitch */
function spKey(){ return "np-setpiece-draft-" + (S.uid || ""); }
function spNewBoard(type, format, teamId){
  const teams = tacTeams(); type = SET_TYPES.some(x => x.k === type) ? type : SET_TYPES[0].k; format = FORMATS.includes(format) ? format : "11v11";
  return {id:null, title:"", notes:"", teamId:teamId ?? (teams[0] ? teams[0].id : ""), format, type, ...setPieceBoard(type, format)};
}
function spFix(j){
  const ball = j.ball && isFinite(j.ball.x) && isFinite(j.ball.y) ? {x:+j.ball.x, y:+j.ball.y} : null;
  /* boards only show your own side: older boards drop the opposition and their runs, but keep the delivery from the ball */
  const fromBall = a => ball && Math.hypot(a.x1 - ball.x, a.y1 - ball.y) < 3;
  const old = (j.away || []).length > 0;   /* saved before the change: its opposition runs belonged to the players we no longer draw */
  const arrows = (j.arrows || []).filter(a => !old || a.kind !== "opp" || fromBall(a)).map(a => old && a.kind === "opp" ? {...a, kind:"pass"} : {...a});
  return {id:null, title:"", notes:"", teamId:"", format:"11v11", ...j, type:SET_TYPES.some(x => x.k === j.type) ? j.type : SET_TYPES[0].k,
    home:(j.home || []).map(p => ({...p})), away:[], arrows, ball};
}
function sp(){
  if(!S.sp){
    try { const j = JSON.parse(localStorage.getItem(spKey()) || "null"); if(j && Array.isArray(j.home) && FORMATS.includes(j.format)) S.sp = spFix(j); } catch(_){}
    if(!S.sp) S.sp = spNewBoard();
  }
  return S.sp;
}
function keepSp(){ try { localStorage.setItem(spKey(), JSON.stringify(S.sp)); } catch(_){} }
function spFromRow(x){ const b = x.board || {};
  return spFix({id:x.id, title:x.title, notes:x.notes || "", teamId:x.teamId || "", format:FORMATS.includes(x.format) ? x.format : "11v11", type:b.set, home:b.home, away:b.away, arrows:b.arrows, ball:b.ball}); }
function spFamilyList(){ return (S.tactics || []).filter(x => isSetRow(x) && x.teamId && x.shared === true).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); }
function spNow(){ if(isStaff()) return sp(); const list = spFamilyList(), x = list.find(y => y.id === S.spView) || list[0]; return x ? spFromRow(x) : null; }
function spRefocus(i, side = "home"){ const el = document.querySelector(`#sp-board .tac-p[data-side="${side}"][data-i="${i}"]`); if(el) el.focus({preventScroll:true}); }
function spSelect(i){ S.spSel = i; }

function setPiecesView(staff){
  const t = spNow();
  if(!t) return `<section class="card stack" style="margin-top:16px"><h2 class="h3">No set pieces yet</h2>
    <p class="small muted">When your coach saves a set piece and shares it with your team, it shows up here: where everyone stands and where they run at corners, free kicks, throw-ins and penalties.</p></section>`;
  if(S.spSel != null && !t.home[S.spSel]) S.spSel = null;
  return (staff ? spTopBar(t) : spFamilyBar(t)) + `<div class="tac-grid">${spBoardCard(t, staff)}<div class="stack">${S.spSel != null ? spPanel(t, staff) : spSidebar(t, staff)}</div></div>`;
}
function spTypeSelect(t){
  const opt = x => `<option value="${x.k}" ${x.k === t.type ? "selected" : ""}>${esc(setLabel(x.k))}</option>`;
  return `<label class="f small" for="sp-type">Set piece<select id="sp-type" data-sp="type"><optgroup label="${LANG === "es" ? "Atacando" : "Attacking"}">${SET_TYPES.filter(x => x.att).map(opt).join("")}</optgroup><optgroup label="${LANG === "es" ? "Defendiendo" : "Defending"}">${SET_TYPES.filter(x => !x.att).map(opt).join("")}</optgroup></select></label>`;
}
function spTopBar(t){
  const teams = tacTeams();
  return `<section class="card tac-top" aria-label="Set piece settings">
    <label class="f small" for="sp-team">Team${teams.length ? `<select id="sp-team" data-sp="teamId">${teams.map(x => `<option value="${esc(x.id)}" ${x.id === t.teamId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : `<span class="muted">Ask your club admin to assign you to a team to save set pieces.</span>`}</label>
    <div class="f small"><span id="sp-fmt-l">Format</span><div class="seg" role="group" aria-labelledby="sp-fmt-l">${FORMATS.map(f => `<button type="button" data-act="spFormat" data-id="${f}" class="${t.format === f ? "on" : ""}" aria-pressed="${t.format === f}">${f}</button>`).join("")}</div></div>
    ${spTypeSelect(t)}
    <div class="tac-top-btns">
      <button type="button" class="btn sm" data-act="spReset">Reset</button>
      <button type="button" class="btn sm" data-act="spNew">New</button>
      <button type="button" class="btn sm primary" data-act="spSaveOpen" ${teams.length ? "" : "disabled"}>${t.id ? "Save" : "Save set piece"}</button>
    </div>
  </section>`;
}
function spFamilyBar(t){
  const list = spFamilyList(), x = list.find(y => y.id === t.id), at = x && (x.sharedAt || x.updatedAt);
  return `<section class="card tac-top" aria-label="Saved set pieces">
    <label class="f small" for="sp-pick">Set piece<select id="sp-pick" data-sp="view">${list.map(y => `<option value="${esc(y.id)}" ${y.id === t.id ? "selected" : ""}>${esc(y.title)}</option>`).join("")}</select></label>
    <div class="f small"><span>Type</span><b>${esc(setLabel(t.type))} · ${esc(t.format)}</b></div>
    ${at ? `<div class="f small"><span>Shared by your coach</span><b>${esc(new Date(at).toLocaleDateString(LOC, {month:"short", day:"numeric"}))}</b></div>` : ""}
  </section>`;
}
function spBoardCard(t, staff){
  const tool = staff ? (S.spTool || "move") : "move", att = setIsAtt(t.type);
  const sel = S.spSel != null ? {side:"home", i:S.spSel} : null, full = sel ? new Set(["home:" + S.spSel]) : null;
  const help = !staff ? "Click an orange jersey to see that player's job."
    : tool === "run" ? "Drag on the field to add a run for your team." : tool === "pass" ? "Drag on the field to add a pass or the delivery." : tool === "opp" ? "Drag on the field to add a run for the opposition."
    : tool === "erase" ? (t.arrows.length ? "Click an arrow to remove it. With the keyboard: Tab to an arrow, then Enter." : "There are no arrows to remove.")
    : "Drag players and the ball to move them. Click an orange jersey to see and edit that player's job.";
  const shared = staff && t.id ? tacRowShared(t.id) : false;
  const toolBtn = (k, l) => `<button type="button" data-act="spTool" data-id="${k}" class="${tool === k ? "on" : ""}" aria-pressed="${tool === k}">${l}</button>`;
  const kinds = new Set(t.arrows.map(a => a.kind));
  return `<section class="card stack tac-board-card" aria-labelledby="sp-board-h">
    <div class="row between"><h2 id="sp-board-h" class="h3">${esc(t.title || setLabel(t.type))}${staff && t.id ? ` <span class="pill ${shared ? "good" : "plain"} tac-share-pill">${shared ? "Shared with team" : "Not shared"}</span>` : ""}</h2><span class="small muted">${t.title ? esc(setLabel(t.type)) + " · " : ""}${esc(t.format)}</span></div>
    ${staff ? `<div class="row tac-tools" role="group" aria-label="Arrows">
      <div class="seg" role="group" aria-label="Arrow tool">${toolBtn("move", "Move")}${toolBtn("run", "Run")}${toolBtn("pass", "Pass")}${toolBtn("opp", "Their run")}${toolBtn("erase", "Erase")}</div>
      <button type="button" class="btn sm" data-act="spUndo" ${t.arrows.length ? "" : "disabled"}>Undo line</button>
      <button type="button" class="btn sm" data-act="spClearLines" ${t.arrows.length ? "" : "disabled"}>Clear lines</button></div>` : ""}
    <p class="small muted">${help}</p>
    <div class="tac-wrap sp-wrap${staff ? "" : " view"}">${boardSvg({home:t.home, away:t.away, arrows:t.arrows, ball:t.ball}, sel, {id:"sp-board", tool, full, view:att ? "top" : "bottom", fixedBall:!staff, scale:SP_SCALE,
      label:`${setLabel(t.type)}, ${t.format}. Your team is orange and ${att ? "attacks the goal at the top" : "defends the goal at the bottom"}. The opposition is blue.`})}</div>
    <p class="tac-key small muted"><span><span class="tac-dot home" aria-hidden="true"></span>${att ? "Your attackers" : "Your defenders"}</span>${kinds.has("run") ? `<span><span class="tac-line run" aria-hidden="true"></span>Run</span>` : ""}${kinds.has("pass") ? `<span><span class="tac-line pass" aria-hidden="true"></span>Pass / delivery</span>` : ""}${kinds.has("opp") ? `<span><span class="tac-line sp-opp" aria-hidden="true"></span>Opposition run</span>` : ""}</p>
  </section>`;
}
function spPanel(t, staff){
  const i = S.spSel, p = t.home[i], J = SET_JOBS[p.job] || [p.pos, ""];
  const team = t.teamId ? S.players.filter(x => x.teamId === t.teamId).sort((a, b) => String(a.name).localeCompare(String(b.name))) : [];
  return `<section class="card stack tac-pos" aria-labelledby="sp-pos-h">
    <div class="row between"><h2 id="sp-pos-h" class="h3"><span>${esc(J[0])}</span> <span class="muted">(${esc(p.pos)})</span></h2><button type="button" class="btn ghost sm" data-act="spDeselect">Close</button></div>
    ${staff ? `<div class="tac-fields"><label class="f small" for="sp-player">Player<select id="sp-player" data-sp="player"><option value="">No name</option>${team.map(x => `<option value="${esc(x.id)}" ${x.id === p.playerId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <label class="f small" for="sp-label">Shirt label<input type="text" id="sp-label" data-sp="label" maxlength="4" value="${esc(p.pos)}"></label></div>` : (p.name ? `<p class="small"><b>${esc(p.name)}</b></p>` : "")}
    <div class="tac-tasks"><p class="tac-goal"><b>Job</b> <span>${esc(J[1])}</span></p></div>
    ${staff ? `<label class="f small" for="sp-note">Your instructions for this player <span class="muted">(optional)</span><textarea id="sp-note" data-sp="note" rows="3" maxlength="300">${esc(p.note || "")}</textarea></label>`
      : p.note ? `<p class="small"><b>Coach's note:</b> ${esc(p.note)}</p>` : ""}
  </section>`;
}
function spSidebar(t, staff){
  const att = setIsAtt(t.type);
  const jobs = `<section class="card stack" aria-labelledby="sp-jobs-h"><h2 id="sp-jobs-h" class="h3">Who does what</h2>
    <div class="list sp-jobs">${t.home.map((p, i) => { const J = SET_JOBS[p.job] || [p.pos, ""]; return `<button type="button" class="tac-saved-row" data-act="spPick" data-i="${i}"><b>${esc(p.pos)} · ${esc(J[0])}${p.name ? ` <span class="muted">· ${esc(p.name)}</span>` : ""}</b><span class="small muted">${esc(J[1])}</span></button>`; }).join("")}</div>
    ${att ? `<p class="small muted">Your keeper isn't shown: they stay in goal.</p>` : ""}</section>`;
  if(!staff){
    const list = spFamilyList();
    return jobs + (t.notes ? `<section class="card stack"><h2 class="h3">Coach's notes</h2><p class="small">${esc(t.notes)}</p></section>` : "")
      + (list.length > 1 ? `<section class="card stack" aria-labelledby="sp-coach-h"><h2 id="sp-coach-h" class="h3">From your coach</h2><div class="list">${list.map(x => `<button type="button" class="tac-saved-row${x.id === t.id ? " on" : ""}" data-act="spView" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><span class="small muted">${esc(teamName(x.teamId))} · ${esc(setLabel((x.board || {}).set))}</span></button>`).join("")}</div></section>` : "");
  }
  const list = (S.tactics || []).filter(x => isSetRow(x) && x.teamId && x.teamId === t.teamId).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return jobs + `<section class="card stack" aria-labelledby="sp-saved-h"><h2 id="sp-saved-h" class="h3">Saved set pieces${t.teamId ? ` <span class="muted">· ${esc(teamName(t.teamId))}</span>` : ""}</h2>
    <p class="small muted">Only this team's coaches and your club admin see a saved set piece until you share it with the team.</p>
    ${list.length ? `<div class="list">${list.map(x => `<div class="tac-saved-row${x.id === t.id ? " on" : ""}"><div class="stack" style="gap:2px"><b>${esc(x.title)} <span class="pill ${x.shared ? "good" : "plain"} tac-share-pill">${x.shared ? "Shared" : "Not shared"}</span></b><span class="small muted">${esc(setLabel((x.board || {}).set))} · ${esc(x.format)}</span></div>
      <div class="row"><button type="button" class="btn sm" data-act="spOpen" data-id="${esc(x.id)}" aria-label="Open ${esc(x.title)}">Open</button><button type="button" class="btn sm${x.shared ? "" : " primary"}" data-act="tacShare" data-id="${esc(x.id)}" data-on="${x.shared ? "" : "1"}" aria-label="${x.shared ? `Stop sharing ${esc(x.title)}` : `Share ${esc(x.title)} with the team`}">${x.shared ? "Stop sharing" : "Share with team"}</button><button type="button" class="btn ghost sm" data-act="spDel" data-id="${esc(x.id)}" aria-label="Delete ${esc(x.title)}">Delete</button></div></div>`).join("")}</div>`
      : `<p class="small">Nothing saved for this team yet. Set up the board and click Save set piece.</p>`}
  </section>`;
}

ACTS.tacTab = ds => { S.tacTab = ds.id; S.spSel = null; render(); const b = document.querySelector(`[data-act="tacTab"][data-id="${ds.id}"]`); if(b) b.focus(); };
ACTS.spFormat = ds => { const t = sp(); if(t.format === ds.id) return; Object.assign(t, setPieceBoard(t.type, ds.id), {format:ds.id}); spSelect(null); keepSp(); render();
  const b = document.querySelector(`[data-act="spFormat"][data-id="${ds.id}"]`); if(b) b.focus(); };
ACTS.spReset = () => { const t = sp(); Object.assign(t, setPieceBoard(t.type, t.format)); spSelect(null); keepSp(); render(); toast("Set piece back to the starting layout"); };
ACTS.spNew = () => { const t = sp(); S.sp = spNewBoard(t.type, t.format, t.teamId); spSelect(null); keepSp(); render(); toast("New set piece"); };
ACTS.spTool = ds => { S.spTool = ds.id; render(); const b = document.querySelector(`[data-act="spTool"][data-id="${ds.id}"]`); if(b) b.focus(); };
ACTS.spUndo = () => { const t = sp(); t.arrows.pop(); keepSp(); render(); };
ACTS.spClearLines = () => { const t = sp(); t.arrows = []; keepSp(); render(); toast("All arrows removed"); };
ACTS.spDeselect = () => { const i = S.spSel; spSelect(null); render(); if(i != null){ const b = document.querySelector(`[data-act="spPick"][data-i="${i}"]`); if(b) b.focus(); else spRefocus(i); } };
ACTS.spPick = ds => { spSelect(+ds.i); render(); const h = document.getElementById("sp-pos-h"); if(h){ h.setAttribute("tabindex", "-1"); h.focus(); } };
ACTS.spView = ds => { S.spView = ds.id; spSelect(null); render(); };
ACTS.spOpen = ds => { const x = (S.tactics || []).find(y => y.id === ds.id); if(!x) return; S.sp = spFromRow(x); spSelect(null); keepSp(); render(); window.scrollTo(0, 0); };
ACTS.spDel = async ds => { const ok = await save(() => S.db.doc("tactics/" + ds.id).delete(), "Set piece deleted");
  if(ok){ S.tactics = (S.tactics || []).filter(x => x.id !== ds.id); if(S.sp && S.sp.id === ds.id){ S.sp.id = null; keepSp(); } render(); } };
function spErase(n){ const t = sp(); if(!t.arrows[n]) return; t.arrows.splice(n, 1); keepSp(); render(); toast("Arrow removed");
  const next = document.querySelector(`#sp-board .tac-hit[data-arrow="${Math.min(n, t.arrows.length - 1)}"][tabindex]`); if(next) next.focus({preventScroll:true}); }
ACTS.spSaveOpen = () => {
  const t = sp();
  openModal(`<h2>${t.id ? "Save set piece" : "Save set piece for " + esc(teamName(t.teamId))}</h2>
    <p class="small muted">Only ${esc(teamName(t.teamId))}'s coaches and your club admin see it until you share it with the team.</p>
    <label class="f" for="sp-sv-title">Name<input type="text" id="sp-sv-title" maxlength="100" value="${esc(t.title)}" placeholder="${esc(setLabel(t.type))}"></label>
    <label class="f" for="sp-sv-notes">Notes for the team <span class="muted">(optional)</span><textarea id="sp-sv-notes" rows="3" maxlength="2000" placeholder="e.g. One hand up: near post. Two hands up: far post.">${esc(t.notes)}</textarea></label>
    <label class="check"><input type="checkbox" id="sp-sv-share" ${t.id && tacRowShared(t.id) ? "checked" : ""}> Share with team <span class="small muted">(shows on the Tactics page for ${esc(teamName(t.teamId))}'s players and parents)</span></label>
    <div class="row"><button type="button" class="btn primary" data-act="spSaveGo" data-mode="${t.id ? "update" : "new"}">${t.id ? "Save changes" : "Save set piece"}</button>${t.id ? `<button type="button" class="btn" data-act="spSaveGo" data-mode="new">Save as new</button>` : ""}<button type="button" class="btn" data-act="close">Cancel</button></div>`);
  const n = document.getElementById("sp-sv-title"); if(n) n.focus();
};
ACTS.spSaveGo = async ds => {
  const t = sp(), v = id => String((document.getElementById(id) || {}).value || "").trim();
  if(!t.teamId) return toast("Pick a team first.", true);
  const shareEl = document.getElementById("sp-sv-share"), shared = !!(shareEl && shareEl.checked), asNew = ds.mode === "new" || !t.id, wasShared = !asNew && tacRowShared(t.id);
  const title = (v("sp-sv-title") || setLabel(t.type)).slice(0, 100), notes = v("sp-sv-notes").slice(0, 2000), id = asNew ? crypto.randomUUID() : t.id;
  const r1 = n => Math.round(n * 10) / 10;
  const row = {clubId:S.me.clubId, teamId:t.teamId, title, format:t.format, formation:setLabel(t.type).slice(0, 40), oppFormation:null, shared, ...(shared && !wasShared ? {sharedAt:Date.now()} : {}),
    attackStyle:"build", defendStyle:"mid", notes, updatedAt:Date.now(),
    board:{kind:"set", set:t.type,
      home:t.home.slice(0, 11).map(p => ({pos:String(p.pos).slice(0, 4), job:String(p.job || "").slice(0, 8), x:r1(p.x), y:r1(p.y), ...(p.name ? {name:String(p.name).slice(0, 30), playerId:p.playerId || null} : {}), ...(p.note ? {note:String(p.note).slice(0, 300)} : {})})),
      away:t.away.slice(0, 11).map(p => ({pos:String(p.pos).slice(0, 4), x:r1(p.x), y:r1(p.y)})),
      arrows:t.arrows.slice(0, 40).map(a => ({kind:["pass", "opp"].includes(a.kind) ? a.kind : "run", x1:r1(a.x1), y1:r1(a.y1), x2:r1(a.x2), y2:r1(a.y2)})),
      ...(t.ball ? {ball:{x:r1(t.ball.x), y:r1(t.ball.y)}} : {})}};
  if(asNew){ row.createdBy = S.uid; row.createdAt = Date.now(); }
  const ok = await save(() => S.db.collection("tactics").doc(id).set(row), asNew ? (shared ? `Set piece saved for ${teamName(t.teamId)} and shared with the team` : "Set piece saved for " + teamName(t.teamId)) : (shared ? "Set piece updated and shared with the team" : "Set piece updated"));
  if(ok){ closeModal(); t.id = id; t.title = title; t.notes = notes;
    S.tactics = (S.tactics || []).filter(x => x.id !== id).concat([{...((S.tactics || []).find(x => x.id === id) || {}), ...row, id}]); keepSp(); render(); }
};
document.addEventListener("change", ev => {
  const el = ev.target, k = el.dataset && el.dataset.sp; if(!k) return;
  if(k === "view"){ S.spView = el.value; spSelect(null); render(); const s2 = document.getElementById("sp-pick"); if(s2) s2.focus(); return; }
  const t = sp(), p = S.spSel != null ? t.home[S.spSel] : null;
  if(k === "type"){ if(el.value === t.type) return; Object.assign(t, setPieceBoard(el.value, t.format), {type:el.value}); spSelect(null); }
  else if(k === "teamId"){ t.teamId = el.value; t.home = t.home.map(({name, playerId, ...rest}) => rest); t.id = null; }
  else if(k === "player" && p){ const pl = S.players.find(x => x.id === el.value); if(pl){ p.playerId = pl.id; p.name = shortName(pl.name); } else { delete p.playerId; delete p.name; } }
  else if(k === "label" && p){ const v = String(el.value || "").trim().toUpperCase().slice(0, 4); if(v) p.pos = v; }
  else if(k === "note" && p){ const v = String(el.value || "").trim().slice(0, 300); if(v) p.note = v; else delete p.note; keepSp(); return; }
  else return;
  keepSp(); render();
  const again = document.querySelector(`[data-sp="${k}"]`); if(again) again.focus();
});
/* dragging players and the ball, drawing lines, clicking a jersey to open its job */
let spDrag = null;
document.addEventListener("pointerdown", ev => {
  const svg = ev.target.closest && ev.target.closest("#sp-board"); if(!svg || ev.button > 0) return;
  const staff = isStaff(), t = spNow(); if(!t) return;
  const tool = staff ? (S.spTool || "move") : "move", pt = boardPoint(svg, ev), g = ev.target.closest(".tac-p");
  const side = g ? g.dataset.side : null, i = g ? +g.dataset.i : null;
  if(tool === "erase"){ const a = ev.target.closest("[data-arrow]"); ev.preventDefault(); if(a) spErase(+a.dataset.arrow); return; }
  if(tool === "move"){
    const it = side === "ball" ? t.ball : side === "away" ? t.away[i] : side === "home" ? t.home[i] : null;
    spDrag = {mode:"move", side, i, start:pt, moved:false, svg, g, canDrag:staff && !!it};
    if(spDrag.canDrag) spDrag.off = {x:it.x - pt.x, y:it.y - pt.y};
  } else {
    const line = svg.querySelector(".tac-draft"), [x, y] = toPx(pt.x, pt.y), col = tool === "pass" ? "#fff" : tool === "opp" ? "#9cc0ff" : "#ffb38a";
    line.setAttribute("x1", x); line.setAttribute("y1", y); line.setAttribute("x2", x); line.setAttribute("y2", y); line.setAttribute("visibility", "visible");
    line.setAttribute("stroke", col); line.setAttribute("stroke-dasharray", tool === "pass" ? ".05 1.4" : "");
    spDrag = {mode:"draw", start:pt, end:pt, line, svg, kind:tool};
  }
  try { svg.setPointerCapture(ev.pointerId); } catch(_){}
  ev.preventDefault();
});
document.addEventListener("pointermove", ev => {
  if(!spDrag) return;
  const pt = boardPoint(spDrag.svg, ev);
  if(spDrag.mode === "move"){
    if(!spDrag.canDrag) return;
    if(!spDrag.moved && Math.hypot(pt.x - spDrag.start.x, pt.y - spDrag.start.y) < 1.2) return;
    spDrag.moved = true;
    const x = Math.max(0, Math.min(100, pt.x + spDrag.off.x)), y = Math.max(0, Math.min(100, pt.y + spDrag.off.y));
    spDrag.pos = {x, y}; const [sx, sy] = toPx(x, y); spDrag.g.setAttribute("transform", `translate(${sx} ${sy})${spDrag.side === "ball" ? "" : ` scale(${SP_SCALE})`}`);
  } else { spDrag.end = pt; const [x, y] = toPx(pt.x, pt.y); spDrag.line.setAttribute("x2", x); spDrag.line.setAttribute("y2", y); }
});
function spDragEnd(ev){
  const d = spDrag; if(!d) return; spDrag = null;
  if(ev.type === "pointercancel"){ render(); return; }
  if(d.mode === "move"){
    if(d.moved && d.pos){ const t = sp(), it = d.side === "ball" ? t.ball : d.side === "away" ? t.away[d.i] : t.home[d.i];
      if(it){ it.x = d.pos.x; it.y = d.pos.y; } if(d.side === "home") spSelect(d.i); keepSp(); render(); spRefocus(d.i, d.side); return; }
    if(d.side !== "home"){ spSelect(null); render(); if(d.side) spRefocus(d.i, d.side); return; }
    spSelect(S.spSel === d.i ? null : d.i); render(); spRefocus(d.i); return;
  }
  const t = sp();
  if(Math.hypot(d.end.x - d.start.x, d.end.y - d.start.y) > 3){
    if(t.arrows.length >= 40){ toast("A board can have up to 40 lines.", true); render(); return; }
    t.arrows.push({kind:d.kind, x1:d.start.x, y1:d.start.y, x2:d.end.x, y2:d.end.y}); keepSp();
  }
  render();
}
document.addEventListener("pointerup", spDragEnd);
document.addEventListener("pointercancel", spDragEnd);
document.addEventListener("keydown", ev => {
  const hit = ev.target.closest && ev.target.closest("#sp-board .tac-hit[tabindex]");
  if(hit && (ev.key === "Enter" || ev.key === " " || ev.key === "Delete" || ev.key === "Backspace")){ ev.preventDefault(); spErase(+hit.dataset.arrow); return; }
  const g = ev.target.closest && ev.target.closest("#sp-board .tac-p"); if(!g) return;
  const side = g.dataset.side, i = +g.dataset.i, t = spNow(); if(!t) return;
  if(side === "home" && (ev.key === "Enter" || ev.key === " ")){ ev.preventDefault(); spSelect(S.spSel === i ? null : i); render(); spRefocus(i); return; }
  const step = ev.shiftKey ? 5 : 1.5, d = {ArrowLeft:[-step, 0], ArrowRight:[step, 0], ArrowUp:[0, -step], ArrowDown:[0, step]}[ev.key];
  if(!d || !isStaff()) return;
  const it = side === "ball" ? t.ball : side === "away" ? t.away[i] : t.home[i]; if(!it) return;
  ev.preventDefault(); it.x = Math.max(0, Math.min(100, it.x + d[0])); it.y = Math.max(0, Math.min(100, it.y + d[1]));
  keepSp(); render(); spRefocus(i, side);
});
