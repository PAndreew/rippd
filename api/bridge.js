import { isIP } from "node:net";

const origin = "https://boargames-gamma.vercel.app";
const read = /^(me|board\/(pharaoh|potholes|afterglow))$/;
const write = /^(auth|nonce|name|verify|logout|start|finish)$/;

// A narrow server-to-server proxy. No browser-supplied upstream URLs, cookies
// from other apps, or arbitrary request / response headers cross this boundary.
export default async function bridge(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (status) =>
    res.status(status).json({ error: "Account service unavailable." });
  const { BOARGAMES_API_URL: target, BOARGAMES_PROXY_KEY: key } = process.env;
  if (!target || !key || !/^[a-f0-9]{64}$/.test(key)) return fail(503);
  if (req.headers.host !== new URL(origin).host) return fail(403);
  const route = req.query.route;
  if (typeof route !== "string") return fail(404);
  const post = req.method === "POST";
  if (post ? !write.test(route) : req.method !== "GET" || !read.test(route))
    return fail(404);
  if (
    post &&
    (req.headers.origin !== origin ||
      !/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
  )
    return fail(403);
  const headers = { "x-boar-key": key };
  const ip =
    req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"];
  if (typeof ip === "string" && isIP(ip)) headers["x-boar-ip"] = ip;
  const cookie = req.headers.cookie?.match(
    /(?:^|;\s*)(__Host-boar=[a-f0-9]{64})(?:;|$)/,
  );
  if (cookie) headers.cookie = cookie[1];
  let body;
  if (post) {
    headers.origin = origin;
    headers["content-type"] = "application/json";
    body = JSON.stringify(req.body);
    if (!body || Buffer.byteLength(body) > 4096) return fail(400);
  }
  try {
    const upstream = new URL(target);
    if (
      upstream.protocol !== "https:" ||
      upstream.username ||
      upstream.password
    )
      return fail(503);
    const response = await fetch(new URL("/api/" + route, upstream), {
      method: req.method,
      headers,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(9000),
    });
    if (!response.headers.get("content-type")?.includes("application/json"))
      return fail(502);
    const data = await response.json();
    const session = response.headers.get("set-cookie");
    if (session?.startsWith("__Host-boar="))
      res.setHeader("Set-Cookie", session);
    return res.status(response.status).json(data);
  } catch {
    return fail(502);
  }
}
