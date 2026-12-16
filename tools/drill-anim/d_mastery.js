/* ball mastery on the spot */
const FP = (x, y, z, yaw = 0, pitch = 0) => ({a: V(x, y, z), yaw, pitch});

drill("b-toe-taps", {title: "Toe taps", dur: 6, look: {skin: 0, hair: 0},
  cues: [[0, "Tap the top of the ball with your sole", "Toca la parte de arriba del balón con la suela"], [2, "Switch feet every touch", "Cambia de pie en cada toque"], [4, "Stay light on the balls of your feet", "Mantente ligero, sobre la punta de los pies"]],
  at(t){ return scene(this.spec, t); },
  spec: {
    rest: {R: V(2, ANK, -15), L: V(-4, ANK, 15)},
    ball: [{t0: 0, t1: 99, kind: "at", to: V(72, BALL_R, 0)}],
    contacts: Array.from({length: 12}, (_, i) => ({t: 0.5 * i + 0.17, foot: i % 2 ? "L" : "R", surf: "sole", yaw: i % 2 ? -8 : 8, pitch: 14, hold: 0.1, pre: 0.17, post: 0.16, lift: 16})),
    body: t => { const k = t / 0.5; return {x: -2, hz: (Math.floor(k) % 2 ? -4 : 4) * Math.sin(Math.PI * frac(k)), drop: 6 - Math.abs(Math.sin(Math.PI * k)) * 7, lean: 7, tilt: 20}; },
    arms: t => { const s = Math.sin(Math.PI * t / 0.5) * 14; return {nearArm: {arm: [-14 + s * .6, 62]}, farArm: {arm: [16 - s * .6, 58]}}; },
    squash: t => { const u = frac((t - 0.17) / 0.5); return u < 0.1 ? 1 - Math.sin(Math.PI * u / 0.1) * 0.05 : 1; },
  }});

drill("b-tick-tock", {title: "Tick-tocks", dur: 6, look: {skin: 2, hair: 3, style: "pony"},
  cues: [[0, "Inside of one foot to the inside of the other", "Del interior de un pie al interior del otro"], [3, "Keep the ball under your hips, knees bent", "El balón bajo la cadera, rodillas flexionadas"]],
  at(t){ return scene(this.spec, t); },
  spec: (() => {
    const per = 0.42, n = Math.round(6 / per), BR = V(26, BALL_R, -9), BLf = V(26, BALL_R, 9);
    const ball = [{t0: 0, t1: 0.2, kind: "at", to: BR}];
    const contacts = [];
    for(let i = 0; i < n; i++){ const t = 0.2 + i * per, right = i % 2 === 0;
      contacts.push({t, foot: right ? "R" : "L", surf: "inside", yaw: right ? -32 : 32, pitch: 0, pre: 0.12, post: 0.12, lift: 3});
      ball.push({t0: t, t1: t + per, kind: "roll", from: right ? BR : BLf, to: right ? BLf : BR, ease: x => easeOut(x)});
    }
    return {rest: {R: V(6, ANK, -48), L: V(6, ANK, 48), Ry: -32, Ly: 32}, ball, contacts,
      body: t => ({drop: 22 + Math.sin(2 * Math.PI * t / per) * 2, lean: 12, tilt: 26, hz: -Math.cos(Math.PI * (t - 0.2) / per) * 5}),
      arms: t => ({nearArm: {arm: [-6, 50], out: 28}, farArm: {arm: [6, 50], out: 28}})};
  })()});

