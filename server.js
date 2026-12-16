import express from "express";
import { gateway } from "./vps-api.js";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { promisify } from "node:util";
import { homedir } from "node:os";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { TOTP } from "otpauth";
import QRCode from "qrcode";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { fleet, stages } from "./potholes/physics.js";

const token = () => randomBytes(32).toString("hex"),
  hash = (s) => createHash("sha256").update(s).digest("hex");
const derive = (pwd, salt) =>
  promisify(scrypt)(pwd, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 160 * 1024 ** 2,
  });
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const day = 86400000;
function check(ok, message = "Invalid request.", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { codeStatus: status });
}
function integer(n, min, max) {
  check(Number.isInteger(n) && n >= min && n <= max);
  return n;
}
export function result(game, b) {
  const players = integer(
    b.players,
    game === "afterglow" ? 2 : 1,
    { pharaoh: 5, potholes: 3, afterglow: 8 }[game],
  );
  if (game === "pharaoh") {
    check([12, 36].includes(b.deck));
    const cards = integer(b.cards, 0, b.deck);
    const points = Array.from(
      { length: b.deck },
      (_, i) => 1 + Math.floor(i / 12) + (i % 4 === 3 ? 1 : 0),
    ).sort((a, b) => a - b);
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    return [
      `${b.deck} cards · ${players}P`,
      integer(
        b.points,
        sum(points.slice(0, cards)),
        sum(points.slice(b.deck - cards)),
      ),
      cards,
      `${cards} found`,
    ];
  }
  if (game === "potholes") {
    const holes = integer(b.holes, 0, 5000);
    return [
      stages[integer(b.track, 0, stages.length - 1)].name,
      integer(b.ms, 10000, 86400000),
      holes,
      `${fleet[integer(b.model, 0, fleet.length - 1)].name} · ${holes} hits · ${players}P`,
    ];
  }
  check(game === "afterglow" && [90, 140, 200, 270].includes(b.speed));
  return [
    `${players}P · ${{ 90: "Slow", 140: "Normal", 200: "Fast", 270: "Turbo" }[b.speed]}`,
    integer(b.rounds, 0, 3) === 3 ? 1 : 0,
    b.rounds,
    "",
  ];
}
export function createApp(origin, dir, google = "") {
  const secure = origin.startsWith("https:");
  check(
    secure ||
      /^http:\/\/(localhost|127\.0\.0\.1|100\.114\.84\.17):\d+$/.test(origin),
  );
  check(
    !google ||
      secure ||
      ["localhost", "127.0.0.1"].includes(new URL(origin).hostname),
    "Google requires HTTPS or localhost.",
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = dir + "/key";
  if (!existsSync(file)) {
    check(!existsSync(dir + "/games.sqlite"), "Missing encryption key");
    writeFileSync(file, randomBytes(32), { mode: 0o600, flag: "wx" });
  }
  const key = readFileSync(file);
  function encrypt(secret) {
    const iv = randomBytes(12),
      c = createCipheriv("aes-256-gcm", key, iv);
    return Buffer.concat([iv, c.update(secret), c.final(), c.getAuthTag()]);
  }
  function decrypt(blob) {
    const c = createDecipheriv("aes-256-gcm", key, blob.slice(0, 12));
    c.setAuthTag(blob.slice(-16));
    return Buffer.concat([c.update(blob.slice(12, -16)), c.final()]).toString();
  }
  const db = new DatabaseSync(dir + "/games.sqlite");
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,identity TEXT UNIQUE,alias TEXT COLLATE NOCASE UNIQUE,salt TEXT,pwd BLOB,secret BLOB,lastStep INTEGER,recovery TEXT);
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
 CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY,sid TEXT REFERENCES sessions ON DELETE CASCADE,game TEXT,started INTEGER);
 CREATE TABLE IF NOT EXISTS scores(uid INTEGER REFERENCES users,game TEXT,division TEXT,value INTEGER,tie INTEGER,detail TEXT,at INTEGER);
 CREATE INDEX IF NOT EXISTS board ON scores(game,division,uid);`);
  const query = (sql) => db.prepare(sql),
    app = express();
  app.disable("x-powered-by");
  const pending = new Map();
  function challenge(data) {
    check(pending.size < 2000, "Try again later.", 429);
    const id = token();
    pending.set(id, { ...data, expires: Date.now() + 300000, tries: 0 });
    return id;
  }
  function cleanup() {
    const now = Date.now();
    for (const [id, p] of pending) if (p.expires <= now) pending.delete(id);
    query("DELETE FROM sessions WHERE expires<=?").run(now);
    query("DELETE FROM runs WHERE started<?").run(now - day);
  }
  cleanup();
  const timer = setInterval(cleanup, 60000);
  timer.unref();
  app.locals.close = () => {
    clearInterval(timer);
    db.close();
  };
  const cookie = secure ? "__Host-boar" : "boar8183",
    options = {
      secure,
      httpOnly: true,
      sameSite: "strict",
      path: secure ? "/" : "/api",
    };
  if (secure) app.set("trust proxy", "loopback");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
    });
    next();
  });
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      check(req.headers.host === new URL(origin).host, "Wrong host.", 403);
      if (req.method !== "GET")
        check(
          req.headers.origin === origin && req.is("application/json"),
          "Wrong origin.",
          403,
        );
      const sid = hash(
        req.headers.cookie
          ?.split("; ")
          .find((v) => v.startsWith(cookie + "="))
          ?.slice(cookie.length + 1) || "",
      );
      req.sid = sid;
      req.user = query(
        "SELECT uid,alias FROM sessions JOIN users ON users.id=uid WHERE sessions.id=? AND expires>?",
      ).get(sid, Date.now());
      next();
    },
    express.json({ limit: "4kb" }),
  );
  const clientKey = (req) =>
    ipKeyGenerator(req.boarIP || req.ip || "127.0.0.1");
  const limit = rateLimit({
    keyGenerator: clientKey,
    windowMs: 600000,
    limit: 40,
    message: { error: "Too many attempts. Try again in ten minutes." },
  });
  app.get("/api/me", (req, res) =>
    res.json({ alias: req.user?.alias, google: google || undefined }),
  );
  app.post("/api/nonce", limit, (req, res) =>
    res.json({ nonce: challenge({ nonce: true }) }),
  );
  let active = 0;
  app.post("/api/auth", limit, async (req, res) => {
    const { email, password, alias, mode, credential, nonce } = req.body;
    let identity,
      salt = null,
      pwd = null;
    if (mode === "google") {
      const n = pending.get(nonce);
      pending.delete(nonce);
      check(google && n?.nonce && n.expires > Date.now());
      const verified = await jwtVerify(credential, keys, {
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: google,
        algorithms: ["RS256"],
        requiredClaims: ["sub", "exp"],
      }).catch(() => null);
      check(
        verified?.payload.nonce === nonce &&
          verified.payload.email_verified === true,
        "Google verification failed.",
        401,
      );
      identity = "google:" + verified.payload.sub;
    } else {
      check(
        ["login", "register"].includes(mode) &&
          typeof email === "string" &&
          email.length <= 254 &&
          /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) &&
          typeof password === "string" &&
          password.length >= 12 &&
          password.length <= 256,
        "Use a valid email and a 12–256 character password.",
      );
      identity = "email:" + email.toLowerCase();
    }
    const user = query("SELECT * FROM users WHERE identity=?").get(identity);
    if (mode !== "google") {
      check(active < 2, "Server busy. Try again shortly.", 429);
      active++;
      try {
        salt = user?.salt || token();
        pwd = await derive(password, salt);
      } finally {
        active--;
      }
      if (mode === "login")
        check(
          user && timingSafeEqual(user.pwd, pwd),
          "Incorrect email or password.",
          401,
        );
      else check(!user, "Registration unavailable. Try signing in.");
    }
    if (user) return res.json({ id: challenge({ uid: user.id }) });
    if (mode === "google")
      return res.json({ chooseName: challenge({ googleIdentity: identity }) });
    return enroll(res, { alias, identity, salt, pwd });
  });
  app.post("/api/name", limit, (req, res) => {
    const { id, alias } = req.body,
      p = pending.get(id);
    check(
      p?.googleIdentity && p.expires > Date.now(),
      "Google sign-in expired.",
      401,
    );
    return enroll(
      res,
      { alias, identity: p.googleIdentity, salt: null, pwd: null },
      id,
    );
  });
  async function enroll(res, { alias, identity, salt, pwd }, googleTicket) {
    check(
      typeof alias === "string" &&
        /^[\w-]{3,20}$/.test(alias) &&
        !query("SELECT id FROM users WHERE alias=?").get(alias),
      "Choose an available player name (3–20 letters, digits, _ or -).",
    );
    if (googleTicket) pending.delete(googleTicket);
    const otp = new TOTP({ issuer: "BoarGames", label: alias });
    const secret = otp.secret.base32;
    res.json({
      id: challenge({ identity, alias, salt, pwd, secret }),
      secret,
      qr: await QRCode.toDataURL(otp.toString(), { width: 230 }),
    });
  }
  app.post("/api/verify", limit, (req, res) => {
    const { id, code } = req.body,
      p = pending.get(id);
    check(
      p && (p.secret || p.uid) && p.expires > Date.now() && ++p.tries <= 5,
      "Challenge expired. Start again.",
      401,
    );
    const user = p.uid
      ? query("SELECT * FROM users WHERE id=?").get(p.uid)
      : null;
    const otp = new TOTP({ secret: user ? decrypt(user.secret) : p.secret });
    const now = Date.now();
    const delta =
      typeof code === "string" && /^\d{6}$/.test(code)
        ? otp.validate({ token: code, window: 1, timestamp: now })
        : null;
    const step = Math.floor(now / 30000) + delta;
    const backup =
      user && typeof code === "string" && user.recovery === hash(code);
    check(
      backup || (delta !== null && (!user || step > user.lastStep)),
      "Invalid or already used code. Try the next code.",
      401,
    );
    pending.delete(id);
    let uid = p.uid,
      recovery;
    if (!user || backup) recovery = token().slice(0, 24);
    if (!user) {
      const row = query(
        "INSERT OR IGNORE INTO users(identity,alias,salt,pwd,secret,lastStep,recovery) VALUES(?,?,?,?,?,?,?)",
      ).run(
        p.identity,
        p.alias,
        p.salt,
        p.pwd,
        encrypt(p.secret),
        step,
        hash(recovery),
      );
      check(row.changes, "Account or name already registered.");
      uid = row.lastInsertRowid;
    } else if (backup)
      query("UPDATE users SET recovery=? WHERE id=?").run(hash(recovery), uid);
    else query("UPDATE users SET lastStep=? WHERE id=?").run(step, uid);
    const session = token();
    query("DELETE FROM sessions WHERE id=?").run(req.sid);
    query("INSERT INTO sessions VALUES(?,?,?)").run(
      hash(session),
      uid,
      now + 7 * day,
    );
    res
      .cookie(cookie, session, { ...options, maxAge: 7 * day })
      .json({ alias: user?.alias || p.alias, recovery });
  });
  app.post("/api/logout", (req, res) => {
    query("DELETE FROM sessions WHERE id=?").run(req.sid);
    res.clearCookie(cookie, options).json({});
  });
  const games = ["pharaoh", "potholes", "afterglow"];
  app.post(
    "/api/start",
    rateLimit({ keyGenerator: clientKey, windowMs: 60000, limit: 60 }),
    (req, res) => {
      const { game } = req.body;
      check(games.includes(game));
      if (!req.user) return res.json({});
      const id = token();
      query("INSERT INTO runs VALUES(?,?,?,?)").run(
        id,
        req.sid,
        game,
        Date.now(),
      );
      res.json({ id });
    },
  );
  app.post("/api/finish", (req, res) => {
    check(req.user && typeof req.body.id === "string");
    const run = query("SELECT * FROM runs WHERE id=? AND sid=?").get(
      req.body.id,
      req.sid,
    );
    check(run && Date.now() - run.started < day, "Run expired.");
    const values = result(run.game, req.body);
    if (run.game === "potholes")
      check(Date.now() - run.started >= values[1] - 2000);
    db.exec("BEGIN");
    try {
      query("INSERT INTO scores VALUES(?,?,?,?,?,?,?)").run(
        req.user.uid,
        run.game,
        ...values,
        Date.now(),
      );
      query("DELETE FROM runs WHERE id=?").run(run.id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.json({ saved: true });
  });
  app.get("/api/board/:game", (req, res) => {
    const game = req.params.game;
    check(games.includes(game));
    const order =
      game === "potholes" ? "value ASC,tie ASC" : "value DESC,tie DESC";
    const source =
      game === "afterglow"
        ? `SELECT uid,division,sum(value) value,sum(tie) tie,count(*) detail,min(at) at FROM scores WHERE game=? GROUP BY uid,division`
        : `SELECT * FROM (SELECT *,row_number() OVER(PARTITION BY division,uid ORDER BY ${order},at) best FROM scores WHERE game=?) WHERE best=1`;
    res.json(
      query(
        `WITH bests AS (${source}), ranked AS (SELECT *,row_number() OVER(PARTITION BY division ORDER BY ${order},at,uid) pos FROM bests) SELECT alias,division,value,tie,detail,pos FROM ranked JOIN users ON uid=users.id WHERE pos<=20 ORDER BY division,pos`,
      ).all(game),
    );
  });
  app.use("/api", (req, res) => res.sendStatus(404));
  app.get(["/afterglow", "/afterglow/index.html"], (req, res) =>
    res.redirect(308, "/snakez/"),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (!err.codeStatus && !err.status) console.error(err.name, err.code);
    res
      .status(err.codeStatus || err.status || 500)
      .json({ error: err.codeStatus ? err.message : "Request failed." });
  });
  return app;
}
if (import.meta.main) {
  process.umask(0o077);
  const origin = process.env.ORIGIN || "http://127.0.0.1:8183";
  const url = new URL(origin);
  const dir = process.env.DATA_DIR || homedir() + "/.local/share/boargames";
  const vercel = process.env.VERCEL_API_PORT;
  const socket = process.env.VERCEL_API_SOCKET;
  if (vercel || socket) {
    const site = "https://boargames-gamma.vercel.app";
    const api = createApp(site, dir, process.env.GOOGLE_CLIENT_ID);
    if (vercel)
      gateway(api, site, dir).listen(Number(vercel), "127.0.0.1", () =>
        console.log("API gateway on loopback", vercel),
      );
    if (socket)
      gateway(api, site, dir).listen(socket, () =>
        console.log("API gateway socket ready"),
      );
  }
  createApp(
    origin,
    dir,
    vercel || socket ? "" : process.env.GOOGLE_CLIENT_ID,
  ).listen(
    Number(process.env.PORT || url.port || 8183),
    process.env.BIND || url.hostname,
    () => console.log("BoarGames", origin),
  );
}
