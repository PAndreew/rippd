import { begin, finish } from "../ranking.js";
import { Arena, colors } from "./arena.js";
import { render, reset } from "./render.js";

// Keep the existing API key so the rename doesn't split leaderboard history.
const rankingKey = "afterglow";
import { seeded } from "../random.js";
let ticket,
  room,
  remoteTurns = [],
  lastTurn = 0,
  roundNumber = 0;
const $ = (s) => document.querySelector(s);
const mobile =
  matchMedia("(pointer:coarse)").matches ||
  /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const keys = [
  ["A", "D"],
  ["←", "→"],
  ["J", "L"],
  ["V", "B"],
  ["1", "2"],
  ["6", "7"],
  ["9", "0"],
  ["O", "P"],
];
let count = 2,
  config,
  arena,
  scores,
  phase = "setup",
  countdown,
  last,
  elapsed,
  finished;
const held = new Set(),
  pointers = new Map();
function crew() {
  $("#count").hidden = mobile;
  $("#count b").textContent = count;
  $("#minus").disabled = count === 2;
  $("#plus").disabled = count === 8;
  $("#keys").innerHTML = keys
    .slice(0, count)
    .map(
      ([l, r], i) =>
        `<div style="--c:${colors[i]}">Player ${i + 1}${mobile ? "" : `<kbd>${l}</kbd><kbd>${r}</kbd>`}</div>`,
    )
    .join("");
  $("#hint").textContent = mobile
    ? "Two players · Take opposite ends and use the arrows matching your color."
    : "Share one keyboard. Each pair turns left and right.";
}
$("#minus").onclick = () => {
  count--;
  crew();
};
$("#plus").onclick = () => {
  count++;
  crew();
};
crew();
function pad(i, dir) {
  let b = document.createElement("button");
  b.style.setProperty("--c", colors[i]);
  b.textContent = dir ? "↷" : "↶";
  b.setAttribute("aria-label", `Player ${i + 1} ${dir ? "right" : "left"}`);
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, keys[i][dir]);
    b.classList.add("active");
  };
  b.onlostpointercapture =
    b.onpointerup =
    b.onpointercancel =
      (e) => {
        pointers.delete(e.pointerId);
        b.classList.remove("active");
      };
  return b;
}
if (mobile) {
  $("#game").classList.add("touch");
  for (let i = 0; i < 2; i++) {
    const group = document.createElement("div");
    group.className = `pads pads-${i + 1}`;
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", `Player ${i + 1} controls`);
    group.append(pad(i, 0), pad(i, 1));
    if (i === 0) $("#field").before(group);
    else $("#field").after(group);
  }
}
function release() {
  held.clear();
  pointers.clear();
  document
    .querySelectorAll(".active")
    .forEach((el) => el.classList.remove("active"));
}
function score() {
  $("#scores").innerHTML = scores
    .map(
      (n, i) =>
        `<span style="color:${colors[i]}">P${i + 1} · ${n}${room ? (i === room.seat ? " · You" + (mobile ? "" : " ← →") : "") : mobile ? "" : `<small>${keys[i].join(" ")}</small>`}</span>`,
    )
    .join("");
}
function fit() {
  if (!arena) return;
  const field = $("#field"),
    scale = Math.min(field.clientWidth / arena.w, field.clientHeight / arena.h);
  Object.assign($("canvas").style, {
    width: arena.w * scale + "px",
    height: arena.h * scale + "px",
  });
}
new ResizeObserver(fit).observe($("#field"));
function play() {
  release();
  $("#overlay").hidden = true;
  phase = "play";
  countdown = 2.5;
  elapsed = 0;
  last = performance.now();
  render(arena, countdown);
  if (!room?.guest) pending = requestAnimationFrame(frame);
}
function round() {
  const field = $("#field"),
    scale = 640 / Math.min(field.clientWidth, field.clientHeight);
  if (room) {
    remoteTurns = Array(count).fill(0);
    lastTurn = 0;
    config.random = seeded(room.seed + roundNumber++);
    if (!room.guest) room.send("round");
  }
  arena = room
    ? new Arena(800, 640, config)
    : new Arena(
        Math.round(field.clientWidth * scale),
        Math.round(field.clientHeight * scale),
        config,
      );
  reset(arena);
  fit();
  score();
  play();
}
$("#start").onclick = () => {
  const value = (name) => $(`input[name=${name}]:checked`).value;
  config = {
    count,
    speed: +value("speed"),
    walls: value("walls") === "on",
    gaps: value("trail") === "gaps",
    powers: [...document.querySelectorAll("input[type=checkbox]:checked")].map(
      (e) => e.value,
    ),
  };
  ticket = begin(rankingKey);
  scores = Array(count).fill(0);
  $("main").hidden = true;
  $("#game").hidden = false;
  round();
};
function overlay(title, label, color = "white") {
  release();
  $("#overlay h2").textContent = title;
  $("#overlay h2").style.color = color;
  $("#next").textContent = room?.guest ? "Waiting for host…" : label;
  $("#overlay").hidden = false;
  $("#next").focus();
}
function end(winner) {
  phase = "result";
  finished = winner && ++scores[winner.id] === 3;
  if (room && !room.guest) room.send({ winner: winner?.id ?? -1 });
  if (finished && !room)
    finish(ticket, { players: count, speed: config.speed, rounds: scores[0] });
  score();
  overlay(
    winner
      ? `P${winner.id + 1} wins the ${finished ? "match" : "round"}`
      : "Draw",
    finished ? "Rematch" : "Next round",
    winner?.color,
  );
}
let pending;
function pause() {
  if (room) return release();
  if (phase !== "play") return;
  cancelAnimationFrame(pending);
  phase = "paused";
  overlay("Paused", "Resume");
}
$("#pause").onclick = pause;
$("#next").onclick = () => {
  if (phase === "paused") play();
  else {
    if (finished) {
      scores.fill(0);
      if (!room) ticket = begin(rankingKey);
    }
    round();
  }
};
$("#back").onclick = () => {
  phase = "setup";
  arena = null;
  $("#game").hidden = true;
  $("main").hidden = false;
};
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
$("#game").oncontextmenu = (e) => e.preventDefault();
function key(e) {
  return (
    { ArrowLeft: "←", ArrowRight: "→" }[e.code] ||
    e.code.replace(/^(Key|Digit)/, "")
  );
}
window.onkeydown = (e) => {
  if (phase === "setup") return;
  if (e.code === "Escape" && !e.repeat) {
    if (phase === "paused") play();
    else pause();
    return;
  }
  if (phase === "play" && keys.flat().includes(key(e))) {
    held.add(key(e));
    e.preventDefault();
  }
};
window.onkeyup = (e) => held.delete(key(e));
function frame(now) {
  if (phase !== "play") return;
  let delta = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (countdown > 0) {
    const previous = Math.ceil(countdown);
    countdown = Math.max(0, countdown - delta);
    if (room && previous !== Math.ceil(countdown)) room.send({ countdown });
    render(arena, countdown);
  } else {
    elapsed += delta;
    const down = (k) =>
        Number(held.has(k) || [...pointers.values()].includes(k)),
      turns = keys.map(([l, r]) => down(r) - down(l));
    if (room) {
      turns[0] = steering();
      for (let i = 1; i < count; i++) turns[i] = remoteTurns[i];
    }
    while (elapsed >= arena.dt) {
      if (room) room.send(turns.slice(0, count));
      elapsed -= arena.dt;
      let alive = arena.step(turns);
      if (alive.length <= 1) {
        render(arena);
        end(alive[0]);
        return;
      }
    }
    render(arena, 0);
  }
  pending = requestAnimationFrame(frame);
}

