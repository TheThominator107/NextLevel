/* finishing at a target on the wall (a rebound net) */
const FNX = 820;
const CAMF = {yaw: 40, pitch: 16, S: 0.62, t: V(400, 150, 0), anchor: [V(0, 0, 0), 300, 470]};
const goalNet = (targets, o = {}) => Object.assign({at: V(FNX, 0, 0), yaw: 180, w: 180, h: 140, targets}, o);
const NPF = (z, y) => V(FNX - BALL_R - 4 - (y - BALL_R) * Math.tan(rad(12)), y, z);
const approach = (from, to, t0, t1, tEnd = 9) => mkPath([[0, from], [t0, from], [t1, to], [tEnd, to]], "ease");

drill("b-laces", Object.assign({title: "Laces strike at a wall target", dur: 4.6, look: {skin: 3, hair: 0, style: "short"},
  cues: [[0, "Two steps back and one to the side", "Dos pasos atrás y uno al lado"], [0.9, "Plant beside the ball, pointing at the target", "Apoya al lado del balón, apuntando al objetivo"], [1.4, "Strike through the middle with your laces", "Golpea por el centro con el empeine"], [2.3, "Land on your kicking foot", "Aterriza sobre el pie de golpeo"]]}, run((() => {
    const Bs = V(120, BALL_R, 0), T = NPF(0, 60), tk = 1.45;
    const path = approach(V(-40, 0, 60), V(60, 0, 26), 0.6, tk);
    const q = seqW(Bs, [{t: tk, type: "kick", foot: "R", surf: "laces", to: T, dur: .55, fly: 22, net: true}, {t: tk + .55, type: "wp", to: V(FNX - 60, BALL_R, 30), dur: .5, fly: 20}, {t: tk + 1.05, type: "wp", to: V(FNX - 150, BALL_R, 50), dur: 1}]);
    return Object.assign(q, {path, yaw: t => track([[0, -15], [tk, -5], [4.6, 0]], t), net: goalNet([{u: 0, y: 60, s: 50, on: true}]), cam: CAMF,
      props: () => cones([[FNX - 10, -200], [FNX - 10, 200]]), body: t => KICK_BODY(t, tk)});
  })())));

drill("b-dribble-shoot", Object.assign({title: "Dribble, set and shoot", dur: 5.6, look: {skin: 1, hair: 3, style: "pony"},
  cues: [[0, "Dribble through the three cones", "Conduce entre los tres conos"], [2.6, "Set the ball out of your feet", "Prepara el balón fuera de los pies"], [3.3, "Shoot at the target within two touches", "Dispara al objetivo en dos toques"]]}, run((() => {
    const f = x => x < 0 ? 0 : x > 420 ? 0 : Math.sin(Math.PI * x / 140) * 70;
    const keys = [[0, V(-600, 0, 0)]].concat(pathAlong(f, -560, 420, 230, 0.2)); const te = keys[keys.length - 1][0];
    keys.push([te + 0.6, V(500, 0, 0)], [te + 1.1, V(540, 0, 10)], [5.6, V(560, 0, 10)]);
    const path = mkPath(keys, "cr");
    const yaw = t => t > te + 0.7 ? 0 : headingOf(path, t);
    const tk = te + 1.05, Bset = relW(path, yaw, te + 0.25, V(110, BALL_R, -4));
    const plan = dribblePlan(path, yaw, [{t0: 0.2, t1: te - 0.1, foot: "R", surf: (n, t) => path.vel(t).z > 0 ? "inside" : "outside"}], [{t: te + 0.2, foot: "R", surf: "laces", B: relW(path, yaw, te + 0.2, V(70, BALL_R, -6))}, {t: tk, wp: true, B: V(600, BALL_R, 0)}], [], {finish: false});
    const q = seqW(V(600, BALL_R, 0), [{t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(-40, 50), dur: .4, fly: 14, net: true}, {t: tk + .4, type: "wp", to: V(620, BALL_R, 0), dur: .7}]);
    const ball = plan.ball.filter(l => l.t0 < tk).map(l => l.t1 > tk ? Object.assign({}, l, {t1: tk}) : l).concat(q.ball.filter(l => l.t0 >= tk));
    return {ball, contacts: plan.contacts.concat(q.contacts), path, yaw, net: goalNet([{u: 40, y: 50, s: 46, on: true}]),
      cam: camFollow(path, {S: 0.64, sy: 520, dx: 160, smooth: 1.6}), props: () => cones([[0, 0], [140, 0], [280, 0]]), body: t => KICK_BODY(t, tk)};
  })())));

