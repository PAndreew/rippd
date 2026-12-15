import assert from "node:assert/strict";
import { car, step, track } from "./physics.js";
const dt = 1 / 120,
  asphalt = track(0),
  dirt = track(1);
function run(t, setup, seconds, steer = 0, brake = 0, speed = 0) {
  const c = car(0, setup);
  c.v = speed;
  for (let n = 0; n < seconds / dt && !c.done; n++) {
    const s = c.s;
    step(t, c, 1 - brake, steer, brake, dt);
    assert.ok(c.s >= s && Number.isFinite(c.x) && c.v >= 0);
  }
  return c;
}
const stock = [3, 3, 3];
for (let t of [asphalt, dirt]) {
  assert.deepEqual(t.objects, track(t.id).objects);
  assert.deepEqual(
    new Set(t.objects.map((o) => o.type)),
    new Set(["hole", "gravel", "bump"]),
  );
  for (let setup of [stock, [1, 1, 1], [5, 5, 5]])
    assert.ok(run(t, setup, 300).done);
}
assert.ok(run(asphalt, [3, 3, 5], 2).v > run(asphalt, [3, 3, 1], 2).v);
assert.ok(
  run(asphalt, [3, 5, 3], 0.3, 1, 0, 17).yaw >
    run(asphalt, [3, 1, 3], 0.3, 1, 0, 17).yaw,
);
assert.ok(run(asphalt, stock, 1, 0, 1, 25).v < run(dirt, stock, 1, 0, 1, 25).v);
function hit(radius, d, type) {
  const c = car(0, [radius, 3, 3]);
  c.v = 22;
  const t = { ...asphalt, objects: [{ s: 3, x: 0, w: 4, h: 2, d, type }] };
  for (let i = 0; i < 36; i++) step(t, c, 0, 0, 0, dt);
  return c.v;
}
for (let type of ["hole", "bump", "gravel"])
  assert.ok(hit(3, 0.3, type) > 0 && hit(3, 0.3, type) < 21.9);
assert.ok(hit(5, 0.25, "hole") > hit(1, 0.25, "hole"));
assert.ok(hit(3, 0.1, "hole") > hit(3, 0.25, "hole"));
// A line through the first break must be cheaper than hitting the bowl.
function cross(x, model, depth) {
  const t = {
    ...asphalt,
    objects: [{ s: 5, x: 0, w: 5, h: 5, d: depth, shape: 2, type: "hole" }],
  };
  const c = car(x, [3, 3, 3, model]);
  c.v = 80 / 3.6;
  while (c.s < 10 && c.time < 4) step(t, c, 0, 0, 0, dt);
  assert.ok(c.s >= 10);
  return c.v;
}
for (let i = 0; i < 3; i++) {
  console.log(
    `Car ${i + 1}, 80 km/h entry: 6 cm → ${Math.round(3.6 * cross(0, i, 0.06))} km/h; 30 cm → ${Math.round(3.6 * cross(0, i, 0.3))} km/h`,
  );
  const deep = cross(0, i, 0.35);
  assert.ok(
    deep > 0 &&
      deep < cross(0, i, 0.15) &&
      cross(0, i, 0.15) < cross(0, i, 0.065),
  );
  assert.ok(
    deep < cross(2.8, i, 0.35) && cross(2.8, i, 0.35) < cross(5, i, 0.35),
  );
}
assert.ok(
  cross(0, 0, 0.33) < cross(0, 1, 0.33) &&
    cross(0, 1, 0.33) < cross(0, 2, 0.33),
);
for (const t of [asphalt, dirt]) {
  const holes = t.objects.filter((o) => o.type === "hole");
  assert.ok(holes.length > 200);
  assert.ok(holes.some((o) => o.w > 7) && holes.some((o) => o.h > 10));
  for (let model = 1; model < 3; model++)
    assert.ok(run(t, [3, 3, 3, model], 360).done);
  console.log(
    `${t.name}: ${holes.length} holes, ${new Set(holes.map((o) => o.shape)).size} rim profiles`,
  );
}
console.log("Stage, physics, tuning and obstacle tests passed.");
