/* goalkeeping */
const KLOOK = (o) => Object.assign({kit: "keeper"}, o);
const SET = {drop: 34, lean: 14, tilt: 4};
const setHands = {nearArm: {hand: V(56, HIP_H - 34 + 40, -36)}, farArm: {hand: V(56, HIP_H - 34 + 40, 36)}};
const keeperRest = {R: V(4, ANK, -26), L: V(4, ANK, 26)};
const CAMK = {yaw: 42, pitch: 14, S: 0.95, t: V(150, 160, 0), anchor: [V(0, 0, 0), 360, 540]};
/* hands around the ball at a point in the player's frame; the ball is held there */
const holdAt = p => ({nearArm: {hand: vadd(p, V(-8, 0, -28)), front: true}, farArm: {hand: vadd(p, V(-8, 0, 28)), front: true}});

drill("g-w-catch", Object.assign({title: "W-catch, basket and scoop", dur: 6.0, look: KLOOK({skin: 0, hair: 0, style: "short"}),
  cues: [[0, "Throw it at the wall at head height", "Lánzalo a la pared a la altura de la cabeza"], [0.9, "W-catch: thumbs behind the ball", "Atrapa en W: pulgares detrás del balón"], [3.0, "Chest height: basket, pull it into your chest", "A la altura del pecho: cesta, llévalo al pecho"]]}, run((() => {
    const NX = 330, hW = V(64, 360, 0), hB = V(44, 230, 0), N1 = V(NX - 30, 300, 0), N2 = V(NX - 30, 210, 0);
    const held = t => t < 2.8 ? (t < 1.6 ? hW : track([[1.6, hW], [2.2, hB], [2.8, hB]], t)) : (t < 4.4 ? hB : track([[4.4, hB], [5.0, hB]], t));
    const ball = [{t0: 0, t1: .35, kind: "held"}, {t0: .35, t1: .65, kind: "fly", from: hB, to: N1, h: 20, net: true}, {t0: .65, t1: 1.05, kind: "fly", from: N1, to: hW, h: 10}, {t0: 1.05, t1: 2.8, kind: "held"},
      {t0: 2.8, t1: 3.1, kind: "fly", from: hB, to: N2, h: 20, net: true}, {t0: 3.1, t1: 3.5, kind: "fly", from: N2, to: vadd(hB, V(30, 0, 0)), h: 10}, {t0: 3.5, t1: 99, kind: "held"}];
    const contacts = [{t: 1.05, foot: "R", surf: "hands", label: "hands", noFoot: true}, {t: 3.5, foot: "R", surf: "chest", label: "chest", noFoot: true}];
    return {ball, contacts, card: false, rest: keeperRest, net: {at: V(NX, 0, 0), yaw: 180, h: 340, w: 140}, cam: CAMK,
      held: t => t > 3.2 && t < 3.6 ? vlerp(vadd(hB, V(30, 0, 0)), hB, smooth((t - 3.5) / .1)) : held(t),
      body: t => Object.assign({}, SET, {drop: t < 2.8 ? 18 : 30, tilt: t < 1.6 ? -18 : 8}),
      arms: t => (t > .5 && t < 1.05) ? holdAt(hW) : (t > 3.1 && t < 3.5) ? {nearArm: {hand: V(70, 190, -24)}, farArm: {hand: V(70, 190, 24)}} : null};
  })())));

