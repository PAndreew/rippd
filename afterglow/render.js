import { colors, blast } from "./arena.js";
const layer = document.createElement("canvas"),
  ink = layer.getContext("2d");
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
export function reset(a) {
  canvas.width = layer.width = Math.ceil(a.w);
  canvas.height = layer.height = Math.ceil(a.h);
  canvas.classList.toggle("wrap", !a.walls);
  ink.fillStyle = "#061221";
  ink.fillRect(0, 0, a.w, a.h);
  ink.fillStyle = "#0c2436";
  for (let x = 0; x < a.w; x += 40) ink.fillRect(x, 0, 1, a.h);
  for (let y = 0; y < a.h; y += 40) ink.fillRect(0, y, a.w, 1);
}
function dot(c, p, r, color, outline = false) {
  c.beginPath();
  c.arc(p.x, p.y, r, 0, Math.PI * 2);
  if (outline) {
    c.strokeStyle = color;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
function mark(p) {
  let color = colors[p.id];
  dot(ink, p, 7, color + "0c");
  dot(ink, p, 3, color);
  dot(ink, p, 1, "#ffffffaa");
}
function text(label, x, y, size, color = "white") {
  ctx.textAlign = "center";
  ctx.font = `bold ${size}px Barlow, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(label, x, y);
}
const icons = [...document.querySelectorAll(".power svg")].map((svg) =>
  [...svg.querySelectorAll("path")].map(
    (path) => new Path2D(path.getAttribute("d")),
  ),
);
export function render(a, countdown) {
  if (a.rebuild) {
    reset(a);
    for (let points of a.cells.values())
      for (let p of points) {
        ink.globalAlpha = a.riders[p.id].ghost > a.time ? 0.14 : 1;
        mark(p);
      }
    ink.globalAlpha = 1;
    a.rebuild = false;
  } else a.added.forEach(mark);
  a.added.length = 0;
  ctx.drawImage(layer, 0, 0);
  ctx.lineWidth = 2;
  for (let p of a.items) {
    let bomb = p.type === "bomb",
      color = bomb ? "#ff963e" : "#c8a4ff";
    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = color;
    dot(ctx, p, 20 + Math.sin(a.time * 5) * 2, "#06101f");
    dot(ctx, p, 20 + Math.sin(a.time * 5) * 2, color, true);
    ctx.translate(p.x - 16, p.y - 16);
    if (bomb) dot(ctx, { x: 14, y: 19 }, 10, color, true);
    icons[bomb ? 0 : 1].forEach((path) => ctx.stroke(path));
    ctx.restore();
  }
  for (let e of a.effects) {
    let t = (a.time - e.start) / 0.45;
    ctx.globalAlpha = 1 - t;
    dot(
      ctx,
      e,
      Math.sqrt(t) * (e.type === "bomb" ? blast : 45),
      e.color || (e.type === "bomb" ? "#ffab56" : "#c8a4ff"),
      true,
    );
    ctx.globalAlpha = 1;
  }
  for (let r of a.riders) {
    if (!r.alive) continue;
    ctx.save();
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 14;
    let left = r.ghost - a.time;
    if (countdown) text(`P${r.id + 1}`, r.x, r.y - 24, 22, r.color);
    if (left > 0) {
      dot(ctx, r, 17, "#ccaaff", true);
      text(left.toFixed(1), r.x, r.y - 23, 18);
      ctx.globalAlpha = 0.6;
    }
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);
    ctx.fillStyle = r.color;
    ctx.fill(new Path2D("M12 0L-9 -8 -5 0 -9 8Z"));
    dot(ctx, { x: 0, y: 0 }, 3, "white");
    ctx.restore();
  }
  if (countdown) text(Math.ceil(countdown), a.w / 2, a.h / 2 + 26, 84);
}
