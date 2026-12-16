SPREAD = 1.45;
/* dribbling with cones */
drill("b-cone-weave", Object.assign({title: "Cone weave dribble", dur: 5.0, look: {skin: 1, hair: 0},
  cues: [[0, "Dribble in and out of the cones", "Conduce entre los conos"], [2.2, "Use the inside and outside of the same foot", "Usa el interior y el exterior del mismo pie"]]}, run((() => {
    const C6 = Array.from({length: 6}, (_, i) => [140 + i * 140, 0]);
    const f = x => x < 70 ? 0 : Math.sin(Math.PI * (x - 70) / 140) * 84 * smooth((x - 70) / 60);
    const path = mkPath([[0, V(-80, 0, 0)]].concat(pathAlong(f, 0, 980, 250, 0.3)), "cr");
    const plan = dribblePlan(path, null, [{t0: 0.2, t1: 4.7, foot: "R", surf: (n, t) => path.vel(t).z > 0 ? "inside" : "outside", lat: -4}]);
    return Object.assign(plan, {path, cam: camFollow(path, {S: 0.8, sy: 470}), props: () => cones(C6)});
  })())));

drill("b-push-stop", Object.assign({title: "Push and stop", dur: 5.4, look: {skin: 3, hair: 1, style: "bun"},
  cues: [[0, "Dribble with small touches", "Conduce con toques cortos"], [1.4, "Stop the ball dead with your sole", "Para el balón en seco con la suela"], [2.1, "Push off again straight away", "Arranca de nuevo enseguida"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [0.2, V(10, 0, 0)], [1.5, V(330, 0, 0)], [2.05, V(330, 0, 0)], [3.4, V(660, 0, 0)], [3.95, V(660, 0, 0)], [5.4, V(990, 0, 0)]], "ease");
    const stop = t => ({t, foot: "R", surf: "sole", rel: V(64, 0, -8), hold: 0.4, k: {pitch: 12, pre: .14, post: .14, lift: 14}});
    const plan = dribblePlan(path, () => 0, [{t0: 0.15, t1: 1.25, foot: "R", surf: "laces"}, {t0: 2.0, t1: 3.15, foot: "R", surf: "laces"}, {t0: 3.9, t1: 5.3, foot: "R", surf: "laces"}], [stop(1.46), stop(3.4)]);
    return Object.assign(plan, {path, yaw: () => 0, cam: camFollow(path, {S: 0.85, sy: 480}), props: () => cones([[-40, 60], [1000, 60]]),
      body: (t, c) => ({lean: c.speed < 40 ? 10 : 0})});
  })())));

drill("b-basic-turns", Object.assign({title: "Hook turns", dur: 5.6, look: {skin: 5, hair: 1},
  cues: [[0, "Dribble to the far cone", "Conduce hasta el cono del fondo"], [1.8, "Hook it back with the inside of your foot", "Engánchalo hacia atrás con el interior del pie"], [3.0, "Accelerate for three steps", "Acelera tres pasos"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [2.0, V(560, 0, 0)], [2.5, V(565, 0, 12)], [4.6, V(40, 0, 30)], [5.6, V(0, 0, 30)]], "ease");
    const yaw = t => track([[0, 0], [1.95, 0], [2.5, 180], [5.6, 180]], t);
    const plan = dribblePlan(path, yaw, [{t0: 0.2, t1: 1.75, foot: "R", surf: "laces"}, {t0: 2.6, t1: 4.4, foot: "R", surf: "laces"}],
      [{t: 2.08, foot: "R", surf: "inside", rel: V(70, 0, -10), k: {yaw: 60, pre: .2, post: .2}}, {t: 2.32, wp: true, rel: V(30, 0, 80)}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.85, sy: 490, dx: 40}), props: () => cones([[-40, 70], [660, 0]])});
  })())));

/* a turn at a cone: the ball is played round the player's side to the new direction */
const turnEv = (t, foot, surf, side, k = {}) => [{t, foot, surf, rel: V(68, 0, foot === "R" ? -8 : 8), k: Object.assign({pre: .2, post: .2}, k)}, {t: t + .24, wp: true, rel: V(26, 0, side * 78)}];