drill("g-shuffle", Object.assign({title: "Shuffle and set", dur: 5.4, look: KLOOK({skin: 3, hair: 2, style: "bun"}),
  cues: [[0, "Shuffle cone to cone, feet never crossing", "Desplázate de cono a cono sin cruzar los pies"], [1.6, "Stop in your set position in the middle", "Párate en posición de espera en el centro"], [2.4, "Throw at the wall and catch the rebound", "Lanza a la pared y atrapa el rebote"]]}, run((() => {
    const NX = 360, path = mkPath([[0, V(0, 0, -240)], [0.8, V(0, 0, 240)], [1.6, V(0, 0, 0)], [5.4, V(0, 0, 0)]], "ease");
    const hC = V(48, 230, 0), N = V(NX - 30, 240, 0);
    const ball = [{t0: 0, t1: 2.4, kind: "held"}, {t0: 2.4, t1: 2.7, kind: "fly", from: hC, to: N, h: 20, net: true}, {t0: 2.7, t1: 3.05, kind: "fly", from: N, to: hC, h: 8}, {t0: 3.05, t1: 99, kind: "held"}];
    return {ball, path, yaw: () => 0, gait: {width: 30, lift: 14}, contacts: [{t: 3.05, foot: "R", surf: "hands", label: "hands", noFoot: true}], card: false,
      held: () => hC, net: {at: V(NX, 0, 0), yaw: 180, h: 300}, cam: CAMK, props: () => cones([[40, -290], [40, 290]]),
      body: t => Object.assign({}, SET, {drop: 30}), arms: t => t > 2.4 && t < 3.05 ? {nearArm: {hand: V(70, 250, -30)}, farArm: {hand: V(70, 250, 30)}} : null};
  })())));

/* a dive to one side: sd -1 right, +1 left; d0 start, d1 land */
function diveBody(t, d0, d1, sd, low = 1){
  const u = smooth((t - d0) / (d1 - d0)), up = t > d1 + .9 ? smooth((t - d1 - .9) / .6) : 0, w = u * (1 - up);
  return {roll: sd * 80 * w, hipW: V(10, lerp(HIP_H - 34, 40, w), sd * lerp(0, 160 * low, w)), drop: lerp(34, 0, w), lean: lerp(14, 0, w)};
}

drill("g-collapse", Object.assign({title: "Collapse saves off the wall", dur: 5.0, look: KLOOK({skin: 1, hair: 0}),
  cues: [[0, "Throw it so it rebounds low to one side", "Lánzalo para que rebote bajo hacia un lado"], [0.9, "Drop sideways onto your hip and shoulder", "Cae de lado sobre la cadera y el hombro"], [1.5, "Hands lead and pin it to the ground", "Las manos primero: sujeta el balón contra el suelo"]]}, run((() => {
    const NX = 360, hC = V(48, 230, 0), N = V(NX - 26, 80, -40), G = V(40, BALL_R, -190), d0 = 0.95, d1 = 1.35;
    const ball = [{t0: 0, t1: .4, kind: "held"}, {t0: .4, t1: .7, kind: "fly", from: hC, to: N, h: 10, net: true}, {t0: .7, t1: d1, kind: "fly", from: N, to: G, h: 10}, {t0: d1, t1: 3.0, kind: "at", to: G}, {t0: 3.0, t1: 99, kind: "held"}];
    return {ball, contacts: [{t: d1, foot: "R", surf: "hands", label: "hands", noFoot: true}], card: false, rest: keeperRest, held: () => hC,
      net: {at: V(NX, 0, 0), yaw: 180}, cam: CAMK, root: () => V(0, 0, 0),
      body: t => t > d0 - .1 ? Object.assign(diveBody(t, d0, d1, -1, .7), {near: {a: V(0, ANK, -26), yaw: 0, pitch: 0}, far: {a: V(-10, ANK, 26), yaw: 0, pitch: 0}}) : Object.assign({}, SET),
      arms: t => t > d0 && t < 2.9 ? {nearArm: {hand: V(48, HIP_H + 40, -60), front: true}, farArm: {hand: V(60, HIP_H + 90, -30), front: true}} : t < .4 || t > 3 ? null : setHands};
  })())));

