/* NextPass drill animation engine, three-quarter view.
   World: x, z on the ground, y up. A player is built in its own frame (x = facing, y = up, z = its left) and placed in the
   world with a yaw (and roll/pitch for dives and floor work). Everything is drawn as flat cartoon shapes in SVG. */
const W = 1280, H = 720;
const SPEED = 1.25;                     // clips play 25% faster than they're scripted
const HL = "#ffd83a";                   // the part of the body touching the ball
const L1 = 104, L2 = 100, ANK = 17;
const TORSO = 150, UA = 76, FA = 70, HEAD_R = 33, BALL_R = 22;
const HIP_H = L1 + L2 + ANK - 14;
const YD = 70;                          // one yard on the ground (distances are squeezed so drills fit the frame)
let LANG = "en", RENDER_MODE = "all", LAST_OVER = "";
let SPREAD = 1;                          // layouts with cones are spread wider by this factor (set per drill file)
const SP = v => V(v.x * SPREAD, v.y, v.z * SPREAD);

/* ------------------------------------------------------------------ math */
const rad = d => d * Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const easeOut = x => { x = clamp(x, 0, 1); return 1 - (1 - x) * (1 - x); };
const easeIn = x => { x = clamp(x, 0, 1); return x * x; };
const frac = x => x - Math.floor(x);
const P = (x, y) => ({x, y});
const mix = (a, b, u) => P(lerp(a.x, b.x, u), lerp(a.y, b.y, u));
const V = (x, y, z) => ({x, y, z});
const vadd = (...v) => v.reduce((a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z));
const vsub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
const vmul = (a, k) => V(a.x * k, a.y * k, a.z * k);
const vdot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const vcross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const vlen = a => Math.hypot(a.x, a.y, a.z);
const vnorm = a => vmul(a, 1 / (vlen(a) || 1));
const vlerp = (a, b, u) => V(lerp(a.x, b.x, u), lerp(a.y, b.y, u), lerp(a.z, b.z, u));
const f1 = n => (Math.round(n * 10) / 10).toString();
const yawVec = deg => V(Math.cos(rad(deg)), 0, Math.sin(rad(deg)));
const yawOf = v => Math.atan2(v.z, v.x) * 180 / Math.PI;
const angDiff = (a, b) => ((b - a + 540) % 360) - 180;

/* ------------------------------------------------------------------ camera */
let CAM, XF = null;
function setCam(o){
  if(SPREAD !== 1 && !o.scaled){ o = Object.assign({}, o, {S: o.S / Math.sqrt(SPREAD), t: SP(o.t), anchor: o.anchor ? [SP(o.anchor[0]), o.anchor[1], o.anchor[2]] : undefined, scaled: true}); }
  const th = rad(o.yaw), ph = rad(o.pitch);
  CAM = Object.assign({F: 2600}, o, {st: Math.sin(th), ct: Math.cos(th), sp: Math.sin(ph), cp: Math.cos(ph)});
  CAM.dir = V(CAM.st * CAM.cp, CAM.sp, -CAM.ct * CAM.cp);
  if(o.anchor){ CAM.cx = 0; CAM.cy = 0; const q = projW(o.anchor[0]); CAM.cx = o.anchor[1] - q.x; CAM.cy = o.anchor[2] - q.y; }
}
function projW(v){
  const x = v.x - CAM.t.x, y = v.y - CAM.t.y, z = v.z - CAM.t.z;
  const d0 = x * CAM.st - z * CAM.ct, sx = x * CAM.ct + z * CAM.st;
  const sy = y * CAM.cp - d0 * CAM.sp, d = d0 * CAM.cp + y * CAM.sp;
  const k = CAM.S * CAM.F / (CAM.F - d);
  return {x: CAM.cx + sx * k, y: CAM.cy - sy * k, d, k};
}
/* the player's frame: local point -> world */
function rotYRP(yaw, roll, pitch){
  const cy = Math.cos(rad(yaw)), sy = Math.sin(rad(yaw)), cr = Math.cos(rad(roll)), sr = Math.sin(rad(roll)), cp = Math.cos(rad(pitch)), sp = Math.sin(rad(pitch));
  return v => {
    let x = v.x * cp + v.y * sp, y = -v.x * sp + v.y * cp, z = v.z;          // pitch: + leans the top forward
    let y2 = y * cr - z * sr, z2 = y * sr + z * cr; y = y2; z = z2;            // roll: + tips the top to the left
    return V(x * cy - z * sy, y, x * sy + z * cy);                             // yaw: + turns toward the left
  };
}
const toW = v => XF ? vadd(XF.hipW, XF.M(vsub(v, XF.hipL))) : v;
const proj = v => projW(toW(v));
const facing = n => vdot(XF ? XF.M(n) : n, CAM.dir);
/* convert a world point into a player's frame (for foot targets on a ball) */
function frameOf(p){
  const hipL = V(p.hx || 0, HIP_H - (p.drop || 0), p.hz || 0), M = rotYRP(p.yaw || 0, p.roll || 0, p.pitch || 0);
  const hipW = p.hipW || vadd(p.root || V(0, 0, 0), M(hipL), V(0, p.lift || 0, 0));
  const inv = w => { const d = vsub(w, hipW); // inverse of yaw only (roll/pitch only used for falls, no foot targets there)
    const cy = Math.cos(rad(p.yaw || 0)), sy = Math.sin(rad(p.yaw || 0));
    return vadd(hipL, V(d.x * cy + d.z * sy, d.y, -d.x * sy + d.z * cy)); };
  return {hipL, hipW, M, toL: inv, toW: v => vadd(hipW, M(vsub(v, hipL)))};
}

/* ------------------------------------------------------------------ keyframes */
function interp(a, b, u){ if(typeof a === "number") return lerp(a, b, u); const o = {}; for(const k in a) o[k] = lerp(a[k], b[k], u); return o; }
function track(keys, t, ease = smooth){
  if(t <= keys[0][0]) return keys[0][1];
  for(let i = 1; i < keys.length; i++) if(t <= keys[i][0]){ const [t0, a] = keys[i - 1], [t1, b] = keys[i]; return interp(a, b, ease((t - t0) / (t1 - t0 || 1))); }
  return keys[keys.length - 1][1];
}
const lin = (keys, t) => track(keys, t, x => clamp(x, 0, 1));
function curve(keys, t){
  if(t <= keys[0][0]) return keys[0][1];
  const n = keys.length; if(t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while(keys[i][0] < t) i++;
  const k0 = keys[Math.max(0, i - 2)][1], k1 = keys[i - 1][1], k2 = keys[i][1], k3 = keys[Math.min(n - 1, i + 1)][1];
  const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]), u2 = u * u, u3 = u2 * u;
  const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  if(typeof k1 === "number") return cr(k0, k1, k2, k3);
  const o = {}; for(const k in k1) o[k] = cr(k0[k], k1[k], k2[k], k3[k]); return o;
}