drill("b-wall-return-finish", Object.assign({title: "Wall return, set and finish", dur: 5.0, look: {skin: 4, hair: 0},
  cues: [[0, "Pass firmly against the wall from the angle", "Pasa fuerte contra la pared desde el ángulo"], [1.4, "First touch across your body into a shooting spot", "Primer toque cruzado hacia la zona de tiro"], [2.4, "Strike at the target with your second touch", "Dispara al objetivo con el segundo toque"]]}, run((() => {
    const B1 = V(260, BALL_R, 360), Nw = NPF(140, BALL_R), R1 = V(300, BALL_R, 150), S1 = V(360, BALL_R, 60), tk = 2.55;
    const path = mkPath([[0, V(190, 0, 390)], [0.6, V(190, 0, 390)], [1.5, V(240, 0, 170)], [2.2, V(280, 0, 80)], [tk, V(300, 0, 70)], [5, V(310, 0, 70)]], "ease");
    const yaw = t => track([[0, -30], [0.8, -30], [1.6, -40], [2.2, -10], [5, -10]], t);
    const q = seqW(B1, [{t: .6, type: "kick", foot: "R", surf: "inside", to: Nw, dur: .55, net: true, o: {power: .7}}, {t: 1.15, type: "wp", to: R1, dur: .5},
      {t: 1.65, type: "touch", foot: "L", surf: "inside", to: S1, dur: .55}, {t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(-60, 50), dur: .4, fly: 12, net: true}, {t: tk + .4, type: "wp", to: V(700, BALL_R, -40), dur: .8}]);
    return Object.assign(q, {path, yaw, net: goalNet([{u: 60, y: 50, s: 40, on: true}], {w: 260}), cam: {yaw: 40, pitch: 18, S: 0.62, t: V(450, 150, 150), anchor: [V(250, 0, 250), 400, 470]},
      props: () => cones([[200, 470]]), body: t => KICK_BODY(t, t < 2 ? .6 : tk)});
  })())));

drill("b-volley", Object.assign({title: "Volleys and half-volleys", dur: 4.4, look: {skin: 0, hair: 1, style: "bun"},
  cues: [[0, "Toss the ball up in front of your kicking foot", "Lanza el balón delante del pie de golpeo"], [1.0, "Volley it at the target before it bounces", "Golpéalo de volea antes de que bote"]]}, run((() => {
    const H0 = V(50, 150, -6), Vp = V(78, 46, -12), tk = 1.25;
    const q = seqW(H0, [{t: 0.45, type: "throw", to: Vp, dur: tk - .45, fly: 60}, {t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(0, 70), dur: .45, fly: 14, net: true, o: {k: {pitch: 40}, power: .9}},
      {t: tk + .45, type: "wp", to: V(FNX - 80, BALL_R, 0), dur: .5, fly: 20}, {t: tk + .95, type: "wp", to: V(500, BALL_R, 30), dur: 1.2}]);
    q.ball[0] = {t0: 0, t1: 0.45, kind: "held"};
    return Object.assign(q, {held: () => V(50, 150, -6), net: goalNet([{u: 0, y: 70, s: 46, on: true}]), cam: Object.assign({}, CAMF, {S: .72}), rest: {R: V(4, ANK, -16), L: V(-4, ANK, 16)},
      body: t => KICK_BODY(t, tk)});
  })())));

