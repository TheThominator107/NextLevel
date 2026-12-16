/* juggling, cushioning and throwing */
const JR = V(56, 46, -12), JL = V(56, 46, 12);
const kneeUp = side => ({a: V(26, 104, side * 14), yaw: 0, pitch: 46});
/* a juggling run: seq of "R" | "L" | "RT" | "LT" | "H" every `per` seconds, starting at t0 */
function juggle(seq, per, t0, h, o = {}){
  const pts = [], contacts = [], ball = [];
  const body = o.headPose || {lean: -4, drop: 8, tilt: -26};
  seq.forEach((s, i) => {
    const t = t0 + i * per, side = s[0] === "R" ? -1 : 1;
    let p, k;
    if(s === "H"){ p = headPt(body).top; k = {t, foot: "R", surf: "forehead", label: "forehead", noFoot: true}; }
    else if(s.length === 2){ const kp = kneeUp(side); p = thighPt(side, kp.a, 8); k = {t, foot: s[0], surf: "thigh", label: "thigh", pose: () => kp, pre: .2, post: .2}; }
    else { p = s === "R" ? JR : JL; k = {t, foot: s, surf: "laces", at: V(-.15, -1, 0), pitch: -8, pre: .18, post: .18, lift: 6}; }
    pts.push([t, p]); contacts.push(k);
  });
  pts.forEach(([t, p], i) => { const nx = pts[i + 1]; if(nx) ball.push({t0: t, t1: nx[0], kind: "fly", from: p, to: nx[1], h: (o.hs && o.hs[i]) || h}); });
  return {ball, contacts, pts};
}
const headLook = (seq, per, t0) => t => { const i = Math.round((t - t0) / per); return seq[i] === "H" && Math.abs(t - t0 - i * per) < .3 ? {lean: -4, drop: 8, tilt: -26} : {lean: 4, drop: 8, tilt: -10}; };

drill("b-juggle", Object.assign({title: "Juggling ladder", dur: 4.8, look: {skin: 1, hair: 0},
  cues: [[0, "Feet only: laces under the ball", "Solo pies: empeine debajo del balón"], [2.2, "Alternate feet, keep it about knee to waist high", "Alterna los pies, entre la rodilla y la cintura"]]}, run((() => {
    const seq = ["R", "R", "L", "R", "L", "R", "L", "R", "L", "R"], j = juggle(seq, .5, .2, 70);
    j.ball.unshift({t0: 0, t1: .2, kind: "at", to: JR}); j.ball.push({t0: 4.7, t1: 99, kind: "at", to: JR});
    return {ball: j.ball, contacts: j.contacts, rest: {R: V(-2, ANK, -16), L: V(-4, ANK, 16)}, body: () => ({lean: 4, drop: 8, tilt: 10}),
      arms: () => ({nearArm: {arm: [-6, 40], out: 32}, farArm: {arm: [6, 40], out: 32}}), cam: Object.assign({}, CAM0, {anchor: [V(10, 0, 0), 590, 580]})};
  })())));

drill("b-juggle-alt", Object.assign({title: "Alternate-foot juggling", dur: 4.4, look: {skin: 3, hair: 3, style: "pony"},
  cues: [[0, "Strictly alternate: right, left, right, left", "Alterna siempre: derecha, izquierda, derecha, izquierda"], [2.2, "Each touch about knee to waist height", "Cada toque entre la rodilla y la cintura"]]}, run((() => {
    const seq = ["R", "L", "R", "L", "R", "L", "R", "L", "R"], j = juggle(seq, .48, .2, 60);
    j.ball.unshift({t0: 0, t1: .2, kind: "at", to: JR}); j.ball.push({t0: 4.1, t1: 99, kind: "fly", from: JR, to: JR, h: 60});
    return {ball: j.ball, contacts: j.contacts, rest: {R: V(-2, ANK, -16), L: V(-4, ANK, 16)}, body: () => ({lean: 4, drop: 8, tilt: 12}),
      arms: () => ({nearArm: {arm: [-6, 40], out: 32}, farArm: {arm: [6, 40], out: 32}}), cam: Object.assign({}, CAM0, {anchor: [V(10, 0, 0), 590, 580]})};
  })())));