drill("g-reaction", Object.assign({title: "Reaction saves off the wall", dur: 5.4, look: KLOOK({skin: 4, hair: 1, style: "pony"}),
  cues: [[0, "Throw the ball hard at the wall", "Lanza el balón fuerte contra la pared"], [0.7, "React to the rebound: feet first, then hands", "Reacciona al rebote: primero los pies, luego las manos"], [2.6, "Change the angle and height every throw", "Cambia el ángulo y la altura en cada lanzamiento"]]}, run((() => {
    const NX = 260, hC = V(48, 230, 0), N1 = V(NX - 26, 200, 30), C1 = V(60, 300, -70), N2 = V(NX - 26, 120, -20), C2 = V(60, 150, 70);
    const ball = [{t0: 0, t1: .35, kind: "held"}, {t0: .35, t1: .55, kind: "fly", from: hC, to: N1, h: 6, net: true}, {t0: .55, t1: .85, kind: "fly", from: N1, to: C1, h: 6}, {t0: .85, t1: 2.7, kind: "held"},
      {t0: 2.7, t1: 2.9, kind: "fly", from: hC, to: N2, h: 6, net: true}, {t0: 2.9, t1: 3.2, kind: "fly", from: N2, to: C2, h: 6}, {t0: 3.2, t1: 99, kind: "held"}];
    const held = t => t < .3 || (t > 2 && t < 2.7) ? hC : t < 2 ? vlerp(C1, hC, smooth((t - 1.4) / .5)) : vlerp(C2, hC, smooth((t - 4.1) / .5));
    return {ball, contacts: [{t: .85, foot: "R", surf: "hands", label: "hands", noFoot: true}, {t: 3.2, foot: "R", surf: "hands", label: "hands", noFoot: true}], card: false, rest: keeperRest, held,
      net: {at: V(NX, 0, 0), yaw: 180, h: 300}, cam: CAMK, root: t => V(0, 0, track([[0, 0], [.55, 0], [.85, -30], [1.6, -30], [2.0, 0], [2.9, 0], [3.2, 30], [4, 30], [4.5, 0]], t)),
      body: t => Object.assign({}, SET, {side: track([[0, 0], [.6, 0], [.85, -12], [1.4, 0], [2.95, 0], [3.2, 10], [3.8, 0]], t)}),
      arms: t => (t > .55 && t < .85) ? holdAt(vlerp(hC, C1, smooth((t - .55) / .3))) : (t > 2.9 && t < 3.2) ? holdAt(vlerp(hC, C2, smooth((t - 2.9) / .3))) : null};
  })())));

drill("g-low-dive", Object.assign({title: "Low diving saves off the wall", dur: 5.2, look: KLOOK({skin: 2, hair: 3, style: "pony"}),
  cues: [[0, "Throw it so it rebounds low and wide", "Lánzalo para que rebote bajo y abierto"], [0.8, "Step toward the ball with the near foot", "Da un paso hacia el balón con el pie cercano"], [1.2, "Dive low, hands first, and catch it", "Lánzate bajo, manos primero, y atrápalo"]]}, run((() => {
    const NX = 420, hC = V(48, 230, 0), N = V(NX - 26, 60, -80), G = V(70, 40, -300), d0 = 1.0, d1 = 1.4;
    const ball = [{t0: 0, t1: .4, kind: "held"}, {t0: .4, t1: .7, kind: "fly", from: hC, to: N, h: 10, net: true}, {t0: .7, t1: d1, kind: "fly", from: N, to: G, h: 20}, {t0: d1, t1: 99, kind: "fn", f: t => t < 2.9 ? G : vadd(G, V(0, 200 * smooth((t - 2.9) / .6), 300 * smooth((t - 2.9) / .6)))}];
    return {ball, contacts: [{t: d1, foot: "R", surf: "hands", label: "hands", noFoot: true}], card: false, rest: keeperRest, net: {at: V(NX, 0, 0), yaw: 180}, cam: Object.assign({}, CAMK, {anchor: [V(0, 0, -100), 420, 540]}),
      held: () => hC,
      body: t => t > d0 - .3 ? Object.assign(diveBody(t, d0, d1, -1, 1.3), {near: {a: track([[d0 - .3, V(4, ANK, -26)], [d0, V(10, ANK, -70)]], t), yaw: -20, pitch: 0}, far: {a: V(-30, ANK + 20, 20), yaw: 0, pitch: 0}}) : Object.assign({}, SET),
      arms: t => t > d0 && t < 2.9 ? {nearArm: {hand: V(56, HIP_H + 150, -30), front: true}, farArm: {hand: V(80, HIP_H + 150, 20), front: true}} : null};
  })())));