drill("b-wall-pass", {title: "Two-touch wall passes", dur: 6.4, loop: true, look: {skin: 0, hair: 0},
  cues: [[0, "Plant beside the ball, strike it with the inside of your foot", "Apoya al lado del balón y golpea con el interior del pie"], [1.0, "Ankle locked, toe up, follow through", "Tobillo firme, punta arriba, acompaña el golpe"], [1.7, "Stop the return under your sole, then pass again", "Para la vuelta con la suela y vuelve a pasar"]],
  at(t){ return scene(this.spec, t % 3.2); },
  spec: (() => {
    const zb = -4, restX = 70, wallX = restX + 400, hit = 0.62, vOut = 640, vBack = 500;
    const B0 = V(restX, BALL_R, zb), NP = V(wallX - BALL_R, BALL_R, zb);
    const tWall = hit + (NP.x - restX) / vOut, tBack = tWall + (NP.x - restX) / vBack;
    const standR = V(4, ANK, -15), standL = V(-6, ANK, 15), plant = V(restX - 2, ANK, zb + 38);
    const strikeFoot = {yaw: -78, pitch: 0}, strike = ankleFor(V(restX - BALL_R, BALL_R, zb), strikeFoot, ...INSIDE(-1));
    return {
      cam: {yaw: 42, pitch: 14, S: 0.9, t: V(200, 150, 0), anchor: [V(0, 0, 0), 300, 500]},
      net: {at: V(wallX, 0, zb), yaw: 180},
      ball: [{t0: 0, t1: hit, kind: "at", to: B0}, {t0: hit, t1: tWall, kind: "roll", from: B0, to: NP, ease: x => x, net: true}, {t0: tWall, t1: tBack, kind: "roll", from: NP, to: B0, ease: x => x}, {t0: tBack, t1: 9, kind: "at", to: B0}],
      rest: {R: standR, L: standL},
      contacts: [
        {t: hit, foot: "R", surf: "inside", yaw: -78, swing: [[-hit, "base"], [0.34 - hit, FP(-62, ANK + 46, zb - 22, -50, 12)], [-0.12, {a: vadd(strike, V(-68, 14, -4)), yaw: -76, pitch: 2}], [0, "contact"],
          [0.1, {a: vadd(strike, V(58, 40, 2)), yaw: -74, pitch: -6}], [0.28, FP(restX + 56, ANK + 34, zb - 22, -40, -10)], [0.63, "base"]], tagSide: -1},
        {t: tBack, foot: "R", surf: "sole", pitch: 16, hold: 0.3, pre: 0.32, post: 0.25, lift: 20},
      ],
      body: t => ({hx: track([[0, 0], [0.3, 10], [hit, 22], [1.1, 18], [1.5, 0], [tBack - 0.2, 4], [tBack, 10], [3.2, 0]], t), hz: track([[0, 0], [0.3, 8], [hit, 10], [1.1, 6], [1.5, 0]], t),
        drop: 6 + (t > hit - 0.07 && t < hit + 0.13 ? -6 : 0), lean: track([[0, 6], [0.34, 2], [hit, 11], [1.0, 6], [tBack, 10], [3.2, 6]], t), tilt: 18,
        far: {a: track([[0, standL], [0.3, plant], [1.1, plant], [1.5, standL]], t), yaw: track([[0, 0], [0.3, -6], [1.1, -6], [1.5, 0]], t), pitch: 0}}),
      arms: t => ({nearArm: {arm: [track([[0, -20], [0.34, -50], [0.72, 40], [1.25, -20], [tBack, -34], [3.2, -20]], t) * .8, 58]}, farArm: {arm: [track([[0, 20], [0.34, 50], [0.72, -40], [1.25, 20], [tBack, 30], [3.2, 20]], t) * .8, 60]}}),
    };
  })()});

const standOn = (fn) => function(t){ return scene(this.spec, t); };

drill("b-sole-roll", {title: "Sole rolls across the body", dur: 5.2, look: {skin: 1, hair: 2, style: "short"},
  cues: [[0, "Roll the ball across your body with your sole", "Rueda el balón por delante del cuerpo con la suela"], [2.6, "Let it run under the other sole and roll it back", "Recíbelo con la otra suela y devuélvelo"]],
  at: standOn(), spec: (() => {
    const A = V(72, BALL_R, -20), Bq = V(72, BALL_R, 20), steps = [];
    for(let i = 0; i < 4; i++){ const t = 0.2 + i * 1.3; steps.push({t, foot: "R", surf: "sole", to: Bq, hold: 0.55, k: {pitch: 10, pre: .16, post: .16, lift: 12}}, {t: t + 0.65, foot: "L", surf: "sole", to: A, hold: 0.55, k: {pitch: 10, pre: .16, post: .16, lift: 12}}); }
    const c = chain(A, steps);
    return Object.assign(c, {rest: {R: V(-16, ANK, -32), L: V(-16, ANK, 32)},
      body: t => { const u = frac((t - 0.2) / 0.65); return {drop: 10 - Math.abs(Math.sin(Math.PI * u)) * 5, lean: 8, tilt: 22, hz: (Math.floor((t - 0.2) / 0.65) % 2 ? -1 : 1) * 4}; },
      arms: t => ({nearArm: {arm: [-10, 50], out: 22}, farArm: {arm: [10, 50], out: 22}})});
  })()});

