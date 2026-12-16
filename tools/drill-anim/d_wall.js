/* drills against a wall (drawn as a rebound net so the ball stays in view) */
const NETX = 470, B0w = V(70, BALL_R, -4);
const CAMW = {yaw: 42, pitch: 14, S: 0.9, t: V(200, 150, 0), anchor: [V(0, 0, 0), 300, 500]};
const NP = (z, y = BALL_R, x = NETX) => V(x - BALL_R - (y - BALL_R) * Math.tan(rad(12)), y, z);
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/* events in order: {t, type: "kick"|"touch"|"stop"|"throw"|"wp", foot, surf, to, dur | speed, fly, net, hold, k}; returns {ball, contacts} */
function seqW(B, evs, end = 999){
  const ball = [], contacts = []; let tb = 0;
  for(const e of evs){
    if(e.t > tb) ball.push({t0: tb, t1: e.t, kind: "at", to: B});
    const to = e.to || B, dur = e.dur || (e.speed ? Math.max(0.05, dist2(B, to) / e.speed) : 0.35);
    if(e.type === "kick") contacts.push(...kickK(e.t, e.foot, e.surf, vsub(to, B), Object.assign({at: B}, e.o || {})));
    else if(e.type === "stop") contacts.push(Object.assign({t: e.t, foot: e.foot, surf: "sole", hold: e.hold || 0.3, pitch: 12, pre: .2, post: .2, lift: 14}, e.k || {}));
    else if(e.type === "touch") contacts.push(Object.assign({t: e.t, foot: e.foot, surf: e.surf, push: vsub(to, B), pre: .16, post: .16, lift: 6}, e.k || {}));
    else if(e.type === "contact") contacts.push(Object.assign({t: e.t, foot: e.foot, surf: e.surf}, e.k || {}));
    if(e.type !== "stop" && (e.to || e.kind)){
      ball.push(Object.assign({t0: e.t, t1: e.t + dur, kind: e.fly != null ? "fly" : (e.kind || "roll"), from: B, to, h: e.fly || 0, ease: e.ease || (e.type === "touch" ? easeOut : (x => x)), net: e.net}, e.leg || {}));
      tb = e.t + dur; B = to;
    } else tb = Math.max(tb, e.t + (e.hold || 0));
  }
  ball.push({t0: tb, t1: end, kind: "at", to: B});
  return {ball, contacts};
}
const wallSpec = (o) => Object.assign({cam: CAMW, net: {at: V(NETX, 0, -4), yaw: 180}, rest: {R: V(4, ANK, -15), L: V(-6, ANK, 15)}}, o);
const tt = (a, b, sp) => dist2(a, b) / sp;

drill("b-pass-gate", Object.assign({title: "Wall passes through a gate", dur: 6.0, look: {skin: 4, hair: 0, style: "short"},
  cues: [[0, "Pass through the gate with the inside of your foot", "Pasa por la puerta con el interior del pie"], [1.5, "Control the return, then pass again", "Controla la vuelta y vuelve a pasar"], [3.0, "Alternate feet each pass", "Alterna el pie en cada pase"]]}, run((() => {
    const N = NP(-4), sp = 640, sb = 520, a = tt(B0w, N, sp), b = tt(N, B0w, sb), BL = V(70, BALL_R, 8);
    const q = seqW(B0w, [{t: .6, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .6 + a, type: "wp", to: BL, speed: sb},
      {t: .6 + a + tt(N, BL, sb), type: "touch", foot: "L", surf: "inside", to: V(76, BALL_R, 10), dur: .3},
      {t: 3.6, type: "kick", foot: "L", surf: "inside", to: NP(8), speed: sp, net: true}, {t: 3.6 + a, type: "wp", to: B0w, speed: sb}, {t: 3.6 + a + b, type: "touch", foot: "R", surf: "inside", to: B0w, dur: .25}]);
    return wallSpec(Object.assign(q, {props: () => cones([[260, -80], [260, 72]]), body: t => KICK_BODY(t, t < 3 ? .6 : 3.6)}));
  })())));