drill("g-angles", Object.assign({title: "Narrow the angle", dur: 6.0, look: KLOOK({skin: 5, hair: 0, style: "short"}),
  cues: [[0, "Ball at the left cone: step onto the line to the goal centre", "Balón en el cono izquierdo: colócate en la línea al centro"], [2.0, "Centre cone: a step or two off your line", "Cono central: uno o dos pasos fuera de la línea"], [4.0, "Right cone: set and hold", "Cono derecho: colócate y aguanta"]]}, run((() => {
    const balls = [V(800, BALL_R, 400), V(800, BALL_R, 0), V(800, BALL_R, -400)];
    const spot = b => { const d = vnorm(vsub(b, V(0, 0, 0))); return V(d.x * 110, 0, d.z * 110); };
    const path = mkPath([[0, spot(balls[0])], [1.2, spot(balls[0])], [2.0, spot(balls[1])], [3.2, spot(balls[1])], [4.0, spot(balls[2])], [6.0, spot(balls[2])]], "ease");
    const which = t => t < 1.6 ? 0 : t < 3.6 ? 1 : 2;
    return {ball: [{t0: 0, t1: 99, kind: "fn", f: t => balls[which(t)]}], path, yaw: t => yawOf(vsub(balls[which(t)], path.at(t))), gait: {width: 30}, card: false,
      cam: {yaw: 44, pitch: 26, S: 0.62, t: V(300, 150, 0), anchor: [V(250, 0, 0), 560, 430]}, props: () => cones([[-20, -280], [-20, 280], [800, 400], [800, 0], [800, -400]].map(([x, z]) => [x, z + (x > 0 ? 40 : 0)])),
      body: (t, c) => Object.assign({}, SET), arms: () => setHands};
  })())));

drill("g-goal-kicks", Object.assign({title: "Goal kicks and drop kicks", dur: 4.6, look: KLOOK({skin: 0, hair: 2, style: "bun"}),
  cues: [[0, "Drop kick: drop the ball", "Saque de bote: suelta el balón"], [0.8, "Strike it just as it lands", "Golpéalo justo cuando toca el suelo"], [1.6, "Aim for the far box", "Apunta a la zona lejana"]]}, run((() => {
    const hC = V(60, 200, -10), Gp = V(88, BALL_R + 4, -12), tk = 1.0;
    const path = mkPath([[0, V(-90, 0, 10)], [tk - .05, V(20, 0, 10)], [4.6, V(40, 0, 10)]], "ease");
    const ball = [{t0: 0, t1: .65, kind: "held"}, {t0: .65, t1: tk, kind: "roll", from: vadd(hC, V(20, 0, 0)), to: Gp, ease: easeIn}, {t0: tk, t1: tk + 2.0, kind: "fly", from: Gp, to: V(3000, BALL_R, -900), h: 700}];
    return {ball, path, yaw: () => -14, held: t => vadd(hC, V(0, 0, 0)), contacts: kickK(tk, "R", "laces", V(1, .3, -.3), {k: {pitch: 30, at: V(-.7, -.7, 0)}}),
      cam: t => ({yaw: 44, pitch: 14, S: lerp(0.95, 0.75, smooth((t - tk) / 1)), t: V(100, 200, 0), anchor: [V(0, 0, 0), 460, 560]}), props: () => cones([[1800, -500], [2000, -500], [2600, -800], [2800, -800]]),
      body: t => KICK_BODY(t, tk), arms: t => t > .65 ? {nearArm: {arm: [-40, 20], out: 40}, farArm: {arm: [60, 20], out: 40}} : null};
  })())));