drill("b-four-turns", Object.assign({title: "Four turns", dur: 8.4, look: {skin: 2, hair: 2, style: "short"},
  cues: [[0, "Inside hook", "Gancho con el interior"], [2.1, "Outside hook", "Gancho con el exterior"], [4.2, "Cruyff: fake the pass, drag it behind your leg", "Cruyff: amaga el pase y arrástralo por detrás"], [6.3, "Drag-back with the sole", "Arrastre hacia atrás con la suela"]]}, run((() => {
    const A = V(0, 0, 0), Bq = V(360, 0, 0);
    const path = mkPath([[0, A], [1.55, Bq], [1.95, V(366, 0, 10)], [3.6, V(10, 0, 20)], [4.0, V(4, 0, 0)], [5.7, V(360, 0, 0)], [6.1, V(368, 0, 10)], [7.9, V(12, 0, 10)], [8.4, A]], "ease");
    const yaw = t => track([[0, 0], [1.5, 0], [2.0, 180], [3.55, 180], [4.05, 360], [5.65, 360], [6.15, 540], [7.85, 540], [8.35, 720]], t);
    const segs = [[0.15, 1.3], [2.1, 3.3], [4.2, 5.4], [6.3, 7.6]].map(([a, b]) => ({t0: a, t1: b, foot: "R", surf: "laces"}));
    const man = [].concat(turnEv(1.62, "R", "inside", 1, {yaw: 60}), turnEv(3.68, "R", "outside", -1, {yaw: -40}),
      [{t: 5.74, foot: "R", surf: "inside", rel: V(60, 0, -4), k: {yaw: 80, pre: .3, post: .2}}, {t: 5.98, wp: true, rel: V(-10, 0, 60)}],
      [{t: 7.94, foot: "R", surf: "sole", rel: V(64, 0, -6), hold: .3, holdRel: V(20, 0, -6), k: {pitch: 10}}, {t: 8.3, wp: true, rel: V(40, 0, 60)}]);
    const plan = dribblePlan(path, yaw, segs, man);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.85, sy: 500, dx: 30}), props: () => cones([[-60, 60], [440, 0]])});
  })())));

drill("b-skill-moves", Object.assign({title: "Skill move ladder", dur: 7.0, look: {skin: 0, hair: 0},
  cues: [[0, "Step-over at the first cone", "Bicicleta en el primer cono"], [2.4, "Scissor at the second", "Tijera en el segundo"], [4.6, "Sole roll and cut out at the third", "Rueda con la suela y sal en el tercero"]]}, run((() => {
    const cx = [420, 980, 1540];
    const path = mkPath([[0, V(0, 0, 0)], [1.4, V(300, 0, 0)], [1.9, V(345, 0, 0)], [2.5, V(470, 0, -70)], [3.6, V(860, 0, -60)], [4.1, V(905, 0, -60)], [4.6, V(1040, 0, 10)], [5.7, V(1420, 0, 0)], [6.2, V(1450, 0, 8)], [7.0, V(1620, 0, -90)]], "cr");
    const yaw = t => headingOf(path, t);
    const sw = (t, foot, sg) => ({t, foot, tag: false, swing: [[-.35, "base"], [-.15, FP(40, 38, sg * 10, sg * -10, 6)], [0, FP(78, 40, -sg * 6, sg * 40, 0)], [.18, FP(56, ANK, -sg * 46, sg * 30, 0)], [.4, "base"]]});
    const plan = dribblePlan(path, yaw, [{t0: 0.15, t1: 1.6, foot: "R", surf: "laces"}, {t0: 2.4, t1: 3.9, foot: "R", surf: "outside"}, {t0: 4.6, t1: 5.9, foot: "R", surf: "laces"}, {t0: 6.3, t1: 6.9, foot: "R", surf: "outside"}],
      [{t: 2.05, foot: "R", surf: "outside", rel: V(70, 0, -18)}, {t: 4.25, foot: "R", surf: "outside", rel: V(70, 0, -10)},
       {t: 5.85, foot: "R", surf: "sole", rel: V(64, 0, -6), hold: .35, holdRel: V(58, 0, 34), k: {pitch: 8}}],
      [sw(1.82, "R", 1), sw(4.02, "L", -1)]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.82, sy: 500}), props: () => cones(cx.map(x => [x, 0])),
      body: t => { const w = Math.max(clamp(1 - Math.abs(t - 1.9) / .3, 0, 1), clamp(1 - Math.abs(t - 4.1) / .3, 0, 1)); return {side: (t < 3 ? -1 : 1) * 12 * w, drop: 10 * w}; }});
  })())));

