import test from "node:test";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { TOTP } from "otpauth";
import { createApp, result } from "./server.js";

test("guests, two factors, run ownership, rankings and persistence", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/boar-");
  let origin,
    app,
    server,
    cookie = "";
  async function open() {
    server = createServer().listen(0, "127.0.0.1");
    await once(server, "listening");
    origin = "https://127.0.0.1:" + server.address().port;
    app = createApp(origin, dir);
    server.on("request", app);
  }
  function close() {
    server.close();
    app.locals.close();
  }
  await open();
  t.after(() => {
    close();
    rmSync(dir, { recursive: true });
  });
  async function call(path, body, status = 200) {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method: body ? "POST" : "GET",
        headers: { cookie, origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    const data = await r.json();
    assert.equal(r.status, status, data.error);
    if (r.headers.has("set-cookie")) {
      assert.match(
        r.headers.get("set-cookie"),
        /HttpOnly; Secure; SameSite=Strict/,
      );
      cookie = r.headers.get("set-cookie").split(";")[0];
    }
    return data;
  }
  assert.deepEqual(await call("start", { game: "pharaoh" }), {});
  const login = {
    mode: "login",
    email: "one@example.org",
    password: "test-password-only",
  };
  const registration = await call("auth", {
    ...login,
    mode: "register",
    alias: "One",
  });
  const code = new TOTP({ secret: registration.secret }).generate();
  await call("verify", { id: registration.id, code: "bad" }, 401);
  assert.deepEqual(await call("me"), {});
  const { recovery } = await call("verify", { id: registration.id, code });
  assert.equal((await call("me")).alias, "One");
  const { id } = await call("start", { game: "pharaoh" });
  const hunt = { id, players: 1, deck: 12, cards: 4, points: 6 };
  await call("finish", { ...hunt, points: 30 }, 400);
  await call("finish", hunt);
  await call("finish", hunt, 400);
  for (const rounds of [3, 2]) {
    const { id } = await call("start", { game: "afterglow" });
    await call("finish", { id, players: 2, speed: 140, rounds });
  }
  const [match] = await call("board/afterglow");
  assert.deepEqual([match.value, match.tie, match.detail], [1, 5, 2]);
  const race = await call("start", { game: "potholes" });
  await call(
    "finish",
    { ...race, players: 1, ms: 60000, holes: 1, model: 0, track: 0 },
    400,
  );
  await call("logout", {});
  await call("finish", hunt, 400);
  close();
  await open();
  const [best] = await call("board/pharaoh");
  assert.equal(best.alias, "One");
  assert.equal(best.value, 6);
  assert.ok(!JSON.stringify(best).includes("@"));
  const next = await call("auth", login);
  await call("verify", { id: next.id, code }, 401);
  const rotated = await call("verify", { id: next.id, code: recovery });
  assert.notEqual(rotated.recovery, recovery);
  const other = await call("auth", login);
  await call("verify", { id: other.id, code: recovery }, 401);
});
test("race labels come from game data", () => {
  assert.deepEqual(
    result("potholes", { players: 2, model: 1, holes: 3, track: 0, ms: 74123 }),
    ["Pine Pass", 74123, 3, "Kestrel X · 3 hits · 2P"],
  );
});
