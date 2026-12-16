import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { TOTP } from "otpauth";
import bridge from "./api/bridge.js";
import { gateway } from "./vps-api.js";
import { createApp } from "./server.js";

test("Vercel bridge: only approved routes, origin, private gateway and secure sessions", async (t) => {
  const origin = "https://boargames-gamma.vercel.app",
    dir = mkdtempSync(tmpdir() + "/boar-");
  const app = createApp(origin, dir),
    server = gateway(app, origin, dir);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const local = "http://127.0.0.1:" + server.address().port;
  const key = readFileSync(dir + "/proxy-key", "utf8").trim();
  const real = global.fetch;
  t.after(() => {
    server.close();
    app.locals.close();
    rmSync(dir, { recursive: true });
  });
  assert.equal((await real(local + "/api/me")).status, 404);
  assert.equal(
    (await real(local + "/", { headers: { "x-boar-key": key } })).status,
    404,
  );
  process.env.BOARGAMES_API_URL = "https://tunnel.example";
  process.env.BOARGAMES_PROXY_KEY = key;
  t.mock.method(global, "fetch", async (url, opts) => {
    assert.equal(url.origin, "https://tunnel.example");
    assert.ok(!opts.headers.cookie?.includes("unrelated"));
    return real(local + url.pathname, opts);
  });
  let cookie = "";
  async function call(route, body, expected = 200, from = origin) {
    const req = {
      method: body ? "POST" : "GET",
      body,
      query: { route },
      headers: {
        host: new URL(origin).host,
        origin: from,
        cookie: "unrelated=123; " + cookie,
        "x-vercel-forwarded-for": "192.0.2.1",
        "content-type": "application/json",
      },
    };
    const res = {
      status(s) {
        assert.equal(s, expected);
        return this;
      },
      json(x) {
        return x;
      },
      setHeader(k, v) {
        if (k === "Set-Cookie") {
          assert.match(v, /HttpOnly; Secure; SameSite=Strict/);
          cookie = v.split(";")[0];
        }
      },
    };
    return bridge(req, res);
  }
  await call("../other", null, 404);
  await call("logout", {}, 403, "https://other.example");
  const reg = await call("auth", {
    mode: "register",
    alias: "Example",
    email: "example@example.org",
    password: "only-for-testing",
  });
  await call("verify", {
    id: reg.id,
    code: new TOTP({ secret: reg.secret }).generate(),
  });
  assert.equal((await call("me")).alias, "Example");
  assert.deepEqual(await call("board/potholes"), []);
  await call("logout", {});
  assert.deepEqual(await call("me"), {});
});
