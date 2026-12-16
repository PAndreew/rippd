import test from "node:test";
import assert from "node:assert/strict";
import { Arena, blast } from "./arena.js";
function setup(opts = {}) {
  const a = new Arena(640, 640, {
    count: 2,
    speed: 100,
    walls: true,
    gaps: false,
    powers: [],
    ...opts,
  });
  Object.assign(a.riders[0], { x: 100, y: 100, angle: 0 });
  Object.assign(a.riders[1], { x: 100, y: 500, angle: 0 });
  return a;
}
function advance(a, n) {
  for (let i = 0; i < n; i++) a.step([]);
}
function barrier(a, x) {
  a.mark({ id: 1, x, y: 100 });
}
test("walls kill; open edges wrap", () => {
  for (const walls of [false, true]) {
    let a = setup({ walls });
    a.riders[0].x = 639;
    a.step([]);
    assert.equal(a.riders[0].alive, !walls);
    if (!walls) assert.equal(a.riders[0].x, 1);
  }
});
test("bomb removes only trails within the radius and opens a path", () => {
  let a = setup();
  barrier(a, 140);
  barrier(a, 104 + blast + 1);
  a.items.push({ x: 104, y: 100, type: "bomb", expires: 10 });
  advance(a, 30);
  assert.ok(a.riders[0].alive);
  advance(a, 25);
  assert.ok(!a.riders[0].alive);
});
test("ghost phases through trails and walls; its own trail solidifies after 4s", () => {
  let a = setup();
  const r = a.riders[0];
  r.x = 600;
  a.mark(r);
  barrier(a, 630);
  a.items.push({ x: 610, y: 100, type: "ghost", expires: 10 });
  advance(a, 30);
  assert.equal(r.x, 20);
  assert.ok(r.alive);
  const crossing = { id: 1, x: 600, y: 100 };
  assert.ok(!a.blocked(crossing));
  advance(a, 173);
  assert.ok(a.blocked(crossing));
  barrier(a, r.x + 6);
  a.step([]);
  assert.ok(!r.alive);
});
test("gap leaves room for a crossing, continuous mode does not", () => {
  for (const gaps of [false, true]) {
    let a = setup({ gaps });
    a.riders[0].solid = 3;
    advance(a, 22);
    assert.equal(a.blocked({ x: 120, y: 100, id: 1 }), !gaps);
    assert.ok(a.blocked({ x: 142, y: 100, id: 1 }));
  }
});
test("head-on collision eliminates both simultaneously", () => {
  let a = setup();
  Object.assign(a.riders[1], { x: 110, y: 100, angle: Math.PI });
  assert.deepEqual(a.step([]), []);
});
test("only enabled pickups spawn", () => {
  for (const powers of [[], ["ghost"], ["bomb"], ["bomb", "ghost"]]) {
    let a = setup({ powers });
    a.next = { bomb: 0, ghost: 0 };
    advance(a, 1);
    assert.deepEqual(a.items.map((i) => i.type).sort(), powers);
  }
});
test("eight different riders and self collisions", () => {
  const a = setup({ count: 8 });
  assert.equal(new Set(a.riders.map((r) => r.color)).size, 8);
  for (let i = 0; i < 120; i++) a.step([1]);
  assert.ok(!a.riders[0].alive);
});