drill("b-wall-control", Object.assign({title: "Control with every surface", dur: 6.6, look: {skin: 0, hair: 3, style: "pony"},
  cues: [[0, "Control with the inside of your foot", "Controla con el interior del pie"], [2.2, "Then with the outside", "Luego con el exterior"], [4.4, "Then with the sole", "Luego con la suela"]]}, run((() => {
    const sp = 700, sb = 560, N = NP(-4), a = tt(B0w, N, sp), b = tt(N, B0w, sb), ev = [];
    const recv = ["inside", "outside", "sole"];
    recv.forEach((r, i) => { const t0 = 0.5 + i * 2.2, tr = t0 + a + b;
      ev.push({t: t0, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: t0 + a, type: "wp", to: r === "outside" ? V(70, BALL_R, -26) : B0w, speed: sb});
      if(r === "sole") ev.push({t: tr, type: "stop", foot: "R", hold: .35});
      else ev.push({t: tr, type: "touch", foot: "R", surf: r, to: B0w, dur: .3}); });
    const q = seqW(B0w, ev);
    return wallSpec(Object.assign(q, {body: t => KICK_BODY(t, 0.5 + Math.floor((t - 0.1) / 2.2) * 2.2)}));
  })())));

drill("b-wall-one-touch", Object.assign({title: "One-touch wall passing", dur: 5.4, look: {skin: 2, hair: 1},
  cues: [[0, "Pass with your right foot", "Pasa con el pie derecho"], [1.0, "Pass it back first time with your left", "Devuélvelo de primeras con el izquierdo"], [2.6, "Keep alternating, stay on your toes", "Sigue alternando, sobre la punta de los pies"]]}, run((() => {
    const NX = 330, sp = 520, ev = []; let t = 0.4, B = V(70, BALL_R, -10);
    for(let i = 0; i < 6; i++){ const foot = i % 2 ? "L" : "R", z = foot === "R" ? -10 : 12, nz = foot === "R" ? 4 : -2, N = NP(nz, BALL_R, NX);
      const nextB = V(70, BALL_R, foot === "R" ? 12 : -10);
      ev.push({t, type: "kick", foot, surf: "inside", to: N, speed: sp, net: true, o: {power: .6, back: .3, after: .3}});
      t += tt(B, N, sp); ev.push({t, type: "wp", to: nextB, speed: sp}); t += tt(N, nextB, sp); B = nextB; }
    const q = seqW(V(70, BALL_R, -10), ev);
    return wallSpec(Object.assign(q, {net: {at: V(NX, 0, 0), yaw: 180}, cam: Object.assign({}, CAMW, {S: 1.0, anchor: [V(0, 0, 0), 360, 520]}), rest: {R: V(4, ANK, -22), L: V(-2, ANK, 22)},
      body: t => ({drop: 14, lean: 10, tilt: 18})}));
  })())));

drill("b-first-touch", Object.assign({title: "Open-body first touch", dur: 5.4, look: {skin: 5, hair: 2, style: "bun"},
  cues: [[0, "Pass against the wall", "Pasa contra la pared"], [1.4, "Open your body, receive on your back foot", "Abre el cuerpo y recibe con el pie de atrás"], [2.4, "First touch past the cone", "Primer toque más allá del cono"]]}, run((() => {
    const sp = 680, sb = 540, N = NP(-4), a = tt(B0w, N, sp), R1 = V(60, BALL_R, -40), b = tt(N, R1, sb), tr = 0.5 + a + b, T1 = V(140, BALL_R, -300);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: R1, speed: sb},
      {t: tr, type: "touch", foot: "R", surf: "inside", to: T1, dur: .6, k: {yaw: -100}}]);
    const path = mkPath([[0, V(0, 0, 0)], [tr - 0.1, V(0, 0, -16)], [tr + 0.9, V(100, 0, -230)], [5.4, V(120, 0, -280)]], "ease");
    return wallSpec(Object.assign(q, {path, yaw: t => track([[0, 0], [tr - .5, 0], [tr - .05, -40], [tr + .4, -75], [5.4, -75]], t),
      props: () => cones([[60, -240], [60, 240]]), body: t => KICK_BODY(t, .5)}));
  })())));

