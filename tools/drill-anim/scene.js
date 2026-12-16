/* ------------------------------------------------------------------ one scripting format for every drill
   spec: cam, props(t), net {at, yaw, w, h, targets}, path (mkPath) | root(t), yaw(t), gait (bool|opts),
         rest {R, L}, body(t) -> pose fields, arms(t) -> {nearArm, farArm}, contacts [...], ball [...legs], held(t) -> local point,
         card (bool), tags (bool), over(t, ctx) -> svg, extra(t, ctx) -> items */
const REST_R = V(0, ANK, -16), REST_L = V(-2, ANK, 16);
const rollEase = u => { u = clamp(u, 0, 1); return u + 0.35 * u * (1 - u); };   // the ball slows a little between touches but keeps rolling
/* ball legs: {t0, t1, kind: "roll"|"fly"|"at"|"held"|"fn", to, h, ease, f}; "from" is the previous leg's end */
function legs(start, list){
  let prev = start, out = [];
  for(const l of list){ const L = Object.assign({from: prev}, l); if(L.kind === "at" && !L.to) L.to = L.from; out.push(L); prev = L.to || prev; }
  return out;
}
function legAt(L, t){
  const u = clamp((t - L.t0) / ((L.t1 - L.t0) || 1), 0, 1);
  if(L.kind === "fn") return L.f(t);
  if(L.kind === "at" || L.kind === "held") return L.to;
  if(L.kind === "fly"){ const e = L.ease ? L.ease(u) : u, q = vlerp(L.from, L.to, e); q.y += 4 * (L.h || 0) * e * (1 - e); return q; }
  const e = (L.ease || easeOut)(u); return vlerp(L.from, L.to, e);
}
function ballPos(spec, t, ctx){
  const BL = spec._legs; let cur = null;
  for(const L of BL){ if(t >= L.t0 && t <= L.t1){ cur = L; break; } if(t > L.t1) cur = L; }
  if(!cur) cur = BL[0];
  if(cur.kind === "held" && t >= cur.t0 && t <= cur.t1 && ctx) return {p: ctx.fr.toW(spec.held(t)), held: true};
  if(cur.kind !== "held" && spec._cones && spec._cones.length){ const r = legAt(cur, t); return {p: r && r.y < 70 ? avoidCones(r, spec._cones, 54, cur) : r, held: false, leg: cur}; }
  if(cur.kind === "held" && t > cur.t1 && ctx && cur.to == null) return {p: ctx.fr.toW(spec.held(cur.t1)), held: true};
  return {p: legAt(cur, t), held: false, leg: cur};
}
/* the ball's spin: roll it along every small step since the start of the loop */
function spinOf(spec, t, ctx){
  let q = [1, 0, 0, 0], prev = ballPos(spec, 0, null).p || null;
  const n = Math.max(1, Math.ceil(t * 60));
  for(let i = 1; i <= n; i++){ const tt = t * i / n, bq = ballPos(spec, tt, null), b = bq.p;
    if(!b || bq.held || bq.leg && bq.leg.kind === "held"){ prev = null; continue; }
    if(!prev){ prev = b; continue; }
    const d = vsub(b, prev); d.y = 0; const L = vlen(d);
    if(L > 0.01){ q = qmul(qaxis(vnorm(vcross(V(0, 1, 0), d)), L / BALL_R), q); } prev = b; }
  return q;
}
const dirToL = (d, yaw) => { const c = Math.cos(rad(yaw)), s = Math.sin(rad(yaw)); return V(d.x * c + d.z * s, d.y || 0, -d.x * s + d.z * c); };
const SURF_PT = (surf, side) => surf === "sole" ? SOLE : surf === "inside" ? INSIDE(side) : surf === "outside" ? OUTSIDE(side) : surf === "laces" ? LACES : surf === "toe" ? [43, -10, 0] : surf === "heel" ? [-17, -10, 0] : LACES;
const SURF_AT = (surf, side) => surf === "sole" ? V(0, 1, 0) : surf === "inside" ? V(0, 0, side) : surf === "outside" ? V(0, 0, -side) : surf === "laces" ? V(-0.2, -1, 0) : V(-1, 0, 0);
function contactPose(k, ballL, side){
  let yaw = k.yaw, at = k.at;
  if(k.push){ const d = vnorm(V(k.push.x, 0, k.push.z));
    at = at || vadd(vmul(d, -1), V(0, k.surf === "laces" ? -0.35 : -0.1, 0));
    if(yaw == null){ const sg = k.surf === "inside" ? -side : k.surf === "outside" ? side : 0;
      yaw = sg ? Math.atan2(-sg * d.x, sg * d.z) * 57.3 : Math.atan2(d.z, d.x) * 57.3; } }
  if(k.maxYaw != null && yaw != null) yaw = clamp(yaw, -k.maxYaw, k.maxYaw);
  const foot = {yaw: yaw || 0, pitch: k.pitch || (k.surf === "laces" ? 18 : 0)};
  at = vnorm(at || SURF_AT(k.surf, side));
  return {a: ankleFor(vadd(ballL, vmul(at, BALL_R)), foot, ...SURF_PT(k.surf, side)), yaw: foot.yaw, pitch: foot.pitch};
}
const lerpPose = (a, b, u, lift = 0) => ({a: vadd(vlerp(a.a, b.a, u), typeof lift === "number" ? V(0, Math.sin(Math.PI * u) * lift, 0) : vmul(lift, Math.sin(Math.PI * u))), yaw: lerp(a.yaw || 0, b.yaw || 0, u), pitch: lerp(a.pitch || 0, b.pitch || 0, u)});
/* a foot: its base pose (gait or rest), pulled onto the ball around each contact */
function footAt(spec, side, t, base, ctx){
  const mine = spec.contacts.filter(k => !k.noFoot && (k.foot === "R" ? -1 : 1) === side);
  let pose = base, hl = "", over = false;
  for(let i = 0; i < mine.length; i++){
    const k = mine[i], pre = k.pre != null ? k.pre : 0.16, post = k.post != null ? k.post : 0.16, hold = k.hold || 0;
    if(t < k.t - pre || t > k.t + hold + post) continue;
    const kl = k.push ? Object.assign({}, k, {push: dirToL(k.push, ctx.yaw)}) : k;
    const poseAt = tt => k.pose ? k.pose(tt, ctx) : contactPose(kl, ctx.toL(ballPos(spec, clamp(tt, k.t, k.t + hold), ctx).p), side);
    if(k.kick){ // backswing, strike through the ball, follow-through
      const a0 = k.t - (k.kick.back || 0.5), a1 = k.t + (k.kick.after || 0.55);
      if(t < a0 || t > a1) continue;
      const cp = poseAt(k.t), d = vnorm(V(kl.push.x, 0, kl.push.z)), pw = k.kick.power || 1, laces = k.surf === "laces" || k.surf === "toe";
      const off = (x, y, pit) => ({a: vadd(cp.a, vmul(d, x * pw), V(0, y * pw, 0)), yaw: cp.yaw, pitch: laces ? pit : cp.pitch});
      const keys = [[a0, base], [k.t - 0.24, off(-72, 52, 55)], [k.t - 0.08, off(-30, 14, 35)], [k.t, cp], [k.t + 0.1, off(56, 42, 20)], [k.t + 0.28, off(70, 30, 5)], [a1, base]];
      pose = {a: curve(keys.map(([tt, q]) => [tt, q.a]), t), yaw: curve(keys.map(([tt, q]) => [tt, q.yaw || 0]), t), pitch: curve(keys.map(([tt, q]) => [tt, q.pitch || 0]), t)};
      if(k.surf && t >= k.t - 0.05 && t <= k.t + 0.1) hl = k.surf === "toe" ? "" : k.surf;
      break;
    }
    if(k.swing){ // a whole swing through the contact: keys [dt, pose | "contact" | "base"]
      const a0 = k.t + k.swing[0][0], a1 = k.t + k.swing[k.swing.length - 1][0];
      if(t < a0 || t > a1) continue;
      const keys = k.swing.map(([dt, q]) => [k.t + dt, q === "contact" ? poseAt(k.t) : q === "base" ? base : q]);
      const A = curve(keys.map(([tt, q]) => [tt, q.a]), t), Y = curve(keys.map(([tt, q]) => [tt, q.yaw || 0]), t), Pp = curve(keys.map(([tt, q]) => [tt, q.pitch || 0]), t);
      pose = {a: A, yaw: Y, pitch: Pp};
      if(k.surf && t >= k.t - 0.05 && t <= k.t + 0.1) hl = k.surf;
      break;
    }
    if(t < k.t){ const u = smooth((t - (k.t - pre)) / pre), prevK = mine[i - 1];
      const from = prevK && prevK.t + (prevK.hold || 0) + (prevK.post != null ? prevK.post : .16) > k.t - pre ? (prevK.pose ? prevK.pose(prevK.t + (prevK.hold || 0), ctx) : contactPose(prevK, ctx.toL(ballPos(spec, prevK.t + (prevK.hold || 0), ctx).p), side)) : base;
      pose = lerpPose(from, poseAt(k.t), u, k.arc || (k.lift != null ? k.lift : 10)); }
    else if(t <= k.t + hold){ pose = poseAt(t); }
    else { const nextK = mine[i + 1]; if(nextK && nextK.t - (nextK.pre != null ? nextK.pre : .16) < k.t + hold + post) continue;
      pose = lerpPose(poseAt(k.t + hold), base, smooth((t - k.t - hold) / post), k.liftOut != null ? k.liftOut : 8); }
    if(k.surf && t >= k.t - 0.05 && t <= k.t + hold + 0.08) hl = k.surf === "toe" || k.surf === "heel" ? "" : k.surf;
    if(k.surf === "sole" || k.over) over = t >= k.t - pre * .6 && t <= k.t + hold + post * .6;
    break;
  }
  return Object.assign({}, pose, {hl, over});
}
const CAM0 = {yaw: 50, pitch: 15, S: 1.18, t: V(30, 170, 0), anchor: [V(10, 0, 0), 590, 588]};
function scene(spec, t){
  if(!spec._legs) spec._legs = spec.ball ? spec.ball : [{t0: 0, t1: 1e9, kind: "at", to: V(1e5, -500, 0)}];
  if(!spec.contacts) spec.contacts = [];
  if(!spec._cones){ if(!CAM) setCam(CAM0); const pr = typeof spec.props === "function" ? spec.props(0, null) : spec.props || []; spec._cones = spec.noAvoid ? [] : pr.filter(i => i && i.cx != null).map(i => ({cx: i.cx, cz: i.cz})); }
  // where the player is
  let root, yaw, g = null, speed = 0;
  if(spec.path){ const m = mover(spec.path, t, Object.assign({yaw: spec.yaw ? spec.yaw(t) : undefined}, spec.gait || {})); root = m.root; yaw = m.yaw; g = spec.gait === false && !(spec.runAfter && t > spec.runAfter) ? null : m.g; speed = m.speed; }
  else { root = spec.root ? SP(spec.root(t)) : V(0, 0, 0); yaw = spec.yaw ? spec.yaw(t) : 0; }
  if(spec.path && spec._cones.length && !spec.noAvoidRoot) root = avoidCones(root, spec._cones, 50);
  const body = Object.assign({}, spec.body ? spec.body(t, {speed, g, root, yaw}) : {});
  if(g){ body.drop = (body.drop || 0) + (g.bob || 0) + 4; body.lean = (body.lean != null ? body.lean : 0) + g.lean; }
  if(body.yaw != null) yaw = yaw + body.yaw;
  const pp = Object.assign({root, yaw}, body, {yaw});
  const fr = frameOf(pp), ctx = {fr, toL: fr.toL, t, root, yaw, speed};
  // the camera may follow the player
  setCam(typeof spec.cam === "function" ? spec.cam(t, ctx) : (spec.cam || CAM0));
  const bp = ballPos(spec, t, ctx), B = bp.p;
  ctx.ball = B; ctx.ballL = fr.toL(B);
  const rest = spec.rest || {};
  const baseR = g ? g.near : {a: rest.R || REST_R, yaw: rest.Ry || -4, pitch: 0}, baseL = g ? g.far : {a: rest.L || REST_L, yaw: rest.Ly || 4, pitch: 0};
  const near = footAt(spec, -1, t, body.near || baseR, ctx), far = footAt(spec, 1, t, body.far || baseL, ctx);
  const dflt = g ? {nearArm: g.nearArm, farArm: g.farArm} : {nearArm: {arm: [-12, 55]}, farArm: {arm: [12, 55]}};
  const arms = Object.assign({}, dflt, spec.arms ? (spec.arms(t, ctx) || {}) : {});
  if(spec.held && bp.held){ const h = spec.held(t), side = spec.heldWidth || 30;
    arms.nearArm = Object.assign({hand: vadd(h, V(-4, 0, -side))}, arms.nearArm && arms.nearArm.keep ? arms.nearArm : {}); arms.farArm = Object.assign({hand: vadd(h, V(-4, 0, side))}, arms.farArm && arms.farArm.keep ? arms.farArm : {}); }
  const items = [];
  const bi = B.y > -100 ? ballItem(B, spinOf(spec, t, ctx), spec.squash ? spec.squash(t) : 1) : null;
  if(bi && bp.held) bi.d = projW(B).d + 4;
  const pl = player(Object.assign(pp, {near, far}, arms, {extra: bi ? [bi] : []}));
  items.push({d: pl.d, s: pl.svg, sh: shadow(root.x + 6, root.z - 4, 62, 42, .2) + (bi ? bi.sh : "")});
  for(const it of (typeof spec.props === "function" ? spec.props(t, ctx) : spec.props || [])) items.push(it);
  if(spec.net){ const n = spec.net, hitL = spec._legs.find(L => L.net && t >= L.t1 - 0.02 && t <= L.t1 + 0.16);
    items.push(rebounder(n.at, n.yaw, Object.assign({}, n, {targets: typeof n.targets === "function" ? n.targets(t) : n.targets, hit: hitL ? {u: (t - L_t(hitL) + 0.02) / 0.18, at: hitL.netU || 0, y: hitL.to.y} : null}))); }
  for(const it of (spec.extra ? spec.extra(t, ctx) : [])) items.push(it);
  // markers
  let over = "";
  const near2 = spec.contacts.filter(k => k.surf && k.tag !== false).map(k => ({k, dt: t - k.t, end: t - k.t - (k.hold || 0)}));
  for(const {k, dt} of near2){ if(dt >= 0 && dt < 0.22){ over += pop(projW(ballPos(spec, k.t, ctx).p), dt); } }
  for(const L of spec._legs) if(L.net && t >= L.t1 && t < L.t1 + 0.22) over += pop(projW(L.to), t - L.t1);
  if(spec.tags !== false){
    let best = null; for(const x of near2){ const d = x.dt < 0 ? -x.dt : Math.max(0, x.end); if(!best || d < best.d) best = {d, k: x.k}; }
    if(best && best.d < 0.5){ const k = best.k, bpos = projW(ballPos(spec, clamp(t, k.t, k.t + (k.hold || 0)), ctx).p);
      over += tag(k.label || k.surf, P(bpos.x + (k.tagDx || 0), bpos.y - BALL_R * bpos.k * .6), (0.5 - best.d) * 3.2, k.tagSide || 1); }
  }
  if(spec.card !== false && spec.contacts.length){
    let best = null; for(const k of spec.contacts) if(k.surf){ const d = Math.abs(t - k.t); if(!best || d < best.d) best = {d, k}; }
    if(best) over += card(best.k.card || best.k.surf, best.k.foot === "L");
  }
  if(spec.over) over += spec.over(t, ctx);
  LAST_OVER = over; window.__last = {ball: projW(B), root: projW(root), by: B.y, held: bp.held};
  return compose(items, RENDER_MODE === "bare" ? "" : over);
}
const L_t = L => L.t1;
/* push a point smoothly out of a ring round each cone (ball or player), keeping it on the side it was already on */
function avoidCones(p, list, R0, leg){
  let q = V(p.x, p.y, p.z);
  for(const c of list){ const dx = q.x - c.cx, dz = q.z - c.cz, d = Math.hypot(dx, dz), lim = 1.6 * R0;
    if(d >= lim) continue;
    let ux, uz; if(d > 0.5){ ux = dx / d; uz = dz / d; } else { const v = leg && leg.to && leg.from ? vnorm(V(leg.to.x - leg.from.x, 0, leg.to.z - leg.from.z)) : V(1, 0, 0); ux = -v.z; uz = v.x; }
    const nd = R0 + Math.pow(d / lim, 2) * (lim - R0);
    q = V(c.cx + ux * nd, q.y, c.cz + uz * nd); }
  return q;
}

