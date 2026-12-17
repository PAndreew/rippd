import { api } from "../ranking.js";
import "./club.css";
const $ = (s) => document.querySelector(s),
  panel = $("#panel"),
  content = $("#content");
let me;
function report(e) {
  $("#error").textContent = e.message;
}
function show(html, mode = "") {
  panel.dataset.mode = mode;
  content.innerHTML = html;
  $("#error").textContent = "";
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
$("#close").onclick = () => panel.close();
function status(user) {
  me = { ...user, google: me?.google || user.google };
  $("#club").hidden = false;
  $("#account").textContent = user.alias
    ? `${user.alias} · Sign out`
    : "Sign in / Join";
  $("#status").textContent = user.alias
    ? "Player 1 is ranked in new games. Other seats are guests. Sign out for all-guest play."
    : "Play as guests, or sign in to rank Player 1.";
}
api("me")
  .then(status)
  .catch(() => {});
$("#account").onclick = async () => {
  if (!me.alias) return auth(false);
  try {
    await api("logout", {});
    status({});
  } catch (e) {
    show("<h3>Sign out failed</h3>");
    report(e);
  }
};
function auth(join) {
  show(
    `<h3${join ? ' class="create-account"' : ""}>${join ? "Create account" : "Sign in"}</h3><p>Use your authenticator app for the second step.</p><form>${join ? '<label>Public player name<input name="alias" autocomplete="nickname" required pattern="[A-Za-z0-9_\\-]{3,20}" placeholder="3–20 letters, digits, _ or -"></label>' : ""}<label>Email<input type="email" name="email" autocomplete="email" required maxlength="254"></label><label>Password<input type="password" name="password" autocomplete="${join ? "new" : "current"}-password" required minlength="12" maxlength="256" placeholder="At least 12 characters"></label><button class="primary">Continue</button></form><button id="switch"${join ? "" : ' class="create-account"'}>${join ? "Already registered? Sign in" : "Create account"}</button><div id="google"></div>`,
    "auth",
  );
  $("#switch").onclick = () => auth(!join);
  const form = $("form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const data = await api("auth", {
        mode: join ? "register" : "login",
        ...Object.fromEntries(new FormData(form)),
      });
      if (form.isConnected) verify(data);
    } catch (e) {
      report(e);
    } finally {
      button.disabled = false;
    }
  };
  if (me.google) googleButton($("#google")).catch(report);
}
let script;
async function googleButton(box) {
  script ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = resolve;
    s.onerror = () => reject(Error("Google sign-in unavailable."));
    document.head.append(s);
  });
  await script;
  const { nonce } = await api("nonce", {});
  if (!box.isConnected) return;
  google.accounts.id.initialize({
    client_id: me.google,
    nonce,
    callback: async ({ credential }) => {
      try {
        const data = await api("auth", { mode: "google", credential, nonce });
        if (!box.isConnected) return;
        if (!data.chooseName) return verify(data);
        show(
          '<h3>Choose a player name</h3><form><label>Public player name<input required autocomplete="nickname" minlength="3" maxlength="20" placeholder="3–20 letters, digits, _ or -"></label><button class="primary">Continue</button></form>',
        );
        const form = $("form");
        form.onsubmit = async (e) => {
          e.preventDefault();
          try {
            const response = await api("name", {
              id: data.chooseName,
              alias: form.querySelector("input").value,
            });
            if (form.isConnected) verify(response);
          } catch (e) {
            report(e);
          }
        };
      } catch (e) {
        report(e);
        googleButton(box).catch(report);
      }
    },
  });
  google.accounts.id.renderButton(box, {
    theme: "filled_black",
    size: "large",
  });
}
function verify({ id, qr, secret }) {
  show(
    `<h3>${qr ? "Set up two-factor sign-in" : "Two-factor sign-in"}</h3>${qr ? '<p>Scan with your authenticator app or enter this setup key. Keep it private.</p><img width="194" alt="Authenticator setup"><code></code>' : "<p>Enter your authenticator code or one-time recovery code.</p>"}<form><label>Verification code<input required autocomplete="one-time-code" ${qr ? 'inputmode="numeric"' : ""} maxlength="24"></label><button class="primary">Verify</button></form><button id="switch"${join ? "" : ' class="create-account"'}>Start again</button>`,
  );
  if (qr) {
    $("dialog img").src = qr;
    $("code").textContent = secret;
  }
  $("#switch").onclick = () => auth(false);
  $("form input").focus();
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const button = $("form button");
    button.disabled = true;
    try {
      const data = await api("verify", {
        id,
        code: $("form input").value.trim(),
      });
      status(data);
      if (!data.recovery) return panel.close();
      show(
        '<h3>Save your recovery code</h3><p>Store this privately. It replaces an authenticator code once, and is only shown now.</p><code></code><button class="primary">Done</button>',
      );
      $("code").textContent = data.recovery;
      $(".primary").onclick = () => panel.close();
    } catch (e) {
      report(e);
    } finally {
      button.disabled = false;
    }
  };
}
panel.onclose = () => content.replaceChildren();
const games = {
  pharaoh: [
    "Pharaoh",
    "Best points, then cards found. Start a new hunt to rank.",
  ],
  potholes: ["Potholes", "Fastest time per stage, then fewest potholes hit."],
  // Keep the existing API key so Snakez retains its leaderboard history.
  afterglow: [
    "Snakez",
    "Match wins, then rounds won. First to three wins a match.",
  ],
};
$("#boards").onclick = () => board("pharaoh");
async function board(game) {
  show(
    '<h3>Leaderboards</h3><div class="actions" id="tabs"></div><p></p><div id="ranking">Loading…</div>',
  );
  for (const [id, [title]] of Object.entries(games)) {
    const b = document.createElement("button");
    b.textContent = title;
    b.setAttribute("aria-pressed", id === game);
    b.onclick = () => board(id);
    $("#tabs").append(b);
  }
  $("dialog p").textContent = games[game][1] + " Top 20 per group.";
  const box = $("#ranking");
  try {
    const rows = await api("board/" + game);
    box.textContent = rows.length
      ? ""
      : "No results yet. Sign in and finish a game to be first.";
    for (const [division, results] of Object.entries(
      Object.groupBy(rows, (r) => r.division),
    )) {
      const h = document.createElement("h4");
      h.textContent = division;
      box.append(h);
      for (const r of results) {
        const row = document.createElement("div");
        row.className = "entry";
        const name = document.createElement("b"),
          value = document.createElement("b"),
          note = document.createElement("small");
        name.textContent = `${r.pos}. ${r.alias}`;
        value.textContent =
          game === "pharaoh"
            ? `${r.value} pts`
            : game === "potholes"
              ? `${Math.floor(r.value / 60000)}:${((r.value % 60000) / 1000).toFixed(3).padStart(6, "0")}`
              : `${r.value} wins`;
        note.textContent =
          game === "afterglow"
            ? `${r.detail} matches · ${r.tie} rounds won`
            : r.detail;
        row.append(name, value, note);
        box.append(row);
      }
    }
  } catch (e) {
    box.textContent = "";
    report(e);
  }
}
