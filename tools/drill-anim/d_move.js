SPREAD = 1.45;
/* speed, agility, fitness and defending footwork (no ball, or the ball in hand) */
const noBall = o => Object.assign({card: false, tags: false}, o);
const runPath = (pts, mode = "ease") => mkPath(pts, mode);
/* a hand down to touch the ground at a turn */
const touchDown = (t, tc, side = -1) => { const w = clamp(1 - Math.abs(t - tc) / .25, 0, 1); return w > 0 ? {w, hand: V(60, 40 + (1 - w) * 120, side * 40)} : null; };

drill("b-quick-feet", Object.assign({title: "Cone quick feet", dur: 4.4, look: {skin: 2, hair: 0, style: "short"},
  cues: [[0, "One foot between each pair of cones", "Un pie entre cada par de conos"], [2.2, "Quick, light steps on the balls of your feet", "Pasos rápidos y ligeros, sobre la punta de los pies"]]}, run(noBall((() => {
    const path = runPath([[0, V(-100, 0, 0)], [3.0, V(560, 0, 0)], [3.6, V(640, 0, 0)], [4.4, V(650, 0, 0)]]);
    return {path, gait: {width: 12, lift: 30}, cam: camFollow(path, {S: 0.9, sy: 520}), props: () => cones(Array.from({length: 6}, (_, i) => [i * 100, 50])),
      body: () => ({lean: 8}), arms: (t, c) => null};
  })()))));

SPREAD = 1;
drill("b-balance", Object.assign({title: "Balance and reach", dur: 5.2, look: {skin: 1, hair: 5, style: "bun"},
  cues: [[0, "Stand on your left leg, knee soft", "De pie sobre la pierna izquierda, rodilla flexionada"], [0.8, "Reach out and tap the front cone", "Estira el pie y toca el cono de delante"], [2.2, "Then the side cone, then the one behind", "Luego el lateral y el de detrás"]]}, run(noBall((() => {
    const reach = [[0, V(10, 70, -14)], [0.8, V(10, 70, -14)], [1.3, V(170, ANK + 12, -14)], [1.6, V(170, ANK + 12, -14)], [2.0, V(10, 70, -20)], [2.5, V(0, ANK + 12, -180)], [2.8, V(0, ANK + 12, -180)], [3.2, V(10, 70, -20)],
      [3.8, V(-160, ANK + 18, -40)], [4.1, V(-160, ANK + 18, -40)], [4.6, V(10, 70, -14)], [5.2, V(10, 70, -14)]];
    return {rest: {L: V(0, ANK, 12)}, cam: Object.assign({}, CAM0, {S: 1.0, anchor: [V(0, 0, 0), 600, 560]}), props: () => cones([[220, -14], [0, -230], [-210, -40]]),
      body: t => { const a = track(reach, t), ext = clamp((Math.hypot(a.x, a.z) - 20) / 160, 0, 1); return {near: {a, yaw: 0, pitch: 0}, drop: 10 + 36 * ext, lean: 6 + (a.x < -50 ? 30 * ext : 10 * ext), hz: 8}; },
      arms: () => ({nearArm: {arm: [-10, 20], out: 50}, farArm: {arm: [10, 20], out: 50}})};
  })()))));