/* a run of touches: steps [{t, foot, surf, to, hold, roll, k:{...contact options}}]; the ball goes where each touch sends it */
function chain(B0, steps, end = 99){
  let B = B0, tb = 0; const ball = [], contacts = [];
  for(const s of steps){
    if(s.t > tb) ball.push({t0: tb, t1: s.t, kind: "at", to: B});
    const k = Object.assign({t: s.t, foot: s.foot, surf: s.surf}, s.k || {});
    if(s.to){
      if(s.hold){ k.hold = s.hold; ball.push({t0: s.t, t1: s.t + s.hold, kind: "roll", from: B, to: s.to, ease: smooth}); tb = s.t + s.hold; }
      else { const r = s.roll || 0.35; if(!k.push && s.surf !== "sole") k.push = vsub(s.to, B); ball.push({t0: s.t, t1: s.t + r, kind: s.fly ? "fly" : "roll", from: B, to: s.to, h: s.fly, ease: s.fly ? (x => x) : easeOut}); tb = s.t + r; }
      B = s.to;
    } else { if(s.hold) k.hold = s.hold; tb = Math.max(tb, s.t); }
    contacts.push(k);
  }
  ball.push({t0: tb, t1: end, kind: "at", to: B});
  return {ball, contacts};
}
/* the camera follows a path, smoothed */
function camFollow(path, o = {}){
  return (t, ctx) => {
    let x = 0, z = 0, ws = 0; const n = 15, win = (o.smooth || 0.8) * 1.6;
    for(let i = 0; i < n; i++){ const u = i / (n - 1) - .5, w = Math.cos(u * Math.PI) ** 2 + 0.05, q = path.at(t + u * win); x += q.x * w; z += q.z * w; ws += w; } x /= ws; z /= ws;
    const c = V(x + (o.dx || 0), 0, z + (o.dz || 0));
    return {yaw: o.yaw || 46, pitch: o.pitch || 16, S: (o.S || 0.82) / Math.sqrt(SPREAD), t: vadd(c, V(0, 150, 0)), anchor: [c, o.sx || 600, o.sy || 520], scaled: true};
  };
}
/* a world point a given offset from the player (in its own frame) on a path at time t */
function relW(path, yawF, t, l){ const r = path.at(t), y = yawF ? yawF(t) : headingOf(path, t); const c = Math.cos(rad(y)), s = Math.sin(rad(y)); return V(r.x + l.x * c - l.z * s, l.y, r.z + l.x * s + l.z * c); }
/* dribbling: touches timed to the steps. segs [{t0, t1, foot: "R"|"L"|"RL", surf, lat, every}] plus manual events
   [{t, foot, surf, rel: V(local ball pos), hold, holdRel, k}] -> {ball, contacts} */
