export async function api(path, body) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Rankings unavailable.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Please try again later.");
  return data;
}
// A ticket belongs to the session at kickoff, never whoever logs in afterwards.
export function begin(game) {
  if (
    import.meta.env.MODE === "standalone" ||
    !location.protocol.startsWith("http")
  )
    return;
  return api("start", { game }).catch(() => ({}));
}
export async function finish(ticket, stats) {
  const { id } = (await ticket) || {};
  if (!id) return;
  let message = "P1 · Result saved";
  try {
    await api("finish", { id, ...stats });
  } catch {
    message = "P1 · Result not saved";
  }
  const note = document.createElement("div");
  note.textContent = message;
  note.style.cssText =
    "position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);padding:8px 16px;font:600 14px sans-serif;background:#19191c;color:#f9ad62;border:1px solid #ffffff30;border-radius:20px;z-index:9999;pointer-events:none;white-space:nowrap";
  (document.querySelector("dialog[open]") || document.body).append(note);
  setTimeout(() => note.remove(), 3500);
}