drill("g-high-ball", Object.assign({title: "High-ball claim", dur: 4.8, look: KLOOK({skin: 3, hair: 0}),
  cues: [[0, "Throw it high and slightly in front", "Lánzalo alto y un poco por delante"], [0.8, "Call \"Keeper!\", take a step, jump off one leg", "Grita \"¡Portero!\", da un paso y salta con una pierna"], [1.5, "Catch it in front of your head in a W, bring it down", "Atrápalo en W delante de la cabeza y bájalo"]]}, run((() => {
    const hC = V(50, 230, 0), tj = 1.25, top = V(110, 470, 0);
    const path = mkPath([[0, V(0, 0, 0)], [0.8, V(0, 0, 0)], [tj, V(80, 0, 0)], [2.0, V(110, 0, 0)], [4.8, V(110, 0, 0)]], "ease");
    const ball = [{t0: 0, t1: .3, kind: "held"}, {t0: .3, t1: tj + .25, kind: "fly", from: hC, to: vadd(top, V(80, 0, 0)), h: 400}, {t0: tj + .25, t1: 99, kind: "held"}];
    const air = t => { const u = (t - tj) / .55; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * 110 : 0; };
    const holdP = t => t < tj + .5 ? V(66, 420, 0) : vlerp(V(66, 420, 0), V(40, 250, 0), smooth((t - tj - .5) / .4));
    return {ball, path, yaw: () => 0, held: t => t < 1 ? hC : holdP(t), card: false, contacts: [{t: tj + .25, foot: "R", surf: "hands", label: "hands", noFoot: true}],
      cam: CAMK, body: t => ({lift: air(t), drop: 10, lean: 2, tilt: -26 * clamp((t - .4) / .4, 0, 1) * (t < tj + .6 ? 1 : 0),
        near: air(t) > 5 ? {a: V(70, 150, -16), yaw: 0, pitch: 40} : undefined, far: air(t) > 5 ? {a: V(-10, ANK + 10, 16), yaw: 0, pitch: 20} : undefined}),
      arms: t => t > .35 && t < tj + .25 ? {nearArm: {hand: V(70, 430, -30)}, farArm: {hand: V(70, 430, 30)}} : null};
  })())));

drill("g-handling-warmup", Object.assign({title: "Keeper ball-handling warm-up", dur: 5.0, look: KLOOK({skin: 1, hair: 5, style: "pony"}),
  cues: [[0, "Pass the ball around your waist", "Pasa el balón alrededor de la cintura"], [2.5, "Toss it up and catch it at the highest point", "Lánzalo arriba y atrápalo en el punto más alto"]]}, run((() => {
    const around = t => { const a = (t - 0.2) / 1.0 * 2 * Math.PI; return V(Math.cos(a) * 52, 190, Math.sin(a) * 52); };
    const hC = V(54, 250, 0), top = V(60, 420, 0);
    const ball = [{t0: 0, t1: 2.4, kind: "held"}, {t0: 2.4, t1: 3.0, kind: "fly", from: hC, to: top, h: 140}, {t0: 3.0, t1: 99, kind: "held"}];
    const held = t => t < 2.2 ? around(t) : t < 2.4 ? vlerp(around(2.2), hC, smooth((t - 2.2) / .2)) : vlerp(top, hC, smooth((t - 3.3) / .5));
    return {ball, held, card: false, rest: keeperRest, contacts: [{t: 3.0, foot: "R", surf: "hands", label: "hands", noFoot: true}], cam: Object.assign({}, CAMK, {S: 1.1, anchor: [V(0, 0, 0), 600, 580]}),
      body: t => ({drop: 14, lean: 6, tilt: t > 2.4 && t < 3.2 ? -26 : 12}),
      arms: t => { if(t < 2.2){ const b = around(t); const side = b.z < 0 ? -1 : 1, behind = b.x < 0;
          return behind ? (side < 0 ? {nearArm: {hand: vadd(b, V(0, 0, -6))}, farArm: {hand: V(-10, 196, 50)}} : {farArm: {hand: vadd(b, V(0, 0, 6))}, nearArm: {hand: V(-10, 196, -50)}}) : holdAt(b); }
        if(t >= 2.4 && t < 3.0) return {nearArm: {hand: V(66, 400, -30)}, farArm: {hand: V(66, 400, 30)}}; return null; }};
  })())));