drill("b-change-pace", Object.assign({title: "Change of pace and direction", dur: 5.4, look: {skin: 4, hair: 1, style: "pony"},
  cues: [[0, "Dribble slowly at the middle cone", "Conduce despacio hacia el cono del medio"], [1.9, "Drop your shoulder one way", "Baja el hombro hacia un lado"], [2.5, "Push the other way and accelerate", "Sal hacia el otro lado y acelera"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [2.0, V(330, 0, 0)], [2.35, V(370, 0, 16)], [3.0, V(500, 0, -60)], [4.6, V(1060, 0, -110)], [5.4, V(1300, 0, -110)]], "cr");
    const yaw = t => headingOf(path, t);
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 1.9, foot: "R", surf: "laces"}, {t0: 2.9, t1: 5.2, foot: "R", surf: "laces", every: 2}],
      [{t: 2.45, foot: "R", surf: "outside", rel: V(66, 0, -10)}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.82, sy: 500}), props: () => cones([[480, 40], [-60, 80], [1260, 80], [-60, -160], [1260, -160]]),
      body: t => { const w = clamp(1 - Math.abs(t - 2.15) / .3, 0, 1); return {side: 16 * w, twist: 12 * w, drop: 8 * w}; }});
  })())));

drill("b-combo-moves", Object.assign({title: "Combination moves at speed", dur: 6.4, look: {skin: 3, hair: 0, style: "short"},
  cues: [[0, "Attack the cone at speed", "Ataca el cono con velocidad"], [1.2, "Two moves together: step-over into a drag-back", "Dos regates seguidos: bicicleta y arrastre"], [3.0, "Explode out toward the next cone", "Sal explosivo hacia el siguiente cono"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.2, V(330, 0, 0)], [1.55, V(380, 0, 0)], [2.1, V(370, 0, 0)], [2.5, V(430, 0, 70)], [3.8, V(800, 0, 300)], [4.2, V(840, 0, 330)], [4.8, V(950, 0, 240)], [6.4, V(1320, 0, 40)]], "cr");
    const yaw = t => headingOf(path, t);
    const sw = (t, foot, sg) => ({t, foot, tag: false, swing: [[-.3, "base"], [-.12, FP(40, 38, sg * 10, sg * -10, 6)], [0, FP(78, 40, -sg * 6, sg * 40, 0)], [.16, FP(56, ANK, -sg * 46, sg * 30, 0)], [.36, "base"]]});
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 1.1, foot: "R", surf: "laces"}, {t0: 2.6, t1: 3.7, foot: "R", surf: "laces"}, {t0: 4.9, t1: 6.3, foot: "R", surf: "laces"}],
      [{t: 1.85, foot: "R", surf: "sole", rel: V(66, 0, -6), hold: .3, holdRel: V(24, 0, 30), k: {pitch: 10}}, {t: 4.3, foot: "L", surf: "inside", rel: V(64, 0, 8)}],
      [sw(1.5, "R", 1)]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.78, sy: 500}), props: () => cones([[440, 0], [870, 300], [1300, 0]]),
      body: t => { const w = clamp(1 - Math.abs(t - 1.55) / .3, 0, 1); return {side: -12 * w, drop: 10 * w}; }});
  })())));

drill("b-square-dribble", Object.assign({title: "Dribble the square", dur: 6.4, look: {skin: 1, hair: 5, style: "bun"},
  cues: [[0, "Dribble round the square with the inside of your foot", "Conduce alrededor del cuadrado con el interior del pie"], [3.2, "Cut sharply round each cone", "Gira cerrado en cada cono"]]}, run((() => {
    const s = 330, pts = [V(0, 0, -60), V(s, 0, -60), V(s + 60, 0, 0), V(s + 60, 0, s), V(s, 0, s + 60), V(0, 0, s + 60), V(-60, 0, s), V(-60, 0, 0), V(0, 0, -60)];
    const keys = pts.map((q, i) => [i * 0.8, q]);
    const path = mkPath(keys, "cr");
    const yaw = t => headingOf(path, t);
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 6.3, foot: "R", surf: "inside", lat: 6}]);
    return Object.assign(plan, {path, yaw, cam: {yaw: 46, pitch: 36, S: 0.6, t: V(165, 150, 165), anchor: [V(165, 0, 165), 560, 410]}, props: () => cones([[30, 30], [s - 30, 30], [s - 30, s - 30], [30, s - 30]])});
  })())));