/* ------------------------------------------------------------------ flat drawing helpers */
const poly = (q, fill, extra = "") => `<path d="M${q.map(v => f1(v.x) + " " + f1(v.y)).join(" L")}Z" fill="${fill}" ${extra}/>`;
function seg(a, b, w1, w2, fill){
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  return poly([P(a.x + nx * w1 / 2, a.y + ny * w1 / 2), P(b.x + nx * w2 / 2, b.y + ny * w2 / 2), P(b.x - nx * w2 / 2, b.y - ny * w2 / 2), P(a.x - nx * w1 / 2, a.y - ny * w1 / 2)], fill) +
    `<circle cx="${f1(a.x)}" cy="${f1(a.y)}" r="${f1(w1 / 2)}" fill="${fill}"/><circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="${f1(w2 / 2)}" fill="${fill}"/>`;
}
function hull(pts){
  const p = pts.map(q => P(q.x, q.y)).sort((a, b) => a.x - b.x || a.y - b.y);
  if(p.length < 3) return p;
  const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for(const q of p){ while(lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for(let i = p.length - 1; i >= 0; i--){ const q = p[i]; while(up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function chaikin(p, n = 3){
  for(let it = 0; it < n; it++){ const q = [];
    for(let i = 0; i < p.length; i++){ const a = p[i], b = p[(i + 1) % p.length]; q.push(P(a.x * .75 + b.x * .25, a.y * .75 + b.y * .25), P(a.x * .25 + b.x * .75, a.y * .25 + b.y * .75)); }
    p = q; }
  return p;
}
const hullPath = (pts3, fill, extra) => poly(chaikin(hull(pts3.map(proj))), fill, extra);
const prof = (tab, t) => { if(t <= tab[0][0]) return tab[0][1]; for(let i = 1; i < tab.length; i++) if(t <= tab[i][0]) return lerp(tab[i - 1][1], tab[i][1], (t - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0])); return tab[tab.length - 1][1]; };
function chainAt(J, t){
  const n = J.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const p0 = i > 0 ? J[i - 1] : P(2 * J[0].x - J[1].x, 2 * J[0].y - J[1].y), p1 = J[i], p2 = J[i + 1];
  const p3 = i + 2 <= n ? J[i + 2] : P(2 * J[n].x - J[n - 1].x, 2 * J[n].y - J[n - 1].y);
  const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return {x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), k: lerp(p1.k, p2.k, u)};
}
/* a smooth limb through screen joints, width along it from a profile [[t, w]] (world units) */
function tube(J, t0, t1, tab, fill, caps = [true, true]){
  const m = 18, L = [], R = [];
  const pts = Array.from({length: m + 1}, (_, i) => chainAt(J, lerp(t0, t1, i / m)));
  pts.forEach((c, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const w = prof(tab, lerp(t0, t1, i / m)) * c.k / 2, nx = -dy / l * w, ny = dx / l * w;
    L.push(P(c.x + nx, c.y + ny)); R.push(P(c.x - nx, c.y - ny)); c.w = w; c.a = Math.atan2(dy, dx);
  });
  const cap = (c, from) => Array.from({length: 7}, (_, j) => { const a = from + Math.PI * (j + 1) / 8; return P(c.x + Math.cos(a) * c.w, c.y + Math.sin(a) * c.w); });
  const e = pts[m], b = pts[0];
  return poly(L.concat(caps[1] ? cap(e, e.a - Math.PI / 2).reverse() : [], R.reverse(), caps[0] ? cap(b, b.a + Math.PI / 2).reverse() : []), fill);
}
let CLIP = 0;
function shaded(q, base, shade, off){
  const o = projW(V(0, 100, 0)), l = projW(vadd(V(0, 100, 0), vmul(LIGHT, 40))), dx = l.x - o.x, dy = l.y - o.y, n = Math.hypot(dx, dy) || 1;
  const id = "c" + (CLIP++);
  return `<defs><clipPath id="${id}">${poly(q, "#000")}</clipPath></defs>` + poly(q, shade) +
    `<g clip-path="url(#${id})">${poly(q.map(v => P(v.x + dx / n * off, v.y + dy / n * off)), base)}</g>`;
}

/* ------------------------------------------------------------------ the look of the player */
const SKINS = [["#9a6240", "#7a4a2e"], ["#c98d5f", "#a46e45"], ["#e7b994", "#c9977a"], ["#6e4128", "#52301c"], ["#b47a4f", "#93603a"], ["#f0c8a8", "#d4a688"]];
const HAIR = ["#1d1410", "#2e1d12", "#5a3519", "#b98a45", "#1d1410", "#7a3f1c"];
const KITS = {
  field: {shirt: "#f0763f", shirtShade: "#cf5a26", shirtFar: "#c4511f", shorts: "#16233f", shortsShade: "#0c1528", shortsFar: "#0c1528", sock: "#f0763f", sockFar: "#c4511f", band: "#ffffff", bandFar: "#d8dde6"},
  keeper: {shirt: "#7d5cf6", shirtShade: "#5f40d8", shirtFar: "#5537c4", shorts: "#15171d", shortsShade: "#0b0c10", shortsFar: "#0b0c10", sock: "#7d5cf6", sockFar: "#5537c4", band: "#15171d", bandFar: "#0b0c10"},
};
const C = {boot: "#151a22", bootFar: "#0b0e13", sole: "#e8ecf2", glove: "#f4f6f8", gloveFar: "#cfd5de", palm: "#d7f34a"};
let LOOK;
function setLook(o){
  LOOK = Object.assign({skin: 0, hair: 0, style: "curls", kit: "field"}, o);
  Object.assign(C, KITS[LOOK.kit], {skin: SKINS[LOOK.skin][0], skinFar: SKINS[LOOK.skin][1], hairC: HAIR[LOOK.hair]});
}
setLook({});

/* ------------------------------------------------------------------ boot */
function footAxes(foot){
  const y = rad(foot.yaw || 0), p = rad(foot.pitch || 0);
  const f0 = V(Math.cos(y), 0, Math.sin(y)), s = V(-Math.sin(y), 0, Math.cos(y)), up = V(0, 1, 0);
  return {f0, s, f: vsub(vmul(f0, Math.cos(p)), vmul(up, Math.sin(p))), u: vadd(vmul(up, Math.cos(p)), vmul(f0, Math.sin(p)))};
}
const bootPt = (ank, ax, a, b, c) => vadd(ank, vmul(ax.f, a), vmul(ax.u, b), vmul(ax.s, c));
const BA = [-16, -12, -4, 6, 16, 26, 34, 40, 43], BW = [6.5, 9, 9.5, 9, 11, 12, 11, 8, 3.5], BT = [5, 9, 9, 8, 1, -4, -7, -10, -14];
const bw = a => { for(let i = 1; i < BA.length; i++) if(a <= BA[i]) return lerp(BW[i - 1], BW[i], (a - BA[i - 1]) / (BA[i] - BA[i - 1])); return BW[BW.length - 1]; };
function boot(ank, foot, side, hl){
  const ax = footAxes(foot), far = side > 0, slab = [], upper = [];
  BA.forEach((a, i) => { for(const sg of [-1, 1]){
    slab.push(bootPt(ank, ax, a, -21, sg * BW[i] * .92), bootPt(ank, ax, a, -14, sg * BW[i]));
    upper.push(bootPt(ank, ax, a, -15, sg * BW[i]), bootPt(ank, ax, a, (BT[i] - 15) / 2, sg * BW[i] * 1.02), bootPt(ank, ax, a, BT[i], sg * BW[i] * .7));
  }});
  let s = hullPath(slab, hl === "sole" ? HL : far ? "#9aa3b2" : C.sole, hl === "sole" ? `stroke="${HL}" stroke-width="4" stroke-linejoin="round"` : "");
  s += hullPath(upper, far ? C.bootFar : C.boot);
  if(hl === "inside" || hl === "outside"){
    const sg = hl === "inside" ? -side : side;
    if(facing(vmul(ax.s, sg)) > -0.05){
      const idx = BA.map((a, i) => i).filter(i => BA[i] >= -14 && BA[i] <= 42);
      const bot = idx.map(i => bootPt(ank, ax, BA[i], -16, sg * BW[i] * 1.02)), top = idx.slice().reverse().map(i => bootPt(ank, ax, BA[i], Math.min(BT[i], 6) - 2, sg * BW[i] * .9));
      s += poly(chaikin(bot.concat(top).map(proj), 2), HL, `stroke="${HL}" stroke-width="3" stroke-linejoin="round"`);
    }
  }
  if(hl === "laces"){
    const pts = []; [6, 16, 26, 34, 40].forEach(a => { const i = BA.indexOf(a); for(const sg of [-1, 1]) pts.push(bootPt(ank, ax, a, BT[i] + 1, sg * BW[i] * .72)); });
    s += hullPath(pts, HL, `stroke="${HL}" stroke-width="3" stroke-linejoin="round"`);
  }
  return s;
}
function ankleFor(contact, foot, a, b, c){ const ax = footAxes(foot); return vsub(contact, vadd(vmul(ax.f, a), vmul(ax.u, b), vmul(ax.s, c))); }
const SOLE = [26, -21, 0];
const INSIDE = (side = -1) => [10, -8, -side * (bw(10) + 1)];    // the arch on the inside edge (side -1: right foot)
const OUTSIDE = (side = -1) => [22, -8, side * (bw(22) + 1)];    // the outside edge, toward the little toe
const LACES = [22, -2, 0];                                       // the top of the foot

/* ------------------------------------------------------------------ legs, arms, torso, head */
function ik(hip, target, pole, A, B){
  let d = vsub(target, hip), dist = vlen(d);
  const max = A + B - 0.5;
  if(dist > max){ d = vmul(d, max / dist); dist = max; target = vadd(hip, d); window.__reach = (window.__reach || 0) + 1; }
  if(dist < 1) dist = 1;
  const a = vmul(d, 1 / dist);
  let n = vsub(pole, vmul(a, vdot(pole, a))); n = vnorm(n);
  const ca = clamp((A * A + dist * dist - B * B) / (2 * A * dist), -1, 1), sa = Math.sqrt(1 - ca * ca);
  return {mid: vadd(hip, vmul(a, A * ca), vmul(n, A * sa)), end: target};
}
function leg(hip, foot, side){
  const ax = footAxes(foot), far = side > 0;
  const pole = foot.pole || vnorm(vadd(V(0.5, 0, 0), vmul(ax.f0, 0.55), V(0, 0, side * 0.08)));
  const {mid: knee, end: an} = ik(hip, foot.a, pole, L1, L2);
  const J = [proj(hip), proj(knee), proj(an)], skin = far ? C.skinFar : C.skin;
  let s = tube(J, 0.16, 1, [[0, 33], [0.28, 30], [0.46, 23], [0.52, 23], [0.63, 26], [0.78, 21], [0.92, 15.5], [1, 14.5]], skin);
  s += tube(J, 0.66, 1, [[0.66, 25], [0.8, 23], [0.92, 17.5], [1, 17]], far ? C.sockFar : C.sock, [false, true]);
  s += tube(J, 0.655, 0.705, [[0.6, 26.5], [0.75, 26]], far ? C.bandFar : C.band, [false, false]);
  s += tube(J, 0.04, 0.24, [[0, 42], [0.24, 39]], far ? C.shortsFar : C.shorts, [false, false]);
  s += boot(an, foot, side, foot.hl);
  return {svg: s, knee, ankle: an, d: (J[1].d + J[2].d) / 2};
}
const LIGHT = vnorm(V(0.55, 0.35, -0.75));
function torsoBasis(p){
  const tw = rad(p.twist || 0), l = rad(p.lean || 0), sd = rad(p.side || 0);
  let F = V(Math.cos(tw), 0, Math.sin(tw)), Z = V(-Math.sin(tw), 0, Math.cos(tw)), U = V(0, 1, 0);
  const U1 = vadd(vmul(U, Math.cos(l)), vmul(F, Math.sin(l))), F1 = vsub(vmul(F, Math.cos(l)), vmul(U, Math.sin(l)));
  const U2 = vadd(vmul(U1, Math.cos(sd)), vmul(Z, Math.sin(sd))), Z2 = vsub(vmul(Z, Math.cos(sd)), vmul(U1, Math.sin(sd)));
  return {F: F1, U: U2, Z: Z2};
}
function torso(hip, p){
  const {F, U, Z} = torsoBasis(p);
  const ph = proj(hip), k = ph.k, pt = proj(vadd(hip, vmul(U, 150)));
  const sl = Math.hypot(pt.x - ph.x, pt.y - ph.y) || 1, ax = P((pt.x - ph.x) / sl, (pt.y - ph.y) / sl), nx = P(-ax.y, ax.x);
  const ring = (h, hw, hd, n = 28) => Array.from({length: n}, (_, i) => { const a = i / n * 2 * Math.PI; return vadd(hip, vmul(U, h), vmul(Z, hw * Math.cos(a)), vmul(F, hd * Math.sin(a))); });
  const shorts = [].concat(ring(-34, 34, 21), ring(-8, 35, 22), ring(16, 32, 19));
  const secs = [[-14, 33, 20], [6, 31, 19], [44, 27, 16.5], [88, 33, 19], [116, 37, 18], [131, 36, 16], [142, 28, 13], [149, 16, 10]];
  const Lf = [], Rt = []; let hemLow = null;
  secs.forEach(([h, hw, hd], si) => {
    let lo = null, hi = null;
    for(const w of ring(h, hw, hd, 36)){ const q = proj(w);
      const v = (q.x - ph.x) * nx.x + (q.y - ph.y) * nx.y, ww = (q.x - ph.x) * ax.x + (q.y - ph.y) * ax.y;
      if(!lo || v < lo.v) lo = {q, v}; if(!hi || v > hi.v) hi = {q, v};
      if(si === 0 && (!hemLow || ww < hemLow.w)) hemLow = {q, w: ww}; }
    Lf.push(lo.q); Rt.push(hi.q);
  });
  const top = proj(vadd(hip, vmul(U, 152)));
  const outline = chaikin([...Lf.slice().reverse(), hemLow.q, ...Rt, top].map(q => P(q.x, q.y)), 3);
  let s = shaded(chaikin(hull(shorts.map(proj))), C.shorts, C.shortsShade, 8 * k) + shaded(outline, C.shirt, C.shirtShade, 8 * k);
  if(LOOK.kit === "keeper"){ // a number-free stripe across the chest
    const a1 = proj(vadd(hip, vmul(U, 100), vmul(Z, -34), vmul(F, 12))), a2 = proj(vadd(hip, vmul(U, 100), vmul(Z, 34), vmul(F, 12)));
    s += `<line x1="${f1(a1.x)}" y1="${f1(a1.y)}" x2="${f1(a2.x)}" y2="${f1(a2.y)}" stroke="${C.shirtShade}" stroke-width="${f1(6 * k)}" stroke-linecap="round" opacity=".7"/>`;
  }
  s += poly(Array.from({length: 18}, (_, i) => { const a = i / 18 * 2 * Math.PI; return proj(vadd(hip, vmul(U, 148), vmul(Z, 13 * Math.cos(a)), vmul(F, 10 * Math.sin(a)))); }), C.shirtFar);
  return {svg: s, U, F, Z, sh: vadd(hip, vmul(U, TORSO - 20)), neck: vadd(hip, vmul(U, TORSO - 4)), d: proj(vadd(hip, vmul(U, 70))).d};
}
function arm(tor, side, spec){
  const far = side > 0, sh = vadd(tor.sh, vmul(tor.Z, side * 30));
  let el, hand;
  if(spec.hand){
    const pole = spec.pole || vnorm(vadd(vmul(tor.U, -1), vmul(tor.Z, side * 0.7), vmul(tor.F, -0.3)));
    const r = ik(sh, spec.hand, pole, UA, FA + 6); el = r.mid; hand = r.end;
  } else {
    const [swing, bend] = spec.arm || [side * -10, 50], ab = rad(spec.out != null ? spec.out : 10);
    const dir = sw => { sw = rad(sw); return vnorm(vadd(vmul(tor.F, Math.sin(sw)), vmul(tor.U, -Math.cos(sw) * Math.cos(ab)), vmul(tor.Z, side * Math.sin(ab) * Math.max(.3, Math.cos(sw))))); };
    el = vadd(sh, vmul(dir(swing), UA)); hand = vadd(el, vmul(dir(swing + bend), FA));
  }
  const J = [proj(sh), proj(el), proj(hand)], skin = far ? C.skinFar : C.skin, shirt = far ? C.shirtFar : C.shirt, ph = J[2];
  const keeper = LOOK.kit === "keeper";
  let svg = tube(J, 0.05, 1, [[0, 21], [0.3, 19], [0.48, 15], [0.6, 16.5], [0.92, 12], [1, 12]], skin);
  svg += keeper ? `<ellipse cx="${f1(ph.x)}" cy="${f1(ph.y)}" rx="${f1(12 * ph.k)}" ry="${f1(13.5 * ph.k)}" fill="${far ? C.gloveFar : C.glove}"/><ellipse cx="${f1(ph.x)}" cy="${f1(ph.y + 3 * ph.k)}" rx="${f1(7 * ph.k)}" ry="${f1(6 * ph.k)}" fill="${C.palm}" opacity=".85"/>`
    : `<ellipse cx="${f1(ph.x)}" cy="${f1(ph.y)}" rx="${f1(8.5 * ph.k)}" ry="${f1(10 * ph.k)}" fill="${skin}"/>`;
  svg += tube(J, 0, 0.36, [[0, 29], [0.36, 26]], shirt, [true, false]);
  return {svg, hand, d: 0.4 * J[0].d + 0.6 * ph.d};
}
function head(tor, p){
  const t = rad(p.tilt || 0), lk = rad(p.look || 0);
  let Fh = vsub(vmul(tor.F, Math.cos(t)), vmul(tor.U, Math.sin(t))), Uh = vadd(vmul(tor.U, Math.cos(t)), vmul(tor.F, Math.sin(t)));
  let Zh = tor.Z;
  if(lk){ const F2 = vadd(vmul(Fh, Math.cos(lk)), vmul(Zh, Math.sin(lk))); Zh = vsub(vmul(Zh, Math.cos(lk)), vmul(Fh, Math.sin(lk))); Fh = F2; }
  const neck = tor.neck, c = vadd(neck, vmul(Uh, HEAD_R + 6)), pc = proj(c), r = HEAD_R * pc.k;
  const pn = proj(neck), pn2 = proj(vadd(neck, vmul(Uh, 16)));
  const on = (d, k = 1) => proj(vadd(c, vmul(vnorm(d), HEAD_R * k)));
  let s = "";
  // pony tail / bun behind the head
  if(LOOK.style === "pony"){
    const sw = p.hairSway || 0, a = vadd(c, vmul(Fh, -HEAD_R * .85), vmul(Uh, HEAD_R * .3)), b = vadd(a, vmul(Fh, -18 + sw * 6), vmul(Uh, -44), vmul(Zh, sw * 10)), b2 = vadd(b, vmul(Fh, -4), vmul(Uh, -18));
    s += tube([proj(a), proj(b), proj(b2)], 0, 1, [[0, 20], [0.5, 17], [1, 6]], C.hairC);
  }
  if(LOOK.style === "bun"){ const q = proj(vadd(c, vmul(Fh, -HEAD_R * .55), vmul(Uh, HEAD_R * .95))); s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r * .42)}" fill="${C.hairC}"/>`; }
  s += tube([pn, mix(pn, pn2, .5), pn2].map(q => Object.assign(P(q.x, q.y), {k: pn.k})), 0, 1, [[0, 24], [1, 21]], C.skin);
  s += `<circle cx="${f1(pc.x)}" cy="${f1(pc.y)}" r="${f1(r)}" fill="${C.skin}"/>`;
  const jc = proj(vadd(c, vmul(Fh, HEAD_R * 0.3), vmul(Uh, -HEAD_R * 0.34)));
  s += `<circle cx="${f1(jc.x)}" cy="${f1(jc.y)}" r="${f1(r * 0.7)}" fill="${C.skin}"/>`;
  for(const sg of [-1, 1]){
    const d = vnorm(vadd(vmul(Zh, sg), vmul(Fh, -0.12))), v = facing(d);
    if(v > 0.05){ const q = on(d, .97); s += `<ellipse cx="${f1(q.x)}" cy="${f1(q.y)}" rx="${f1(6 * pc.k * Math.max(.35, v))}" ry="${f1(8 * pc.k)}" fill="${C.skinFar}"/>`; }
  }
  const hairDir = vnorm(vadd(vmul(Uh, 0.8), vmul(Fh, -0.6))), thr = LOOK.style === "short" ? 0.22 : 0.1, cr = LOOK.style === "short" ? .15 : .2;
  let curls = "";
  for(let i = 0; i <= 18; i++) for(let j = 0; j < 36; j++){
    const th = i / 18 * Math.PI, ph = j / 36 * 2 * Math.PI, d = V(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    if(vdot(d, hairDir) > thr && facing(d) > -0.1){ const q = proj(vadd(c, vmul(d, HEAD_R * 1.04))); curls += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r * cr)}"/>`; }
  }
  const id = "h" + (CLIP++);
  s += `<defs><clipPath id="${id}"><circle cx="${f1(pc.x)}" cy="${f1(pc.y)}" r="${f1(r * 1.07)}"/></clipPath></defs><g clip-path="url(#${id})" fill="${C.hairC}">${curls}</g>`;
  if(facing(Fh) > -0.3){
    const tip = proj(vadd(c, vmul(Fh, HEAD_R * 1.2), vmul(Uh, -HEAD_R * 0.12))), b1 = on(vadd(Fh, vmul(Uh, 0.12), vmul(Zh, 0.18))), b2 = on(vadd(Fh, vmul(Uh, -0.32), vmul(Zh, -0.18)));
    s += poly([tip, b1, b2], C.skin);
  }
  if(facing(Fh) > 0.1){
    const m1 = on(vadd(Fh, vmul(Uh, -0.42), vmul(Zh, -0.2))), m2 = on(vadd(Fh, vmul(Uh, -0.42), vmul(Zh, 0.16))), mc = on(vadd(Fh, vmul(Uh, p.mouth || -0.55), vmul(Zh, -0.02)));
    s += `<path d="M${f1(m1.x)} ${f1(m1.y)} Q${f1(mc.x)} ${f1(mc.y)} ${f1(m2.x)} ${f1(m2.y)}" fill="none" stroke="#5a2f1c" stroke-width="${f1(2.4 * pc.k)}" stroke-linecap="round"/>`;
  }
  for(const sg of [-1, 1]){
    const d = vnorm(vadd(vmul(Fh, 0.86), vmul(Uh, 0.12), vmul(Zh, sg * 0.4))), v = facing(d);
    if(v > 0.15){ const q = on(d); s += `<ellipse cx="${f1(q.x)}" cy="${f1(q.y)}" rx="${f1(3.2 * pc.k * Math.max(.5, v))}" ry="${f1(3.8 * pc.k)}" fill="#1d1410"/>`; }
  }
  return {svg: s, c, Fh, Uh};
}

/* ------------------------------------------------------------------ the player
   p: root (world ground point), yaw, [roll, pitch, hipW] for falls; drop, hx, hz, lean, side, twist, tilt, look;
   near/far: right/left foot {a: local ankle, yaw, pitch, hl, over}; nearArm/farArm: {arm:[swing,bend]} or {hand: local point}; extra: [{d, s}] */
function player(p){
  const fr = frameOf(p);
  XF = {M: fr.M, hipL: fr.hipL, hipW: fr.hipW};
  try {
    const hip = fr.hipL, tor = torso(hip, p), Zh = tor.Z;
    const R = leg(vadd(hip, V(0, 0, -12)), p.near, -1), L = leg(vadd(hip, V(0, 0, 12)), p.far, 1);
    const aR = arm(tor, -1, p.nearArm || {}), aL = arm(tor, 1, p.farArm || {});
    const hd = head(tor, p);
    const items = [
      {d: tor.d, s: tor.svg}, {d: tor.d + 20, s: hd.svg},
      {d: L.d + (p.far.over ? 1e3 : 0) + (p.far.under ? -1e3 : 0), s: L.svg}, {d: R.d + (p.near.over ? 1e3 : 0) + (p.near.under ? -1e3 : 0), s: R.svg},
      {d: aR.d + (p.nearArm && p.nearArm.front ? 1e3 : 0), s: aR.svg}, {d: aL.d + (p.farArm && p.farArm.front ? 1e3 : 0), s: aL.svg},
    ];
    const out = items.concat(p.extra || []);
    XF = null;
    return {svg: out.sort((a, b) => a.d - b.d).map(i => i.s).join(""), hands: [fr.toW(aR.hand), fr.toW(aL.hand)], head: fr.toW(hd.c), d: tor.d};
  } finally { XF = null; }
}

/* ------------------------------------------------------------------ ball, shadows, props */
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO = [[0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI], [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0], [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1]].map(([x, y, z]) => vnorm(V(x, y, z)));
function rotAxis(v, k, a){ const c = Math.cos(a), s = Math.sin(a); return vadd(vmul(v, c), vmul(vcross(k, v), s), vmul(k, vdot(k, v) * (1 - c))); }
/* spin: {axis, ang} or a number (rolled distance along +x) */
const qmul = (a, b) => [a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3], a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2], a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1], a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const qaxis = (k, a) => [Math.cos(a / 2), k.x * Math.sin(a / 2), k.y * Math.sin(a / 2), k.z * Math.sin(a / 2)];
const qrot = (q, v) => { const r = qmul(qmul(q, [0, v.x, v.y, v.z]), [q[0], -q[1], -q[2], -q[3]]); return V(r[1], r[2], r[3]); };
function ball(c, spin = 0, squash = 1){
  const sp = Array.isArray(spin) ? spin : typeof spin === "number" ? {axis: V(0, 0, -1), ang: spin / BALL_R} : spin;
  const pc = projW(c), r = BALL_R * pc.k;
  let patches = "";
  for(const d0 of ICO){
    const d = Array.isArray(sp) ? qrot(sp, d0) : rotAxis(d0, sp.axis, sp.ang), v = vdot(d, CAM.dir);
    if(v <= 0) continue;
    const q = projW(vadd(c, vmul(d, BALL_R))), ang = Math.atan2(q.y - pc.y, q.x - pc.x) * 57.3;
    patches += `<ellipse cx="${f1(q.x)}" cy="${f1(q.y)}" rx="${f1(r * .3 * Math.max(.2, v))}" ry="${f1(r * .3)}" transform="rotate(${f1(ang)} ${f1(q.x)} ${f1(q.y)})" fill="#1b1f27"/>`;
  }
  const id = "b" + (CLIP++), g = projW(V(c.x, Math.max(0, c.y - BALL_R), c.z)).y;
  return `<g transform="translate(${f1(pc.x)} ${f1(g)}) scale(${(2 - squash).toFixed(3)} ${squash.toFixed(3)}) translate(${f1(-pc.x)} ${f1(-g)})">` +
    `<defs><clipPath id="${id}"><circle cx="${f1(pc.x)}" cy="${f1(pc.y)}" r="${f1(r)}"/></clipPath></defs>` +
    `<circle cx="${f1(pc.x)}" cy="${f1(pc.y)}" r="${f1(r)}" fill="#f6f7f9" stroke="#1b1f27" stroke-width="${f1(2.2 * pc.k)}"/>` +
    `<g clip-path="url(#${id})">${patches}<circle cx="${f1(pc.x + r * .35)}" cy="${f1(pc.y + r * .4)}" r="${f1(r * .95)}" fill="#0b1a33" opacity=".12"/></g></g>`;
}
/* rolling: the spin for a ball that has moved from a to b on the ground (plus any earlier spin) */
function rollSpin(a, b, prev){
  const d = vsub(b, a); d.y = 0; const L = vlen(d);
  if(L < 0.01) return prev || {axis: V(0, 0, -1), ang: 0};
  return {axis: vnorm(vcross(V(0, 1, 0), d)), ang: L / BALL_R + (prev ? prev.ang : 0)};
}
function shadow(x, z, rx, rz, o = .22){
  return poly(Array.from({length: 20}, (_, k) => { const a = k / 20 * 2 * Math.PI; return projW(V(x + rx * Math.cos(a), 0, z + rz * Math.sin(a))); }), "#0b3d1d", `opacity="${o}"`);
}
function ballItem(c, spin, squash){
  const h = Math.max(0, c.y - BALL_R), s = clamp(1 - h / 500, .35, 1);
  return {d: projW(c).d, s: ball(c, spin, squash), sh: shadow(c.x, c.z, 24 * s, 24 * s, .3 * s)};
}
function pitch(){
  let s = `<rect width="${W}" height="${H}" fill="#35ad51"/>`;
  const cx = Math.round(CAM.t.x / 220) * 220;
  for(let k = -16; k < 16; k += 2){ const x0 = cx + k * 110, x1 = x0 + 110;
    s += poly([V(x0, 0, CAM.t.z - 1500), V(x1, 0, CAM.t.z - 1500), V(x1, 0, CAM.t.z + 1500), V(x0, 0, CAM.t.z + 1500)].map(projW), "#2fa34a"); }
  return s;
}
const CONE = "#2f7bff", CONE_D = "#1d58c2";
function cone(x, z, col = CONE){
  const pts = []; for(let i = 0; i < 20; i++){ const a = i / 20 * 2 * Math.PI; pts.push(V(x + Math.cos(a) * 19, 0, z + Math.sin(a) * 19)); }
  const apex = V(x, 58, z), band = [];
  for(let i = 0; i < 20; i++){ const a = i / 20 * 2 * Math.PI; band.push(V(x + Math.cos(a) * 12, 24, z + Math.sin(a) * 12), V(x + Math.cos(a) * 9.5, 33, z + Math.sin(a) * 9.5)); }
  const base = []; for(let i = 0; i < 20; i++){ const a = i / 20 * 2 * Math.PI; base.push(V(x + Math.cos(a) * 24, 0, z + Math.sin(a) * 24), V(x + Math.cos(a) * 24, 5, z + Math.sin(a) * 24)); }
  return {cx: x, cz: z, d: projW(V(x, 10, z)).d, s: poly(hull(base.map(projW)), CONE_D) + poly(hull(pts.concat([apex]).map(projW)), col) + poly(hull(band.map(projW)), "#ffffff", `opacity=".9"`),
    sh: shadow(x + 6, z - 4, 24, 20, .18)};
}
/* a rebound net: base center `at` on the ground, facing direction yaw (toward the player), with optional target squares */
function rebounder(at, yaw, o = {}){
  const n = yawVec(yaw), tg = V(-n.z, 0, n.x), wd = o.w || 120, h = o.h || 118, lean = Math.tan(rad(12));
  const pt = (u, y, out = 0) => vadd(at, vmul(tg, u), vmul(n, -y * lean + out), V(0, y, 0));
  const fr = (a, b, w) => { const pa = projW(a), pb = projW(b); return seg(pa, pb, w * pa.k, w * pb.k, "#1c2a44"); };
  const foot = u => vadd(at, vmul(tg, u), vmul(n, -70));
  let net = poly([pt(-wd, 4), pt(-wd, h), pt(wd, h), pt(wd, 4)].map(projW), "#ffffff", `opacity=".12"`);
  for(let y = 18; y < h; y += 14){ const a = projW(pt(-wd, y)), b = projW(pt(wd, y)); net += `<line x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}" stroke="#fff" stroke-width="1.4" opacity=".55"/>`; }
  const hit = o.hit, bul = hit ? Math.sin(Math.PI * clamp(hit.u, 0, 1)) * 14 : 0;
  for(let u = -wd + 15; u < wd; u += 15){
    const q = [4, 12, 22, 34, 50, 70, 90, h].map(y => { let b = 0; if(hit && Math.abs(u - hit.at) < 30) b = bul * (1 - Math.abs(u - hit.at) / 30) * Math.max(0, 1 - Math.abs(y - hit.y) / 40); return projW(pt(u, y, -b)); });
    net += `<polyline points="${q.map(v => f1(v.x) + "," + f1(v.y)).join(" ")}" fill="none" stroke="#fff" stroke-width="1.4" opacity=".55"/>`;
  }
  for(const t of o.targets || []){
    const s = t.s || 22, c = [pt(t.u - s, t.y - s, 1), pt(t.u + s, t.y - s, 1), pt(t.u + s, t.y + s, 1), pt(t.u - s, t.y + s, 1)].map(projW);
    net += poly(c, t.on ? HL : "#ffffff", `opacity="${t.on ? .9 : .35}" stroke="${HL}" stroke-width="${f1(4 * c[0].k)}"`);
  }
  const back = fr(pt(-wd, h), foot(-wd), 7) + fr(pt(wd, h), foot(wd), 7) + fr(foot(-wd), foot(wd), 6);
  const front = fr(pt(-wd, 2), pt(-wd, h), 8) + fr(pt(wd, 2), pt(wd, h), 8) + fr(pt(-wd, h), pt(wd, h), 8) + fr(pt(-wd, 2), pt(wd, 2), 8);
  const sh = shadow(at.x - n.x * 35, at.z - n.z * 35, 50 + Math.abs(tg.x) * wd, 50 + Math.abs(tg.z) * wd, .16);
  return {d: projW(vadd(at, V(0, 40, 0))).d, s: back + net + front, sh, pt, n, tg};
}
/* where on a rebounder (facing yaw) a ball at height y and sideways offset u touches the net */
function netPoint(at, yaw, u, y){ const n = yawVec(yaw), tg = V(-n.z, 0, n.x); return vadd(at, vmul(tg, u), vmul(n, -y * Math.tan(rad(12)) + BALL_R), V(0, y, 0)); }