drill("g-getup", Object.assign({title: "Down, up and set", dur: 5.0, look: KLOOK({skin: 4, hair: 0, style: "short"}),
  cues: [[0, "Lie on your side as if you've just made a save", "Túmbate de lado como tras una parada"], [0.6, "Get up as fast as you can into your set position", "Levántate lo más rápido posible en posición de espera"], [1.8, "Throw at the wall and catch the rebound", "Lanza a la pared y atrapa el rebote"]]}, run((() => {
    const NX = 360, hC = V(48, 230, 0), N = V(NX - 30, 240, 0);
    const ball = [{t0: 0, t1: 2.0, kind: "held"}, {t0: 2.0, t1: 2.3, kind: "fly", from: hC, to: N, h: 20, net: true}, {t0: 2.3, t1: 2.65, kind: "fly", from: N, to: hC, h: 8}, {t0: 2.65, t1: 99, kind: "held"}];
    return {ball, card: false, rest: keeperRest, held: t => t < 1.2 ? V(60, HIP_H + 40, -40) : hC, contacts: [{t: 2.65, foot: "R", surf: "hands", label: "hands", noFoot: true}], net: {at: V(NX, 0, 0), yaw: 180, h: 300}, cam: CAMK,
      body: t => { const u = smooth((t - .6) / .7); if(u >= 1) return Object.assign({}, SET);
        return {roll: lerp(-82, 0, u), hipW: V(10, lerp(38, HIP_H - 34, u), lerp(-140, 0, u)), drop: lerp(0, 34, u), lean: lerp(0, 14, u), near: {a: V(10, ANK, -24), yaw: 0, pitch: 0}, far: {a: V(-10, ANK + 20 * (1 - u), 24), yaw: 0, pitch: 0}}; },
      arms: t => t > 2.0 && t < 2.65 ? {nearArm: {hand: V(70, 250, -30)}, farArm: {hand: V(70, 250, 30)}} : null};
  })())));