drill("b-zigzag", Object.assign({title: "Zigzag cuts", dur: 5.6, look: {skin: 5, hair: 4},
  cues: [[0, "Cut it across with the inside of your foot", "Córtalo cruzado con el interior del pie"], [2.4, "Cut back with the inside of the other foot", "Vuelve a cortar con el interior del otro pie"]]}, run((() => {
    const cz = [[200, 0], [400, 200], [600, 0], [800, 200], [1000, 0], [1200, 200]];
    const keys = [[0, V(0, 0, 60)]]; cz.forEach(([x, z], i) => keys.push([0.4 + i * 0.85, V(x - 20, 0, z + (i % 2 ? -60 : 60))]));
    const path = mkPath(keys, "cr");
    const yaw = t => headingOf(path, t);
    const man = cz.map(([x, z], i) => ({t: 0.4 + i * 0.85 + 0.12, foot: i % 2 ? "L" : "R", surf: "inside", rel: V(64, 0, i % 2 ? 8 : -8)}));
    const plan = dribblePlan(path, yaw, [], man);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.78, sy: 470, dz: 60}), props: () => cones(cz)});
  })())));

drill("b-weak-foot-circuit", Object.assign({title: "Weak-foot dribble circuit", dur: 5.4, look: {skin: 0, hair: 0, style: "short"},
  cues: [[0, "Weave with your weaker foot only", "Zigzaguea solo con tu pie menos hábil"], [3.4, "Sprint through the gate with two big touches", "Sprint por la puerta con dos toques largos"]]}, run((() => {
    const f = x => x < 70 ? 0 : x > 640 ? 0 : Math.sin(Math.PI * (x - 70) / 140) * 84 * smooth((x - 70) / 60) * smooth((640 - x) / 60);
    const keys = [[0, V(-80, 0, 0)]].concat(pathAlong(f, 0, 640, 240, 0.3));
    const tEnd = keys[keys.length - 1][0]; keys.push([tEnd + 1.3, V(1300, 0, 0)]);
    const path = mkPath(keys, "cr");
    const plan = dribblePlan(path, null, [{t0: 0.2, t1: tEnd - 0.1, foot: "L", surf: (n, t) => path.vel(t).z < 0 ? "inside" : "outside", lat: 4}, {t0: tEnd, t1: tEnd + 1.2, foot: "L", surf: "laces", every: 2, lead: 40}]);
    return Object.assign(plan, {path, cam: camFollow(path, {S: 0.8, sy: 470}), props: () => cones([[140, 0], [280, 0], [420, 0], [560, 0], [1040, 80], [1040, -80]])});
  })())));

drill("b-dribble-intervals", Object.assign({title: "Dribble intervals", dur: 5.0, look: {skin: 2, hair: 3, style: "pony"},
  cues: [[0, "Dribble at full speed to the far cone", "Conduce a toda velocidad hasta el cono del fondo"], [3.0, "Stop it dead and jog back", "Páralo en seco y vuelve trotando"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [2.9, V(1500, 0, 0)], [3.25, V(1520, 0, 0)], [3.8, V(1525, 0, 0)], [5.0, V(1300, 0, 0)]], "ease");
    const yaw = t => track([[0, 0], [3.4, 0], [3.9, 180], [5, 180]], t);
    const plan = dribblePlan(path, yaw, [{t0: 0.15, t1: 2.6, foot: "R", surf: "laces", every: 2, lead: 30}, {t0: 3.95, t1: 4.9, foot: "R", surf: "laces"}],
      [{t: 3.0, foot: "R", surf: "sole", rel: V(64, 0, -8), hold: .5, k: {pitch: 12, pre: .2}}, {t: 3.75, wp: true, rel: V(20, 0, 70)}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.8, sy: 490}), props: () => cones([[-40, 80], [1580, 80]])});
  })())));