/* ------------------------------------------------------------------ movement along a path */
/* a path from keys [[t, V], ...]; mode "ease" (stops at each key), "lin", or "cr" (smooth through keys) */
function mkPath(keys, mode = "ease"){
  if(SPREAD !== 1) keys = keys.map(([t, q]) => [t, SP(q)]);
  const f = mode === "lin" ? (t => lin(keys, t)) : mode === "cr" ? crEase(keys) : (t => track(keys, t));
  const t0 = keys[0][0], t1 = keys[keys.length - 1][0], dt = 1 / 240, n = Math.ceil((t1 - t0) / dt) + 1;
  const T = [], D = [], PS = [];
  let d = 0, prev = f(t0);
  for(let i = 0; i < n; i++){ const t = t0 + i * dt, q = f(t); d += Math.hypot(q.x - prev.x, q.z - prev.z); T.push(t); D.push(d); PS.push(q); prev = q; }
  const idx = t => clamp((t - t0) / dt, 0, n - 1);
  const at = t => f(clamp(t, t0, t1));
  const vel = t => { const a = at(t - 0.02), b = at(t + 0.02); return V((b.x - a.x) / 0.04, 0, (b.z - a.z) / 0.04); };
  const dist = t => { const i = idx(t), i0 = Math.floor(i); return lerp(D[i0], D[Math.min(n - 1, i0 + 1)], i - i0); };
  const atDist = dd => { let lo = 0, hi = n - 1; while(hi - lo > 1){ const m = (lo + hi) >> 1; if(D[m] < dd) lo = m; else hi = m; } const u = (dd - D[lo]) / ((D[hi] - D[lo]) || 1); return vlerp(PS[lo], PS[hi], clamp(u, 0, 1)); };
  // gait phase: steps get longer as the speed goes up
  const PH = [0]; for(let i = 1; i < n; i++){ const v = (D[i] - D[i - 1]) / dt; PH.push(PH[i - 1] + (D[i] - D[i - 1]) / (2 * strideFor(v))); }
  const phase = t => { const i = idx(t), i0 = Math.floor(i); return lerp(PH[i0], PH[Math.min(n - 1, i0 + 1)], i - i0); };
  return {at, vel, dist, atDist, phase, t0, t1, total: D[n - 1]};
}
/* a smooth path through keys that starts from rest and comes to rest at the last key */
function crEase(keys){
  const n = keys.length; if(n < 3) return t => track(keys, t);
  const tan = i => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)]; const k = (keys[i + 1 < n ? i + 1 : i][0] - keys[i - 1 >= 0 ? i - 1 : i][0]) || 1;
    return V((b[1].x - a[1].x) / k, 0, (b[1].z - a[1].z) / k); };
  const herm = (i, t) => { const [t0, p0] = keys[i], [t1, p1] = keys[i + 1], h = t1 - t0, u = clamp((t - t0) / h, 0, 1);
    const m0 = i === 0 ? V(0, 0, 0) : vmul(tan(i), h), m1 = i + 1 === n - 1 ? V(0, 0, 0) : vmul(tan(i + 1), h);
    const u2 = u * u, u3 = u2 * u;
    return vadd(vmul(p0, 2 * u3 - 3 * u2 + 1), vmul(m0, u3 - 2 * u2 + u), vmul(p1, -2 * u3 + 3 * u2), vmul(m1, u3 - u2)); };
  return t => { if(t <= keys[0][0]) return keys[0][1]; if(t >= keys[n - 1][0]) return keys[n - 1][1]; let i = 0; while(keys[i + 1][0] < t) i++; return herm(i, t); };
}
const strideFor = v => clamp(v / (2.2 + v / 420), 14, 170);
/* facing that follows the direction of travel, holding the last heading while standing still */
function headingOf(path, t, fallback = 0){
  let sx = 0, sz = 0;
  for(let i = -4; i <= 4; i++){ const v = path.vel(t + i * 0.04), w = 1 - Math.abs(i) / 5, sp = Math.hypot(v.x, v.z); if(sp > 25){ sx += v.x / sp * w; sz += v.z / sp * w; } }
  if(Math.hypot(sx, sz) > 0.3) return Math.atan2(sz, sx) * 180 / Math.PI;
  for(let dt = 0; dt < 3; dt += 0.05){ for(const s of [t + dt, t - dt]){ const v = path.vel(s); if(Math.hypot(v.x, v.z) > 25) return yawOf(v); } }
  return fallback;
}
/* a stepping gait. dirL: direction of travel in the player's frame; o: {width, lift, kind} */
function gait(phase, speed, dirL, o = {}){
  const w = o.width || 15, stride = strideFor(speed), run = speed > 260;
  const lift = o.lift != null ? o.lift : clamp(speed / 9, 6, run ? 62 : 26);
  const blend = clamp(speed / 50, 0, 1);
  const foot = (side, off) => {
    const u = frac(phase + off);
    let along, up = 0, pit = 0;
    if(u < 0.5){ along = stride * (0.5 - u) * 1.0; }
    else { const s = (u - 0.5) * 2; along = stride * (-0.5 + smooth(s)); up = Math.sin(Math.PI * s) * lift * (run ? 1 : 1); pit = run ? lerp(35, -8, s) * Math.sin(Math.PI * Math.min(1, s * 1.3)) : 8 * Math.sin(Math.PI * s); }
    if(run && u >= 0.5){ const s = (u - 0.5) * 2; along -= Math.sin(Math.PI * s) * stride * 0.12; }
    const base = V(0, ANK, side * w), g = vadd(base, vmul(dirL, along), V(0, up, 0));
    return {a: vlerp(base, g, blend), yaw: 0, pitch: pit * blend};
  };
  const ph2 = 2 * Math.PI * phase;
  const amp = clamp(speed / 6, 8, run ? 70 : 30) * blend * (dirL.x >= 0 ? 1 : 0.5);
  return {near: foot(-1, 0), far: foot(1, 0.5), nearArm: {arm: [-amp * Math.cos(ph2) * Math.sign(dirL.x || 1), run ? 85 : 55]}, farArm: {arm: [amp * Math.cos(ph2) * Math.sign(dirL.x || 1), run ? 85 : 55]},
    bob: (run ? 10 : 4) * blend * Math.abs(Math.sin(ph2)), lean: (run ? clamp(speed / 45, 0, 16) : 3) * Math.sign(dirL.x || 0.001)};
}
/* everything to place a player who moves along a path. o: {yaw (fixed facing), width, lift} */
function mover(path, t, o = {}){
  const pos = path.at(t), v = path.vel(t), sp = Math.hypot(v.x, v.z);
  const yaw = o.yaw != null ? o.yaw : headingOf(path, t, o.yaw0 || 0);
  const cy = Math.cos(rad(yaw)), sy = Math.sin(rad(yaw)), dL = sp > 1 ? V((v.x * cy + v.z * sy) / sp, 0, (-v.x * sy + v.z * cy) / sp) : V(1, 0, 0);
  const g = gait(path.phase(t), sp, dL, o);
  return {root: V(pos.x, 0, pos.z), yaw, speed: sp, dirL: dL, g};
}