drill("g-throws", Object.assign({title: "Keeper throws: roll, sidearm and overarm", dur: 5.4, look: KLOOK({skin: 2, hair: 1, style: "bun"}),
  cues: [[0, "Roll it along the ground, bending low like bowling", "Rueda el balón por el suelo, bajo, como en los bolos"], [2.6, "Overarm throw with your arm straight", "Lanzamiento por encima del hombro, brazo estirado"], [3.4, "Step toward the target with your opposite foot", "Da un paso hacia el objetivo con el pie contrario"]]}, run((() => {
    const t1 = 1.0, t2 = 3.5;
    const rollHand = t => track([[0.2, V(40, 200, -30)], [0.7, V(-80, 160, -40)], [t1, V(90, 40, -30)]], t);
    const overHand = t => track([[2.5, V(40, 220, -30)], [3.0, V(-90, 330, -40)], [t2, V(70, 420, -30)]], t);
    const ball = [{t0: 0, t1: t1, kind: "held"}, {t0: t1, t1: t1 + 1.3, kind: "roll", from: V(100, BALL_R, -30), to: V(1100, BALL_R, -60), ease: easeOut}, {t0: t1 + 1.3, t1: 2.4, kind: "at", to: V(1100, BALL_R, -60)},
      {t0: 2.4, t1: t2, kind: "held"}, {t0: t2, t1: t2 + 1.4, kind: "fly", from: V(80, 440, -30), to: V(2000, BALL_R, -100), h: 260}];
    return {ball, card: false, held: t => t < 2 ? rollHand(t) : overHand(t), heldWidth: 0, root: () => V(0, 0, 0), yaw: () => 0, cam: {yaw: 44, pitch: 16, S: 0.8, t: V(300, 160, 0), anchor: [V(0, 0, 0), 380, 540]},
      props: () => cones([[700, -150], [700, 50], [1300, -180], [1300, 20]]),
      body: t => t < 2 ? {drop: track([[0, 10], [t1, 70], [1.6, 10]], t), lean: track([[0, 6], [t1, 40], [1.6, 6]], t), near: {a: V(-60, ANK + 10, -18), yaw: -20, pitch: 30}, far: {a: track([[0, V(0, ANK, 18)], [t1 - .2, V(110, ANK, 22)]], t), yaw: 0, pitch: 0}}
        : {lean: track([[2.4, 4], [3.0, -14], [t2, 16], [4.2, 4]], t), twist: track([[2.4, 0], [3.0, -30], [t2, 20], [4.2, 0]], t), near: {a: V(-50, ANK, -18), yaw: -20, pitch: 0}, far: {a: track([[2.4, V(0, ANK, 18)], [t2 - .2, V(100, ANK, 22)]], t), yaw: 0, pitch: 0}},
      arms: t => { if(t < t1) return {nearArm: {hand: rollHand(t)}, farArm: {arm: [40, 30], out: 30}}; if(t >= 2.4 && t < t2) return {nearArm: {hand: overHand(t)}, farArm: {arm: [70, 20], out: 20}};
        if(t >= t2 && t < t2 + .6) return {nearArm: {hand: V(110, 240, -20)}}; return null; }};
  })())));

drill("g-smother", Object.assign({title: "Smother the 1v1", dur: 5.0, look: KLOOK({skin: 5, hair: 3, style: "pony"}),
  cues: [[0, "Start set on your line", "Empieza en posición de espera en la línea"], [0.5, "Sprint at the ball, set as you get near", "Sal rápido hacia el balón y frena al llegar"], [1.6, "Down on your side, a long barrier, hands on the ball", "De lado en el suelo, como una barrera, manos al balón"]]}, run((() => {
    const B = V(600, BALL_R, 0), d0 = 1.55, d1 = 1.9;
    const path = mkPath([[0, V(0, 0, 0)], [0.4, V(0, 0, 0)], [1.4, V(440, 0, 0)], [d0, V(470, 0, 0)], [5, V(470, 0, 0)]], "ease");
    const ball = [{t0: 0, t1: d1, kind: "at", to: B}, {t0: d1, t1: 99, kind: "fn", f: t => t < 3.4 ? B : B}];
    return {ball, path, yaw: () => 0, card: false, contacts: [{t: d1, foot: "R", surf: "hands", label: "hands", noFoot: true}], cam: camFollow(path, {S: 0.8, sy: 540, smooth: 1.2, dx: 60}), props: () => cones([[-30, 60]]),
      body: (t, c) => t > d0 - .1 ? {yaw: -90, roll: -80 * smooth((t - d0) / (d1 - d0)), hipW: V(c.root.x + 20, lerp(HIP_H - 30, 42, smooth((t - d0) / (d1 - d0))), lerp(0, 60, smooth((t - d0) / (d1 - d0)))), drop: 0, lean: 10,
        near: {a: V(0, ANK, -14), yaw: 0, pitch: 0}, far: {a: V(-20, ANK + 10, 14), yaw: 0, pitch: 0}} : t > 1.2 ? Object.assign({}, SET) : {},
      arms: t => t > d0 ? {nearArm: {hand: V(30, HIP_H + 130, -40), front: true}, farArm: {hand: V(50, HIP_H + 150, 0), front: true}} : null};
  })())));