drill("b-receive-turn", Object.assign({title: "Receive and turn off the wall", dur: 5.4, look: {skin: 1, hair: 0},
  cues: [[0, "Pass to the wall", "Pasa a la pared"], [1.0, "Check your shoulder to see the cone", "Mira por encima del hombro para ver el cono"], [2.0, "Receive on the back foot and turn in one touch", "Recibe con el pie de atrás y gira en un toque"]]}, run((() => {
    const sp = 680, sb = 520, N = NP(-4), a = tt(B0w, N, sp), R1 = V(50, BALL_R, -24), b = tt(N, R1, sb), tr = 0.5 + a + b, T1 = V(-120, BALL_R, -110);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: R1, speed: sb},
      {t: tr, type: "touch", foot: "R", surf: "outside", to: T1, dur: .55}]);
    const path = mkPath([[0, V(0, 0, 0)], [tr, V(0, 0, 0)], [tr + .8, V(-110, 0, -40)], [5.4, V(-260, 0, -60)]], "ease");
    const yaw = t => track([[0, 0], [tr - 0.05, 0], [tr + .45, -170], [5.4, -170]], t);
    return wallSpec(Object.assign(q, {path, yaw, props: () => cones([[-280, -20]]), cam: Object.assign({}, CAMW, {anchor: [V(0, 0, 0), 420, 470]}),
      body: t => Object.assign(KICK_BODY(t, .5), {look: -75 * clamp(1 - Math.abs(t - 1.25) / .3, 0, 1)})}));
  })())));

drill("b-scan", Object.assign({title: "Shoulder checks", dur: 5.4, look: {skin: 3, hair: 5, style: "pony"},
  cues: [[0, "Pass against the wall", "Pasa contra la pared"], [0.9, "Look over your left shoulder, then your right", "Mira por encima del hombro izquierdo y luego del derecho"], [2.2, "First touch toward one cone", "Primer toque hacia un cono"]]}, run((() => {
    const sp = 600, sb = 460, N = NP(-4), a = tt(B0w, N, sp), R1 = V(56, BALL_R, 6), b = tt(N, R1, sb), tr = 0.5 + a + b, T1 = V(-60, BALL_R, 170);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: R1, speed: sb},
      {t: tr, type: "touch", foot: "L", surf: "inside", to: T1, dur: .55, k: {yaw: 120}}]);
    const path = mkPath([[0, V(0, 0, 0)], [tr, V(0, 0, 0)], [tr + .8, V(-80, 0, 90)], [5.4, V(-200, 0, 200)]], "ease");
    const yaw = t => track([[0, 0], [tr - 0.05, 0], [tr + .45, 150], [5.4, 150]], t);
    return wallSpec(Object.assign(q, {path, yaw, props: () => cones([[-280, -220], [-280, 220]]), cam: Object.assign({}, CAMW, {anchor: [V(0, 0, 0), 420, 470]}),
      body: t => Object.assign(KICK_BODY(t, .5), {look: track([[0, 0], [0.9, 0], [1.15, 80], [1.4, 80], [1.6, -80], [1.85, -80], [2.0, 0]], t)})}));
  })())));

drill("b-one-two", Object.assign({title: "One-two off the wall and go", dur: 4.4, look: {skin: 0, hair: 0, style: "short"},
  cues: [[0, "Dribble at the cone", "Conduce hacia el cono"], [1.2, "Pass to the wall before you reach it", "Pasa a la pared antes de llegar"], [1.8, "Sprint past and take the return in your stride", "Sprint y recibe la vuelta en carrera"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.3, V(330, 0, 0)], [2.6, V(760, 0, 0)], [4.4, V(1150, 0, 0)]], "cr");
    const netAt = V(560, 0, 330), netYaw = -110;
    const B1 = relW(path, () => 0, 1.25, V(70, BALL_R, -6)), Nn = netPoint(netAt, netYaw, 0, BALL_R), R2 = relW(path, () => 0, 2.35, V(90, BALL_R, 10));
    const d1 = dribblePlan(path, () => 0, [{t0: .1, t1: 1.0, foot: "R", surf: "laces"}], [{t: 1.25, wp: true, B: B1}], [], {finish: false});
    const a = tt(B1, Nn, 700), b = tt(Nn, R2, 640);
    const q = seqW(B1, [{t: 1.25, type: "kick", foot: "R", surf: "inside", to: Nn, speed: 700, net: true, o: {power: .7, back: .3, after: .3}}, {t: 1.25 + a, type: "wp", to: R2, speed: 640},
      {t: 1.25 + a + b, type: "touch", foot: "R", surf: "laces", to: relW(path, () => 0, 4.4, V(64, BALL_R, -8)), dur: 4.25 - (1.25 + a + b), ease: easeOut},
      {t: 4.25, type: "stop", foot: "R", hold: 9}]);
    const ball = d1.ball.filter(l => l.t1 <= 1.25).concat(q.ball.filter(l => l.t0 >= 1.25 || l.kind !== "at"));
    return {path, yaw: () => 0, ball, contacts: d1.contacts.concat(q.contacts), net: {at: netAt, yaw: netYaw}, cam: camFollow(path, {S: 0.72, sy: 520}), props: () => cones([[420, 30]])};
  })())));