drill("b-curl", Object.assign({title: "Curl round the wall", dur: 4.6, look: {skin: 2, hair: 5, style: "short"},
  cues: [[0, "Approach from a slight angle", "Llega desde un ligero ángulo"], [1.0, "Wrap the inside of your foot round the outside of the ball", "Envuelve el balón con el interior del pie"], [1.6, "Bend it round the cones into the target", "Cúrvalo por fuera de los conos hasta el objetivo"]]}, run((() => {
    const Bs = V(120, BALL_R, 0), Tg = NPF(-80, 70), Cp = V(520, 60, -300), tk = 1.2;
    const path = approach(V(0, 0, 90), V(80, 0, 36), 0.4, tk);
    const q = seqW(Bs, [{t: tk, type: "kick", foot: "R", surf: "inside", to: Tg, dur: .9, net: true, leg: {kind: "fn", f: t => { const u = clamp((t - tk) / .9, 0, 1), a = vlerp(Bs, Cp, u), b = vlerp(Cp, Tg, u), p = vlerp(a, b, u); return p; }}, o: {k: {push: V(1, 0, -.6)}}},
      {t: tk + .9, type: "wp", to: V(FNX - 120, BALL_R, -60), dur: .6, fly: 20}]);
    return Object.assign(q, {path, yaw: t => track([[0, -25], [tk, -25], [4.6, -15]], t), net: goalNet([{u: 80, y: 70, s: 46, on: true}]), cam: CAMF,
      props: () => cones([[460, -30], [460, 30], [460, 90]]), body: t => KICK_BODY(t, tk)});
  })())));

drill("b-first-time", Object.assign({title: "First-time finishing", dur: 4.6, look: {skin: 5, hair: 0},
  cues: [[0, "Pass firmly at an angle so it comes back across", "Pasa fuerte en ángulo para que vuelva cruzado"], [1.3, "Move to meet the rebound", "Muévete para encontrar el rebote"], [2.0, "Strike it first time at the target", "Remata de primeras al objetivo"]]}, run((() => {
    const B1 = V(320, BALL_R, 380), Nw = NPF(200, BALL_R), R1 = V(400, BALL_R, 40), tk = 2.05;
    const path = mkPath([[0, V(250, 0, 410)], [0.6, V(250, 0, 410)], [1.7, V(330, 0, 90)], [tk, V(345, 0, 66)], [4.6, V(360, 0, 60)]], "ease");
    const yaw = t => track([[0, -30], [0.8, -30], [1.7, -10], [4.6, 0]], t);
    const q = seqW(B1, [{t: .6, type: "kick", foot: "R", surf: "inside", to: Nw, dur: .55, net: true, o: {power: .7}}, {t: 1.15, type: "wp", to: R1, dur: tk - 1.15},
      {t: tk, type: "kick", foot: "R", surf: "inside", to: NPF(-50, 40), dur: .4, net: true, o: {power: .8, back: .35}}, {t: tk + .4, type: "wp", to: V(700, BALL_R, -20), dur: .8}]);
    return Object.assign(q, {path, yaw, net: goalNet([{u: 50, y: 40, s: 40, on: true}], {w: 280}), cam: {yaw: 40, pitch: 18, S: 0.6, t: V(450, 150, 150), anchor: [V(300, 0, 250), 420, 470]},
      props: () => cones([[260, 470]]), body: t => KICK_BODY(t, t < 1.5 ? .6 : tk)});
  })())));

