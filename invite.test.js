import test from "node:test";
import assert from "node:assert/strict";
import { seeded } from "./random.js";
import { start, move, neighbors } from "./game.js";
import { Arena } from "./snakez/arena.js";

test("online hunts replay the same deal and alternate the same turns", () => {
  const deal = () => start(2, 12, false, seeded(0xffffffff));
  const host = deal(),
    guest = deal();
  const pick = seeded(5);
  for (let i = 0; i < 80; i++) {
    const legal = neighbors(host.gap);
    const tile = legal[Math.floor(pick() * legal.length)];
    assert.deepEqual(move(host, tile), move(guest, tile));
    assert.deepEqual(host, guest);
  }
});

test("Snakez replays host steering ticks with identical spawns and trails", () => {
  const arena = () =>
    new Arena(800, 640, {
      count: 2,
      speed: 140,
      walls: true,
      gaps: true,
      powers: ["bomb", "ghost"],
      random: seeded(0),
    });
  const a = arena(),
    b = arena();
  for (let i = 0; i < 200; i++) {
    const turns = [i % 20 === 0 ? 1 : 0, i < 80 ? -1 : 0];
    a.step(turns);
    b.step(turns);
  }
  assert.deepEqual(a.riders, b.riders);
  assert.deepEqual(a.items, b.items);
  assert.deepEqual(a.cells, b.cells);
});