SPREAD = 1.45;
drill("b-5-10-5", Object.assign({title: "5-10-5 shuttle", dur: 5.6, look: {skin: 4, hair: 0},
  cues: [[0, "Sprint 5 yards right and touch the line", "Sprint 5 metros a la derecha y toca la línea"], [1.6, "Sprint 10 yards left and touch the line", "Sprint 10 metros a la izquierda y toca la línea"], [3.9, "Sprint back through the middle", "Sprint de vuelta por el centro"]]}, run(noBall((() => {
    const path = runPath([[0, V(0, 0, 0)], [0.25, V(0, 0, 0)], [1.3, V(0, 0, -330)], [1.55, V(0, 0, -340)], [3.4, V(0, 0, 330)], [3.65, V(0, 0, 340)], [4.8, V(0, 0, -40)], [5.6, V(0, 0, -160)]]);
    const yaw = t => track([[0, 0], [0.3, -90], [1.35, -90], [1.6, 90], [3.45, 90], [3.7, -90], [5.6, -90]], t);
    return {path, yaw, cam: {yaw: 40, pitch: 22, S: 0.62, t: V(0, 150, 0), anchor: [V(0, 0, 0), 620, 470]}, props: () => cones([[60, -360], [60, 0], [60, 360]]),
      body: t => { const w = Math.max(clamp(1 - Math.abs(t - 1.45) / .25, 0, 1), clamp(1 - Math.abs(t - 3.55) / .25, 0, 1)); return {drop: 60 * w, lean: 30 * w}; },
      arms: (t, c) => { const w = Math.max(clamp(1 - Math.abs(t - 1.45) / .25, 0, 1), clamp(1 - Math.abs(t - 3.55) / .25, 0, 1)); return w > .1 ? {nearArm: {hand: V(70, 30 + (1 - w) * 140, -30)}} : null; }};
  })()))));

drill("b-jockey", Object.assign({title: "Jockey footwork", dur: 5.0, look: {skin: 0, hair: 1, style: "pony"},
  cues: [[0, "Side-on, knees bent, weight on the balls of your feet", "De perfil, rodillas flexionadas, peso delante"], [1.0, "Shuffle without crossing your feet", "Desplázate sin cruzar los pies"], [2.5, "At each cone, switch your lead foot", "En cada cono, cambia el pie adelantado"]]}, run(noBall((() => {
    const path = runPath([[0, V(0, 0, -300)], [2.3, V(0, 0, 260)], [2.7, V(0, 0, 270)], [5.0, V(0, 0, -300)]]);
    return {path, yaw: t => t < 2.5 ? 50 : -50, gait: {width: 28, lift: 14}, cam: {yaw: 30, pitch: 18, S: 0.8, t: V(0, 150, 0), anchor: [V(0, 0, 0), 620, 520]},
      props: () => cones([[0, -360], [0, 330]]), body: () => ({drop: 40, lean: 12, tilt: 6}), arms: () => ({nearArm: {arm: [10, 40], out: 30}, farArm: {arm: [10, 40], out: 30}})};
  })()))));

drill("b-jump-land", Object.assign({title: "Cone hops: jump and land", dur: 5.4, look: {skin: 3, hair: 3, style: "pony"},
  cues: [[0, "Jump over the cone with both feet", "Salta el cono con los dos pies"], [0.8, "Land softly, knees bent over your toes", "Aterriza suave, rodillas sobre la punta de los pies"], [1.2, "Hold for one second, then jump the next", "Aguanta un segundo y salta el siguiente"]]}, run(noBall((() => {
    const J = [0.3, 1.6, 2.9, 4.2], step = 140;
    const xAt = t => { let x = 0; for(const j of J){ x += step * smooth((t - j) / .45); } return x - 70; };
    const air = t => { for(const j of J){ const u = (t - j) / .45; if(u > 0 && u < 1) return Math.sin(Math.PI * u) * 70; } return 0; };
    const crouch = t => { let c = 0; for(const j of J){ c = Math.max(c, clamp(1 - Math.abs(t - j + .05) / .2, 0, 1), clamp(1 - Math.abs(t - j - .5) / .3, 0, 1)); } return c; };
    return {root: t => V(xAt(t), 0, 0), yaw: () => 0, rest: {R: V(4, ANK, -16), L: V(4, ANK, 16)}, cam: {yaw: 46, pitch: 16, S: 0.85, t: V(250, 150, 0), anchor: [V(250, 0, 0), 640, 520]},
      props: () => cones(J.map((j, i) => [i * step, 0])),
      body: t => ({lift: air(t), drop: 8 + crouch(t) * 50, lean: 6 + crouch(t) * 26, near: air(t) > 5 ? {a: V(10, ANK + 30, -16), yaw: 0, pitch: 20} : undefined, far: air(t) > 5 ? {a: V(10, ANK + 30, 16), yaw: 0, pitch: 20} : undefined}),
      arms: t => { const c = crouch(t); return {nearArm: {arm: [-40 + c * 80 + air(t), 30]}, farArm: {arm: [-40 + c * 80 + air(t), 30]}}; }};
  })()))));