drill("b-arrowhead", Object.assign({title: "Arrowhead agility with the ball", dur: 5.6, look: {skin: 3, hair: 1},
  cues: [[0, "Dribble at speed to the middle cone", "Conduce rápido hasta el cono del medio"], [1.6, "Cut sharply to the side cone", "Corta fuerte hacia el cono lateral"], [3.2, "Cut again to the top cone", "Vuelve a cortar hacia el cono de arriba"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.5, V(620, 0, 0)], [1.8, V(680, 0, 40)], [2.9, V(720, 0, 330)], [3.2, V(760, 0, 370)], [3.5, V(830, 0, 330)], [5.0, V(1000, 0, 20)], [5.6, V(1020, 0, -40)]], "cr");
    const yaw = t => headingOf(path, t);
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 1.45, foot: "R", surf: "laces", every: 2}, {t0: 1.9, t1: 2.8, foot: "R", surf: "laces"}, {t0: 3.55, t1: 5.4, foot: "R", surf: "laces"}],
      [{t: 1.62, foot: "R", surf: "inside", rel: V(64, 0, -6)}, {t: 3.25, foot: "R", surf: "outside", rel: V(64, 0, -10)}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.68, sy: 470, smooth: 1.4}), props: () => cones([[-30, 60], [700, 0], [720, 400], [1060, 0]])});
  })())));

drill("b-croqueta", Object.assign({title: "La Croqueta", dur: 4.4, look: {skin: 1, hair: 2},
  cues: [[0, "Dribble slowly at the cones", "Conduce despacio hacia los conos"], [1.35, "Inside of the right foot, then the left, past them", "Interior del derecho, luego del izquierdo, y pásalos"], [2.4, "Accelerate away", "Acelera"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.4, V(300, 0, 0)], [1.75, V(340, 0, 30)], [2.3, V(450, 0, 80)], [3.4, V(780, 0, 80)], [4.4, V(1000, 0, 80)]], "cr");
    const yaw = t => track([[0, 0], [1.4, 0], [1.75, 8], [2.3, 0], [4.4, 0]], t);
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 1.2, foot: "R", surf: "laces"}, {t0: 2.4, t1: 4.2, foot: "R", surf: "laces", every: 2}],
      [{t: 1.45, foot: "R", surf: "inside", rel: V(62, 0, -14)}, {t: 1.7, foot: "L", surf: "inside", rel: V(60, 0, 26)}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.86, sy: 500}), props: () => cones([[470, -10], [470, 60]])});
  })())));

drill("b-roll-stepover", Object.assign({title: "Roll and step-over", dur: 4.8, look: {skin: 4, hair: 0, style: "short"},
  cues: [[0, "Roll it across your body with your right sole", "Ruédalo por delante del cuerpo con la suela derecha"], [1.1, "Step over it with your left foot", "Pasa el pie izquierdo por encima"], [1.7, "Push it away with the outside of your right foot", "Sácalo con el exterior del pie derecho"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [0.4, V(0, 0, 0)], [1.5, V(10, 0, 30)], [1.9, V(30, 0, 20)], [3.4, V(420, 0, -180)], [4.8, V(760, 0, -280)]], "ease");
    const yaw = t => track([[0, 0], [1.8, 0], [2.3, -30], [4.8, -30]], t);
    const plan = dribblePlan(path, yaw, [{t0: 2.3, t1: 4.6, foot: "R", surf: "outside"}],
      [{t: 0.4, foot: "R", surf: "sole", rel: V(66, 0, -16), hold: .6, holdRel: V(56, 0, 34), k: {pitch: 8}}, {t: 1.82, foot: "R", surf: "outside", rel: V(52, 0, 6)}],
      [{t: 1.3, foot: "L", tag: false, swing: [[-.3, "base"], [-.12, FP(34, 40, 4, 10, 6)], [0, FP(70, 42, 50, -20, 0)], [.18, FP(46, ANK, 80, -10, 0)], [.5, FP(46, ANK, 70, 0, 0)], [.8, "base"]]}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.86, sy: 500}), props: () => cones([[-40, 120], [780, -220]]),
      body: t => { const w = clamp(1 - Math.abs(t - 1.35) / .35, 0, 1); return {side: 10 * w, drop: 8 * w}; }});
  })())));

