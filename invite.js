import { Peer } from "peerjs";
import { createRoom } from "./room.js";

// Only loaded on the online routes. The fragment never reaches link preview bots.
export function invite(game, start, receive) {
  const id = location.hash.slice(1);
  const guest = !!id;
  const limit = { pharaoh: 5, potholes: 3, snakez: 8 }[game];
  const title = game[0].toUpperCase() + game.slice(1);
  const tease = {
    pharaoh: "Bet you forgot where it was already.",
    potholes: "I’ll save you a spot in my rearview.",
    snakez: "Try not to trip over your own tail.",
  }[game];
  const root = document.body
    .appendChild(document.createElement("div"))
    .attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    dialog {box-sizing:border-box;width:min(92vw,460px);max-height:92dvh;padding:0;border:1px solid #ffffff40;background:#121015;color:white;text-align:center;font:500 16px/1.4 Arial,sans-serif;letter-spacing:normal;text-transform:none;touch-action:pan-y}
    dialog::backdrop {background:#08080af5}
    img {display:block;width:100%;height:auto}
    section {padding:20px} p {margin:0 auto 15px} small {color:#c6becf;display:block;margin:14px 0}
    button,a,input {box-sizing:border-box;display:block;width:100%;padding:12px;margin:8px 0;border:none;border-radius:0;font:italic bold 17px Arial;cursor:pointer;background:#66ff00;color:#111;text-decoration:none}
    input {background:#28242e;color:white;font:14px monospace;user-select:all;cursor:text}
    a {color:#d7b8fa;background:none;font-size:15px} [hidden]{display:none}
  </style><dialog aria-label="${title} online"><img alt="Rippd Rex: ${tease}" src="/invite-${game}.png?v=3"><section>
    <p role="status"></p><div hidden><input readonly aria-label="Invite link"><button id="share">Share invite</button><button id="copy">Copy invite</button></div>
    <button hidden id="go"></button><small>2–${limit} players · Unranked · Direct connection<br>Only play with people you trust. Your network address may be visible to other players.</small><a href="/">Back to lobby</a>
  </section></dialog>`;
  const $ = (s) => root.querySelector(s),
    dialog = $("dialog"),
    status = $("p"),
    go = $("#go");
  dialog.oncancel = (e) => e.preventDefault();
  dialog.showModal();
  let peer,
    timer,
    ended = false,
    playing = false;
  const room = createRoom({
    guest,
    limit,
    receive,
    stop,
    start(session) {
      playing = true;
      dialog.close();
      start(session);
    },
    update(count, seat) {
      const message = guest
        ? "Waiting for the host to start…"
        : count === limit
          ? "Room full."
          : "Share this link with friends and keep this tab open.";
      status.textContent = `${count} / ${limit} players · You’re P${seat + 1}. ${message}`;
      $("div").hidden = guest || count === limit;
      go.hidden = guest || count < 2;
      go.textContent = `Start ${title} with ${count} players`;
    },
  });
  function stop(
    message = "Connection lost. Create a fresh invite to play again.",
  ) {
    if (ended) return;
    ended = true;
    room.close();
    clearTimeout(timer);
    peer?.destroy();
    $("div").hidden = true;
    status.textContent = message;
    go.hidden = false;
    go.textContent = "Try again";
    go.onclick = () => location.reload();
    if (playing && document.querySelector("#finish[open], #modal[open]"))
      return;
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    dialog.showModal();
  }
  function connect(c) {
    if (ended || c.metadata?.game !== game || c.serialization !== "json")
      return c.close();
    room.connect(c);
  }
  function open() {
    go.hidden = true;
    status.textContent = guest ? "Joining game…" : "Creating your invite…";
    if (guest && !/^[a-f0-9]{32}$/.test(id))
      return stop("Invalid invite. Ask for a new link.");
    const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    timer = setTimeout(
      () => stop("Invite service unavailable. Please try again."),
      20000,
    );
    try {
      peer = new Peer("rippd-" + token, { secure: true });
    } catch {
      return stop("This browser cannot connect. Try a recent browser.");
    }
    peer.on("error", (e) => {
      if (!room.connected && (guest || !peer.open))
        stop(
          e.type === "peer-unavailable"
            ? "This invite is no longer available. Ask for a new link."
            : "The invite service could not connect. Try again or switch networks.",
        );
    });
    peer.on("disconnected", () => {
      if (!room.connected) stop();
    });
    peer.on("connection", (c) => (guest ? c.close() : connect(c)));
    peer.on("open", () => {
      clearTimeout(timer);
      if (guest)
        return connect(
          peer.connect("rippd-" + id, {
            serialization: "json",
            reliable: true,
            metadata: { game },
          }),
        );
      const url = location.origin + location.pathname + "?online#" + token;
      const text = `${tease} Play ${title} with me on Rippd!`;
      $("input").value = url;
      $("input").onclick = (e) => e.target.select();
      $("#share").hidden = !navigator.share;
      $("#share").onclick = async () => {
        try {
          await navigator.share({ title: `Rippd · ${title}`, text, url });
        } catch (e) {
          if (e.name !== "AbortError")
            status.textContent =
              "Sharing unavailable. Copy the invite instead.";
        }
      };
      $("#copy").onclick = async () => {
        try {
          await navigator.clipboard.writeText(text + "\n" + url);
          $("#copy").textContent = "Invite copied!";
        } catch {
          $("input").select();
          status.textContent =
            "Copy the selected link and send it to your friend.";
        }
      };
      go.onclick = room.launch;
      room.roster();
    });
  }
  window.addEventListener("pagehide", () => peer?.destroy());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  if (guest) {
    status.textContent = "You’ve been challenged to " + title + ".";
    go.textContent = "Join game";
    go.hidden = false;
    go.onclick = open;
  } else open();
}
