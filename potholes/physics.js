export const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
export const stages = [
  { name: "Pine Pass", length: 1800, width: 15, mu: 1.04 },
  { name: "Red Basin", length: 2400, width: 14, mu: 0.74 },
];
export const fleet = [
  {
    name: "Vela GT",
    type: "Sport coupé",
    radius: 0.31,
    half: 0.86,
    base: 2.74,
    drive: 8.55,
    steer: 1.08,
    surface: [1.06, 0.81],
    damping: 1.15,
    drag: 0.00128,
    tip: "Fast on clean pavement. Low-profile tires punish deep hits.",
  },
  {
    name: "Kestrel X",
    type: "Rally crossover",
    radius: 0.366,
    half: 0.82,
    base: 2.72,
    drive: 7.45,
    steer: 1,
    surface: [0.98, 1.08],
    damping: 0.91,
    drag: 0.00158,
    tip: "Narrow track and all-terrain grip for threading broken sections.",
  },
  {
    name: "Talus 4×4",
    type: "Trail pickup",
    radius: 0.465,
    half: 0.94,
    base: 3.36,
    drive: 6.23,
    steer: 0.82,
    surface: [0.91, 1.03],
    damping: 0.66,
    drag: 0.0021,
    tip: "Big tires carry speed through holes. Turn earlier on tight bends.",
  },
];
export const tireRadius = (model, setting) =>
  fleet[model].radius + 0.0075 * (setting - 3);