drill("b-accel-decel", Object.assign({title: "Acceleration and deceleration", dur: 5.2, look: {skin: 5, hair: 0, style: "short"},
  cues: [[0, "Sprint to the second cone", "Sprint hasta el segundo cono"], [1.6, "Brake with short, choppy steps", "Frena con pasos cortos y rápidos"], [3.0, "Sprint again to the last cone", "Vuelve a esprintar hasta el último cono"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.6, V(800, 0, 0)], [2.9, V(1060, 0, 0)], [4.4, V(1860, 0, 0)], [5.2, V(2000, 0, 0)]], "cr");
    return {path, cam: camFollow(path, {S: 0.72, sy: 520}), props: () => cones([[0, 60], [800, 60], [1060, 60], [1860, 60]]), body: (t, c) => ({drop: t > 1.6 && t < 2.9 ? 22 : 0, lean: t > 1.6 && t < 2.9 ? -6 : 0})};
  })()))));

drill("b-recovery", Object.assign({title: "Recovery runs", dur: 5.2, look: {skin: 2, hair: 2, style: "bun"},
  cues: [[0, "Jog forward from the start cone", "Trota hacia delante desde el cono"], [1.3, "Turn and sprint back toward the goal-side cone", "Gira y esprinta hacia el cono de tu portería"], [3.8, "Finish side-on at the cone", "Termina de perfil junto al cono"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.2, V(260, 0, 0)], [1.6, V(250, 0, 30)], [2.6, V(-200, 0, 260)], [3.6, V(-700, 0, 300)], [4.0, V(-760, 0, 280)], [5.2, V(-770, 0, 280)]], "cr");
    const yaw = t => t > 3.9 ? lerp(headingOf(path, 3.85), 90, smooth((t - 3.9) / .4)) : headingOf(path, t);
    return {path, yaw, cam: camFollow(path, {S: 0.6, sy: 500, smooth: 1.4}), props: () => cones([[0, -60], [-800, 220]]), body: (t, c) => t > 4.0 ? {drop: 36, lean: 10} : {}};
  })()))));

drill("b-run-form", Object.assign({title: "Running form: skips and high knees", dur: 4.8, look: {skin: 1, hair: 0},
  cues: [[0, "High knees: quick steps, knees up to hip height", "Rodillas arriba: pasos rápidos, a la altura de la cadera"], [2.4, "Pump the opposite arm", "Mueve el brazo contrario"]]}, run(noBall((() => {
    const path = runPath([[0, V(0, 0, 0)], [4.8, V(700, 0, 0)]], "lin");
    const hk = t => { const ph = t * 2.6, u = frac(ph), side = Math.floor(ph) % 2 ? 1 : -1, up = Math.sin(Math.PI * u);
      const lift = V(40 * up, ANK + 150 * up, side * 14), down = V(0, ANK, -side * 14);
      return {upSide: side, up: {a: lift, yaw: 0, pitch: 40 * up}, down: {a: down, yaw: 0, pitch: 0}, u: up}; };
    return {path, cam: camFollow(path, {S: 0.85, sy: 520}), props: () => cones([[0, 70], [720, 70]]),
      body: t => { const h = hk(t); return Object.assign({lean: 2, drop: 4}, h.upSide < 0 ? {near: h.up, far: h.down} : {near: h.down, far: h.up}); },
      arms: t => { const h = hk(t), s = h.upSide * 55 * h.u; return {nearArm: {arm: [s, 85]}, farArm: {arm: [-s, 85]}}; }};
  })()))));