drill("b-driven-pass", Object.assign({title: "Driven passes at a wall target", dur: 5.0, look: {skin: 2, hair: 0},
  cues: [[0, "Approach from a slight angle", "Llega desde un ligero ángulo"], [0.9, "Strike through the middle with your laces", "Golpea por el centro con el empeine"], [1.6, "No higher than knee height, then control it", "No más alto que la rodilla; luego controla"]]}, run((() => {
    const NX = 900, Bs = V(120, BALL_R, 0), N = V(NX - BALL_R - 8, 50, 0), Rb = V(150, BALL_R, -10);
    const path = mkPath([[0, V(-70, 0, 70)], [0.9, V(80, 0, 26)], [1.5, V(100, 0, 20)], [3.5, V(110, 0, 0)], [5, V(110, 0, 0)]], "ease");
    const q = seqW(Bs, [{t: 0.95, type: "kick", foot: "R", surf: "laces", to: N, dur: .55, fly: 22, net: true}, {t: 1.5, type: "wp", to: Rb, dur: 1.4, leg: {kind: "roll"}},
      {t: 2.9, type: "stop", foot: "R", hold: .4}]);
    return Object.assign(q, {path, yaw: t => track([[0, -18], [0.9, -10], [1.3, 0], [5, 0]], t), net: {at: V(NX, 0, 0), yaw: 180, targets: [{u: 0, y: 50, s: 40, on: true}]},
      cam: {yaw: 40, pitch: 16, S: 0.62, t: V(450, 150, 0), anchor: [V(0, 0, 0), 280, 500]}, body: t => KICK_BODY(t, .95)});
  })())));

drill("b-gate-touch", Object.assign({title: "Directional first touch through gates", dur: 5.0, look: {skin: 4, hair: 2, style: "bun"},
  cues: [[0, "Pass firmly into the wall", "Pasa fuerte contra la pared"], [1.2, "Call a gate: left, centre or right", "Elige una puerta: izquierda, centro o derecha"], [2.0, "First touch through that gate", "Primer toque a través de esa puerta"]]}, run((() => {
    const sp = 700, sb = 540, N = NP(-4), a = tt(B0w, N, sp), R1 = V(56, BALL_R, -10), b = tt(N, R1, sb), tr = 0.5 + a + b, T1 = V(-200, BALL_R, -230);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: R1, speed: sb},
      {t: tr, type: "touch", foot: "R", surf: "outside", to: T1, dur: .65}]);
    const path = mkPath([[0, V(0, 0, 0)], [tr, V(0, 0, 0)], [tr + .9, V(-150, 0, -150)], [5, V(-260, 0, -260)]], "ease");
    const yaw = t => track([[0, 0], [tr - 0.05, 0], [tr + .4, -135], [5, -135]], t);
    const gate = (x, z) => [[x - 60, z], [x + 60, z]];
    return wallSpec(Object.assign(q, {path, yaw, props: () => cones([[-280, -340], [-280, -220], [-280, -60], [-280, 60], [-280, 220], [-280, 340]]),
      cam: Object.assign({}, CAMW, {S: 0.8, anchor: [V(0, 0, 0), 430, 460]}), body: t => KICK_BODY(t, .5)}));
  })())));