drill("b-juggle-sequence", Object.assign({title: "Juggling surfaces sequence", dur: 5.2, look: {skin: 5, hair: 2, style: "short"},
  cues: [[0, "Right foot, left foot", "Pie derecho, pie izquierdo"], [1.4, "Right thigh, left thigh", "Muslo derecho, muslo izquierdo"], [2.5, "Head, then start again", "Cabeza, y vuelta a empezar"]]}, run((() => {
    const seq = ["R", "L", "RT", "LT", "H", "R", "L", "RT"], per = .62, j = juggle(seq, per, .3, 80, {hs: [80, 80, 70, 110, 150, 80, 80]});
    j.ball.unshift({t0: 0, t1: .3, kind: "at", to: JR}); j.ball.push({t0: .3 + 7 * per, t1: 99, kind: "fly", from: j.pts[7][1], to: JR, h: 60});
    return {ball: j.ball, contacts: j.contacts, rest: {R: V(-2, ANK, -16), L: V(-4, ANK, 16)}, body: headLook(seq, per, .3), card: true,
      arms: () => ({nearArm: {arm: [-6, 40], out: 32}, farArm: {arm: [6, 40], out: 32}}), cam: Object.assign({}, CAM0, {S: 1.05, anchor: [V(10, 0, 0), 590, 600]})};
  })())));

drill("b-bounce-juggle", Object.assign({title: "Bounce juggling", dur: 4.8, look: {skin: 2, hair: 4},
  cues: [[0, "Drop the ball and let it bounce once", "Suelta el balón y deja que bote una vez"], [1.0, "Kick it gently up with your laces, waist high", "Golpéalo suave hacia arriba con el empeine"], [2.4, "Bounce, touch, bounce, touch", "Bote, toque, bote, toque"]]}, run((() => {
    const G = (x, z) => V(x, BALL_R, z), per = 0.9, ball = [{t0: 0, t1: .4, kind: "held"}, {t0: .4, t1: .8, kind: "roll", from: V(50, 150, -6), to: G(62, -8), ease: easeIn}], contacts = [];
    let t = .8, side = "R";
    for(let i = 0; i < 4; i++){ const P0 = side === "R" ? JR : JL, Gn = side === "R" ? G(62, 8) : G(62, -8);
      ball.push({t0: t, t1: t + .3, kind: "roll", from: ball[ball.length - 1].to, to: P0, ease: easeOut});
      contacts.push({t: t + .3, foot: side, surf: "laces", at: V(-.15, -1, 0), pitch: -8, pre: .2, post: .2, lift: 6});
      ball.push({t0: t + .3, t1: t + .3 + per - .3, kind: "fly", from: P0, to: Gn, h: 60}); t += per; side = side === "R" ? "L" : "R"; }
    ball.push({t0: t, t1: 99, kind: "at", to: ball[ball.length - 1].to});
    return {ball, contacts, held: () => V(50, 150, -6), rest: {R: V(-2, ANK, -16), L: V(-4, ANK, 16)}, body: () => ({lean: 6, drop: 8, tilt: 16}), cam: Object.assign({}, CAM0, {anchor: [V(10, 0, 0), 590, 580]})};
  })())));

drill("b-thigh-catch", Object.assign({title: "Drop, touch and catch", dur: 5.0, look: {skin: 0, hair: 1, style: "bun"},
  cues: [[0, "Drop the ball onto your thigh", "Deja caer el balón sobre el muslo"], [0.8, "Pop it back up to your hands and catch it", "Súbelo a las manos y atrápalo"], [2.6, "Then the other thigh", "Luego el otro muslo"]]}, run((() => {
    const H0 = V(56, 205, 0), pR = thighPt(-1, kneeUp(-1).a, 8), pL = thighPt(1, kneeUp(1).a, 8);
    const ball = [{t0: 0, t1: .5, kind: "held"}, {t0: .5, t1: .85, kind: "roll", from: H0, to: pR, ease: easeIn}, {t0: .85, t1: 1.5, kind: "fly", from: pR, to: H0, h: 50}, {t0: 1.5, t1: 2.5, kind: "held"},
      {t0: 2.5, t1: 2.85, kind: "roll", from: H0, to: pL, ease: easeIn}, {t0: 2.85, t1: 3.5, kind: "fly", from: pL, to: H0, h: 50}, {t0: 3.5, t1: 99, kind: "held"}];
    const contacts = [{t: .85, foot: "R", surf: "thigh", label: "thigh", pose: () => kneeUp(-1), pre: .3, post: .25}, {t: 2.85, foot: "L", surf: "thigh", label: "thigh", pose: () => kneeUp(1), pre: .3, post: .25}];
    return {ball, contacts, held: () => H0, rest: {R: V(-2, ANK, -16), L: V(-4, ANK, 16)}, body: () => ({lean: 4, drop: 8, tilt: 18}), cam: Object.assign({}, CAM0, {anchor: [V(10, 0, 0), 590, 590]})};
  })())));