drill("b-reaction-starts", Object.assign({title: "Reaction starts", dur: 4.6, look: {skin: 3, hair: 1, style: "pony"},
  cues: [[0, "Lie on your front behind the first cone", "Túmbate boca abajo detrás del primer cono"], [1.0, "On three, jump up", "A la de tres, levántate de un salto"], [1.8, "Sprint past the second cone", "Esprinta y pasa el segundo cono"]]}, run(noBall((() => {
    const up = t => smooth((t - 1.0) / .7);
    const path = mkPath([[0, V(0, 0, 0)], [1.6, V(0, 0, 0)], [3.4, V(800, 0, 0)], [4.6, V(1100, 0, 0)]], "ease");
    return {path, gait: false, cam: camFollow(path, {S: 0.8, sy: 520}), props: () => cones([[120, 60], [760, 60]]),
      body: (t, c) => { const u = up(t); if(u >= 1) return {};
        const pitch = lerp(84, 0, u), hy = lerp(40, HIP_H - 40, u);
        return {pitch, hipW: V(c.root.x + lerp(-40, 0, u), hy, 0), drop: lerp(0, 40, u),
          near: {a: V(lerp(0, 40, u), lerp(ANK, ANK, u), -14), yaw: 0, pitch: lerp(-70, 0, u)}, far: {a: V(lerp(0, -30, u), ANK, 14), yaw: 0, pitch: lerp(-70, 0, u)}}; },
      arms: t => { const u = up(t); return u < 1 ? {nearArm: {hand: V(lerp(34, 60, u), HIP_H + lerp(120, 0, u), -36)}, farArm: {hand: V(lerp(34, 60, u), HIP_H + lerp(120, 0, u), 36)}} : null; },
      runAfter: 1.7};
  })()))));

drill("b-core-ball", Object.assign({title: "Core strength with the ball", dur: 5.0, look: {skin: 0, hair: 0, style: "short"},
  cues: [[0, "Forearm plank, ball under one hand", "Plancha sobre antebrazos, balón bajo una mano"], [1.2, "Roll it slowly forward and back", "Ruédalo despacio adelante y atrás"]]}, run((() => {
    const pit = 78, cp = Math.cos(rad(pit)), sp = Math.sin(rad(pit)), hipY = 96;
    const loc = (X, Y, z) => V(X * cp - Y * sp, HIP_H + X * sp + Y * cp, z);       // world offset from the hip -> the player's frame
    const roll = t => Math.sin(2 * Math.PI * (t - 0.6) / 2.2) * (t > 0.6 ? 40 : 0);
    const body = {pitch: pit, hipW: V(0, hipY, 0), drop: 0};
    return {card: false, tags: false, ball: [{t0: 0, t1: 99, kind: "fn", f: t => V(140 + roll(t), BALL_R, -32)}],
      body: () => Object.assign({}, body, {near: {a: loc(-178, -hipY + ANK, -10), yaw: 0, pitch: -12}, far: {a: loc(-178, -hipY + ANK, 10), yaw: 0, pitch: -12}}),
      arms: t => ({nearArm: {hand: loc(140 + roll(t) - 4, 2 * BALL_R + 6 - hipY, -32), front: true}, farArm: {hand: loc(150, 12 - hipY, 32)}}),
      cam: {yaw: 50, pitch: 18, S: 1.0, t: V(60, 80, 0), anchor: [V(40, 0, 0), 600, 470]}};
  })())));

drill("b-defend-stance", Object.assign({title: "Defensive stance and backpedal", dur: 5.4, look: {skin: 4, hair: 2, style: "bun"},
  cues: [[0, "Side-on, knees bent, one foot in front", "De perfil, rodillas flexionadas, un pie delante"], [0.6, "Backpedal with short steps, stay low", "Retrocede con pasos cortos, bajo"], [2.2, "At the cone, turn your hips and switch feet", "En el cono, gira la cadera y cambia de pie"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [2.1, V(-420, 0, -40)], [2.5, V(-430, 0, -40)], [4.4, V(-840, 0, 0)], [5.4, V(-860, 0, 0)]], "ease");
    return {path, yaw: t => track([[0, 30], [2.15, 30], [2.45, -30], [5.4, -30]], t), gait: {width: 20, lift: 12}, cam: camFollow(path, {S: 0.78, sy: 520}),
      props: () => cones([[0, 70], [-430, 70], [-860, 70]]), body: () => ({drop: 38, lean: 12}), arms: () => ({nearArm: {arm: [10, 50], out: 25}, farArm: {arm: [10, 50], out: 25}})};
  })()))));