drill("b-around-cone", Object.assign({title: "Inside and outside around a cone", dur: 5.2, look: {skin: 0, hair: 3, style: "pony"},
  cues: [[0, "Go round the cone with the inside of your left foot", "Rodea el cono con el interior del pie izquierdo"], [2.6, "Keep the ball within a step of the cone", "El balón a menos de un paso del cono"]]}, run((() => {
    const R0 = 120, n = 40, keys = [];
    for(let i = 0; i <= n; i++){ const a = -i / n * 2 * Math.PI * 1.25; keys.push([i / n * 5.2, V(Math.cos(a) * R0, 0, Math.sin(a) * R0)]); }
    const path = mkPath(keys, "cr");
    const yaw = t => headingOf(path, t);
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 5.1, foot: "L", surf: "inside", lat: -28}]);
    return Object.assign(plan, {path, yaw, cam: {yaw: 46, pitch: 22, S: 0.85, t: V(0, 150, 0), anchor: [V(0, 0, 0), 620, 450]}, props: () => cones([[0, 0]])});
  })())));

drill("b-box-escape", Object.assign({title: "Box escape", dur: 5.0, look: {skin: 2, hair: 0},
  cues: [[0, "Keep the ball moving in the box: sole rolls", "Mueve el balón dentro del cuadro: rueda con la suela"], [2.3, "Drive out of a side at full speed", "Sal por un lado a toda velocidad"], [3.9, "Stop it dead with your sole", "Para el balón en seco con la suela"]]}, run((() => {
    const path = mkPath([[0, V(-20, 0, 0)], [2.3, V(-20, 0, 0)], [3.7, V(470, 0, -40)], [4.2, V(490, 0, -40)], [5.0, V(490, 0, -40)]], "ease");
    const yaw = t => track([[0, 0], [2.3, 0], [2.6, -5], [5, -5]], t);
    const steps = [];
    for(let i = 0; i < 2; i++){ const t = 0.15 + i * 1.05; steps.push({t, foot: "R", surf: "sole", rel: V(54, 0, -18), hold: .45, holdRel: V(54, 0, 18), k: {pitch: 10, lift: 12}}, {t: t + .55, foot: "L", surf: "sole", rel: V(54, 0, 18), hold: .45, holdRel: V(54, 0, -18), k: {pitch: 10, lift: 12}}); }
    steps.push({t: 2.35, foot: "R", surf: "outside", rel: V(54, 0, -18)});
    steps.push({t: 3.95, foot: "R", surf: "sole", rel: V(64, 0, -8), hold: .5, k: {pitch: 12}});
    const plan = dribblePlan(path, yaw, [{t0: 2.6, t1: 3.6, foot: "R", surf: "laces", every: 2, lead: 30}], steps);
    return Object.assign(plan, {path, yaw, gait: {width: 22}, cam: camFollow(path, {S: 0.86, sy: 500, smooth: 1.2}), props: () => cones([[-90, -90], [90, -90], [90, 90], [-90, 90]])});
  })())));

drill("b-shield-spin", Object.assign({title: "Shield and spin", dur: 5.0, look: {skin: 3, hair: 1, style: "bun"},
  cues: [[0, "Back to the defender, sole on the ball, arms wide", "De espaldas al defensa, suela sobre el balón, brazos abiertos"], [0.6, "Roll it a little left, then right", "Muévelo un poco a la izquierda y a la derecha"], [2.5, "Spin away with the outside of your foot", "Gira y sal con el exterior del pie"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [2.4, V(0, 0, 0)], [2.9, V(30, 0, -60)], [4.4, V(60, 0, -520)], [5, V(60, 0, -640)]], "ease");
    const yaw = t => track([[0, 0], [2.45, 0], [2.85, -90], [5, -90]], t);
    const steps = [{t: 0.4, foot: "R", surf: "sole", rel: V(54, 0, -6), hold: .7, holdRel: V(54, 0, 22), k: {pitch: 8}}, {t: 1.15, foot: "R", surf: "sole", rel: V(54, 0, 22), hold: .7, holdRel: V(54, 0, -14), k: {pitch: 8, pre: 0.01}},
      {t: 2.55, foot: "R", surf: "outside", rel: V(54, 0, -14), k: {yaw: -60}}];
    const plan = dribblePlan(path, yaw, [{t0: 2.95, t1: 4.9, foot: "R", surf: "laces"}], steps);
    return Object.assign(plan, {path, yaw, cam: {yaw: 46, pitch: 16, S: 0.85, t: V(0, 150, -250), anchor: [V(0, 0, -250), 640, 520]}, props: () => cones([[-110, 0], [40, -560], [40, 560]]),
      body: t => t < 2.4 ? {lean: -4, drop: 14, tilt: 14} : {}, arms: (t, c) => t < 2.4 ? {nearArm: {arm: [-10, 20], out: 60}, farArm: {arm: [10, 20], out: 60}} : null});
  })())));