drill("b-inside-outside", {title: "Inside-outside touches", dur: 4.8, look: {skin: 3, hair: 0},
  cues: [[0, "Push it across with the inside of your foot", "Llévalo hacia dentro con el interior del pie"], [0.55, "Bring it back with the outside of the same foot", "Devuélvelo con el exterior del mismo pie"], [2.4, "Hop on your standing foot to keep the rhythm", "Salta sobre el pie de apoyo para llevar el ritmo"]],
  at: standOn(), spec: (() => {
    const A = V(50, BALL_R, -10), Bq = V(54, BALL_R, 16), steps = [];
    for(let i = 0; i < 5; i++){ const t = 0.25 + i * 0.95; steps.push({t, foot: "R", surf: "inside", to: Bq, roll: .32, k: {pre: .16, post: .14, lift: 5}}, {t: t + 0.47, foot: "R", surf: "outside", to: A, roll: .32, k: {pre: .16, post: .14, lift: 5}}); }
    const c = chain(A, steps);
    return Object.assign(c, {rest: {R: V(4, ANK + 8, -24), L: V(-8, ANK, 22), Ry: -10},
      body: t => ({drop: 10 - Math.abs(Math.sin(Math.PI * (t - .25) / .475)) * 6, lean: 9, tilt: 24, hz: 6}),
      arms: t => ({nearArm: {arm: [-8, 50], out: 25}, farArm: {arm: [8, 50], out: 25}})});
  })()});

drill("b-v-pull", {title: "V pull-backs", dur: 4.8, look: {skin: 4, hair: 1, style: "bun"},
  cues: [[0, "Sole on the ball, pull it back and across", "Suela sobre el balón, tira hacia atrás y cruzado"], [0.75, "Push it forward with the inside: a V shape", "Empújalo adelante con el interior: una V"], [1.4, "Same with the other foot", "Igual con el otro pie"]],
  at: standOn(), spec: (() => {
    const A = V(76, BALL_R, -24), M = V(34, BALL_R, 0), Cc = V(76, BALL_R, 24), steps = [];
    for(let i = 0; i < 2; i++){ const t = 0.2 + i * 2.4;
      steps.push({t, foot: "R", surf: "sole", to: M, hold: .45, k: {pitch: 8, lift: 14}}, {t: t + .62, foot: "R", surf: "inside", to: Cc, roll: .45, k: {pre: .12, lift: 4}},
                 {t: t + 1.2, foot: "L", surf: "sole", to: M, hold: .45, k: {pitch: 8, lift: 14}}, {t: t + 1.82, foot: "L", surf: "inside", to: A, roll: .45, k: {pre: .12, lift: 4}}); }
    const c = chain(A, steps);
    return Object.assign(c, {rest: {R: V(-14, ANK, -28), L: V(-14, ANK, 28)},
      body: t => ({drop: 12, lean: 9, tilt: 22, hz: Math.sin(2 * Math.PI * (t - 0.2) / 2.4) * 5}),
      arms: t => ({nearArm: {arm: [-6, 50], out: 25}, farArm: {arm: [6, 50], out: 25}})});
  })()});

drill("b-stepover-spot", {title: "Step-overs on the spot", dur: 5, look: {skin: 5, hair: 3, style: "pony"},
  cues: [[0, "Swing your foot round the front of the ball", "Pasa el pie por delante del balón"], [0.9, "Land past the ball and dip your shoulder", "Apoya al otro lado del balón y baja el hombro"], [2.5, "Alternate feet, slowly then faster", "Alterna los pies, despacio y luego más rápido"]],
  at: standOn(), spec: (() => {
    const B = V(44, BALL_R, 0), contacts = [];
    for(let i = 0; i < 4; i++){ const t = 0.6 + i * 1.2, sg = i % 2 ? 1 : -1;  // -1 right foot
      contacts.push({t, foot: sg < 0 ? "R" : "L", tag: false, swing: [[-0.42, "base"], [-0.2, FP(B.x - 8, 36, -sg * 10, sg * -10, 8)], [0, FP(B.x + 30, 38, sg * 4, sg * 40, 0)],
        [0.2, FP(B.x + 6, ANK, sg * 46, sg * 30, 0)], [0.5, FP(B.x + 4, ANK, sg * 46, sg * 30, 0)], [0.8, "base"]]}); }
    return {ball: [{t0: 0, t1: 99, kind: "at", to: B}], contacts, card: false, rest: {R: V(-6, ANK, -22), L: V(-6, ANK, 22)},
      body: t => { const i = Math.floor((t - 0.1) / 1.2), u = (t - 0.6 - i * 1.2), sg = i % 2 ? 1 : -1, w = clamp(1 - Math.abs(u - 0.25) / 0.5, 0, 1);
        return {drop: 12 + w * 10, lean: 10, tilt: 20, side: sg * 12 * w, twist: sg * 8 * w, hz: sg * 10 * w}; },
      arms: t => ({nearArm: {arm: [-8, 45], out: 30}, farArm: {arm: [8, 45], out: 30}})};
  })()});