drill("b-corner-targets", Object.assign({title: "Corner-target finishing", dur: 5.0, look: {skin: 1, hair: 1, style: "pony"},
  cues: [[0, "Call a corner before you shoot", "Elige una esquina antes de disparar"], [0.6, "Take a touch out of your feet", "Da un toque para sacarlo de los pies"], [1.4, "Low corners: laces. High corners: inside of the foot", "Esquinas bajas: empeine. Altas: interior del pie"]]}, run((() => {
    const Bs = V(60, BALL_R, 0), B2 = V(140, BALL_R, -6), tk = 1.5;
    const path = mkPath([[0, V(-20, 0, 10)], [0.6, V(0, 0, 10)], [tk, V(80, 0, 20)], [5, V(90, 0, 20)]], "ease");
    const q = seqW(Bs, [{t: .65, type: "touch", foot: "R", surf: "laces", to: B2, dur: .5}, {t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(-130, 30), dur: .5, fly: 8, net: true},
      {t: tk + .5, type: "wp", to: V(600, BALL_R, -80), dur: 1}]);
    const corners = t => [[-140, 30], [140, 30], [-140, 110], [140, 110]].map(([u, y], i) => ({u, y, s: 26, on: i === 1}));
    return Object.assign(q, {path, yaw: () => -6, net: goalNet(corners, {w: 180}), cam: CAMF, body: t => KICK_BODY(t, tk)});
  })())));

drill("b-cutback", Object.assign({title: "Cutback finish", dur: 5.6, look: {skin: 3, hair: 2, style: "bun"},
  cues: [[0, "Dribble hard toward the byline cone", "Conduce fuerte hacia el cono de la línea de fondo"], [1.9, "Stop it with your sole and drag it back across", "Páralo con la suela y arrástralo hacia atrás"], [3.0, "One touch, then finish at the target", "Un toque y remata al objetivo"]]}, run((() => {
    const path = mkPath([[0, V(200, 0, 600)], [1.9, V(640, 0, 300)], [2.2, V(650, 0, 290)], [2.9, V(560, 0, 170)], [3.4, V(520, 0, 120)], [5.6, V(530, 0, 120)]], "ease");
    const yaw = t => track([[0, -34], [1.95, -34], [2.4, -150], [2.9, -110], [3.3, -40], [5.6, -40]], t);
    const tk = 3.45;
    const plan = dribblePlan(path, yaw, [{t0: 0.15, t1: 1.6, foot: "R", surf: "laces", every: 2}],
      [{t: 1.95, foot: "R", surf: "sole", rel: V(62, 0, -6), hold: .45, holdRel: V(20, 0, 40), k: {pitch: 10}}, {t: 2.7, foot: "L", surf: "inside", rel: V(60, 0, 10)}, {t: tk, wp: true, B: V(600, BALL_R, 90)}], [], {finish: false});
    const q = seqW(V(600, BALL_R, 90), [{t: tk, type: "kick", foot: "R", surf: "inside", to: NPF(30, 40), dur: .4, net: true, o: {power: .8}}, {t: tk + .4, type: "wp", to: V(720, BALL_R, 60), dur: .7}]);
    const ball = plan.ball.filter(l => l.t0 < tk).map(l => l.t1 > tk ? Object.assign({}, l, {t1: tk}) : l).concat(q.ball.filter(l => l.t0 >= tk));
    return {ball, contacts: plan.contacts.concat(q.contacts), path, yaw, net: goalNet([{u: -30, y: 40, s: 40, on: true}], {w: 260}), cam: {yaw: 40, pitch: 20, S: 0.56, t: V(600, 150, 250), anchor: [V(500, 0, 300), 560, 450]},
      props: () => cones([[760, 330], [200, 650], [560, 100]]), body: t => KICK_BODY(t, tk)};
  })())));