drill("b-wall-targets", Object.assign({title: "Wall targets on a clock", dur: 6.0, look: {skin: 5, hair: 0, style: "short"},
  cues: [[0, "Call a target before each pass", "Elige un objetivo antes de cada pase"], [0.5, "Inside of the foot for the low targets", "Interior del pie para los de abajo"], [3.3, "A firm, slightly lofted pass for the high one", "Un pase firme y algo elevado para el de arriba"]]}, run((() => {
    const LR = NP(-70, 30), HC = NP(0, 92), sp = 640;
    const q = seqW(B0w, [{t: .6, type: "kick", foot: "R", surf: "inside", to: LR, speed: sp, net: true}, {t: .6 + tt(B0w, LR, sp), type: "wp", to: B0w, speed: 520},
      {t: .6 + tt(B0w, LR, sp) + tt(LR, B0w, 520), type: "touch", foot: "R", surf: "inside", to: B0w, dur: .2},
      {t: 3.4, type: "kick", foot: "R", surf: "laces", to: HC, dur: .7, fly: 60, net: true, o: {power: .8}}, {t: 4.1, type: "wp", to: B0w, dur: 1.0, fly: 10},
      {t: 5.1, type: "stop", foot: "R", hold: .3}]);
    return wallSpec(Object.assign(q, {net: {at: V(NETX, 0, -4), yaw: 180, w: 150, targets: t => [{u: -70 + 4, y: 30, on: t < 3}, {u: 74, y: 30}, {u: 4, y: 92, on: t >= 3}]},
      body: t => KICK_BODY(t, t < 3 ? .6 : 3.4)}));
  })())));

drill("b-bend-pass", Object.assign({title: "Bent pass around a cone", dur: 4.6, look: {skin: 1, hair: 5},
  cues: [[0, "Approach at a slight angle", "Llega con un ligero ángulo"], [0.9, "Strike the outside half with the inside of your foot", "Golpea la mitad exterior con el interior del pie"], [1.5, "Curve it round the cone onto the target", "Cúrvalo alrededor del cono hacia el objetivo"]]}, run((() => {
    const Bs = V(90, BALL_R, 0), Tg = NP(0, 40, 740), Cp = V(420, 30, -230);
    const path = mkPath([[0, V(-60, 0, 70)], [0.9, V(50, 0, 30)], [1.5, V(70, 0, 22)], [4.6, V(70, 0, 22)]], "ease");
    const q = seqW(Bs, [{t: 0.95, type: "kick", foot: "R", surf: "inside", to: Tg, dur: 1.0, net: true, leg: {kind: "fn", f: t => { const u = clamp((t - 0.95) / 1.0, 0, 1); const a = vlerp(Bs, Cp, u), b = vlerp(Cp, Tg, u); const p = vlerp(a, b, u); p.y = BALL_R + Math.sin(Math.PI * u) * 30 + (Tg.y - BALL_R) * u; return p; }}, o: {k: {push: V(1, 0, -0.45)}}},
      {t: 1.95, type: "wp", to: V(360, BALL_R, 0), dur: 1.4, fly: 0, leg: {kind: "roll"}}]);
    return Object.assign(q, {path, yaw: t => track([[0, -20], [1.2, -20], [2, -10], [4.6, -10]], t), net: {at: V(740, 0, 0), yaw: 180, targets: [{u: 0, y: 40, s: 30, on: true}]},
      props: () => cones([[330, 0]]), cam: {yaw: 40, pitch: 18, S: 0.7, t: V(350, 150, 0), anchor: [V(0, 0, 0), 300, 500]}, body: t => KICK_BODY(t, .95)});
  })())));

drill("b-receive-across", Object.assign({title: "Receive across your body", dur: 5.0, look: {skin: 3, hair: 1, style: "pony"},
  cues: [[0, "Pass into the wall with your right foot", "Pasa a la pared con el pie derecho"], [1.4, "Open your hips, take it with the inside of your left", "Abre la cadera y recibe con el interior del izquierdo"], [2.2, "Let the touch carry it toward the cone", "Deja que el toque lo lleve hacia el cono"]]}, run((() => {
    const sp = 680, sb = 520, N = NP(-4), a = tt(B0w, N, sp), R1 = V(62, BALL_R, 14), b = tt(N, R1, sb), tr = 0.5 + a + b, T1 = V(40, BALL_R, 250);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: R1, speed: sb},
      {t: tr, type: "touch", foot: "L", surf: "inside", to: T1, dur: .7, k: {yaw: 100}}]);
    const path = mkPath([[0, V(0, 0, 0)], [tr, V(0, 0, 4)], [tr + 1.0, V(10, 0, 190)], [5, V(20, 0, 230)]], "ease");
    const yaw = t => track([[0, 0], [tr - 0.3, 0], [tr, 40], [tr + .4, 85], [5, 85]], t);
    return wallSpec(Object.assign(q, {path, yaw, props: () => cones([[30, -210], [30, 330]]), cam: Object.assign({}, CAMW, {S: .82, anchor: [V(0, 0, 0), 330, 460]}), body: t => KICK_BODY(t, .5)}));
  })())));

