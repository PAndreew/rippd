import { createServer } from "node:http";
import { timingSafeEqual, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";

// Only this listener belongs behind Funnel. Never expose the private game server.
export function gateway(app, origin, dir) {
  const file = dir + "/proxy-key";
  if (!existsSync(file))
    writeFileSync(file, randomBytes(32).toString("hex") + "\n", {
      mode: 0o600,
      flag: "wx",
    });
  const key = Buffer.from(readFileSync(file, "utf8").trim());
  if (!/^[a-f0-9]{64}$/.test(key.toString())) throw Error("Invalid proxy key");
  const host = new URL(origin).host;
  return createServer((req, res) => {
    const supplied = Buffer.from(req.headers["x-boar-key"] || "");
    if (
      !/^\/api\/[a-z]+(?:\/[a-z]+)?$/.test(req.url) ||
      supplied.length !== key.length ||
      !timingSafeEqual(supplied, key)
    ) {
      res.writeHead(404, { "Cache-Control": "no-store" });
      return res.end();
    }
    const ip = req.headers["x-boar-ip"];
    delete req.headers["x-boar-key"];
    delete req.headers["forwarded"];
    delete req.headers["x-forwarded-for"];
    if (typeof ip === "string" && isIP(ip)) req.headers["x-forwarded-for"] = ip;
    req.headers.host = host;
    app(req, res);
  });
}