drill("b-side-foot-finish", Object.assign({title: "Side-foot finish into the corners", dur: 4.4, look: {skin: 0, hair: 0, style: "short"},
  cues: [[0, "Set the ball and pick a corner", "Prepara el balón y elige una esquina"], [1.0, "Strike low with the inside of your foot", "Golpea raso con el interior del pie"], [1.8, "Between the post and the target cone", "Entre el poste y el cono"]]}, run((() => {
    const Bs = V(100, BALL_R, 0), tk = 1.15;
    const path = approach(V(-10, 0, 40), V(50, 0, 26), 0.4, tk);
    const q = seqW(Bs, [{t: tk, type: "kick", foot: "R", surf: "inside", to: NPF(-150, BALL_R), dur: .5, net: true, o: {power: .8}}, {t: tk + .5, type: "wp", to: V(650, BALL_R, -150), dur: 1}]);
    return Object.assign(q, {path, yaw: t => track([[0, -15], [tk, -15], [4.4, -10]], t), net: goalNet([], {w: 200}), cam: CAMF,
      props: () => cones([[FNX - 30, -200], [FNX - 30, 200], [FNX - 40, -120], [FNX - 40, 120]]), body: t => KICK_BODY(t, tk)});
  })())));

drill("b-rebound-finish", Object.assign({title: "Shoot and follow the rebound", dur: 5.0, look: {skin: 2, hair: 3},
  cues: [[0, "Shoot hard at the wall goal", "Dispara fuerte a la portería de la pared"], [1.0, "Sprint in straight after the strike", "Corre hacia delante justo después del golpeo"], [2.2, "Control the rebound and finish", "Controla el rebote y remata"]]}, run((() => {
    const Bs = V(60, BALL_R, 0), tk = 0.6, R1 = V(420, BALL_R, 20), tc = 2.0, tk2 = 2.75;
    const path = mkPath([[0, V(0, 0, 26)], [tk, V(0, 0, 26)], [tc, V(340, 0, 40)], [tk2, V(400, 0, 40)], [5, V(420, 0, 40)]], "ease");
    const q = seqW(Bs, [{t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(0, 60), dur: .45, fly: 12, net: true}, {t: tk + .45, type: "wp", to: R1, dur: tc - tk - .45},
      {t: tc, type: "touch", foot: "R", surf: "inside", to: V(470, BALL_R, 30), dur: .5}, {t: tk2, type: "kick", foot: "R", surf: "inside", to: NPF(-120, BALL_R), dur: .3, net: true, o: {power: .7}}, {t: tk2 + .3, type: "wp", to: V(650, BALL_R, -100), dur: .8}]);
    return Object.assign(q, {path, yaw: () => 0, net: goalNet([]), cam: CAMF, props: () => cones([[430, -150], [430, 150]]), body: t => KICK_BODY(t, t < 1.6 ? tk : tk2)});
  })())));

drill("b-turn-shoot", Object.assign({title: "Turn and shoot", dur: 5.0, look: {skin: 5, hair: 1, style: "pony"},
  cues: [[0, "Back to goal: roll the ball out as if it's a pass", "De espaldas: rueda el balón como si fuera un pase"], [1.0, "First touch to the side of the defender cone", "Primer toque hacia un lado del cono defensor"], [1.8, "Turn with your second touch, shoot with your third", "Gira con el segundo toque y dispara con el tercero"]]}, run((() => {
    const B1 = V(-40, BALL_R, 0), tk = 2.4;
    const path = mkPath([[0, V(0, 0, 0)], [1.1, V(0, 0, 0)], [1.7, V(30, 0, -60)], [tk, V(80, 0, -80)], [5, V(90, 0, -80)]], "ease");
    const yaw = t => track([[0, 180], [1.1, 180], [1.8, 60], [2.2, 0], [5, 0]], t);
    const q = seqW(V(-120, BALL_R, 0), [{t: 0.2, type: "wp", to: V(-60, BALL_R, 0), dur: .8, ease: easeOut}, {t: 1.05, type: "touch", foot: "R", surf: "inside", to: V(10, BALL_R, -90), dur: .55},
      {t: 1.75, type: "touch", foot: "R", surf: "outside", to: V(150, BALL_R, -86), dur: .55}, {t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(-40, 50), dur: .45, fly: 10, net: true}, {t: tk + .45, type: "wp", to: V(700, BALL_R, 0), dur: .8}]);
    return Object.assign(q, {path, yaw, net: goalNet([{u: 40, y: 50, s: 40, on: true}]), cam: CAMF, props: () => cones([[-110, 60]]), body: t => KICK_BODY(t, tk)});
  })())));

