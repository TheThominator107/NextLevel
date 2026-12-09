/* Set pieces for Training -> Tactics -> Set pieces.
   Each set piece has an attacking side (A) and a defending side (D), drawn with the goal at the top
   (y = 0) the way the tactics board draws it: x and y are 0-100 across and along the field.
   A list entry is [shirt label, job, x, y, run-to-x, run-to-y]; lists are in order of importance, so
   smaller formats (7v7, 9v9) keep the first ones. The attacking side's keeper isn't shown (it stays in
   its own goal, off this half of the field). Defending a set piece is the same picture turned around,
   with your team (orange) as the defenders. Original layouts written for NextPass. */

/* what each job means: [name, what to do] */
export const SET_JOBS = {
  ck:  ["Corner taker", "Deliver it where you agreed: near post, penalty spot or far post. Use a signal so the runners know."],
  tk:  ["Free kick taker", "Whip the ball into the space between the defenders and the keeper, so one touch from anyone can go in."],
  sh:  ["Shooter", "Shoot over or around the wall. Hit the target so the keeper has to deal with it."],
  dm:  ["Dummy runner", "Run over the ball as if you're shooting, so the wall and the keeper move too early."],
  thr: ["Thrower", "Throw quickly to a teammate's feet or into the space they run into, then step back on for the return."],
  pk:  ["Penalty taker", "Pick your corner before you run up and don't change your mind. Place it low and hard."],
  np:  ["Near-post runner", "Attack the near post. Get across your marker and flick it on or score."],
  fp:  ["Far-post runner", "Hold back, then attack the far post late. Balls that get past the near post land with you."],
  pen: ["Penalty-spot runner", "Start deep and attack the penalty spot as the ball is struck. Head it down toward goal."],
  blk: ["Keeper screen", "Stand in front of the keeper and hold your spot fairly, so they can't come out easily."],
  lat: ["Late runner", "Arrive late from deep. Defenders watch the first runners and lose you."],
  edg: ["Edge of the box", "Wait at the edge for clearances. Shoot, or keep the ball and play it back in."],
  sht: ["Short option", "Offer a short pass. If a defender comes out to you, there's more space in the box."],
  rd:  ["Stay back", "Stay back near their fastest attacker so a quick counter-attack can't hurt you."],
  reb: ["Rebound runner", "Follow every shot in. Keepers often drop or spill free kicks."],
  wal: ["In their wall", "Stand at the end of their wall and turn away as the ball is kicked to open a gap."],
  tgt: ["Target", "Check toward the thrower, then lay it off or flick it on down the line."],
  run: ["Runner in behind", "Run in behind down the line for the flick-on."],
  sup: ["Support", "Stay close behind the thrower as a safe option to give the ball back to."],
  mid: ["Inside option", "Stay inside, ready to switch play or shoot if the ball comes back out."],
  box: ["In the box", "Get into the box for a cross or a flick-on."],
  gk:  ["Goalkeeper", "Come for balls you can win and shout \"Keeper!\". If you can't win it, stay big on your line and organize everyone."],
  gkw: ["Goalkeeper", "Set the wall, then stand where you can see the ball and cover the side the wall doesn't."],
  gkp: ["Goalkeeper", "Stay on your line until the ball is kicked. Watch the taker's hips and standing foot, and stay big."],
  pst: ["Near post", "Guard the near post. Clear anything that comes in low and fast."],
  zn:  ["Zone", "Hold your spot in the six-yard box and attack any ball that comes into your area."],
  mk:  ["Marker", "Stay between your attacker and the goal, close enough to touch. Don't let them run free."],
  wl:  ["Wall", "Stand shoulder to shoulder, jump only when the ball is struck and never turn your back."],
  ln:  ["Back line", "Hold the line together and step up as one, so late runners are offside."],
  cl:  ["Second ball", "Win the clearance at the edge of the box and get it out of danger."],
  str: ["Out ball", "Stay upfield so there's someone to clear to and start a counter-attack."],
  pdf: ["Edge of the box", "Line up at the edge of the box. When the ball is kicked, race in and clear any rebound."]
};

