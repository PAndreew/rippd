import { track, car, step, clamp, fleet, tireRadius } from "./physics.js";
import { ready, prepare, render, portrait } from "./view.js";
const $ = (s) => document.querySelector(s),
  canvas = $("#scene"),
  g = canvas.getContext("2d", { alpha: false }),
  modal = $("#modal"),
  keys = new Set(),
  tracks = [track(0), track(1)],
  dt = 1 / 120;
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem("ph2:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key, v) => {
  try {
    localStorage.setItem("ph2:" + key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};
let count = 1,
  t = tracks[0],
  setups = read("setup", [
    [3, 3, 3, 0],
    [3, 3, 3, 1],
    [3, 3, 3, 2],
  ]),
  records = tracks.map((x) => read(x.id, null)),
  cars = [],
  mode = "loading",
  frames = [],
  clock = 0,
  prev = 0,
  acc = 0,
  lastPaint = 0,
  nextPaint = 0,
  quality = 1,
  slow = 0,
  sound = read("audio", true),
  audio,
  volume,
  motor;
const fmt = (v) => {
  const ms = Math.round(v * 1000);
  return `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, "0")}`;
};
const setupNames = ["Tire radius", "Steering response", "Acceleration"],
  colors = ["#ff622a", "#71dfff", "#ffde54"];
const keysets = [
  ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"],
  ["KeyW", "KeyS", "KeyA", "KeyD"],
  ["KeyI", "KeyK", "KeyJ", "KeyL"],
];
function resize() {
  const k =
    Math.min(
      devicePixelRatio,
      Math.sqrt(1200000 / (innerWidth * innerHeight)),
    ) * quality;
  canvas.width = Math.round(innerWidth * k);
  canvas.height = Math.round(innerHeight * k);
  if (mode === "menu") menu();
  else if (cars.length) paint();
}
function menu() {
  mode = "menu";
  $("#home").hidden = false;
  $("#hud").hidden = $("#touch").hidden = $("#pause").hidden = true;
  document.body.classList.remove("touch");
  quiet();
  const pb = records[t.id];
  const model = fleet[setups[0][3]];
  $("#chosen").innerHTML =
    `<small>${model.type} · ${Math.round(tireRadius(setups[0][3], setups[0][0]) * 200)} cm tires</small><b>${model.name}</b>`;
  $("#garage").textContent =
    count === 1 ? model.name + " · Setup" : "Choose cars";
  $("#best").innerHTML =
    "Personal best <strong>" + (pb ? fmt(pb.time) : "—:—.———") + "</strong>";
  $("#hint").textContent =
    count > 1
      ? "Split screen · First across the line wins. No contact."
      : pb
        ? "Beat the translucent replay of your fastest run."
        : "Read the surface. Darker holes cost more speed.";
  for (let [id, i] of [
    ["modes", count - 1],
    ["stages", t.id],
  ])
    Array.from($("#" + id).children).forEach((el, j) =>
      el.classList.toggle("active", i === j),
    );
  render(g, canvas.width, canvas.height, t, car(0, setups[0]), [], 0, true);
}
function bind(id, fn) {
  Array.from($("#" + id).children).forEach(
    (el, i) => (el.onclick = () => fn(i)),
  );
}
bind("modes", (i) => {
  count = i + 1;
  menu();
});
bind("stages", (i) => {
  t = tracks[i];
  menu();
});
function dialog(title, content, options) {
  modal.innerHTML = `<h2>${title}</h2>${content}`;
  for (let [text, fn] of options) {
    let b = document.createElement("button");
    b.textContent = text;
    if (text === options[0][0]) b.className = "go";
    b.onclick = () => {
      modal.close();
      fn();
    };
    modal.appendChild(b);
  }
  if (!modal.open) modal.showModal();
}
function choose(direction) {
  setups[0][3] = (setups[0][3] + direction + 3) % 3;
  save("setup", setups);
  menu();
}
$("#prior").onclick = () => choose(-1);
$("#next").onclick = () => choose(1);
$("#chosen").onclick = () => garage();
function garage(i = 0) {
  const model = setups[i][3];
  dialog(
    "Garage",
    `<div class="row" id="drivers">${setups
      .slice(0, count)
      .map(
        (_, j) =>
          `<button class="${j === i ? "active" : ""}">Player ${j + 1}</button>`,
      )
      .join(
        "",
      )}</div><div class="row" id="fleet">${fleet.map((v, j) => `<button class="${model === j ? "active" : ""}"><img alt="">${v.name}</button>`).join("")}</div><p>${fleet[model].tip}</p>${setupNames.map((name, j) => `<label for="t${j}">${name}<span></span></label><input id="t${j}" type="range" min="1" max="5" value="${setups[i][j]}">`).join("")}<p>Larger tires soften impacts but reduce acceleration.</p>`,
    [
      ["Done", menu],
      [
        "Reset player",
        () => {
          setups[i] = [3, 3, 3, model];
          save("setup", setups);
          garage(i);
        },
      ],
    ],
  );
  bind("drivers", garage);
  $("#fleet")
    .querySelectorAll("img")
    .forEach((el, j) => (el.src = portrait(j)));
  bind("fleet", (j) => {
    setups[i][3] = j;
    save("setup", setups);
    menu();
    garage(i);
  });
  setupNames.forEach((_, j) => {
    let slider = $("#t" + j);
    slider.oninput = () => {
      let v = +slider.value;
      setups[i][j] = v;
      slider.previousElementSibling.lastElementChild.textContent = j
        ? v + " / 5"
        : (100 * tireRadius(model, v)).toFixed(1) + " cm";
      save("setup", setups);
    };
    slider.oninput();
  });
}
$("#garage").onclick = () => garage();
$("#help").onclick = () =>
  dialog(
    "Controls",
    `<p>Hold throttle to drive. Release to coast or brake before a bend. Tap left and right for small corrections.</p><p>P1 &nbsp; ↑ ↓ ← → &nbsp; or WASD in solo<br>P2 &nbsp; W S A D<br>P3 &nbsp; I K J L</p><p>Order: gas, brake, left, right. Gamepads use left stick and right / left triggers, assigned in connection order. Try gamepads if your keyboard drops simultaneous inputs.</p><p>Esc / P pauses. R restarts. Touch controls in solo.</p><p>Read several holes ahead. Cut across pale scars or clip a broken rim to avoid a dark center. Each tire loses speed with depth. Loose gravel and the shoulders reduce grip. All obstacles are passable.</p>`,
    [["Back", menu]],
  );
function engine() {
  if (!sound || !window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    volume = audio.createGain();
    volume.gain.value = 0;
    let filter = audio.createBiquadFilter();
    filter.frequency.value = 300;
    motor = audio.createOscillator();
    motor.type = "sawtooth";
    motor.connect(filter).connect(volume).connect(audio.destination);
    motor.start();
  }
  audio.resume();
}
function quiet() {
  if (volume) volume.gain.setTargetAtTime(0, audio.currentTime, 0.025);
}
function audioLabel() {
  $("#audio").textContent = sound ? "Sound on" : "Muted";
}
$("#audio").onclick = () => {
  sound = !sound;
  save("audio", sound);
  audioLabel();
  if (!sound) quiet();
  else if (mode === "race") engine();
  $("#audio").blur();
};
import { begin, finish as submit } from "../ranking.js";
let ticket,
  room,
  lastSent = -1;
const leave = () => location.assign("/");
// No contact in rally: simulate only the local car and stream the opponent's pose.
function syncCar(now) {
  const { s, x, yaw, roll, lift, time, brake, done, holes } = cars[0];
  if (lastSent === Infinity || (!done && now - lastSent < 40)) return;
  lastSent = done ? Infinity : now;
  room.send([s, x, yaw, roll, lift, time, +brake, +done, holes.size]);
}
function opponent(data, seat) {
  if (
    mode !== "race" ||
    !Array.isArray(data) ||
    data.length !== 9 ||
    !data.every((v) => Number.isFinite(v) && Math.abs(v) < 100000)
  )
    return;
  const [s, x, yaw, roll, lift, time, brake, done, size] = data;
  if (s < 0 || s > t.length + 2 || time < 0 || !Number.isInteger(size)) return;
  Object.assign(
    cars.find((c) => c.color === seat),
    {
      s,
      x,
      yaw,
      roll,
      lift,
      time,
      brake,
      done,
      holes: { size },
    },
  );
  return true;
}
function start() {
  if (!room) ticket = begin("potholes");
  modal.close();
  resetControls();
  engine();
  nextPaint = 0;
  slow = 0;
  clock = -3;
  acc = 0;
  prev = performance.now();
  mode = "race";
  frames = [];
  cars = setups.slice(0, count).map((setup, i) => ({
    ...car((i - (count - 1) / 2) * 3, setup),
    color: i,
  }));
  if (room?.guest) cars.unshift(...cars.splice(room.seat, 1));
  record();
  $("#home").hidden = true;
  $("#hud").hidden = $("#pause").hidden = false;
  if (room) {
    $("#pause").textContent = "×";
    $("#pause").setAttribute("aria-label", "Leave race");
    $("#pause").onclick = leave;
  }
  $("#touch").hidden =
    (!room && count > 1) || !matchMedia("(any-pointer:coarse)").matches;
  document.body.classList.toggle("touch", !$("#touch").hidden);
  $("#hud").innerHTML = cars
    .slice(0, room ? 1 : count)
    .map(
      (_, i) =>
        `<div class="view" style="left:${(i * 100) / count}%;width:${room ? 100 : 100 / count}%"><div class="bar"><div></div></div><header><span class="unit" style="color:${colors[cars[i].color]};background:#101820dc;padding:6px 9px;border-radius:3px">P${cars[i].color + 1} · ${t.name}</span><strong></strong><span class="unit">${count === 1 && records[t.id] ? "PB " + fmt(records[t.id].time) : ["↑ ↓ ← →", "W S A D", "I K J L"][i]}</span></header><div class="status"></div><div class="impact"></div><footer></footer><div class="speed"></div></div>`,
    )
    .join("");
  paint();
}
$("#start").onclick = start;
function pause() {
  if (room) return resetControls();
  if (mode !== "race") return;
  mode = "pause";
  quiet();
  resetControls();
  dialog("Paused", "", [
    ["Resume", resume],
    ["Restart", start],
    ["Main menu", menu],
  ]);
}
function resume() {
  modal.close();
  prev = performance.now();
  mode = "race";
}
$("#pause").onclick = pause;
modal.oncancel = (e) => {
  e.preventDefault();
  if (room) return;
  if (mode === "pause") resume();
  else {
    modal.close();
    menu();
  }
};
onblur = pause;
window.addEventListener("pagehide", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
onresize = resize;
onkeydown = (e) => {
  if (e.repeat) return;
  if (mode === "race") {
    if (["Escape", "KeyP"].includes(e.code)) pause();
    else if (!room && e.code === "KeyR") start();
    else keys.add(e.code);
    e.preventDefault();
  } else if (mode === "pause" && e.code === "KeyP") resume();
  else if (
    mode === "menu" &&
    !modal.open &&
    e.code === "Enter" &&
    document.activeElement === document.body
  )
    start();
};
onkeyup = (e) => keys.delete(e.code);
const controls = $("#touch");
const fingers = new Map();
const held = new Set();
function releaseFinger(id) {
  const button = fingers.get(id);
  if (!button) return;
  fingers.delete(id);
  if (![...fingers.values()].includes(button)) {
    held.delete(button.dataset.code);
    button.classList.remove("pressed");
  }
  if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
}
function resetControls() {
  keys.clear();
  for (const id of fingers.keys()) releaseFinger(id);
}
// Block Safari's native long-press gesture only on the hold-to-drive pad.
// Pointer events still deliver each finger independently, including cancellation.
for (const type of ["touchstart", "contextmenu", "selectstart", "dragstart"]) {
  controls.addEventListener(
    type,
    (e) => {
      if (e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
}
for (const button of controls.children) {
  button.onpointerdown = (e) => {
    if (mode !== "race" || e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, button);
    held.add(button.dataset.code);
    button.classList.add("pressed");
  };
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(type, (e) => releaseFinger(e.pointerId), true);
}
function input(i, pad) {
  const [up, down, left, right] = keysets[i].map(
      (k, j) =>
        +(
          keys.has(k) ||
          held.has(k) ||
          ((room || count === 1) && keys.has(keysets[1][j]))
        ),
    ),
    axis = pad?.axes[0] || 0;
  return [
    Math.max(up, pad?.buttons[7]?.value || 0),
    right - left ||
      (Math.abs(axis) > 0.12 ? (axis - Math.sign(axis) * 0.12) / 0.88 : 0),
    Math.max(down, pad?.buttons[6]?.value || 0),
  ];
}
function record() {
  if (count !== 1) return;
  let c = cars[0];
  frames.push(
    [c.s, c.x, c.yaw, c.roll, c.lift].map((v) => Math.round(v * 1000) / 1000),
  );
}
function ghost() {
  const pb = records[t.id];
  if (!pb || count > 1 || clock > pb.time) return [];
  const f = Math.max(0, clock * 20),
    i = Math.floor(f),
    p = pb.frames[i];
  if (!p) return [];
  const q = pb.frames[i + 1] || p,
    [s, x, yaw, roll, lift] = p.map((a, j) => a + (q[j] - a) * (f - i));
  return [{ s, x, yaw, roll, lift, color: 3, model: pb.model }];
}
function finish() {
  const p = cars[0];
  if (!room)
    submit(ticket, {
      players: count,
      track: t.id,
      model: p.model,
      ms: Math.round(p.time * 1000),
      holes: p.holes.size,
    });
  resetControls();
  mode = "results";
  quiet();
  let pb = records[t.id],
    win = !pb || cars[0].time < pb.time,
    persist = true;
  if (count === 1 && win) {
    record();
    records[t.id] = { time: cars[0].time, frames, model: cars[0].model };
    persist = save(t.id, records[t.id]);
  }
  let table = [...cars]
    .sort((a, b) => a.time - b.time)
    .map(
      (c, i) =>
        `<p><span class="rank">0${i + 1}</span> &nbsp; Player ${c.color + 1} &nbsp; <strong>${fmt(c.time)}</strong><br>${fleet[c.model].name} · ${c.holes.size} potholes hit</p>`,
    )
    .join("");
  dialog(
    count > 1 ? "Race results" : win ? "New best!" : "Stage complete",
    table +
      (count > 1
        ? ""
        : `<p>${pb ? "Previous best: " + fmt(pb.time) : "Your first ghost is ready."}${persist ? "" : " Ghost kept for this session only."}</p>`),
    room
      ? [["Back to lobby", leave]]
      : [
          ["Race again", start],
          ["Main menu", menu],
        ],
  );
}
// Compare elapsed times at the same distance, even when the ghost is out of sight.
function split(c) {
  const pb = records[t.id];
  if (count > 1) {
    let rank =
      1 +
      cars.filter((o) => o.s > c.s || (o.done && c.done && o.time < c.time))
        .length;
    return `P${rank} / ${count}`;
  }
  if (!pb || c.s < 1) return "";
  const frames = pb.frames;
  let lo = 0,
    hi = frames.length - 1;
  while (hi - lo > 1) {
    let mid = (lo + hi) >> 1;
    if (frames[mid][0] < c.s) lo = mid;
    else hi = mid;
  }
  const f = clamp(
    (c.s - frames[lo][0]) / Math.max(0.001, frames[hi][0] - frames[lo][0]),
    0,
    1,
  );
  const delta = c.time - (lo + f) / 20;
  return `<span style="color:${delta <= 0 ? "#99ffb4" : "#ffb08d"}">${delta > 0 ? "+" : ""}${delta.toFixed(2)} s</span>`;
}
function paint() {
  const H = canvas.height,
    W = room ? canvas.width : canvas.width / count,
    replay = ghost();
  cars.forEach((c, i) => {
    if (room && i) return;
    g.save();
    g.translate(i * W, 0);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    render(
      g,
      W,
      H,
      t,
      c,
      [...cars.filter((o) => o !== c), ...replay],
      i,
      false,
      !$("#touch").hidden,
    );
    g.restore();
    const view = $("#hud").children[i];
    view.querySelector("strong").textContent = fmt(c.time);
    view.querySelector(".bar div").style.width = (c.s / t.length) * 100 + "%";
    view.querySelector(".speed").innerHTML =
      Math.round(c.v * 3.6) + '<span class="unit">km/h</span>';
    view.querySelector("footer").innerHTML =
      split(c) + "<br>" + Math.ceil(t.length - c.s) + " m";
    const impact = view.querySelector(".impact");
    impact.textContent =
      c.feedback && c.loss > 0.45 ? `−${Math.round(c.loss * 3.6)} km/h` : "";
    impact.style.opacity = clamp(c.feedback * 4, 0, 1);
    view.querySelector(".status").textContent = c.done
      ? room
        ? "Waiting for rival"
        : "Finished"
      : clock < 0
        ? Math.ceil(-clock)
        : clock < 0.7
          ? "Go!"
          : "";
  });
  if (volume && sound && mode === "race") {
    const v = cars[0].v;
    volume.gain.setTargetAtTime(0.052, audio.currentTime, 0.04);
    motor.frequency.setTargetAtTime(
      42 + v * 1.6 + (v % 12) * 5,
      audio.currentTime,
      0.04,
    );
  }
}
function loop(now) {
  requestAnimationFrame(loop);
  if (mode !== "race") return;
  acc += clamp((now - prev) / 1000, 0, 0.25);
  prev = now;
  const pads = Array.from(navigator.getGamepads?.() || []).filter(Boolean),
    inputs = cars.map((_, i) => input(i, pads[i]));
  while (acc >= dt) {
    acc -= dt;
    clock += dt;
    if (clock < 0) continue;
    cars.forEach((c, i) => {
      if (room && i) return;
      c.brake = inputs[i][2] > 0.1;
      step(t, c, ...inputs[i], dt);
    });
    if (count === 1 && Math.floor(cars[0].time * 20 + 1e-6) >= frames.length)
      record();
    if (room) syncCar(now);
    if (cars.every((c) => c.done)) {
      paint();
      finish();
      return;
    }
  }
  if (now < nextPaint - 1) return;
  if (now - lastPaint > 44) slow++;
  else slow = Math.max(0, slow - 1);
  if (slow > 12 && quality > 0.56) {
    quality *= 0.85;
    slow = 0;
    resize();
  }
  lastPaint = now;
  nextPaint = Math.max(nextPaint + 1000 / 30, now + 17);
  paint();
}
await Promise.all([ready, document.fonts.ready]);
prepare();
audioLabel();
mode = "menu";
resize();
if (new URLSearchParams(location.search).has("online")) {
  mode = "waiting";
  const { invite } = await import("../invite.js");
  invite(
    "potholes",
    (session) => {
      room = session;
      count = room.count;
      setups = Array.from({ length: count }, () => [3, 3, 3, 0]);
      start();
    },
    opponent,
  );
} else $("#home").inert = false;
requestAnimationFrame(loop);
