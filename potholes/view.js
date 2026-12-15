import { clamp, random, point } from "./physics.js";
const files = import.meta.glob("./art/*.webp", {
    eager: true,
    import: "default",
  }),
  pics = {};
export const ready = Promise.all(
  Object.entries(files).map(([name, url]) => {
    let im = new Image();
    pics[name.split("/").pop().split(".")[0]] = im;
    im.src = url;
    return im.decode();
  }),
);
export const portrait = (i) => pics[`v${i}_hero`].src;
function surface(w, h) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
}
function poly(g, col, ...p) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
}
function oval(g, col, x, y, w, h) {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, 7);
  g.fill();
}
function rect(g, col, ...p) {
  g.fillStyle = col;
  g.fillRect(...p);
}
function grad(g, y, h, ...cols) {
  let gr = g.createLinearGradient(0, y, 0, y + h);
  cols.forEach((v, i) => gr.addColorStop(i / (cols.length - 1), v));
  return gr;
}
const scars = [],
  tiles = new Map(),
  length = 30,
  scale = 40,
  px = length * scale;
let shadow;
const margins = [];
export function prepare() {
  const g = surface(360, 120),
    glow = g.createRadialGradient(180, 60, 8, 180, 60, 173);
  glow.addColorStop(0, "#090611fa");
  glow.addColorStop(0.62, "#090511c9");
  glow.addColorStop(1, "#0e061400");
  g.scale(1, 1 / 3);
  g.translate(0, 120);
  rect(g, glow, 0, -120, 360, 360);
  shadow = g.canvas;
  for (let d = 0; d < 2; d++) {
    const m = surface(1800, 540);
    for (let y = 0; y < 540; y++) {
      let zoom = 1 + y * 0.022;
      m.drawImage(
        pics["earth" + d],
        0,
        1023 - 640 / (1 + y * 0.021),
        1024,
        2,
        900 - 900 * zoom,
        y,
        1800 * zoom,
        1,
      );
    }
    rect(
      m,
      grad(
        m,
        0,
        290,
        d ? "#d18a60" : "#8d4844",
        d ? "#bb805136" : "#7c372622",
        "#32132300",
      ),
      0,
      0,
      1800,
      540,
    );
    margins.push(m.canvas);
  }
  for (let n = 0; n < 8; n++) {
    const im = pics["scar" + n],
      ctx = surface(384, 384);
    ctx.drawImage(im, 0, 0);
    let raw = ctx.getImageData(0, 0, 384, 384);
    scars[n] = [];
    for (let j = 0; j < 12; j++) {
      const d = j / 11,
        ctx = surface(256, 256),
        data = new ImageData(new Uint8ClampedArray(raw.data), 384, 384);
      for (let p = 0; p < data.data.length; p += 4) {
        if (!data.data[p + 3]) continue;
        const l = raw.data[p + 1],
          rock = clamp((l - 119) / 80, 0, 1);
        const v = (1 - rock) * (l * (1.15 - 0.99 * d) + 12 - 9 * d) + rock * l;
        data.data[p] = v + 5 - rock * 4;
        data.data[p + 1] = v + 2 - rock * 23;
        data.data[p + 2] = v + 6 - rock * 39;
      }
      gScratch.putImageData(data, 0, 0);
      ctx.drawImage(gScratch.canvas, 0, 0, 256, 256);
      scars[n].push(ctx.canvas);
    }
  }
}
const gScratch = surface(384, 384);
function damage(g, o) {
  let w = o.w * scale,
    h = o.h * scale;
  g.save();
  g.translate(o.x * scale, -o.s * scale);
  if (o.type === "hole") {
    const im = scars[o.shape][clamp(Math.round((o.d - 0.046) * 34), 0, 11)];
    g.drawImage(im, -w * 0.65, -h * 0.65, w * 1.3, h * 1.3);
    const r = random((837 * o.s) | 0);
    for (let n = 0; n < 9; n++) {
      let a = r() * 6.28,
        dx = Math.cos(a) * w,
        dy = Math.sin(a) * h;
      g.beginPath();
      g.moveTo(dx * 0.47, dy * 0.47);
      for (let j = 0; j < 7; j++) {
        const f = 0.48 + j * 0.035;
        g.lineTo(dx * f + 9 * (r() - 0.5), dy * f + 9 * (r() - 0.5));
      }
      g.strokeStyle = "#1b122481";
      g.lineWidth = 0.6 + r() * 1.7;
      g.stroke();
    }
    for (let n = 0; n < 52; n++) {
      let a = r() * 6.28,
        k = 0.51 + r() * 0.19;
      oval(
        g,
        n % 3 ? "#1f162480" : "#ecd6aa77",
        Math.cos(a) * w * k,
        Math.sin(a) * h * k,
        0.6 + r() * 3,
        1 + r() * 2,
      );
    }
  } else if (o.type === "gravel") {
    const r = random(737);
    oval(g, "#76503f87", 0, 0, w / 2, h / 2);
    for (let n = 0; n < 460; n++) {
      let a = r() * 6.28,
        k = Math.sqrt(r()) * 0.52;
      oval(
        g,
        ["#644437", "#b09277", "#3f3540", "#937461"][n % 4],
        Math.cos(a) * w * k,
        Math.sin(a) * h * k,
        1 + r() * 6,
        1 + r() * 4,
      );
    }
  } else {
    rect(
      g,
      grad(g, -h * 0.5, h, "#33212b", "#795647", "#d99843", "#26171e"),
      -w / 2,
      -h / 2,
      w,
      h,
    );
    for (let j = 0; j < 12; j += 2)
      rect(g, "#38272eb5", w * (j / 12 - 0.5), -h / 2, w / 12, h);
  }
  g.restore();
}
// Compose 30 m patches in road coordinates, then project the same patches in
// every viewport. Holes, their edges and the steering corridor bend together.
function tile(t, i, menu) {
  const key = `${t.id}:${i}:${menu}`;
  let cached = tiles.get(key);
  if (cached) {
    tiles.delete(key);
    tiles.set(key, cached);
    return cached;
  }
  const g = surface(px * 1.5, px),
    r = random(67733 * i + 3);
  g.translate(g.canvas.width / 2, 0);
  const earth = pics["earth" + t.id];
  for (let x = -1; x <= 1; x++) g.drawImage(earth, (x - 0.5) * px, 0, px, px);
  const w = t.width * scale;
  g.drawImage(pics["road" + t.id], -w / 2, 0, w, px);
  for (let side of [-1, 1]) {
    const x = (side * w) / 2;
    for (let n = 0; n < 680; n++)
      oval(
        g,
        n % 2 ? "#39232da8" : "#d99861a6",
        x + side * (r() - 0.47) * 44,
        r() * px,
        1 + r() * 3,
        1 + r() * 6,
      );
    for (let j = 0; j < 10; j++) {
      let y = r() * px;
      g.strokeStyle = "#1f121e2e";
      g.lineWidth = r() * 2.2;
      g.beginPath();
      g.moveTo(x, y);
      for (let n = 0; n < 13; n++) {
        y += r() * 15 - 6;
        g.lineTo(x - side * (n + r()) * 6, y);
      }
      g.stroke();
    }
  }
  if (!menu) {
    g.save();
    g.translate(0, (i + 1) * px);
    for (let o of t.objects) {
      if (o.s > length * (i + 1) + 9) break;
      if (o.s >= length * i - 9) damage(g, o);
    }
    for (let s of [0, t.length])
      if (s >= i * length && s < (i + 1) * length)
        for (let j = 0; j < 22; j++)
          for (let row = 0; row < 2; row++)
            rect(
              g,
              (j + row) % 2 ? "#1e1820dd" : "#ece1cdd9",
              -w / 2 + (j * w) / 22,
              -s * scale - ((row + 1) * w) / 22,
              w / 22 + 0.7,
              w / 22 + 0.7,
            );
    g.restore();
  }
  // Directional tree shadows and warm grazing light.
  for (let n = 0; n < (t.id ? 2 : 9); n++) {
    let y = 110 + r() * (px - 290),
      len = px * (0.21 + r() * 0.49),
      x = -w * 0.55 - r() * 120;
    poly(g, "#180f241f", x, y, x + len, y + 105, x + len, y + 117, x, y + 11);
    for (let j = 0; j < 48; j++) {
      let u = r();
      oval(
        g,
        "#1c102314",
        x + len * u,
        y + u * 112 + (r() - 0.5) * 60,
        15 + r() * 65,
        5 + r() * 14,
      );
    }
  }
  if (tiles.size >= 16) tiles.delete(tiles.keys().next().value);
  tiles.set(key, g.canvas);
  return g.canvas;
}
function vehicle(g, x, y, k, angle, b, alpha) {
  const n = Math.abs(angle) * 57.3,
    frame = n < 4 ? 0 : n < 12 ? 8 : n < 21 ? 16 : 26,
    im = pics[`v${b.model}_${frame}`];
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.drawImage(shadow, -1.98 * k, -0.73 * k, 4.24 * k, 1.35 * k);
  g.drawImage(shadow, -1.49 * k, -0.48 * k, 2.98 * k, 0.85 * k);
  g.translate(0, -k * (b.lift + [1.12, 1.32, 1.59][b.model]));
  g.rotate(b.roll);
  g.scale(angle < 0 ? -1 : 1, 1);
  g.drawImage(im, -2.55 * k, -2.322 * k, 5.1 * k, 4.644 * k);
  if (b.brake)
    for (let side of [-1, 1]) {
      let x = (side * 0.64 - 0.03 * frame) * k,
        y = 0.78 * k;
      let l = g.createRadialGradient(x, y, 0, x, y, k * 0.46);
      l.addColorStop(0, "#ff5534ed");
      l.addColorStop(1, "#ff120000");
      rect(g, l, x - k * 0.5, y - k * 0.5, k, k);
    }
  g.restore();
}
export function render(
  g,
  W,
  H,
  t,
  c,
  others,
  player,
  menu = false,
  touch = false,
) {
  const d = t.id,
    base = point(t, c.s),
    camA = base.a + clamp(c.yaw * 0.4, -0.23, 0.23),
    si = Math.sin(camA),
    co = Math.cos(camA),
    road = t.width / 2;
  const horizon = H * (menu ? 0.49 : touch ? 0.23 : 0.292),
    cx = W * (menu ? 0.685 : 0.5),
    lens = Math.min(H * 1.15, W * 1.03),
    dist = menu ? 8 : clamp((lens / H) * 10.4, 8.4, 12),
    high = menu ? 2.45 : (((touch ? 0.52 : 0.563) * H) / lens) * dist,
    camX = c.x * Math.cos(base.a),
    camZ = -c.x * Math.sin(base.a);
  function project(s, x = 0) {
    const p = point(t, s),
      a = p.a - camA,
      dx = p.x - base.x - camX,
      dz = p.z - base.z - camZ,
      z = dist + si * dx + co * dz - x * Math.sin(a),
      k = lens / Math.max(0.5, z);
    return {
      x: cx + k * (dx * co - dz * si + x * Math.cos(a)),
      y: horizon + high * k,
      k,
      z,
      a,
    };
  }
  let sw = clamp((W * 425) / (horizon + 12), 960, 2340),
    sx = clamp(1580 - sw * (menu ? 0.62 : 0.5) + camA * 630, 0, 3160 - sw);
  g.drawImage(
    pics[d ? "basin" : "pass"],
    sx,
    0,
    sw,
    540,
    0,
    0,
    W,
    horizon + 22,
  );
  g.drawImage(margins[d], 0, horizon + 20, W, H - horizon - 20);
  const things = [],
    start = Math.floor(c.s) - 9,
    end = start + (menu ? 130 : 157);
  // Scanline projection: choose rows near the camera more densely to avoid
  // perspective stepping on high-contrast edges. Share the road texture cache.
  let next = project(end),
    bottom = Math.floor(next.y),
    lastTile,
    patch;
  for (let s = end - 1; s >= start; s--) {
    let p = project(s),
      top = bottom;
    bottom = Math.round(p.y);
    if (top < H && bottom > top) {
      let i = Math.floor((s + 0.5) / length);
      if (i !== lastTile) {
        lastTile = i;
        patch = tile(t, i, menu);
      }
      let stride = Math.max(1, Math.floor(H / 275)),
        source = ((i + 1) * length - s - 1) * scale;
      for (let y = top; y < Math.min(H, bottom); y += stride) {
        const h = Math.min(stride, bottom - y),
          u = (y - top + h * 0.5) / (bottom - top),
          k = next.k + (p.k - next.k) * u,
          mid = next.x + (p.x - next.x) * u,
          w = (k * 45) / Math.max(0.72, Math.cos(p.a));
        const sy = source + ((y - top) / (bottom - top)) * scale,
          sh = (h * scale) / (bottom - top);
        g.drawImage(patch, 0, sy, patch.width, sh, mid - w / 2, y, w, h);
        if (mid > w / 2)
          g.drawImage(
            patch,
            0,
            sy,
            patch.width * 0.25,
            sh,
            mid - w * 0.75,
            y,
            w * 0.25 + 0.5,
            h,
          );
        if (mid + w / 2 < W)
          g.drawImage(
            patch,
            patch.width * 0.75,
            sy,
            patch.width * 0.25,
            sh,
            mid + w / 2 - 0.5,
            y,
            w * 0.25 + 0.5,
            h,
          );
      }
    }
    next = p;
    if (p.z < 1 || s < 0) continue;
    const r = random(Math.imul(s + 1001, 176311729));
    r();
    r();
    for (let side of [-1, 1]) {
      if (s % 3 === 0) {
        const n = (r() * 6) | 0,
          q = project(s, side * (road + 3.1 + r() * 22));
        if (!d || r() > 0.64)
          things.push({
            s,
            q,
            n: d ? 5 : n,
            h: (d ? 3.7 : 8) * (0.44 + r() * 1.04),
          });
      }
      if (p.z < 90 && r() > 0.18)
        things.push({
          s,
          q: project(s, side * (road + 0.25 + r() * 4)),
          tuft: true,
          n: (r() * 2) | 0,
          h: 0.2 + r() * 0.61,
        });
      if (s % 18 === 0)
        things.push({ s, q: project(s, side * (road + 1.23)), post: true });
    }
    if (s % 29 === 0 && s < t.length) {
      let bend = point(t, s + 25).a - point(t, s).a;
      if (Math.abs(bend) > 0.18)
        things.push({
          s,
          q: project(s, -Math.sign(bend) * (road + 1.6)),
          sign: Math.sign(bend),
        });
    }
    if (s === t.length) things.push({ s, q: p, finish: true });
  }
  const haze = d ? "233,175,131" : "237,164,132";
  rect(
    g,
    grad(
      g,
      horizon - H * 0.04,
      H * 0.15,
      `rgba(${haze},0)`,
      `rgba(${haze},.62)`,
      `rgba(${haze},0)`,
    ),
    0,
    horizon - H * 0.04,
    W,
    H * 0.15,
  );
  for (let other of others)
    if (other.s > c.s - 4 && other.s < c.s + 120)
      things.push({ s: other.s, q: project(other.s, other.x), other });
  if (!menu) things.push({ s: c.s, q: project(c.s, c.x), own: true });
  things.sort((a, b) => b.s - a.s);
  for (let v of things) {
    let { x, y, k, z, a } = v.q;
    if (
      z < 1.6 ||
      x < -k * 7 ||
      x > W + k * 7 ||
      (!v.other && !v.own && v.s < c.s - 2 && Math.abs(x - cx) < W * 0.16)
    )
      continue;
    g.globalAlpha = clamp(1.13 - z / 140, 0.06, 1);
    if (v.own || v.other) {
      let b = v.other || c;
      vehicle(
        g,
        x,
        y,
        k,
        b.yaw + a,
        b,
        v.own ? 1 : b.color === 3 ? 0.39 : z < 14 ? 0.48 : 1,
      );
    } else if (v.finish) {
      for (let side of [-1, 1])
        rect(g, "#202229", x + side * road * k, y - 5 * k, 0.24 * k, 5 * k);
      rect(g, "#ac3a1c", x - road * k, y - 5 * k, t.width * k, k * 1.5);
      g.font = `italic 900 ${k * 1.21}px 'Barlow Condensed'`;
      g.textAlign = "center";
      g.fillStyle = "#fffaed";
      g.fillText("FINISH", x, y - 3.85 * k);
    } else if (v.sign) {
      rect(g, "#453538", x - 0.065 * k, y - 2 * k, 0.13 * k, 2 * k);
      rect(g, "#dda657", x - 0.63 * k, y - 2.55 * k, 1.26 * k, 1.26 * k);
      let l = k * v.sign;
      poly(
        g,
        "#1d2024",
        x - 0.43 * l,
        y - 2.44 * k,
        x,
        y - 2.44 * k,
        x + 0.48 * l,
        y - 1.92 * k,
        x,
        y - 1.41 * k,
        x - 0.43 * l,
        y - 1.41 * k,
        x + 0.03 * l,
        y - 1.92 * k,
      );
    } else if (v.post) {
      rect(g, "#56423d", x, y - k, 0.145 * k, k);
      rect(g, "#dec1ac", x, y - k, 0.085 * k, k);
      rect(g, "#342b29", x, y - k * 0.91, k * 0.15, k * 0.32);
      rect(g, "#ff5324", x, y - k * 0.85, k * 0.15, k * 0.13);
    } else {
      let im = pics[(v.tuft ? "tuft" : "tree") + v.n],
        h = v.h * k,
        w = (h * im.width) / im.height;
      if (x + w / 2 < 0 || x - w / 2 > W || y - h > H) continue;
      const opacity = g.globalAlpha;
      g.globalAlpha *= v.tuft ? 0.24 : 0.65;
      g.drawImage(
        shadow,
        x - w * 0.47,
        y - (v.tuft ? 0.12 : 0.29) * k,
        w * 1.38,
        (v.tuft ? 0.19 : 0.68) * k,
      );
      g.globalAlpha = opacity;
      g.drawImage(im, x - w / 2, y - h, w, h);
    }
  }
  g.globalAlpha = 1;
  if (menu) {
    const w = Math.min(W * 0.68, H * 1.32),
      x = W * 0.73,
      y = H * (c.model === 0 ? 0.661 : 0.618);
    g.drawImage(shadow, x - w * 0.59, y + w * 0.012, w * 1.1, w * 0.31);
    g.drawImage(shadow, x - w * 0.52, y + w * 0.091, w * 0.91, w * 0.19);
    g.drawImage(
      shadow,
      x - w * 0.161,
      y + w * (c.model === 0 ? 0.153 : 0.174),
      w * 0.25,
      w * 0.057,
    );
    g.drawImage(pics[`v${c.model}_hero`], x - w * 0.5, y - w * 0.3, w, w * 0.6);
  }
  const flare = g.createRadialGradient(
    W * 0.13,
    horizon * 0.48,
    0,
    W * 0.13,
    horizon * 0.48,
    W * 0.49,
  );
  flare.addColorStop(0, "#ffc39749");
  flare.addColorStop(0.55, "#ff763014");
  flare.addColorStop(1, "#ec752500");
  rect(g, flare, 0, 0, W, H);
  rect(
    g,
    grad(g, H * 0.72, H * 0.28, "#11091c00", "#0a071551"),
    0,
    H * 0.72,
    W,
    H * 0.28,
  );
}
