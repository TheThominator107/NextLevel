/* NextPass: Tactics board (Training -> Tactics)
   Formations for 7v7, 9v9 and 11v11, game plans, each position's basic tasks with and
   without the ball, and the board drawing. Coordinates are 0-100 across (left to right as
   your team attacks up the page) and 0-100 down the pitch (0 = the goal you attack,
   100 = your own goal). The opponent is drawn mirrored, attacking down. */

export const FORMATS = ["7v7", "9v9", "11v11"];
export const FORMAT_NOTE = {
  "7v7": "Goalkeeper and 6 outfield players.",
  "9v9": "Goalkeeper and 8 outfield players.",
  "11v11": "Goalkeeper and 10 outfield players.",
};

/* a row of players spread evenly across the pitch */
const row = (y, codes, from = 14, to = 86) => codes.map((pos, i) => ({pos, x: codes.length === 1 ? 50 : from + (to - from) * i / (codes.length - 1), y}));
const at = (pos, x, y) => ({pos, x, y});
const GK = at("GK", 50, 94);

export const FORMATIONS = {
  "7v7": {
    "2-3-1": [GK, ...row(77, ["CB", "CB"], 32, 68), ...row(56, ["LM", "CM", "RM"]), at("ST", 50, 36)],
    "3-2-1": [GK, ...row(77, ["LB", "CB", "RB"], 18, 82), ...row(57, ["CM", "CM"], 34, 66), at("ST", 50, 36)],
    "3-1-2": [GK, ...row(77, ["LB", "CB", "RB"], 18, 82), at("CM", 50, 58), ...row(38, ["ST", "ST"], 34, 66)],
    "2-1-2-1": [GK, ...row(78, ["CB", "CB"], 32, 68), at("CDM", 50, 64), ...row(50, ["LM", "RM"], 18, 82), at("ST", 50, 34)],
  },
  "9v9": {
    "3-2-3": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(58, ["CM", "CM"], 36, 64), ...row(38, ["LW", "ST", "RW"])],
    "3-3-2": [GK, ...row(77, ["LB", "CB", "RB"], 20, 80), ...row(56, ["LM", "CM", "RM"]), ...row(37, ["ST", "ST"], 36, 64)],
    "3-1-3-1": [GK, ...row(78, ["LB", "CB", "RB"], 20, 80), at("CDM", 50, 65), ...row(51, ["LM", "CAM", "RM"]), at("ST", 50, 34)],
    "4-3-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(56, ["LM", "CM", "RM"]), at("ST", 50, 36)],
  },
  "11v11": {
    "4-3-3": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 64), ...row(54, ["CM", "CM"], 32, 68), ...row(36, ["LW", "ST", "RW"], 16, 84)],
    "4-4-2": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(56, ["LM", "CM", "CM", "RM"]), ...row(37, ["ST", "ST"], 38, 62)],
    "4-2-3-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), ...row(63, ["CDM", "CDM"], 38, 62), at("LW", 16, 46), at("CAM", 50, 48), at("RW", 84, 46), at("ST", 50, 33)],
    "4-1-4-1": [GK, ...row(77, ["LB", "CB", "CB", "RB"]), at("CDM", 50, 65), ...row(51, ["LM", "CM", "CM", "RM"]), at("ST", 50, 34)],
    "3-5-2": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), at("LWB", 10, 58), at("CM", 33, 56), at("CDM", 50, 64), at("CM", 67, 56), at("RWB", 90, 58), ...row(37, ["ST", "ST"], 38, 62)],
    "3-4-3": [GK, ...row(78, ["CB", "CB", "CB"], 28, 72), ...row(58, ["LWB", "CM", "CM", "RWB"], 10, 90), ...row(37, ["LW", "ST", "RW"], 16, 84)],
  },
};
export const DEFAULT_FORMATION = {"7v7": "2-3-1", "9v9": "3-2-3", "11v11": "4-3-3"};