drill("b-pass-move", Object.assign({title: "Pass and move along the wall", dur: 5.4, look: {skin: 0, hair: 3},
  cues: [[0, "Pass at a slight angle into the wall ahead of you", "Pasa en ligero ángulo a la pared, por delante de ti"], [1.2, "Shuffle sideways to meet the rebound", "Desplázate de lado para encontrar el rebote"], [2.4, "Control and pass again, keep moving", "Controla y vuelve a pasar sin parar"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, -280)], [5.4, V(0, 0, 330)]], "lin");
    const ev = []; let B = relW(path, () => 0, 0.5, V(70, BALL_R, 6));
    const B0p = B;
    for(let i = 0; i < 3; i++){ const t = 0.5 + i * 1.6, N = NP(path.at(t).z + 110, BALL_R, 400), R1 = relW(path, () => 0, t + 1.4, V(70, BALL_R, 6));
      ev.push({t, type: "kick", foot: "R", surf: "inside", to: N, dur: .55, net: true, o: {power: .6, back: .3, after: .3}}, {t: t + .55, type: "wp", to: R1, dur: .85}, {t: t + 1.4, type: "touch", foot: "L", surf: "inside", to: relW(path, () => 0, t + 1.6, V(70, BALL_R, 6)), dur: .2}); B = R1; }
    const q = seqW(B0p, ev);
    return Object.assign(q, {path, yaw: () => 0, gait: {width: 26}, net: {at: V(400, 0, 20), yaw: 180, w: 420}, cam: {yaw: 30, pitch: 18, S: 0.72, t: V(200, 150, 0), anchor: [V(0, 0, 0), 520, 500]},
      props: () => cones([[-40, -330], [-40, 380]])});
  })())));

drill("b-wall-volley", Object.assign({title: "Volley passes off the wall", dur: 5.4, look: {skin: 2, hair: 3, style: "pony"},
  cues: [[0, "Throw it so it comes back at knee height", "Lánzalo para que vuelva a la altura de la rodilla"], [1.3, "Volley it back with the inside of your foot", "Devuélvelo de volea con el interior del pie"], [3.0, "Keep it going without catching it", "Mantenlo sin atraparlo"]]}, run((() => {
    const NX = 330, H0 = V(50, 200, 0), N1 = V(NX - 30, 110, 0), V1 = V(78, 36, -26), N2 = V(NX - 24, 70, 4), V2 = V(80, 38, 26), N3 = V(NX - 24, 70, -2), V3 = V(78, 36, -26);
    const q = seqW(H0, [{t: 0.5, type: "throw", to: N1, dur: .4, fly: 20, net: true}, {t: .9, type: "wp", to: V1, dur: .6, fly: 30},
      {t: 1.5, type: "contact", foot: "R", surf: "inside", to: N2, dur: .45, fly: 10, net: true, k: {push: V(1, 0, .4), pre: .25, post: .25}},
      {t: 1.95, type: "wp", to: V2, dur: .6, fly: 30}, {t: 2.55, type: "contact", foot: "L", surf: "inside", to: N3, dur: .45, fly: 10, net: true, k: {push: V(1, 0, -.4), pre: .25, post: .25}},
      {t: 3.0, type: "wp", to: V3, dur: .6, fly: 30}, {t: 3.6, type: "contact", foot: "R", surf: "inside", to: N2, dur: .45, fly: 10, net: true, k: {push: V(1, 0, .4), pre: .25, post: .25}},
      {t: 4.05, type: "wp", to: V(70, 130, 0), dur: .8, fly: 40}].map(e => e.type === "contact" ? Object.assign(e, {kind: "fly"}) : e));
    q.ball[0] = {t0: 0, t1: 0.5, kind: "held"};
    q.ball.push({t0: 4.85, t1: 99, kind: "held"}); q.ball = q.ball.filter(l => !(l.kind === "at" && l.t0 >= 4.84));
    return wallSpec(Object.assign(q, {net: {at: V(NX, 0, 0), yaw: 180}, cam: Object.assign({}, CAMW, {S: 1.0, anchor: [V(0, 0, 0), 360, 520]}),
      held: t => V(50, 200, 0), body: t => ({drop: 10, lean: 6, tilt: 14})}));
  })())));