drill("b-elastico", {title: "Elastico and flip-flap", dur: 4.5, look: {skin: 0, hair: 0, style: "short"},
  cues: [[0, "Push it out with the outside of your foot", "Sácalo con el exterior del pie"], [0.55, "Wrap round and bring it back with the inside", "Rodea el balón y tráelo con el interior"], [1.1, "Roll it back with your sole and go again", "Devuélvelo con la suela y repite"]],
  at: standOn(), spec: (() => {
    const A = V(52, BALL_R, 0), Bo = V(56, BALL_R, -22), Ci = V(68, BALL_R, 26), steps = [];
    for(let i = 0; i < 3; i++){ const t = 0.3 + i * 1.5;
      steps.push({t, foot: "R", surf: "outside", to: Bo, roll: .24, k: {pre: .2, post: .1, lift: 8}},
                 {t: t + .24, foot: "R", surf: "inside", to: Ci, roll: .4, k: {pre: .14, post: .14, arc: V(26, 26, 0)}},
                 {t: t + .78, foot: "R", surf: "sole", to: A, hold: .45, k: {pitch: 8, lift: 14}}); }
    const c = chain(A, steps);
    return Object.assign(c, {rest: {R: V(-6, ANK, -24), L: V(-12, ANK, 26)},
      body: t => { const u = frac((t - 0.3) / 1.5); return {drop: 12, lean: 10, tilt: 22, side: u < .2 ? -10 * Math.sin(Math.PI * u / .2) : u < .45 ? 10 * Math.sin(Math.PI * (u - .2) / .25) : 0, hz: 6}; },
      arms: t => ({nearArm: {arm: [-8, 45], out: 30}, farArm: {arm: [8, 45], out: 30}})});
  })()});

drill("b-single-leg", {title: "Single-leg strength with the ball", dur: 6.4, look: {skin: 2, hair: 5, style: "bun"},
  cues: [[0, "Stand on one leg, ball at your chest", "De pie sobre una pierna, balón al pecho"], [0.6, "Slow single-leg squat, then stand up", "Sentadilla lenta a una pierna y sube"], [3.3, "Hinge forward and lower the ball, then stand", "Inclínate hacia delante, baja el balón y sube"]],
  at: standOn(), spec: (() => {
    const sq = t => track([[0, 0], [0.6, 0], [1.6, 1], [2.2, 1], [3.0, 0], [6.4, 0]], t), dl = t => track([[0, 0], [3.3, 0], [4.4, 1], [5.0, 1], [5.9, 0], [6.4, 0]], t);
    const lean = t => 6 + sq(t) * 22 + dl(t) * 66;
    return {card: false, tags: false,
      ball: [{t0: 0, t1: 99, kind: "held"}],
      held: t => { const l = rad(lean(t)), d = dl(t), drop = 4 + sq(t) * 62 + d * 10, hip = V(0, HIP_H - drop, 0);
        const U = V(Math.sin(l), Math.cos(l), 0), F = V(Math.cos(l), -Math.sin(l), 0);
        const chest = vadd(hip, vmul(U, 92), vmul(F, 44)), low = vadd(hip, vmul(U, 120), V(0, -150, 0), vmul(F, 30));
        return vlerp(chest, low, d); },
      heldWidth: 28,
      body: t => ({drop: 4 + sq(t) * 62 + dl(t) * 10, lean: lean(t), tilt: 10 + dl(t) * 10, hx: -sq(t) * 18,
        near: {a: vadd(V(0, 70, -14), vmul(V(56, -20, 0), sq(t)), vmul(V(-150, 40, 0), dl(t))), yaw: 0, pitch: -10 + dl(t) * 60},
        far: {a: V(0, ANK, 12), yaw: 4, pitch: 0}}),
    };
  })()});
