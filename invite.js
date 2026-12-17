import { Peer } from "peerjs";

// Only loaded on the online routes. The fragment never reaches link preview bots.
export function invite(game, start, receive) {
  const id = location.hash.slice(1);
  const guest = !!id;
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
    button,a,input {box-sizing:border-box;display:block;width:100%;padding:12px;margin:8px 0;border:none;font:italic bold 17px Arial;cursor:pointer;background:#66ff00;color:#111;text-decoration:none}
    input {background:#28242e;color:white;font:14px monospace;user-select:all;cursor:text}
    a {color:#d7b8fa;background:none;font-size:15px} [hidden]{display:none}
  </style><dialog aria-label="${title} online"><img alt="Rippd Rex: ${tease}" src="/invite-${game}.png?v=2"><section>
    <p role="status"></p><div hidden><input readonly aria-label="Invite link"><button id="share">Share invite</button><button id="copy">Copy invite</button></div>
    <button hidden id="go"></button><small>1 vs 1 · Unranked · Direct connection<br>Only play with people you trust. Your network address may be visible to the other player.</small><a href="/">Back to lobby</a>
  </section></dialog>`;
  const $ = (s) => root.querySelector(s),
    dialog = $("dialog"),
    status = $("p"),
    go = $("#go");
  dialog.oncancel = (e) => e.preventDefault();
  dialog.showModal();
  let peer,
    channel,
    timer,
    ended = false,
    playing = false;
  const send = (data) => {
    if (channel?.open && !ended) channel.send(data);
  };
  function stop(
    message = "Connection lost. Create a fresh invite to play again.",
  ) {
    if (ended) return;
    ended = true;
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
  function enter(seed) {
    playing = true;
    dialog.close();
    start({ guest, send, seed });
  }
  function connect(c) {
    if (
      channel ||
      ended ||
      c.metadata?.game !== game ||
      c.serialization !== "json"
    ) {
      c.close();
      return;
    }
    channel = c;
    timer = setTimeout(
      () => stop("Could not connect. Check the invite or try another network."),
      20000,
    );
    c.on("error", () => stop());
    c.on("close", () => stop());
    c.on("open", () => {
      clearTimeout(timer);
      $("div").hidden = true;
      status.textContent = guest
        ? "Connected as P2. Waiting for the host to start…"
        : "Player 2 is here. You’re P1.";
      if (!guest) {
        go.hidden = false;
        go.textContent = "Start " + title;
        go.onclick = () => {
          const seed = crypto.getRandomValues(new Uint32Array(1))[0];
          send({ seed });
          enter(seed);
        };
      }
    });
    c.on("data", (data) => {
      if (ended) return;
      if (playing) receive(data);
      else if (guest && Number.isInteger(data?.seed)) enter(data.seed);
    });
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
      if (!channel?.open)
        stop(
          e.type === "peer-unavailable"
            ? "This invite is no longer available. Ask for a new link."
            : "The invite service could not connect. Try again or switch networks.",
        );
    });
    peer.on("disconnected", () => {
      if (!channel?.open) stop();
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
      $("div").hidden = false;
      status.textContent =
        "Send this invite to one friend. Keep this tab open while you wait.";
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