drill("b-long-short", Object.assign({title: "Short-short-long", dur: 5.6, look: {skin: 4, hair: 0, style: "short"},
  cues: [[0, "Short one-touch pass against the wall", "Pase corto de primeras contra la pared"], [1.6, "Another short pass back in", "Otro pase corto de vuelta"], [3.0, "Open your body and drive it at the far gate", "Abre el cuerpo y golpea fuerte a la puerta lejana"]]}, run((() => {
    const NX = 330, N1 = NP(-6, BALL_R, NX), R1 = V(66, BALL_R, 10), R2 = V(66, BALL_R, -14), sp = 560;
    const q = seqW(V(66, BALL_R, -8), [{t: .4, type: "kick", foot: "R", surf: "inside", to: N1, speed: sp, net: true, o: {power: .6, back: .3, after: .3}},
      {t: .4 + tt(V(66, 0, -8), N1, sp), type: "wp", to: R1, speed: sp},
      {t: 1.5, type: "kick", foot: "L", surf: "inside", to: NP(4, BALL_R, NX), speed: sp, net: true, o: {power: .6, back: .3, after: .3}},
      {t: 1.5 + tt(R1, NP(4, BALL_R, NX), sp), type: "wp", to: R2, speed: sp},
      {t: 2.6, type: "touch", foot: "R", surf: "inside", to: V(80, BALL_R, -80), dur: .5},
      {t: 3.5, type: "kick", foot: "R", surf: "laces", to: V(1200, 40, -900), dur: 1.4, fly: 30}]);
    return wallSpec(Object.assign(q, {net: {at: V(NX, 0, 0), yaw: 180}, path: mkPath([[0, V(0, 0, 0)], [2.6, V(0, 0, 0)], [3.3, V(10, 0, -60)], [5.6, V(20, 0, -70)]], "ease"),
      yaw: t => track([[0, 0], [2.6, 0], [3.3, -40], [5.6, -40]], t), cam: Object.assign({}, CAMW, {S: .78, anchor: [V(0, 0, 0), 420, 480]}),
      props: () => cones([[900, -700], [1000, -620]]), body: t => KICK_BODY(t, 3.5)}));
  })())));

drill("b-intercept", Object.assign({title: "Intercept the wall pass", dur: 4.8, look: {skin: 5, hair: 1, style: "bun"},
  cues: [[0, "Pass at an angle so it rebounds to the attacker cone", "Pasa en ángulo para que rebote hacia el cono"], [1.2, "Step across and intercept it", "Cruza y anticípate"], [2.2, "Take it forward with your first touch", "Llévalo hacia delante con el primer toque"]]}, run((() => {
    const N = NP(120), Ac = V(120, 0, 300), Ri = V(110, BALL_R, 170), sp = 640;
    const path = mkPath([[0, V(0, 0, 0)], [1.3, V(0, 0, 10)], [1.85, V(40, 0, 110)], [4.8, V(240, 0, 180)]], "ease");
    const a = tt(B0w, N, sp), b = tt(N, Ri, 520);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: Ri, speed: 520},
      {t: .5 + a + b, type: "touch", foot: "L", surf: "inside", to: V(300, BALL_R, 200), dur: .7}]);
    return wallSpec(Object.assign(q, {path, yaw: t => track([[0, 0], [1.2, 0], [1.6, 40], [2.4, 10], [4.8, 10]], t), props: () => cones([[0, -90], [Ac.x, Ac.z]]),
      cam: Object.assign({}, CAMW, {S: .82, anchor: [V(0, 0, 0), 330, 470]}), body: t => KICK_BODY(t, .5)}));
  })())));