drill("b-t-drill", Object.assign({title: "T-drill", dur: 6.4, look: {skin: 2, hair: 0, style: "short"},
  cues: [[0, "Sprint to the middle cone", "Sprint hasta el cono del medio"], [1.4, "Shuffle left, then all the way right", "Desplázate a la izquierda y luego a la derecha"], [4.6, "Shuffle back to the middle, backpedal to the start", "Vuelve al centro y retrocede hasta el inicio"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.3, V(560, 0, 0)], [2.2, V(560, 0, 300)], [3.9, V(560, 0, -300)], [4.7, V(560, 0, 0)], [6.4, V(0, 0, 0)]], "ease");
    return {path, yaw: () => 0, gait: {width: 22}, cam: {yaw: 36, pitch: 26, S: 0.55, t: V(300, 150, 0), anchor: [V(300, 0, 0), 600, 460]},
      props: () => cones([[-30, 60], [600, 0], [600, 340], [600, -340]]), body: (t, c) => t > 1.3 && t < 4.7 ? {drop: 30, lean: 10} : {}};
  })()))));

drill("b-lateral-bounds", Object.assign({title: "Lateral bounds and stick", dur: 5.0, look: {skin: 5, hair: 3, style: "pony"},
  cues: [[0, "Stand on your right leg beside the cone", "De pie sobre la pierna derecha junto al cono"], [0.6, "Jump sideways over and land on your left leg", "Salta de lado y aterriza sobre la pierna izquierda"], [1.3, "Hold still for two seconds, then jump back", "Aguanta dos segundos y vuelve a saltar"]]}, run(noBall((() => {
    const J = [[0.5, 1], [2.6, -1]], w = 180;
    const zAt = t => -w / 2 + w * smooth((t - .5) / .45) - w * smooth((t - 2.6) / .45);
    const air = t => { for(const [j] of J){ const u = (t - j) / .45; if(u > 0 && u < 1) return Math.sin(Math.PI * u) * 60; } return 0; };
    const onLeft = t => t > .72 && t < 2.82;
    return {root: t => V(0, 0, zAt(t)), yaw: () => 0, cam: {yaw: 40, pitch: 16, S: 0.95, t: V(0, 150, 0), anchor: [V(0, 0, 0), 600, 540]}, props: () => cones([[0, -40], [0, 40]]),
      body: t => { const land = Math.max(clamp(1 - Math.abs(t - .97) / .3, 0, 1), clamp(1 - Math.abs(t - 3.07) / .3, 0, 1));
        return {lift: air(t), drop: 14 + 36 * land, lean: 10 + 18 * land, hz: onLeft(t) ? 10 : -10,
          near: onLeft(t) ? {a: V(-30, 70, -10), yaw: 0, pitch: 20} : {a: V(0, ANK + (air(t) > 4 ? 20 : 0), -12), yaw: 0, pitch: 0},
          far: onLeft(t) ? {a: V(0, ANK + (air(t) > 4 ? 20 : 0), 12), yaw: 0, pitch: 0} : {a: V(-30, 70, 10), yaw: 0, pitch: 20}}; },
      arms: () => ({nearArm: {arm: [-20, 50], out: 35}, farArm: {arm: [20, 50], out: 35}})};
  })()))));

