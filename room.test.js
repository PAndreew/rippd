import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createRoom } from "./room.js";

// Model ordered data channels without contacting the public signaling service.
function client(guest, limit) {
  const state = { messages: [] };
  state.room = createRoom({
    guest,
    limit,
    update(count, seat) {
      Object.assign(state, { count, seat });
    },
    start(session) {
      state.session = session;
    },
    receive(data, from) {
      state.messages.push({ data, from });
      return data === "valid";
    },
    stop(reason) {
      state.reason = reason;
      state.room.close();
    },
  });
  return state;
}
function join(host, limit = 3) {
  const guest = client(true, limit);
  const a = new EventEmitter(),
    b = new EventEmitter();
  a.send = (data) => b.emit("data", data);
  b.send = (data) => a.emit("data", data);
  a.close = b.close = () => {
    a.emit("close");
    b.emit("close");
  };
  host.room.connect(a);
  guest.room.connect(b);
  a.open = b.open = true;
  b.emit("open");
  a.emit("open");
  guest.leave = a.close;
  return guest;
}

test("waiting room frees seats, rejects overflow and locks when started", () => {
  const host = client(false, 3);
  host.room.launch();
  assert.equal(host.session, undefined);
  const first = join(host),
    second = join(host);
  assert.match(join(host).reason, /full/);
  first.leave();
  assert.equal(second.seat, 1);
  const third = join(host);
  host.room.launch();
  assert.deepEqual(
    [host, second, third].map((c) => c.session.seat),
    [0, 1, 2],
  );
  assert.equal(second.session.seed, third.session.seed);
  assert.equal(host.session.count, 3);
  assert.match(join(host).reason, /already started/);
});

test("relay assigns the sender, validates before forwarding and never echoes", () => {
  const host = client(false, 8);
  const guests = Array.from({ length: 7 }, () => join(host, 8));
  host.room.launch();
  const last = guests.at(-1);
  last.session.send({ from: 0, data: "spoofed" });
  assert.equal(host.messages[0].from, 7);
  last.session.send("valid");
  assert.deepEqual(last.messages, []);
  host.session.send("tick");
  for (const guest of guests.slice(0, -1))
    assert.deepEqual(guest.messages, [
      { from: 7, data: "valid" },
      { from: 0, data: "tick" },
    ]);
  last.leave();
  assert.match(host.reason, /Player 8/);
});