/* the team's game plan: one choice with the ball and one without */
export const ATTACK_STYLES = [
  {k: "build", label: "Build from the back", text: "The goalkeeper and defenders play short. Midfielders drop to receive, and the team moves the ball up through the thirds with short passes."},
  {k: "direct", label: "Direct play", text: "Get the ball forward early. Forwards stretch the opposing line, and midfielders arrive to win second balls."},
  {k: "counter", label: "Counter-attack", text: "Win the ball and attack the space behind before the opponent can recover. The first pass goes forward whenever it's on."},
  {k: "wide", label: "Play through the wings", text: "Stretch the field with wingers and fullbacks. Overload one side, then cross or cut the ball back."},
];
export const DEFEND_STYLES = [
  {k: "high", label: "High press", text: "Press as soon as the ball is lost and when the opponent plays out from the back. Keep the lines close and win the ball high up the field."},
  {k: "mid", label: "Mid block", text: "Let the opponent have the ball in their own half. Stay compact around the halfway line and press when the ball comes into midfield."},
  {k: "low", label: "Low block", text: "Drop deep and protect the space in front of goal. Stay narrow and compact, and break out when the ball is won."},
];

/* basic tasks for every position in NextPass, with the ball and without it.
   Draft wording, to be replaced with the club's own list. */
export const POSITION_TASKS = {
  GK: {
    attack: ["Start attacks with short passes or throws to an open defender", "Stay available as a back-pass option behind the defenders", "Pick the right distribution: short to build, long to a forward when the press is high"],
    defend: ["Organize the back line and call out runners", "Set your position on the line between the ball and the middle of the goal", "Come off the line to sweep balls played behind the defense"],
  },
  RB: {
    attack: ["Give width on the right when your team has the ball", "Overlap or underlap the right winger or right midfielder", "Deliver crosses or cut-backs from wide areas"],
    defend: ["Mark the opposing left winger and stop crosses", "Tuck in toward the center backs when the ball is on the far side", "Recover quickly behind the ball after going forward"],
  },
  LB: {
    attack: ["Give width on the left when your team has the ball", "Overlap or underlap the left winger or left midfielder", "Deliver crosses or cut-backs from wide areas"],
    defend: ["Mark the opposing right winger and stop crosses", "Tuck in toward the center backs when the ball is on the far side", "Recover quickly behind the ball after going forward"],
  },
  CB: {
    attack: ["Split wide when the goalkeeper has the ball to open passing lines", "Play forward passes into midfielders between the lines", "Carry the ball forward into space when no one presses"],
    defend: ["Protect the space in front of goal and win aerial duels", "Keep the back line together and step up as a unit", "Cover your partner when they step out to press"],
  },
  RWB: {
    attack: ["Hold the full width of the field on the right", "Get forward to cross and support the attack", "Combine with the right center back and midfielders to move the ball up"],
    defend: ["Drop into the back line to make a back five", "Track the opposing left winger or left back", "Press the ball on your side when it's played wide"],
  },
  LWB: {
    attack: ["Hold the full width of the field on the left", "Get forward to cross and support the attack", "Combine with the left center back and midfielders to move the ball up"],
    defend: ["Drop into the back line to make a back five", "Track the opposing right winger or right back", "Press the ball on your side when it's played wide"],
  },
  CDM: {
    attack: ["Show for the ball in front of the defenders and keep possession moving", "Switch play from one side to the other", "Stay behind the ball as balance when fullbacks go forward"],
    defend: ["Screen the defenders and block passes into the opposing number 10", "Win second balls and break up counter-attacks", "Drop between the center backs when one steps out"],
  },
  CM: {
    attack: ["Find space between the opposing lines to receive and turn", "Link defense and attack with forward passes", "Make late runs into the box"],
    defend: ["Press the opposing midfielders and cut passing lines", "Help the fullback or wide player on your side", "Get back behind the ball quickly after losing it"],
  },
  CAM: {
    attack: ["Receive between the opposing midfield and defense", "Create chances with through balls and final passes", "Shoot from outside the box and arrive in the box"],
    defend: ["Lead the press on the opposing holding midfielder", "Block passes into the center of the field", "Drop in alongside the midfielders when the team defends deep"],
  },
  LM: {
    attack: ["Keep width on the left and receive on the half-turn", "Take on the fullback 1v1 or combine with the left back", "Cross or attack the back post when the ball is on the right"],
    defend: ["Track the opposing right back or right midfielder", "Stay connected to the midfield line", "Help the left back double-team the winger"],
  },
  RM: {
    attack: ["Keep width on the right and receive on the half-turn", "Take on the fullback 1v1 or combine with the right back", "Cross or attack the back post when the ball is on the left"],
    defend: ["Track the opposing left back or left midfielder", "Stay connected to the midfield line", "Help the right back double-team the winger"],
  },
  RW: {
    attack: ["Stay wide on the right to stretch the defense", "Beat your fullback 1v1 or cut inside to shoot", "Run in behind when the ball is on the opposite side"],
    defend: ["Press the opposing left back when they receive", "Block the pass inside and force play down the line", "Track back to help your right back"],
  },
  LW: {
    attack: ["Stay wide on the left to stretch the defense", "Beat your fullback 1v1 or cut inside to shoot", "Run in behind when the ball is on the opposite side"],
    defend: ["Press the opposing right back when they receive", "Block the pass inside and force play down the line", "Track back to help your left back"],
  },
  CF: {
    attack: ["Drop off the defenders to link play and bring others in", "Hold the ball up with your back to goal", "Arrive in the box to finish chances"],
    defend: ["Start the press and block passes into the holding midfielder", "Force the center backs to play to one side", "Win the ball back high up the field"],
  },
  ST: {
    attack: ["Run in behind the defense and stretch the back line", "Make near-post and back-post runs for crosses", "Finish chances and stay onside"],
    defend: ["Press the center backs and the goalkeeper", "Use curved runs to cut off the passing lane", "Be the first defender when the ball is lost"],
  },
};