drill("b-defend-approach", Object.assign({title: "Approach, break down and block", dur: 5.0, look: {skin: 1, hair: 0, style: "short"},
  cues: [[0, "Pass firmly against the wall", "Pasa fuerte contra la pared"], [1.0, "Sprint to close down the rebound", "Sprint para cerrar el rebote"], [2.0, "Short steps, side-on, then poke it away", "Pasos cortos, de perfil, y despéjalo"]]}, run((() => {
    const NX = 760, N = NP(-4, BALL_R, NX), sp = 700, a = tt(B0w, N, sp), Rm = V(430, BALL_R, -4);
    const path = mkPath([[0, V(0, 0, 0)], [1.0, V(0, 0, 0)], [2.0, V(260, 0, 0)], [2.6, V(330, 0, 6)], [3.0, V(340, 0, 6)], [5, V(340, 0, 6)]], "ease");
    const tm = 0.5 + a + tt(N, Rm, 300);
    const q = seqW(B0w, [{t: .5, type: "kick", foot: "R", surf: "inside", to: N, speed: sp, net: true}, {t: .5 + a, type: "wp", to: Rm, speed: 300, ease: easeOut},
      {t: tm, type: "touch", foot: "R", surf: "toe", to: V(480, BALL_R, -150), dur: .6, k: {label: "toe"}}]);
    return wallSpec(Object.assign(q, {path, yaw: t => track([[0, 0], [2.0, 0], [2.6, -25], [5, -25]], t), net: {at: V(NX, 0, -4), yaw: 180},
      cam: Object.assign({}, CAMW, {S: .7, anchor: [V(0, 0, 0), 250, 500]}), card: false,
      body: (t, c) => Object.assign(KICK_BODY(t, .5), t > 2.0 && t < 3.6 ? {drop: 26, lean: 14} : {})}));
  })())));

drill("b-aerial", Object.assign({title: "Aerial control off the wall", dur: 5.4, look: {skin: 0, hair: 2, style: "pony"},
  cues: [[0, "Kick it up against the wall with your laces", "Patéalo arriba contra la pared con el empeine"], [1.2, "Move early to get under it", "Muévete pronto para colocarte debajo"], [2.4, "Cushion it with your thigh, then play it into space", "Amortigua con el muslo y juégalo al espacio"]]}, run((() => {
    const NX = 600, N = V(NX - 40, 200, 0), T = V(150, 170, -30);
    const path = mkPath([[0, V(0, 0, 0)], [1.3, V(0, 0, 0)], [2.2, V(80, 0, -22)], [5.4, V(90, 0, -22)]], "ease");
    const q = seqW(V(90, BALL_R, -6), [{t: .5, type: "kick", foot: "R", surf: "laces", to: N, dur: .7, fly: 90, net: true}, {t: 1.2, type: "wp", to: T, dur: 1.3, fly: 140},
      {t: 2.5, type: "wp", to: V(155, 210, -30), dur: .3, fly: 0, ease: easeOut}, {t: 2.8, type: "wp", to: V(160, BALL_R, -26), dur: .45, fly: 0, ease: easeIn},
      {t: 3.4, type: "touch", foot: "R", surf: "inside", to: V(240, BALL_R, -170), dur: .6}]);
    const thighUp = t => clamp(1 - Math.abs(t - 2.5) / .35, 0, 1);
    return wallSpec(Object.assign(q, {path, yaw: () => 0, net: {at: V(NX, 0, 0), yaw: 180, h: 260, w: 140}, cam: Object.assign({}, CAMW, {S: .72, pitch: 12, anchor: [V(0, 0, 0), 300, 520]}),
      contacts: q.contacts.concat([{t: 2.5, foot: "R", surf: "thigh", label: "thigh", card: "x", pre: .3, post: .3, pose: () => ({a: V(74, 120, -14), yaw: 0, pitch: 40})}]),
      body: t => Object.assign(KICK_BODY(t, .5), {tilt: 10 - 30 * clamp((t - 1.2) / 1, 0, 1) * clamp((2.7 - t) / .3, 0, 1)})}));
  })())));