// This profile is shared with the relief-map baker in landscape.py.
export function rim(a, n) {
  return (
    0.94 +
    0.094 * Math.sin(3 * a + n) +
    0.065 * Math.cos(5 * a + 2 * n) +
    0.05 * Math.sin(8 * a - n) +
    0.032 * Math.cos(13 * a + n) +
    0.028 * Math.sin(21 * a - 2 * n)
  );
}
export function random(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function track(id) {
  const t = { ...stages[id], id, objects: [], path: [] },
    rand = random(342 + id);
  // Arc-length table. Smooth heading changes avoid abrupt steps in lateral acceleration.
  let x = 0,
    z = 0;
  for (let s = 0; s <= t.length + 400; s++) {
    const u = Math.max(0, s - 60),
      f = clamp(u / 245, 0, 1),
      a =
        f *
        (0.48 * Math.sin(u / (id ? 48 : 68)) +
          0.21 * Math.sin(u / (id ? 24 : 36)) +
          0.12 * Math.sin(u / 105));
    t.path.push({ x, z, a });
    x += Math.sin(a);
    z += Math.cos(a);
  }
  // Damaged bands flank a moving corridor. A shallow scar across the
  // corridor can be quicker than a clean but sharp detour around it.
  const add = (s, x, w, h, d, type = "hole") =>
    t.objects.push({ s, x, w, h, d, type, shape: Math.floor(rand() * 8) });
  const edge = t.width / 2;
  if (id) {
    // A washout forks into a tight clean line and a wider, shallow crossing.
    add(28, 1.3, 6.8, 6.6, 0.347);
    add(29, -4.8, 3.8, 5.6, 0.078);
    add(35, -0.65, 4.7, 6, 0.22);
    add(37, 5.55, 2.4, 6, 0.128);
    add(43, -3.3, 6.7, 6.9, 0.305);
    add(44, 3.6, 3.1, 4.4, 0.11);
    add(51, 4, 5.6, 4.3, 0.274);
    add(53, -0.43, 2.4, 3.4, 0.068);
    add(58, -5.7, 2.9, 5.2, 0.193);
    add(62, 0.12, 7.9, 7.1, 0.36);
    add(68, 4.3, 4, 3.7, 0.177);
    add(72, -3.4, 5.5, 4.8, 0.089);
  } else {
    add(32, -2.8, 5.6, 6.1, 0.335);
    add(34, 3.8, 4.2, 3.3, 0.085);
    add(39, 5.9, 1.9, 2.4, 0.175);
    add(47, 1.6, 6.7, 7.8, 0.29);
    add(45, -5.7, 2.6, 4, 0.125);
    add(54, -2.7, 3.6, 3, 0.064);
    add(62, -4.1, 5.6, 8.4, 0.265);
    add(65, 3.65, 5.8, 5.8, 0.195);
    add(73, 0.25, 3, 4, 0.105);
  }
  let s = 93,
    field = 0;
  while (s < t.length - 65) {
    const hard = s / t.length + 0.25 * id,
      side = rand() < 0.5 ? 1 : -1,
      span = 1.6 + rand() * 2.75,
      phase = rand() * 2;
    if (field % 4 === 2) {
      // A broken diagonal seam: coast over a shallow notch or follow the
      // receding edge. A long central washout then forces a choice of side.
      for (let j = 0; j < 6; j++)
        add(
          s + 3.4 * j,
          side * (j - 2.5) * 2.34,
          2.75 + rand(),
          3 + rand() * 1.7,
          j === 2 ? 0.059 : 0.18 + rand() * 0.16,
        );
      add(s + 30, side * 0.5, 7.5, 11.4, 0.36);
      add(s + 28, side * -5.2, 3.9, 5, 0.068);
      add(s + 37, side * 5, 4.3, 5.1, 0.245);
      s += 48;
    }
    const rows = Math.floor(3 + rand() * 4 + hard * 4);
    for (let j = 0; j < rows && s < t.length - 35; j++) {
      const gap = side * span * Math.sin(phase + j * (0.51 + 0.23 * hard)),
        half = 1.93 - 0.54 * hard + rand() * 0.45;
      for (const dir of [-1, 1]) {
        let len = edge - dir * gap - half,
          offset = half;
        while (len > 1.18) {
          const width =
            len > 5.6 && rand() < 0.78 ? len * (0.3 + rand() * 0.36) : len;
          const w = width * (0.72 + rand() * 0.34),
            h = 1.5 + rand() * 3.4 + w * 0.58;
          add(
            s + (rand() - 0.5) * 5,
            gap + dir * (offset + width / 2),
            w,
            h,
            0.055 + rand() * (0.246 + hard * 0.068),
          );
          offset += width;
          len -= width;
        }
      }
      if (rand() < 0.24 + 0.32 * hard)
        add(
          s + 3.1,
          gap + rand() - 0.5,
          1.6 + rand() * 2.6,
          1.3 + rand() * 2.7,
          0.048 + rand() * 0.073,
        );
      s += 8.7 + rand() * 7.8 - 2.25 * hard;
    }
    add(
      s + 5,
      side * 2.7,
      3 + rand() * 3,
      2 + rand() * 2,
      0.117,
      field % 3 ? "gravel" : "bump",
    );
    s += 31 + rand() * 56 - 14 * hard;
    field++;
  }
  t.objects.sort((a, b) => a.s - b.s);
  return t;
}
export function point(t, s) {
  if (s < 0) return { x: 0, z: s, a: 0 };
  const i = Math.floor(s),
    p = t.path[i],
    q = t.path[i + 1],
    f = s - i;
  return {
    x: p.x + (q.x - p.x) * f,
    z: p.z + (q.z - p.z) * f,
    a: p.a + (q.a - p.a) * f,
  };
}
export function car(x, setup) {
  return {
    s: 0,
    x,
    v: 0,
    lat: 0,
    yaw: 0,
    r: 0,
    steer: 0,
    time: 0,
    done: false,
    roll: 0,
    lift: 0,
    vz: 0,
    twist: 0,
    slip: 0,
    setup: [...setup],
    model: setup[3] ?? 0,
    hits: new Map(),
    holes: new Set(),
    loss: 0,
    feedback: 0,
    index: 0,
  };
}
// SI units. Dynamic bicycle model with a low-speed kinematic blend and four contact probes.
export function step(t, c, gas, turn, brake, dt) {
  if (c.done) return;
  const [tire, steering, power] = c.setup,
    spec = fleet[c.model],
    R = tireRadius(c.model, tire),
    off = Math.abs(c.x) > t.width / 2 - 0.6;
  let grip = t.mu * spec.surface[t.id] * (off ? 0.62 : 1),
    resist = off ? 1.25 + 0.023 * c.v * c.v : t.id ? 0.43 : 0.18;
  c.feedback = Math.max(0, c.feedback - dt);
  while (t.objects[c.index]?.s < c.s - 10) c.index++;
  for (
    let i = c.index;
    i < t.objects.length && t.objects[i].s < c.s + 10;
    i++
  ) {
    const o = t.objects[i];
    for (let j = 0; j < 4; j++) {
      const u = j % 2 ? 1 : -1,
        y = (j < 2 ? 0.5 : -0.5) * spec.base,
        dx =
          ((c.x + u * spec.half * Math.cos(c.yaw) + y * Math.sin(c.yaw) - o.x) *
            2) /
          o.w,
        dz =
          ((c.s + y * Math.cos(c.yaw) - u * spec.half * Math.sin(c.yaw) - o.s) *
            2) /
          o.h;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.22) continue;
      const radius =
        o.type === "hole" ? rim(Math.atan2(-dz, dx), o.shape ?? 0) : 1;
      if (dist >= radius) continue;
      if (o.type === "gravel") {
        grip *= 0.91;
        resist += 0.025 * Math.min(20, c.v);
        continue;
      }
      const key = i * 4 + j;
      // Integrate only newly reached depth per wheel. A glancing hit on
      // the broken lip must not cost as much as crossing the deepest point.
      const penetration = clamp((1 - dist / radius) * 1.72, 0, 1),
        before = c.hits.get(key) || 0;
      if (penetration <= before) continue;
      c.hits.set(key, penetration);
      const impact =
        (penetration - before) *
        spec.damping *
        (o.d / R) ** 1.28 *
        Math.min(1, c.v / 13) *
        (o.type === "bump" ? 0.56 : 1);
      const loss = c.v * (1 - Math.exp(-0.295 * impact));
      c.v -= loss;
      if (o.type === "hole") {
        if (!c.feedback) c.loss = 0;
        c.loss += loss;
        c.feedback = 0.68;
        c.holes.add(i);
      }
      c.vz += impact * 1.72;
      c.twist += u * impact * 0.84;
      c.r += u * impact * 0.08;
      c.slip = 0.14;
    }
  }
  c.slip = Math.max(0, c.slip - dt);
  if (c.slip) grip *= 0.72;
  const v = c.v,
    g = 9.81 * grip,
    L = spec.base;
  // Digital input is rate-limited. Reduce steering lock with speed, not steering response.
  const lock =
    Math.min(0.57, ((3.8 * L) / (v * v + 30)) * 10) *
    (0.8 + 0.066 * steering) *
    spec.steer;
  c.steer += (turn * lock - c.steer) * dt * (turn ? 4 + steering : 10);
  const drive =
    (gas * (spec.drive + (power - 3) * 0.33) * spec.radius) /
      R /
      (1 + (v / 27) ** 2) -
    brake * 12;
  const ax = clamp(drive, -g, 0.88 * g),
    load = clamp(0.53 - ax * 0.019, 0.32, 0.72),
    cap = Math.sqrt(Math.max(0, g * g - ax * ax * 0.85));
  const lf = 0.47 * L,
    lr = L - lf;
  const front =
    load *
    cap *
    Math.tanh(10 * (c.steer - Math.atan2(c.lat + lf * c.r, Math.max(v, 3))));
  const back =
    (1 - load) *
    cap *
    Math.tanh(-12 * Math.atan2(c.lat - lr * c.r, Math.max(v, 3)));
  const blend = clamp((v - 3) / 5, 0, 1),
    kin = (v * Math.tan(c.steer)) / L;
  c.lat += dt * (front + back - v * c.r);
  c.r += (dt * (front * lf - back * lr)) / (0.222 * L * L);
  c.r = blend * c.r + (1 - blend) * kin;
  c.lat = blend * c.lat + (1 - blend) * kin * lr;
  c.v = clamp(
    v + dt * (ax - resist - spec.drag * v * v + Math.min(0, c.r * c.lat)),
    0,
    60,
  );
  const a = point(t, c.s).a,
    curvature = point(t, c.s + 1).a - a;
  const ds =
    ((c.v * Math.cos(c.yaw) - c.lat * Math.sin(c.yaw)) * dt) /
    (1 - curvature * c.x);
  c.s += ds;
  c.x += (c.v * Math.sin(c.yaw) + c.lat * Math.cos(c.yaw)) * dt;
  c.yaw = clamp(c.yaw + c.r * dt - curvature * ds, -0.88, 0.88);
  // Soft verges return the car instead of trapping it against scenery.
  const limit = t.width / 2 + 0.95;
  if (Math.abs(c.x) > limit) {
    const side = Math.sign(c.x);
    c.x = side * limit;
    c.yaw = -side * 0.065;
    c.lat = 0;
    c.r = 0;
    c.v *= 0.96;
  }
  c.vz -= dt * (108 * c.lift + 10 * c.vz);
  c.lift += dt * c.vz;
  c.twist -= dt * (80 * c.roll + 10 * c.twist + 0.29 * (front + back));
  c.roll += dt * c.twist;
  c.time += dt;
  if (c.s >= t.length) {
    c.done = true;
    c.time -= (dt * (c.s - t.length)) / ds;
    c.s = t.length;
  }
}
