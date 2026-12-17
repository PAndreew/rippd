export const colors = [
  "#37efff",
  "#ff883c",
  "#fd55b1",
  "#aaff54",
  "#b795ff",
  "#ffdf46",
  "#489bff",
  "#ff5262",
];
export const blast = 100;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const delay = (random) => 3 + random() * 4;
const solidLength = (random) => 115 + Math.floor(random() * 90);
// Two world units per tick keeps collision accuracy and turn radius independent of speed.
export class Arena {
  constructor(
    w,
    h,
    { count, speed, walls, gaps, powers, random = Math.random },
  ) {
    this.random = random;
    Object.assign(this, {
      w,
      h,
      walls,
      gaps,
      powers,
      dt: 2 / speed,
      time: 0,
      tick: 0,
    });
    this.cells = new Map();
    this.added = [];
    this.rebuild = false;
    this.items = [];
    this.effects = [];
    this.next = { bomb: random() * 1.5, ghost: random() * 1.5 };
    const offset = random() * Math.PI * 2;
    this.riders = colors.slice(0, count).map((color, id) => {
      let a = offset + (id * 2 * Math.PI) / count;
      return {
        id,
        color,
        x: w * (0.5 + 0.32 * Math.cos(a)),
        y: h * (0.5 + 0.32 * Math.sin(a)),
        angle: a + Math.PI + 0.55,
        alive: true,
        ghost: 0,
        solid: solidLength(random),
        gap: 0,
      };
    });
  }
  key(x, y) {
    return Math.floor(x / 24) + Math.floor(y / 24) * 10000;
  }
  mark(r) {
    let { x, y, id } = r,
      p = { x, y, id, tick: this.tick },
      key = this.key(x, y);
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push(p);
    this.added.push(p);
  }
  blocked(r, radius = 6) {
    let key = this.key(r.x, r.y);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        let points = this.cells.get(key + dx + dy * 10000);
        if (
          points?.some(
            (p) =>
              this.riders[p.id].ghost <= this.time &&
              (p.id !== r.id || this.tick - p.tick > 5) &&
              distance(p, r) < radius,
          )
        )
          return true;
      }
    return false;
  }
  spawn(type) {
    for (let i = 0; i < 50; i++) {
      let item = {
        type,
        x: 30 + this.random() * (this.w - 60),
        y: 30 + this.random() * (this.h - 60),
        expires: this.time + 12,
      };
      if (
        !this.blocked(item, 22) &&
        ![...this.items, ...this.riders].some((p) => distance(p, item) < 85)
      ) {
        this.items.push(item);
        return;
      }
    }
  }
  collect(r, item) {
    if (item.type === "ghost") {
      r.ghost = this.time + 4;
      this.rebuild = true;
    } else {
      for (let [key, points] of this.cells) {
        const kept = points.filter((p) => distance(p, item) > blast);
        if (kept.length) this.cells.set(key, kept);
        else this.cells.delete(key);
      }
      this.rebuild = true;
    }
    this.effects.push({ ...item, start: this.time });
  }
  step(turns) {
    this.tick++;
    this.time = this.tick * this.dt;
    this.effects = this.effects.filter((e) => this.time - e.start < 0.45);
    this.items = this.items.filter((i) => i.expires > this.time);
    for (let type of this.powers)
      if (
        this.next[type] <= this.time &&
        !this.items.some((i) => i.type === type)
      ) {
        this.spawn(type);
        this.next[type] = this.time + delay(this.random);
      }
    let active = this.riders.filter((r) => r.alive);
    for (let r of active) {
      if (r.ghost && r.ghost <= this.time) {
        r.ghost = 0;
        this.rebuild = true;
      }
      r.angle += (turns[r.id] || 0) * 0.055;
      r.x += 2 * Math.cos(r.angle);
      r.y += 2 * Math.sin(r.angle);
      if (!this.walls || r.ghost > this.time) {
        r.x = (r.x + this.w) % this.w;
        r.y = (r.y + this.h) % this.h;
      }
    }
    this.items = this.items.filter((item) => {
      let r = active.find((p) => distance(p, item) < 20);
      if (!r) return true;
      this.collect(r, item);
      this.next[item.type] = this.time + delay(this.random);
      return false;
    });
    // Resolve all heads against the same board before laying any new trail.
    for (let r of active) {
      if (r.ghost > this.time) continue;
      if (
        (this.walls &&
          (r.x < 3 || r.x > this.w - 3 || r.y < 3 || r.y > this.h - 3)) ||
        this.blocked(r) ||
        active.some(
          (p) => p !== r && p.ghost <= this.time && distance(p, r) < 7,
        )
      ) {
        r.alive = false;
        this.effects.push({ ...r, type: "crash", start: this.time });
      }
    }
    for (let r of active) {
      if (!r.alive || r.ghost > this.time) continue;
      if (this.gaps && --r.solid <= 0) {
        r.gap = 16;
        r.solid = solidLength(this.random);
      }
      if (r.gap) r.gap--;
      else this.mark(r);
    }
    return active.filter((r) => r.alive);
  }
}