/* ---------- the board ---------- */
const ORANGE = "#d9572a", BLUE = "#1f5fc9";
const PW = 68;                       /* pitch drawn 68 wide by 100 long */
const px = x => (x * PW / 100).toFixed(2), py = y => Number(y).toFixed(2);
const SHIRT = "M-3 -2.3 L-1.15 -3.1 Q0 -2.2 1.15 -3.1 L3 -2.3 L3.9 -0.5 L2.4 0.15 L2.4 3.1 L-2.4 3.1 L-2.4 0.15 L-3.9 -0.5 Z";
const escX = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

export function mirror(list){ return list.map(p => ({...p, x: 100 - p.x, y: 100 - p.y})); }
/* split = both teams on the board: each team lines up in its own half, like at kick-off */
export function formationPlayers(format, name, side, split = side === "away"){
  const f = (FORMATIONS[format] || {})[name] || [];
  const half = y => y >= 90 ? 96 : 54 + (y - 33) * 33 / 45;
  const list = f.map(p => ({pos: p.pos, x: p.x, y: split ? Math.round(half(p.y) * 10) / 10 : p.y}));
  return side === "away" ? mirror(list) : list;
}

function pitchLines(){
  const L = `stroke="#fff" stroke-opacity=".8" stroke-width=".35" fill="none"`;
  const box = (top, w, d) => `<rect x="${(PW - w) / 2}" y="${top ? 0 : 100 - d}" width="${w}" height="${d}" ${L}/>`;
  let s = `<rect x="-4" y="-4" width="${PW + 8}" height="108" rx="2" fill="#2f8a4a"/>`;
  for(let i = 0; i < 10; i++) if(i % 2) s += `<rect x="0" y="${i * 10}" width="${PW}" height="10" fill="#fff" fill-opacity=".05"/>`;
  s += `<rect x="0" y="0" width="${PW}" height="100" ${L}/><line x1="0" y1="50" x2="${PW}" y2="50" ${L}/>`;
  s += `<circle cx="${PW / 2}" cy="50" r="8.7" ${L}/><circle cx="${PW / 2}" cy="50" r=".5" fill="#fff" fill-opacity=".8"/>`;
  s += box(true, 40.3, 15.7) + box(false, 40.3, 15.7) + box(true, 18.3, 5.2) + box(false, 18.3, 5.2);
  s += `<circle cx="${PW / 2}" cy="10.5" r=".45" fill="#fff" fill-opacity=".8"/><circle cx="${PW / 2}" cy="89.5" r=".45" fill="#fff" fill-opacity=".8"/>`;
  s += `<path d="M${PW / 2 - 7.3} 15.7 A8.7 8.7 0 0 0 ${PW / 2 + 7.3} 15.7" ${L}/><path d="M${PW / 2 - 7.3} 84.3 A8.7 8.7 0 0 1 ${PW / 2 + 7.3} 84.3" ${L}/>`;
  s += `<rect x="${PW / 2 - 3.7}" y="-1.6" width="7.4" height="1.6" fill="#fff" fill-opacity=".5"/><rect x="${PW / 2 - 3.7}" y="100" width="7.4" height="1.6" fill="#fff" fill-opacity=".5"/>`;
  return s;
}