drill("b-shadow-defender", Object.assign({title: "Shadow defender", dur: 5.2, look: {skin: 5, hair: 0, style: "short"},
  cues: [[0, "Dribble at the defender at match speed", "Conduce hacia el defensa a ritmo de partido"], [1.6, "A yard before: scissors", "A un metro: tijera"], [2.4, "Explode past into space", "Sal explosivo hacia el espacio"]]}, run((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.6, V(500, 0, 0)], [2.0, V(560, 0, 10)], [2.5, V(650, 0, -70)], [4.0, V(1200, 0, -90)], [5.2, V(1500, 0, -90)]], "cr");
    const yaw = t => headingOf(path, t);
    const plan = dribblePlan(path, yaw, [{t0: 0.1, t1: 1.5, foot: "R", surf: "laces", every: 2}, {t0: 2.6, t1: 4.0, foot: "R", surf: "laces", every: 2, lead: 30}],
      [{t: 2.2, foot: "R", surf: "outside", rel: V(64, 0, -12)}],
      [{t: 1.85, foot: "R", tag: false, swing: [[-.3, "base"], [-.12, FP(40, 38, 10, -10, 6)], [0, FP(78, 40, -6, 40, 0)], [.18, FP(56, ANK, -46, 30, 0)], [.36, "base"]]}]);
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.8, sy: 500}), props: () => cones([[680, 0], [-40, 80], [-40, -80], [1300, 0], [1300, -200]]),
      body: t => { const w = clamp(1 - Math.abs(t - 1.9) / .3, 0, 1); return {side: -14 * w, drop: 10 * w}; }});
  })())));

drill("b-curved-runs", Object.assign({title: "Curved runs", dur: 5.2, look: {skin: 1, hair: 3, style: "pony"},
  cues: [[0, "Sprint round the arc, leaning into the curve", "Sprint por el arco, inclinándote hacia la curva"], [3.0, "Collect the ball at full speed and dribble", "Recoge el balón a toda velocidad y conduce"]]}, run((() => {
    const arc = Array.from({length: 5}, (_, i) => { const a = Math.PI * (1 - i / 4); return [500 + Math.cos(a) * 420, -Math.sin(a) * 420 + 0]; });
    const keys = []; for(let i = 0; i <= 20; i++){ const a = Math.PI * (1 - i / 20); keys.push([i / 20 * 2.6, V(500 + Math.cos(a) * 500, 0, -Math.sin(a) * 500)]); }
    keys.push([3.2, V(1000, 0, 280)], [5.2, V(1000, 0, 900)]);
    const path = mkPath(keys, "cr");
    const yaw = t => headingOf(path, t);
    const plan = dribblePlan(path, yaw, [{t0: 3.35, t1: 5.1, foot: "R", surf: "laces", every: 2, lead: 30}], [{t: 3.3, wp: true, B: SP(V(1000, BALL_R, 420))}]);
    plan.ball[0] = {t0: 0, t1: 3.3, kind: "at", to: SP(V(1000, BALL_R, 420))};
    return Object.assign(plan, {path, yaw, cam: camFollow(path, {S: 0.62, sy: 470, smooth: 1.6}), props: () => cones(arc),
      body: (t, c) => t < 2.7 ? {side: 14} : {}});
  })())));

SPREAD = 1;