drill("b-cushion", Object.assign({title: "Throw, cushion and control", dur: 4.8, look: {skin: 4, hair: 3, style: "pony"},
  cues: [[0, "Toss the ball a little above head height", "Lanza el balón un poco por encima de la cabeza"], [1.2, "Cushion it with the top of your thigh", "Amortigua con la parte de arriba del muslo"], [2.2, "Let it drop and stop it with your sole", "Déjalo caer y páralo con la suela"]]}, run((() => {
    const H0 = V(50, 160, 0), kp = kneeUp(-1), pR = thighPt(-1, kp.a, 8), low = vadd(pR, V(6, -30, 0)), G = V(66, BALL_R, -6);
    const ball = [{t0: 0, t1: .4, kind: "held"}, {t0: .4, t1: 1.35, kind: "fly", from: H0, to: pR, h: 170}, {t0: 1.35, t1: 1.6, kind: "roll", from: pR, to: low, ease: smooth},
      {t0: 1.6, t1: 2.1, kind: "fly", from: low, to: G, h: 20}, {t0: 2.1, t1: 99, kind: "at", to: G}];
    const contacts = [{t: 1.35, foot: "R", surf: "thigh", label: "thigh", hold: .25, pose: tt => ({a: vadd(kp.a, V(0, -30 * clamp((tt - 1.35) / .25, 0, 1), 0)), yaw: 0, pitch: 46}), pre: .35, post: .3},
      {t: 2.25, foot: "R", surf: "sole", hold: .5, pitch: 12, pre: .2, post: .2, lift: 12}];
    return {ball, contacts, held: () => H0, rest: {R: V(-2, ANK, -16), L: V(-4, ANK, 16)}, body: t => ({lean: 4, drop: 8, tilt: t > .5 && t < 1.2 ? -14 : 16}),
      cam: Object.assign({}, CAM0, {anchor: [V(10, 0, 0), 590, 590]})};
  })())));

drill("b-throw-in", Object.assign({title: "Throw-in technique", dur: 4.2, look: {skin: 3, hair: 0, style: "short"},
  cues: [[0, "Both hands on the ball, thumbs almost touching", "Las dos manos en el balón, pulgares casi juntos"], [0.8, "Bring it all the way back behind your head", "Llévalo hasta atrás, detrás de la cabeza"], [1.4, "Throw over your head, both feet on the ground", "Lanza por encima de la cabeza, con los dos pies en el suelo"]]}, run((() => {
    const rel = 1.55, held = t => track([[0, V(40, 200, 0)], [0.5, V(30, 330, 0)], [1.1, V(-34, 410, 0)], [rel, V(56, 420, 0)]], t);
    const ball = [{t0: 0, t1: rel, kind: "held"}, {t0: rel, t1: rel + 1.3, kind: "fly", from: V(56 + 6, 420, 0), to: V(1000, BALL_R, -40), h: 140}, {t0: rel + 1.3, t1: 99, kind: "roll", from: V(1000, BALL_R, -40), to: V(1100, BALL_R, -44)}];
    return {ball, held, heldWidth: 26, card: false, rest: {R: V(-40, ANK, -16), L: V(40, ANK, 16)},
      body: t => ({lean: track([[0, 2], [1.1, -16], [rel, 14], [2.2, 6]], t), drop: track([[0, 4], [1.1, 12], [rel, 4]], t), tilt: track([[0, 0], [1.1, -16], [rel, 6]], t)}),
      arms: t => t >= rel ? {nearArm: {hand: track([[rel, V(70, 410, -24)], [rel + .4, V(120, 330, -26)], [rel + 1.2, V(40, 130, -34)]], t)}, farArm: {hand: track([[rel, V(70, 410, 24)], [rel + .4, V(120, 330, 26)], [rel + 1.2, V(40, 130, 34)]], t)}} : {},
      props: () => cones([[100, 120], [1000, 60]]), cam: {yaw: 50, pitch: 14, S: 0.95, t: V(200, 180, 0), anchor: [V(0, 0, 0), 420, 580]}};
  })())));