drill("b-chip-finish", Object.assign({title: "Chip finish over the keeper", dur: 4.8, look: {skin: 1, hair: 0, style: "short"},
  cues: [[0, "Dribble at the keeper cone at speed", "Conduce rápido hacia el cono portero"], [1.4, "Slow down slightly about 5 yards out", "Frena un poco a unos 5 metros"], [2.0, "Dig under the ball to lift it over", "Mete el pie por debajo para elevarlo"]]}, run((() => {
    const path = mkPath([[0, V(-300, 0, 0)], [1.5, V(200, 0, 0)], [2.0, V(280, 0, 0)], [4.8, V(300, 0, 0)]], "ease");
    const tk = 2.05;
    const plan = dribblePlan(path, () => 0, [{t0: 0.1, t1: 1.6, foot: "R", surf: "laces", every: 2}], [{t: tk, wp: true, B: V(370, BALL_R, -4)}], [], {finish: false});
    const q = seqW(V(370, BALL_R, -4), [{t: tk, type: "kick", foot: "R", surf: "laces", to: NPF(0, 120), dur: .8, fly: 120, net: true, o: {k: {at: V(-.6, -.8, 0)}}}, {t: tk + .8, type: "wp", to: V(FNX - 90, BALL_R, 0), dur: .5, fly: 0}]);
    const ball = plan.ball.filter(l => l.t0 < tk).map(l => l.t1 > tk ? Object.assign({}, l, {t1: tk}) : l).concat(q.ball.filter(l => l.t0 >= tk));
    return {ball, contacts: plan.contacts.concat(q.contacts), path, yaw: () => 0, net: goalNet([{u: 0, y: 115, s: 30, on: true}]),
      cam: camFollow(path, {S: 0.62, sy: 520, dx: 250, smooth: 1.4}), props: () => cones([[560, 0]]), body: t => KICK_BODY(t, tk)};
  })())));

drill("b-heading", Object.assign({title: "Heading technique", dur: 4.6, look: {skin: 3, hair: 3, style: "bun"},
  cues: [[0, "Toss it gently up in front of you", "Lánzalo suave hacia arriba, delante de ti"], [0.9, "Eyes on the ball, step in, forehead at the hairline", "Mira el balón, entra y golpea con la frente"], [2.2, "Catch the rebound and reset", "Atrapa el rebote y vuelve a empezar"]]}, run((() => {
    const NX = 330, th = 1.35, pose = {lean: 16, drop: 8, tilt: -4};
    const hp = headPt(pose), Hb = vadd(hp.fore, V(4, 0, 0));
    const q = seqW(V(50, 200, 0), [{t: 0.4, type: "throw", to: Hb, dur: th - .4, fly: 90}, {t: th, type: "contact", noFoot: true, to: V(NX - 30, 150, 0), dur: .4, fly: 10, net: true}, {t: th + .4, type: "wp", to: V(70, 160, 0), dur: .7, fly: 30}]);
    q.ball[0] = {t0: 0, t1: 0.4, kind: "held"}; q.ball.push({t0: th + 1.1, t1: 99, kind: "held"}); q.ball = q.ball.filter(l => !(l.kind === "at" && l.t0 >= th + 1.09));
    q.contacts = [{t: th, foot: "R", surf: "forehead", label: "forehead", noFoot: true}];
    return wallSpec(Object.assign(q, {net: {at: V(NX, 0, 0), yaw: 180, h: 220}, cam: Object.assign({}, CAMW, {S: 1.0, anchor: [V(0, 0, 0), 380, 540]}),
      held: t => t < 1 ? V(50, 200, 0) : V(60, 205, 0),
      body: t => { const w = clamp(1 - Math.abs(t - th) / .35, 0, 1), pre = clamp((t - 0.5) / .6, 0, 1) * (t < th ? 1 : 0);
        return {lean: lerp(-4, pose.lean, w), drop: 8, tilt: lerp(-25 * pre, pose.tilt, w), near: {a: V(10 + 20 * w, ANK, -15), yaw: 0, pitch: 0}, far: {a: V(-30 + 10 * w, ANK, 15), yaw: 0, pitch: 0}}; },
      arms: t => t > 0.45 && t < 1.8 ? {nearArm: {arm: [40, 40], out: 30}, farArm: {arm: [40, 40], out: 30}} : null}));
  })())));