const SETS = {
  corner: {name:"Corner", ball:[98.6, 0.9], aim:[54, 6],
    A:[["CK","ck",95.5,4.2], ["NP","np",64,16.6,57,5], ["FP","fp",36,16.6,43,5], ["PEN","pen",50,16.6,50,9.5], ["EDG","edg",46,22.6], ["RD","rd",36,46],
       ["BLK","blk",40,1.8], ["SHT","sht",85,9], ["LAT","lat",27,16.6,35,8], ["RD","rd",64,46]],
    D:[["GK","gk",49,1.8], ["D","pst",58.5,1.8], ["D","zn",42,6.6], ["D","mk",64,11.6], ["D","mk",36,11.6], ["D","mk",50,11.6], ["D","zn",51,6.6],
       ["D","cl",55,23], ["D","zn",60,6.6], ["D","str",50,41.5], ["D","mk",27,11.6]]},
  fkwide: {name:"Wide free kick", ball:[88, 18], aim:[52, 6],
    A:[["TK","tk",91,21.5], ["NP","np",60,19,57,5.5], ["FP","fp",40,19,43,5.5], ["PEN","pen",50,22.5,50,10], ["EDG","edg",55,32.5], ["RD","rd",38,47],
       ["SHT","sht",80,25], ["LAT","lat",30,22,35,6.5], ["MID","mid",68,33], ["RD","rd",62,47]],
    D:[["GK","gk",50,2.4], ["W","wl",77.5,13], ["D","ln",49,9], ["D","ln",39.5,9], ["D","cl",47,27.5], ["D","ln",58.5,9], ["W","wl",82,9.5],
       ["D","str",50,42], ["D","ln",30,9], ["D","mk",70,24.5], ["D","ln",68,8]]},
  fkdirect: {name:"Free kick near the box", ball:[50, 26], aim:[45.6, 0.4],
    A:[["SH","sh",45,30], ["DM","dm",55,30], ["REB","reb",34,14,40,5], ["REB","reb",72,14,62,5], ["WAL","wal",60,17], ["EDG","edg",50,38], ["RD","rd",36,48],
       ["WID","mid",80,22], ["REB","reb",24,19,33,8], ["RD","rd",64,48]],
    D:[["GK","gkw",46,1.6], ["W","wl",44,17], ["W","wl",48,17], ["W","wl",52,17], ["D","mk",34,9], ["D","mk",68,8.5], ["W","wl",56,17],
       ["D","str",50,44.5], ["D","ln",55,7.5], ["D","cl",68,27], ["D","cl",32,27]]},
  throw: {name:"Throw-in near their box", ball:[99.4, 28], aim:[88, 21],
    A:[["THR","thr",97,31], ["TGT","tgt",88,21], ["SUP","sup",89,37.5], ["RUN","run",95,12,96,3.5], ["MID","mid",70,26], ["BOX","box",60,11.5], ["RD","rd",36,47],
       ["BOX","box",45,12], ["EDG","edg",55,31.5], ["RD","rd",64,47]],
    D:[["GK","gk",50,2], ["D","mk",86,16], ["D","mk",85,8.5], ["D","mk",79,37], ["D","mk",72,20.5], ["D","mk",60,6], ["D","mk",43,7],
       ["D","cl",55,37], ["D","ln",34,12], ["D","str",50,43], ["D","ln",34,28]]},
  pen: {name:"Penalty", ball:[50, 10.5], aim:[44, 0.6],
    A:[["PK","pk",50,15.5], ["REB","reb",41,17.5,45,8], ["REB","reb",59,17.5,55,8], ["EDG","edg",50,28], ["RD","rd",36,47], ["REB","reb",23,18],
       ["REB","reb",77,18], ["RD","rd",64,47], ["MID","mid",38,33], ["MID","mid",62,33]],
    D:[["GK","gkp",50,0.8], ["D","pdf",32,17.5], ["D","pdf",68,17.5], ["D","pdf",44,23], ["D","pdf",56,23], ["D","pdf",14,19], ["D","pdf",86,19],
       ["D","cl",50,34], ["D","str",50,43], ["D","cl",26,29], ["D","cl",74,29]]}
};

/* the order they're listed in: each one attacking, then defending */
export const SET_TYPES = Object.keys(SETS).flatMap(k => [{k:k + "-att", set:k, att:true}, {k:k + "-def", set:k, att:false}]);
export const SET_NAMES = Object.fromEntries(Object.entries(SETS).map(([k, v]) => [k, v.name]));
/* written out in full so each name can be translated */
const SET_LABELS = {"corner-att":"Corner (attacking)", "corner-def":"Corner (defending)", "fkwide-att":"Wide free kick (attacking)", "fkwide-def":"Wide free kick (defending)",
  "fkdirect-att":"Free kick near the box (attacking)", "fkdirect-def":"Free kick near the box (defending)", "throw-att":"Throw-in near their box (attacking)",
  "throw-def":"Throw-in near our box (defending)", "pen-att":"Penalty (taking)", "pen-def":"Penalty (facing)"};
export function setLabel(type){ return SET_LABELS[type] || SET_LABELS[SET_TYPES[0].k]; }
export const setIsAtt = type => !String(type).endsWith("-def");
const OUTFIELD = {"7v7": 6, "9v9": 8, "11v11": 10};
/* when your team defends, its shirts show the job (the opposition's just say D) */
const DEF_LABEL = {gk:"GK", gkw:"GK", gkp:"GK", pst:"PST", zn:"ZN", mk:"MK", wl:"W", ln:"LN", cl:"2ND", str:"OUT", pdf:"BOX"};
const flip = ([x, y]) => [100 - x, 100 - y];

/* a fresh board for a set piece: {home, away, arrows, ball} */
export function setPieceBoard(type, format){
  const t = SET_TYPES.find(x => x.k === type) || SET_TYPES[0], s = SETS[t.set], n = OUTFIELD[format] || 10;
  const att = s.A.slice(0, n), def = s.D.slice(0, n + 1);
  const put = (list, turn) => list.map(([pos, job, x, y]) => { const [a, b] = turn ? flip([x, y]) : [x, y]; return {pos, job, x:a, y:b}; });
  const runs = att.filter(r => r.length > 4).map(r => ({from:[r[2], r[3]], to:[r[4], r[5]]}));
  const line = (from, to, kind) => { const [x1, y1] = t.att ? from : flip(from), [x2, y2] = t.att ? to : flip(to); return {kind, x1, y1, x2, y2}; };
  const ball = t.att ? s.ball : flip(s.ball);
  /* only your own side is drawn: attackers on attacking set pieces, defenders on defending ones */
  return {
    home: t.att ? put(att, false) : put(def, true).map(p => ({...p, pos:DEF_LABEL[p.job] || p.pos})),
    away: [],
    arrows: t.att ? [line(s.ball, s.aim, "pass"), ...runs.map(r => line(r.from, r.to, "run"))] : [line(s.ball, s.aim, "pass")],
    ball: {x:ball[0], y:ball[1]}
  };
}