/* ------------------------------------------------------------------ words: captions, labels, cards */
const WORDS = {
  en: {sole: "Sole", inside: "Inside of the foot", outside: "Outside of the foot", laces: "Laces", thigh: "Thigh", forehead: "Forehead", chest: "Chest", toe: "Toe", hands: "Hands",
       below: "seen from below", above: "right foot, from above", aboveL: "left foot, from above", top: "top of the foot"},
  es: {sole: "Suela", inside: "Interior del pie", outside: "Exterior del pie", laces: "Empeine", thigh: "Muslo", forehead: "Frente", chest: "Pecho", toe: "Punta", hands: "Manos",
       below: "vista desde abajo", above: "pie derecho, desde arriba", aboveL: "pie izquierdo, desde arriba", top: "parte de arriba del pie"},
};
const wd = k => WORDS[LANG][k] || k;
function textW(s, size){ return s.length * size * 0.52; }
function caption(title, cue, step, part = "all"){
  if(part === "head") cue = "";
  const tw = Math.max(200, textW(title, 40) * 0.9 + 52), cw = textW(cue || "", 22) + 64;
  return (part === "cue" ? "" : `<g font-family="BS, sans-serif"><rect x="40" y="36" width="${f1(tw)}" height="64" rx="12" fill="#0b1320" opacity=".82"/>` +
    `<text x="64" y="81" font-size="40" font-weight="700" fill="#fff" letter-spacing=".5">${esc(title)}</text></g>` +
    `<g font-family="Inter, sans-serif"><text x="1240" y="72" text-anchor="end" font-size="22" font-weight="700" fill="#fff">Next<tspan fill="#0b1320">Pass</tspan></text></g>`) +
    (cue ? `<g font-family="Inter, sans-serif"><rect x="${f1(640 - cw / 2)}" y="642" width="${f1(cw)}" height="52" rx="26" fill="#ffffff" opacity=".95"/>` +
      `${step ? `<circle cx="${f1(640 - cw / 2 + 26)}" cy="668" r="15" fill="#f0763f"/><text x="${f1(640 - cw / 2 + 26)}" y="675" text-anchor="middle" font-size="18" font-weight="700" fill="#fff">${step}</text>` : ""}` +
      `<text x="${f1(640 + (step ? 14 : 0))}" y="676" text-anchor="middle" font-size="22" font-weight="600" fill="#0b1320">${esc(cue)}</text></g>` : "");
}
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function pop(p, since){
  if(!p || since < 0 || since > 0.22) return "";
  const u = since / 0.22, r = 10 + u * 26, o = (1 - u) * .95, x = p.x, y = p.y;
  const rays = Array.from({length: 6}, (_, i) => { const a = rad(i * 60 + 30), r1 = r * .55, r2 = r * 1.15;
    return `<line x1="${f1(x + Math.cos(a) * r1)}" y1="${f1(y + Math.sin(a) * r1)}" x2="${f1(x + Math.cos(a) * r2)}" y2="${f1(y + Math.sin(a) * r2)}" stroke="${HL}" stroke-width="5" stroke-linecap="round" opacity="${o.toFixed(2)}"/>`; }).join("");
  return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="none" stroke="${HL}" stroke-width="5" opacity="${o.toFixed(2)}"/>` + rays;
}
function tag(kind, p, o, side = 1){
  if(!kind || !p || o <= 0.01) return "";
  const x = p.x, y = p.y, txt = wd(kind), w = textW(txt, 19) + 40, tx = x + side * 56, ty = y - 86, bx = side > 0 ? tx : tx - w;
  return `<g opacity="${Math.min(1, o).toFixed(2)}" font-family="Inter, sans-serif"><line x1="${f1(x)}" y1="${f1(y - 6)}" x2="${f1(tx)}" y2="${f1(ty + 16)}" stroke="#0b1320" stroke-width="3"/>` +
    `<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="#0b1320"/>` +
    `<rect x="${f1(bx)}" y="${f1(ty - 16)}" width="${f1(w)}" height="34" rx="17" fill="#0b1320"/><circle cx="${f1(bx + 17)}" cy="${f1(ty + 1)}" r="7" fill="${HL}"/>` +
    `<text x="${f1(bx + 30)}" y="${f1(ty + 8)}" font-size="19" font-weight="700" fill="#fff">${esc(txt)}</text></g>`;
}
/* the corner diagram of the boot with the surface in use */
function card(kind, left){
  if(!["sole", "inside", "outside", "laces"].includes(kind)) return "";
  const cx = 1150, cy = 200, R = 74;
  const shape = "M0 -54 C16 -54 22 -36 22 -18 C22 0 18 14 18 30 C18 46 10 58 -2 58 C-14 58 -20 46 -20 30 C-20 12 -24 -4 -22 -22 C-20 -40 -14 -54 0 -54Z";
  let inner = `<path d="${shape}" fill="${C.boot}"/>`, bl = "", note = wd(left ? "aboveL" : "above");
  if(kind === "sole"){
    inner = `<path d="${shape}" fill="${HL}" stroke="${C.boot}" stroke-width="6"/>` + [[-8, -36], [8, -36], [-12, -14], [10, -14], [-2, 4], [-8, 36], [6, 36], [-1, 48]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${C.boot}"/>`).join("");
    bl = `<circle cx="0" cy="-28" r="20" fill="#f6f7f9" stroke="#1b1f27" stroke-width="2.5" opacity=".55"/>`; note = wd("below");
  } else if(kind === "laces"){
    inner += `<path d="M-14 -34 C-10 -46 10 -46 14 -34 L14 8 C10 14 -10 14 -14 8Z" fill="${HL}"/><path d="M-8 -26 L8 -26 M-8 -16 L8 -16 M-8 -6 L8 -6" stroke="#3a4250" stroke-width="3" stroke-linecap="round"/>`;
    bl = `<circle cx="0" cy="-20" r="20" fill="#f6f7f9" stroke="#1b1f27" stroke-width="2.5" opacity=".5"/>`;
  } else {
    const insideEdge = "M-20 30 C-20 12 -24 -4 -22 -22 C-20 -40 -14 -54 0 -54", outsideEdge = "M0 -54 C16 -54 22 -36 22 -18 C22 0 18 14 18 30";
    inner += `<path d="${kind === "inside" ? insideEdge : outsideEdge}" fill="none" stroke="${HL}" stroke-width="10" stroke-linecap="round"/><path d="M-8 -30 L8 -30 M-9 -20 L9 -20 M-9 -10 L9 -10" stroke="#3a4250" stroke-width="3" stroke-linecap="round"/>`;
    bl = `<circle cx="${kind === "inside" ? -46 : 46}" cy="-14" r="20" fill="#f6f7f9" stroke="#1b1f27" stroke-width="2.5"/>`;
  }
  return `<g font-family="Inter, sans-serif"><circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffffff" opacity=".96"/>` +
    `<g transform="translate(${cx} ${cy - 4}) scale(${left ? -.82 : .82} .82)">${inner}${bl}</g>` +
    `<rect x="${cx - 110}" y="${cy + R + 10}" width="220" height="54" rx="14" fill="#0b1320" opacity=".88"/>` +
    `<text x="${cx}" y="${cy + R + 34}" text-anchor="middle" font-size="19" font-weight="700" fill="${HL}">${esc(wd(kind))}</text>` +
    `<text x="${cx}" y="${cy + R + 54}" text-anchor="middle" font-size="13" font-weight="600" fill="#c9d3e3">${esc(note)}</text></g>`;
}
/* a scene: background, shadows, depth-sorted items, then overlays */
function compose(items, over = ""){
  const sh = items.map(i => i.sh || "").join("");
  return pitch() + sh + items.slice().sort((a, b) => a.d - b.d).map(i => i.s).join("") + over;
}
/* pick the cue for time t from [[t, en, es], ...] */
function cueAt(cues, t){ let c = cues[0], n = 1; cues.forEach((q, i) => { if(t >= q[0]){ c = q; n = i + 1; } }); return {text: LANG === "es" ? c[2] : c[1], step: n}; }

/* ------------------------------------------------------------------ the drill registry */
const DRILLS = {};
let ES_TITLES = {};
function drill(id, o){ o.spread = SPREAD; if(o.pace == null) o.pace = SPREAD > 1 ? 1.2 : 1; DRILLS[id] = o; }
/* mode: "all"; "bare" (the scene with only the title, no cue or markers); "over" (only the cue and markers, on a clear background) */
window.renderAt = (id, t, lang, mode = "all") => {
  LANG = lang || "en"; CLIP = 0; RENDER_MODE = mode;
  document.body.style.background = mode === "over" ? "transparent" : "#000";
  const d = DRILLS[id];
  setLook(d.look || {}); SPREAD = d.spread || 1;
  const tt = (t * SPEED / d.pace) % d.dur;
  const r = d.at(tt);
  const cue = cueAt(d.cues, tt), title = LANG === "es" ? (ES_TITLES[d.title] || d.title) : d.title;
  const body = mode === "over" ? LAST_OVER + caption(title, cue.text, cue.step, "cue") : mode === "bare" ? r + caption(title, "", 0, "head") : r + caption(title, cue.text, cue.step);
  document.getElementById("stage").innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`;
  return d.dur * d.pace / SPEED;
};
window.DRILLS = DRILLS;