function steering() {
  const down = (k) => held.has(k) || [...pointers.values()].includes(k);
  return Number(down("D") || down("→")) - Number(down("A") || down("←"));
}
// Only the host advances the clock. Replay each accepted steering pair, not
// animation frames, so different display refresh rates don't change the trail.
function receive(data, seat) {
  if (!room.guest) {
    if ([-1, 0, 1].includes(data)) remoteTurns[seat] = data;
  } else if (data === "round" && phase !== "play") {
    if (finished) scores.fill(0);
    round();
  } else if (phase === "play") {
    if (
      Array.isArray(data) &&
      data.length === count &&
      data.every((n) => [-1, 0, 1].includes(n))
    ) {
      arena.step(data);
      render(arena, 0);
    } else if (Number.isFinite(data?.countdown)) render(arena, data.countdown);
    else if (
      Number.isInteger(data?.winner) &&
      data.winner >= -1 &&
      data.winner < count
    )
      end(arena.riders[data.winner]);
  }
}
function relay() {
  const turn = steering();
  if (turn !== lastTurn) room.send((lastTurn = turn));
  requestAnimationFrame(relay);
}
if (new URLSearchParams(location.search).has("online")) {
  $("main").inert = true;
  import("../invite.js").then(({ invite }) =>
    invite(
      "snakez",
      (session) => {
        room = session;
        count = room.count;
        config = {
          count,
          speed: 140,
          walls: true,
          gaps: true,
          powers: ["bomb", "ghost"],
        };
        scores = Array(count).fill(0);
        $("main").hidden = true;
        $("#game").hidden = false;
        $("#pause").textContent = "×";
        $("#pause").setAttribute("aria-label", "Leave match");
        $("#back").textContent = "Leave";
        $("#pause").onclick = $("#back").onclick = () => location.assign("/");
        document
          .querySelectorAll(".pads button")
          .forEach((b) => b.style.setProperty("--c", colors[room.seat]));
        if (room.guest) {
          $("#next").disabled = true;
          requestAnimationFrame(relay);
        } else round();
      },
      receive,
    ),
  );
}