function dribblePlan(path, yawF, segs, manual = [], extra = [], opts = {}){
  const ev = [];
  if(opts.finish !== false){ const tEnd = path.t1, lastSeg = Math.max(0, ...segs.map(g => g.t1)), lastMan = Math.max(0, ...manual.map(m => m.t + (m.hold || 0)));
    if(Math.max(lastSeg, lastMan) > 0 && Math.max(lastSeg, lastMan) < tEnd + 1){
      const foot = (segs[segs.length - 1] || {}).foot === "L" ? "L" : "R";
      manual = manual.concat([{t: Math.max(Math.max(lastSeg, lastMan) + 0.25, tEnd - 0.2), foot, surf: "sole", B: relW(path, yawF, tEnd, V(64, BALL_R, foot === "R" ? -8 : 8)), hold: 9, k: {pitch: 12, pre: .22, post: .3, lift: 14}}]); } }
  for(const g of segs){
    let prev = path.phase(g.t0); const offs = g.foot === "RL" ? [["R", 0.9], ["L", 0.4]] : [[g.foot, g.foot === "R" ? 0.9 : 0.4]];
    let n = 0;
    for(let t = g.t0; t <= g.t1; t += 1 / 240){ const ph = path.phase(t);
      for(const [f, off] of offs) if(Math.floor(prev - off) < Math.floor(ph - off)){ if(n++ % (g.every || 1) === 0){
        const v = path.vel(t), sp = Math.hypot(v.x, v.z), y0 = yawF ? yawF(t) : headingOf(path, t), cy = Math.cos(rad(y0)), sy = Math.sin(rad(y0));
        const dL = sp > 1 ? V((v.x * cy + v.z * sy) / sp, 0, (-v.x * sy + v.z * cy) / sp) : V(1, 0, 0), gg = gait(path.phase(t), sp, dL), fa = (f === "R" ? gg.near : gg.far).a;
        const lead = Math.max(48, fa.x + 46) + (g.lead || 0);
        const lat = typeof g.lat === "function" ? g.lat(f, t) : g.lat != null ? g.lat : fa.z + (f === "R" ? 8 : -8);
        ev.push({t, foot: f, surf: typeof g.surf === "function" ? g.surf(n, t, f) : g.surf, B: relW(path, yawF, t, V(lead, BALL_R, lat)), ease: rollEase, k: Object.assign({pre: 0.17, post: 0.17, lift: 5, maxYaw: 40}, g.k || {})}); } }
      prev = ph; }
  }
  for(const m of manual) ev.push(Object.assign({}, m, {B: m.B || relW(path, yawF, m.t, Object.assign(V(0, 0, 0), m.rel, {y: BALL_R})),
    H: m.holdRel ? relW(path, yawF, m.t + (m.hold || 0), Object.assign(V(0, 0, 0), m.holdRel, {y: BALL_R})) : m.holdTo}));
  ev.sort((a, b) => a.t - b.t);
  const ball = [], contacts = extra.slice();
  let pos = ev[0].B, tb = 0, ease = easeOut;
  ev.forEach((e, i) => {
    ball.push({t0: tb, t1: e.t, kind: tb === 0 && i === 0 ? "at" : "roll", from: pos, to: e.B, ease});
    pos = e.B; tb = e.t; ease = e.ease || (e.wp ? (x => x) : rollEase);
    if(e.hold){ const H = e.H || e.B; ball.push({t0: e.t, t1: e.t + e.hold, kind: "roll", from: e.B, to: H, ease: smooth}); pos = H; tb = e.t + e.hold; }
    if(!e.wp){
      const k = Object.assign({t: e.t, foot: e.foot, surf: e.surf}, e.k || {});
      if(e.hold) k.hold = e.hold;
      const nx = ev.slice(i + 1).find(x => true);
      if(!k.push && !k.at && e.surf !== "sole" && !e.hold && !k.swing && nx) k.push = vsub(nx.B, e.B);
      contacts.push(k);
    }
  });
  ball.push({t0: tb, t1: 999, kind: "at", to: pos});
  return {ball: ball.filter(l => l.t1 > l.t0), contacts};
}