drill("b-clearance", Object.assign({title: "Clearances: height, distance, width", dur: 4.4, look: {skin: 4, hair: 0, style: "short"},
  cues: [[0, "Throw the ball high in front of you", "Lanza el balón alto, delante de ti"], [1.2, "Clear it on the volley: high, far and wide", "Despéjalo de volea: alto, lejos y abierto"]]}, run((() => {
    const tk = 1.55, Vp = V(80, 48, -12);
    const q = seqW(V(50, 150, -6), [{t: 0.4, type: "throw", to: Vp, dur: tk - .4, fly: 110}, {t: tk, type: "kick", foot: "R", surf: "laces", to: V(2400, 60, -1400), dur: 1.7, fly: 600, o: {k: {pitch: 30}, power: 1.1}}]);
    q.ball[0] = {t0: 0, t1: 0.4, kind: "held"};
    return Object.assign(q, {held: () => V(50, 150, -6), rest: {R: V(4, ANK, -16), L: V(-4, ANK, 16)}, yaw: () => -20,
      cam: {yaw: 46, pitch: 14, S: 0.85, t: V(100, 200, 0), anchor: [V(0, 0, 0), 420, 560]}, props: () => cones([[1400, -900], [1500, -700]]), body: t => KICK_BODY(t, tk)});
  })())));

drill("b-lofted-zone", Object.assign({title: "Lofted pass into a landing zone", dur: 4.8, look: {skin: 2, hair: 0},
  cues: [[0, "Three steps back at a slight angle", "Tres pasos atrás en ligero ángulo"], [1.0, "Strike under the middle with your laces", "Golpea por debajo del centro con el empeine"], [1.6, "Lean back slightly, follow through high", "Inclínate un poco atrás y acompaña alto"]]}, run((() => {
    const Bs = V(100, BALL_R, 0), tk = 1.2, Z = V(1700, BALL_R, -300);
    const path = approach(V(-60, 0, 70), V(42, 0, 28), 0.4, tk);
    const q = seqW(Bs, [{t: tk, type: "kick", foot: "R", surf: "laces", to: Z, dur: 1.7, fly: 420, o: {k: {at: V(-.7, -.7, 0)}, power: 1.1}}, {t: tk + 1.7, type: "wp", to: vadd(Z, V(60, 0, -10)), dur: .5, fly: 20}]);
    return Object.assign(q, {path, yaw: t => track([[0, -20], [tk, -12], [4.8, -12]], t),
      cam: (t, c) => ({yaw: 40, pitch: 18, S: lerp(0.8, 0.42, smooth((t - tk) / 1.2)), t: V(lerp(100, 900, smooth((t - tk) / 1.4)), 150, -150), anchor: [V(lerp(0, 900, smooth((t - tk) / 1.4)), 0, lerp(0, -150, smooth((t - tk) / 1.4))), lerp(330, 640, smooth((t - tk) / 1.4)), 500]}),
      props: () => cones([[1550, -450], [1850, -450], [1850, -150], [1550, -150]]), body: t => Object.assign(KICK_BODY(t, tk), t > tk && t < tk + .5 ? {lean: -6} : {})});
  })())));