/* b = {home:[{pos,x,y,name}], away:[...], arrows:[{kind,x1,y1,x2,y2}], ball:{x,y}|null}; sel = {side, i} */
export function boardSvg(b, sel, opts = {}){
  const u = opts.id || "tac-board";
  const marker = (id, col) => `<marker id="${id}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker>`;
  let s = `<defs>${marker(u + "-run", "#ffb38a")}${marker(u + "-pass", "#fff")}${marker(u + "-opp", "#9cc0ff")}</defs>` + pitchLines();
  s += `<g class="tac-arrows">${(b.arrows || []).map((a, i) => {
    const col = a.kind === "pass" ? "#fff" : a.kind === "opp" ? "#9cc0ff" : "#ffb38a";
    return `<line data-arrow="${i}" x1="${px(a.x1)}" y1="${py(a.y1)}" x2="${px(a.x2)}" y2="${py(a.y2)}" stroke="${col}" stroke-width=".7" stroke-linecap="round"${a.kind === "pass" ? ` stroke-dasharray="1.6 1.1"` : ""} marker-end="url(#${u}-${a.kind === "pass" ? "pass" : a.kind === "opp" ? "opp" : "run"})"/>`;
  }).join("")}</g><line class="tac-draft" x1="0" y1="0" x2="0" y2="0" stroke="#fff" stroke-width=".7" stroke-linecap="round" visibility="hidden"/>`;
  const shirt = (side, p, i) => {
    const on = sel && sel.side === side && sel.i === i, fill = side === "home" ? ORANGE : BLUE;
    const who = side === "home" ? "Orange" : "Blue";
    const label = `${who} ${p.pos}${p.name ? `, ${p.name}` : ""}`;
    return `<g class="tac-p${on ? " on" : ""}" data-side="${side}" data-i="${i}" transform="translate(${px(p.x)} ${py(p.y)})" tabindex="0" role="button" aria-pressed="${on}" aria-label="${escX(label)}">
      <circle r="5.2" fill="transparent"/>${on ? `<circle r="4.9" fill="none" stroke="#f2c81e" stroke-width=".7"/>` : ""}
      <path d="${SHIRT}" fill="${fill}" stroke="#fff" stroke-width=".35" stroke-linejoin="round"/>
      <text y=".75" text-anchor="middle" font-size="${p.pos.length > 2 ? 1.65 : 2}" font-weight="800" fill="#fff">${escX(p.pos)}</text>
      ${p.name ? `<text y="5.6" text-anchor="middle" font-size="1.75" font-weight="700" fill="#fff" stroke="#123" stroke-width=".55" paint-order="stroke" translate="no">${escX(p.name)}</text>` : ""}
    </g>`;
  };
  s += (b.away || []).map((p, i) => shirt("away", p, i)).join("");
  s += (b.home || []).map((p, i) => shirt("home", p, i)).join("");
  if(b.ball) s += `<g class="tac-p tac-ball" data-side="ball" data-i="0" transform="translate(${px(b.ball.x)} ${py(b.ball.y)})" tabindex="0" role="button" aria-label="Ball"><circle r="3.2" fill="transparent"/><circle r="1.4" fill="#fff" stroke="#123" stroke-width=".3"/><path d="M0 -.6 L.57 -.18 L.35 .49 L-.35 .49 L-.57 -.18Z" fill="#123"/></g>`;
  return `<svg class="tac-svg${opts.tool && opts.tool !== "move" ? " drawing" : ""}" id="${u}" viewBox="-4 -4 ${PW + 8} 108" role="group" aria-label="${escX(opts.label || "Tactical board")}">${s}</svg>`;
}
/* screen point -> board coordinates (0-100 both ways) */
export function boardPoint(svg, ev){
  const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return {x: Math.max(0, Math.min(100, p.x * 100 / PW)), y: Math.max(-2, Math.min(102, p.y))};
}
export const toPx = (x, y) => [px(x), py(y)];