/* a kick: the striking contact plus the standing foot planted beside the ball */
function kickK(t, foot, surf, push, o = {}){
  const side = foot === "R" ? -1 : 1, other = foot === "R" ? "L" : "R";
  const k = Object.assign({t, foot, surf, push, kick: {power: o.power || 1, back: o.back, after: o.after}, pitch: surf === "laces" ? 30 : 0}, o.k || {});
  const plant = {t: t - 0.04, foot: other, tag: false, hold: 0.22, pre: o.plantPre || 0.3, post: 0.3, lift: 14,
    pose: (tt, ctx) => { const bl = ctx.toL(o.at || ctx.ball), d = vnorm(dirToL(push, ctx.yaw)), n = V(-d.z, 0, d.x);
      return {a: vadd(bl, vmul(d, -14), vmul(n, -side * 40), V(0, ANK - bl.y, 0)), yaw: Math.atan2(d.z, d.x) * 57.3, pitch: 0}; }};
  return [k, plant];
}
const KICK_BODY = (t, tk) => { const w = clamp(1 - Math.abs(t - tk) / 0.35, 0, 1); return {lean: 4 + 8 * w, drop: 6 + 6 * w}; };

const run = (spec) => ({at(t){ return scene(this.spec, t); }, spec});
/* points every few units along a curve z = f(x), timed at a speed */
function pathAlong(f, x0, x1, speed, t0 = 0, step = 20){
  const keys = []; let t = t0, prev = null;
  for(let x = x0; x <= x1 + 0.1; x += step){ const q = V(x, 0, f(x)); if(prev) t += Math.hypot(q.x - prev.x, q.z - prev.z) / speed; keys.push([t, q]); prev = q; }
  return keys;
}
const cones = (list) => list.map(([x, z]) => cone(x * SPREAD, z * SPREAD));