drill("b-pyramid", Object.assign({title: "Pyramid shuttles", dur: 5.6, look: {skin: 0, hair: 4},
  cues: [[0, "Sprint to the 5-yard cone and back", "Sprint al cono de 5 metros y vuelta"], [2.6, "Then the 10-yard cone and back", "Luego al de 10 metros y vuelta"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.0, V(330, 0, 0)], [1.25, V(340, 0, 0)], [2.3, V(0, 0, 0)], [2.55, V(-10, 0, 0)], [4.1, V(660, 0, 0)], [4.35, V(670, 0, 0)], [5.6, V(200, 0, 0)]], "ease");
    const yaw = t => track([[0, 0], [1.05, 0], [1.3, 180], [2.35, 180], [2.6, 360], [4.15, 360], [4.4, 540], [5.6, 540]], t);
    return {path, yaw, cam: {yaw: 40, pitch: 20, S: 0.56, t: V(500, 150, 0), anchor: [V(500, 0, 0), 640, 480]}, props: () => cones([0, 1, 2, 3, 4].map(i => [i * 330 + 30, 60])),
      body: t => { const w = Math.max(...[1.15, 2.45, 4.25].map(c => clamp(1 - Math.abs(t - c) / .22, 0, 1))); return {drop: 50 * w, lean: 24 * w}; }};
  })()))));

drill("b-steer", Object.assign({title: "Steer the attacker", dur: 5.0, look: {skin: 1, hair: 1, style: "bun"},
  cues: [[0, "Close down the attacker coming toward you", "Cierra al atacante que viene hacia ti"], [1.5, "Slow down, get side-on, show them to the sideline", "Frena, ponte de perfil y llévalo a la banda"], [2.6, "Shuffle diagonally backward, stay goal-side", "Retrocede en diagonal, entre él y la portería"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [1.5, V(520, 0, 0)], [2.1, V(580, 0, 10)], [5.0, V(380, 0, -320)]], "ease");
    return {path, yaw: t => track([[0, 0], [1.6, 0], [2.2, 40], [5, 40]], t), gait: {width: 22}, cam: camFollow(path, {S: 0.7, sy: 520}),
      props: () => cones([[-40, -220], [-40, 220], [900, -220], [900, 220], [500, -420], [700, -420]]), body: (t, c) => t > 1.6 ? {drop: 38, lean: 12} : {}};
  })()))));

drill("b-shuffle-sprint", Object.assign({title: "Shuffle, turn and sprint", dur: 5.6, look: {skin: 3, hair: 0, style: "short"},
  cues: [[0, "Shuffle between the two cones, touching each one", "Desplázate entre los dos conos y tócalos"], [3.0, "Open your hips and turn", "Abre la cadera y gira"], [3.4, "Sprint to the cone behind you", "Esprinta hasta el cono de detrás"]]}, run(noBall((() => {
    const path = mkPath([[0, V(0, 0, 0)], [0.7, V(0, 0, -300)], [1.5, V(0, 0, 300)], [2.3, V(0, 0, -300)], [3.0, V(0, 0, 0)], [3.2, V(-20, 0, 0)], [4.8, V(-900, 0, 0)], [5.6, V(-1000, 0, 0)]], "ease");
    const yaw = t => track([[0, 0], [3.05, 0], [3.35, 180], [5.6, 180]], t);
    const touches = [0.7, 1.5, 2.3];
    return {path, yaw, gait: {width: 26}, cam: {yaw: 40, pitch: 20, S: 0.58, t: V(-300, 150, 0), anchor: [V(-300, 0, 0), 620, 480]}, props: () => cones([[30, -360], [30, 360], [-1000, 60]]),
      body: t => { const w = Math.max(...touches.map(c => clamp(1 - Math.abs(t - c) / .2, 0, 1))); return t < 3 ? {drop: 32 + 30 * w, lean: 10 + 20 * w} : {}; },
      arms: t => { for(const [i, c] of touches.entries()){ const w = clamp(1 - Math.abs(t - c) / .2, 0, 1); if(w > .1) return i % 2 ? {farArm: {hand: V(40, 60 + (1 - w) * 120, 60)}} : {nearArm: {hand: V(40, 60 + (1 - w) * 120, -60)}}; } return null; }};
  })()))));

SPREAD = 1;