/* body points in the player's frame, for balls that meet the thigh or the head */
function thighPt(side, footA, drop = 6, yaw = 0){
  const hip = V(0, HIP_H - drop, side * 12), f0 = yawVec(yaw), pole = vnorm(vadd(V(0.5, 0, 0), vmul(f0, 0.55), V(0, 0, side * 0.08)));
  const knee = ik(hip, footA, pole, L1, L2).mid, m = vlerp(hip, knee, 0.62);
  return vadd(m, V(0, 15 + BALL_R, 0));
}
function headPt(o = {}){
  const b = torsoBasis(o), hip = V(o.hx || 0, HIP_H - (o.drop || 0), 0), neck = vadd(hip, vmul(b.U, TORSO - 4)), t = rad(o.tilt || 0);
  const Fh = vsub(vmul(b.F, Math.cos(t)), vmul(b.U, Math.sin(t))), Uh = vadd(vmul(b.U, Math.cos(t)), vmul(b.F, Math.sin(t)));
  const c = vadd(neck, vmul(Uh, HEAD_R + 6));
  return {c, fore: vadd(c, vmul(Fh, HEAD_R + BALL_R - 2), vmul(Uh, 10)), top: vadd(c, vmul(Uh, HEAD_R + BALL_R))};
}

/* every clip runs until the player has stopped and the ball is at rest, then holds a moment */
function settleDurations(){
  for(const [id, d] of Object.entries(DRILLS)){
    const s = d.spec; if(!s || d.loop) continue;
    let e = 0;
    if(s.path){ for(let t = s.path.t1; t > s.path.t0; t -= 0.02){ const v = s.path.vel(t); if(Math.hypot(v.x, v.z) > 20){ e = t; break; } } }
    for(const k of s.contacts || []) e = Math.max(e, k.t + ((k.hold || 0) < 5 ? (k.hold || 0) : 0) + (k.kick ? (k.kick.after || .55) : (k.post != null ? k.post : .16)));
    for(const L of s.ball || []) if(L.kind !== "at" && L.kind !== "held" && L.t1 < 90 && !(L.from && L.to && vlen(vsub(L.from, L.to)) < 1)) e = Math.max(e, L.t1);
    const need = Math.round((e + 0.8) * 10) / 10;
    if(need > d.dur) d.dur = need;
  }
}
