import {
  W,
  H,
  region,
  colors,
  tailFactor,
  radius,
  delta,
  bound,
  type Point,
  type Body,
  type Burst,
} from "../../lib/glowtail/core";
type C = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const grove = new Image();
grove.src = "grove.webp";
const fills = ["#33b276", "#3b86fc", "#196444", "#955aaa", "#eead50"];
const foodColors = ["#a0ff98", "#ffcd42", "#67ebff", "#ff9edd"];
const marks = [
  "#edffce",
  "#d6f6ff",
  "#ffca59",
  "#ffc9fa",
  "#ff9333",
  "#3c2579",
  "#adf5ff",
  "#554449",
];
function circle(c: C, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function line(
  c: C,
  x: number,
  y: number,
  x2: number,
  y2: number,
  w: number,
  col: string,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}
const glows = new Map<string, HTMLCanvasElement>();
function glow(c: C, x: number, y: number, size: number, col: string) {
  let a = glows.get(col);
  if (!a) {
    a = document.createElement("canvas");
    a.width = a.height = 100;
    const g = a.getContext("2d")!,
      gradient = g.createRadialGradient(50, 50, 0, 50, 50, 50);
    gradient.addColorStop(0, col + "97");
    gradient.addColorStop(0.4, col + "38");
    gradient.addColorStop(1, col + "00");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 100, 100);
    glows.set(col, a);
  }
  c.drawImage(a, x - size, y - size, size * 2, size * 2);
}
function pellet(
  c: C,
  x: number,
  y: number,
  k: number,
  i: number,
  t: number,
  q: number,
) {
  const tint =
    k === 0
      ? ["#9fffbc", "#b5f4ff", "#e5fd82", "#e3bbff"][i % 4]
      : foodColors[k];
  if (k === 3) {
    const r = 3.4 + Math.min(10, Math.sqrt(i) * 1.75);
    const shimmer = Math.sin(t * 3 + x + y);
    glow(c, x, y, r * (3.4 + 0.35 * shimmer), "#ff54ba");
    circle(c, x, y, r, "#ff75bd");
    circle(c, x, y, r * 0.76, "#ffbdcc");
    circle(c, x - r * 0.18, y - r * 0.2, r * 0.43, "#fffadf");
    if (i >= 8) {
      const w = 1.25 * r + shimmer;
      line(c, x - w, y, x + w, y, 1.6, "#fffedc");
      line(c, x, y - w, x, y + w, 1.6, "#fffedc");
    }
    return;
  }
  const r = [3.7, 8, 9][k] + Math.sin(t * 2 + i) * 0.7;
  if (q > 0 || k) glow(c, x, y, r * 3.8, tint);
  if (k === 2) {
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(t + i) * 0.27);
    c.beginPath();
    c.moveTo(0, -r * 1.5);
    c.lineTo(r, 0);
    c.lineTo(0, r * 1.3);
    c.lineTo(-r, 0);
    c.closePath();
    c.fillStyle = "#4099ff";
    c.fill();
    c.strokeStyle = "#b1ffff";
    c.lineWidth = 1.7;
    c.stroke();
    c.lineTo(0, r * 1.3);
    c.lineTo(0, -r * 1.5);
    c.fillStyle = "#adffff";
    c.fill();
    c.restore();
  } else {
    circle(c, x, y, r, tint);
    circle(c, x - r * 0.25, y - r * 0.25, r * 0.5, "#ffffffe0");
    if (k === 1) {
      line(c, x, y - r, x + 5, y - r - 5, 4, "#adff89");
      line(c, x - 3, y - r, x - 6, y - r - 4, 3, "#72dba0");
    }
  }
}
function serpent(
  c: C,
  s: Body,
  t: number,
  q: number,
  tick: number,
  focus: boolean,
) {
  const color = colors[s.skin] || colors[0],
    ps = s.path,
    n = ps.length;
  if (n < 2) return;
  const r = radius(s.mass);
  c.lineCap = "round";
  c.lineJoin = "round";
  // Rounded centerline strokes have no inner seam or winding holes when the
  // head turns through a coil tighter than its own width.
  const spine = new Path2D();
  const tip = Math.floor(0.9 * (n - 1));
  spine.moveTo(ps[tip].x, ps[tip].y);
  for (let i = tip - 1; i >= 0; i--) spine.lineTo(ps[i].x, ps[i].y);
  function stripe(width: number, color: string) {
    c.strokeStyle = color;
    for (let i = n - 1; i > tip; i--) {
      const a = ps[i],
        b = ps[i - 1];
      line(c, a.x, a.y, b.x, b.y, width * tailFactor(i, n), color);
    }
    c.lineWidth = width;
    c.stroke(spine);
  }
  stripe(2 * r + 2.5, s.boost ? "#fffde7" : color);
  stripe(2 * r, color);
  stripe(1.94 * r, "#01182773");
  stripe(1.52 * r, color);
  stripe(0.56 * r, "#ffffff33");
  stripe(0.14 * r, "#ffffff69");
  let gap = 0;
  for (let i = 1; i < n; i++) {
    const p = ps[i];
    gap += Math.hypot(p.x - ps[i - 1].x, p.y - ps[i - 1].y);
    if (gap < r * 1.04) continue;
    gap -= r * 1.04;
    const a = ps[i - 1],
      b = ps[Math.min(n - 1, i + 1)];
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const dx = (a.x - b.x) / d,
      dy = (a.y - b.y) / d;
    const half = r * 0.83 * tailFactor(i, n);
    const lx = p.x + dy * half,
      ly = p.y - dx * half,
      rx = p.x - dy * half,
      ry = p.y + dx * half;
    c.beginPath();
    c.moveTo(lx, ly);
    c.lineTo(p.x + dx * r * 0.48, p.y + dy * r * 0.48);
    c.lineTo(rx, ry);
    c.strokeStyle = "#00163651";
    c.lineWidth = r * 0.15;
    c.stroke();
    const accent = s.boost ? "white" : marks[s.skin];
    if (s.skin === 1 || s.skin === 4 || s.skin === 7) {
      line(c, lx, ly, rx, ry, r * 0.22, accent);
      circle(c, p.x, p.y, r * 0.26, "#fffee4");
    } else if (s.skin === 2 || s.skin === 6) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.PI / 4 + t * 0.22);
      c.fillStyle = accent;
      c.fillRect(-r * 0.24, -r * 0.24, r * 0.48, r * 0.48);
      c.restore();
    } else circle(c, p.x, p.y, r * (s.skin === 5 ? 0.32 : 0.22), accent);
  }
  if (q || s.boost)
    for (let i = 0; i < n; i += 5)
      glow(c, ps[i].x, ps[i].y, s.boost ? r * 3 : r * 2, color);
  if (s.flash && tick - s.flash < 12) {
    const p =
      ps[Math.min(n - 1, Math.max(0, Math.floor(((tick - s.flash) * n) / 12)))];
    glow(c, p.x, p.y, 30, "#fffec4");
  }
  c.save();
  c.translate(s.x, s.y);
  c.rotate(s.a);
  c.scale(r / 12, r / 12);
  if (q) glow(c, 0, 0, 36, color);
  c.beginPath();
  c.ellipse(0, 0, 12.6, 12, 0, 0, tau);
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = "#efffffc4";
  c.lineWidth = 1.5;
  c.stroke();
  if (s.skin !== 0) {
    c.beginPath();
    c.moveTo(2, 0);
    c.lineTo(-6, -4);
    c.lineTo(-10, 0);
    c.lineTo(-6, 4);
    c.closePath();
    c.fillStyle = marks[s.skin];
    c.fill();
  }
  for (const side of [-1, 1]) {
    const y = side * 5.65;
    circle(c, 4.1, y, 4.4, "#effff6");
    circle(c, 4.9, y, 3.35, "#052033");
    circle(c, 5.8, y - 1.1, 1.25, "white");
    line(c, -3, side * 8, -7, side * 5, 1.6, "#efffce");
  }
  if (s.boost) {
    line(c, -22, -8, -40, -9, 1.5, color);
    line(c, -22, 8, -40, 9, 1.5, color);
  }
  c.restore();
  c.textAlign = "center";
  c.font = "bold 14px system-ui";
  c.lineWidth = 4;
  c.strokeStyle = "#021424";
  c.fillStyle = focus ? "#ffffff" : color;
  c.strokeText(s.name, s.x, s.y - r - 17);
  c.fillText(s.name, s.x, s.y - r - 17);
}
function landmarks(
  c: C,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
) {
  for (let y = Math.floor(minY / 290); y <= Math.ceil(maxY / 290); y++)
    for (let x = Math.floor(minX / 300); x <= Math.ceil(maxX / 300); x++) {
      const h = Math.sin(x * 398 + y * 174);
      const p = {
        x: x * 300 + h * 100,
        y: y * 290 + 120 * Math.cos(x * 78 + y * 38),
      };
      const z = region(p);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(h * 0.9);
      c.globalAlpha = 0.36;
      if (z === 3) {
        c.strokeStyle = "#ba97b0";
        c.fillStyle = "#96749e";
        c.lineWidth = 2.5;
        for (let j = 0; j < 6; j++) {
          const a = 1.04 * j;
          c.save();
          c.rotate(a);
          c.translate(0, 45);
          if (h < 0.35 || j % 3 !== 0) {
            c.fillRect(-14, -7, 28, 14);
            c.strokeRect(-14, -7, 28, 14);
          }
          c.restore();
        }
        c.rotate(0.785);
        c.strokeRect(-14, -14, 28, 28);
        c.strokeRect(-8, -8, 16, 16);
      } else if (z === 4) {
        c.strokeStyle = "#c1aa70";
        c.lineWidth = 4;
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.arc(0, 0, 45 + 5 * k, k * 1.57, k * 1.57 + 1.28);
          c.stroke();
          c.strokeRect(-8, 27, 16, 18);
          c.rotate(Math.PI / 2);
        }
      } else {
        for (let k = 0; k < 6; k++) {
          c.rotate(1.04);
          c.beginPath();
          c.moveTo(0, 0);
          const l = (k % 2 ? 30 : 52) + h * 10 + (z === 2 ? 20 : 0);
          if (z === 1) {
            c.lineTo(11, l * 0.65);
            c.lineTo(3, l);
            c.lineTo(-7, l * 0.7);
          } else {
            c.quadraticCurveTo(26, l * 0.55, 2, l);
            c.quadraticCurveTo(-15, l * 0.45, 0, 0);
          }
          c.closePath();
          c.fillStyle = fills[z];
          c.fill();
          line(c, 0, 0, 2, l, 1.3, "#8ef7e2");
        }
        if (z === 2) {
          for (const side of [-1, 1]) {
            const x = side * 25,
              y = side * 33;
            circle(c, x, y, 12, "#18365c");
            circle(c, x + 2, y - 2, 10, "#a969a7");
            circle(c, x - 1, y - 6, 2, "#efadc8");
          }
        }
      }
      c.restore();
    }
}
export type View = {
  smoothed?: boolean;
  snap?: boolean;
  focus: Body;
  bodies: Body[];
  food: number[];
  tick: number;
};
function bloom(
  c: C,
  event: Burst,
  path: Point[],
  elapsed: number,
  quality: number,
) {
  const power = bound(Math.log2(Math.max(100, event.mass) / 100) / 4, 0, 1);
  const life = 0.56 + power * 0.62;
  const u = elapsed / life;
  if (u >= 1) return false;
  const spread = (1 - (1 - u) ** 3) * (48 + power * 155);
  const color = colors[event.skin];
  c.save();
  c.globalAlpha = (1 - u) ** 2;
  glow(c, event.x, event.y, spread * 1.45 + 24, "#ffb7db");
  c.lineWidth = 2 + power * 3;
  c.strokeStyle = "#fff4ca";
  c.beginPath();
  c.arc(event.x, event.y, spread, 0, tau);
  c.stroke();
  if (power > 0.56) {
    c.strokeStyle = color;
    c.beginPath();
    c.arc(event.x, event.y, spread * 0.65, 0, tau);
    c.stroke();
  }
  const count = Math.round((12 + 64 * power) * (quality === 0 ? 0.48 : 1));
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996;
    const origin =
      i % 3 && path.length
        ? path[Math.floor((path.length * i) / count)]
        : event;
    const distance = spread * (0.3 + (0.68 * ((i * 17) % 31)) / 31);
    const x = origin.x + Math.cos(a) * distance,
      y = origin.y + Math.sin(a) * distance;
    const tint = i % 3 === 0 ? "#fff5ae" : i % 3 === 1 ? "#ff95d0" : color;
    const r = (2.7 + power * 3.6) * (1 - u);
    if (quality > 0) glow(c, x, y, r * 4, tint);
    line(
      c,
      x,
      y,
      x - Math.cos(a) * r * 2.6,
      y - Math.sin(a) * r * 2.6,
      r,
      tint,
    );
    circle(c, x, y, r * 0.72, "#fffde9");
  }
  c.restore();
  return true;
}
export class Draw {
  camera = { x: 0, y: 0 };
  focus = "";
  zoom = 1;
  shown = new Map<string, Body>();
  bursts: { event: Burst; path: Point[]; start?: number }[] = [];
  explode(event: Burst, previous?: Body) {
    const last =
      this.shown.get(event.id) ??
      (previous?.id === event.id ? previous : undefined);
    if (last) this.bursts.push({ event, path: last.path });
  }
  clear() {
    this.shown.clear();
    this.focus = "";
    this.bursts = [];
  }
  paint(c: C, v: View, ms: number, q: number, ds: number) {
    const w = c.canvas.width,
      h = c.canvas.height,
      t = ms / 1000;
    const ease = 1 - Math.exp(-ds / 25);
    const next = new Map<string, Body>();
    for (const b of v.bodies) {
      const old = this.shown.get(b.id);
      if (v.smoothed) {
        next.set(b.id, b);
        continue;
      }
      if (!old || Math.hypot(old.x - b.x, old.y - b.y) > 150) {
        next.set(b.id, { ...b, path: b.path.slice() });
        continue;
      }
      const x = old.x + (b.x - old.x) * ease,
        y = old.y + (b.y - old.y) * ease;
      const path = b.path.map((p, i) => {
        const a = old.path[i] || p;
        return { x: a.x + (p.x - a.x) * ease, y: a.y + (p.y - a.y) * ease };
      });
      next.set(b.id, { ...b, x, y, a: old.a + delta(b.a, old.a) * ease, path });
    }
    this.shown = next;
    const f = next.get(v.focus.id) || v.focus;
    const scale =
      Math.min(Math.max(w / 1150, h / 910), Math.min(w / 510, h / 410)) *
      bound(1.04 - Math.log2(f.mass / 100) * 0.055, 0.8, 1.1);
    if (
      v.snap ||
      this.focus !== f.id ||
      Math.hypot(f.x - this.camera.x, f.y - this.camera.y) > 260
    ) {
      this.focus = f.id;
      this.zoom = scale;
      this.camera = { x: f.x, y: f.y };
    }
    this.zoom += (scale - this.zoom) * 0.08;
    const z = this.zoom,
      x = (this.camera.x += (f.x - this.camera.x) * ease),
      y = (this.camera.y += (f.y - this.camera.y) * ease);
    const a = w / z / 2,
      b = h / z / 2;
    c.save();
    c.fillStyle = "#311a33";
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    c.scale(z, z);
    c.translate(-x, -y);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    c.fillStyle = "#052033";
    c.fillRect(x - a, y - b, a * 2, b * 2);
    if (grove.naturalWidth && q > 0) {
      const size = 790;
      for (let i = Math.floor((x - a) / size); i * size < x + a; i++)
        for (let j = Math.floor((y - b) / size); j * size < y + b; j++)
          c.drawImage(grove, i * size, j * size, size + 0.4, size + 0.4);
    }
    c.globalAlpha = 0.44;
    for (let i = 0; i < 4; i++) {
      const g = c.createRadialGradient(
        (i % 2) * W,
        Math.floor(i / 2) * H,
        100,
        (i % 2) * W,
        Math.floor(i / 2) * H,
        4200,
      );
      g.addColorStop(0, fills[i]);
      g.addColorStop(1, fills[i] + "00");
      c.fillStyle = g;
      c.fillRect(x - a, y - b, 2 * a, 2 * b);
    }
    glow(c, W / 2, H / 2, 1350, fills[4]);
    c.globalAlpha = 1;
    if (q > 0) landmarks(c, x - a - 80, y - b - 80, x + a + 80, y + b + 80);
    if (q === 2) {
      for (let i = 0; i < 100; i++) {
        const px =
          x -
          a +
          ((((i * 791 + Math.sin(i + t * 0.4) * 10 - x) % (a * 2)) + a * 2) %
            (a * 2));
        const py =
          y -
          b +
          ((((i * 1079 + 20 * Math.cos(i + t * 0.5) - y) % (b * 2)) + b * 2) %
            (b * 2));
        circle(c, px, py, 1.3, "#affff789");
      }
    }
    c.strokeStyle = "#ff706b";
    c.lineWidth = 13;
    c.strokeRect(0, 0, W, H);
    c.strokeStyle = "#ff8e7150";
    c.lineWidth = 40;
    c.strokeRect(0, 0, W, H);
    this.bursts = this.bursts.filter((item) => {
      item.start ??= t;
      return bloom(c, item.event, item.path, t - item.start, q);
    });
    for (let i = 0; i < v.food.length; i += 4) {
      const px = v.food[i],
        py = v.food[i + 1];
      if (Math.abs(px - x) < a + 30 && Math.abs(py - y) < b + 30)
        pellet(c, px, py, v.food[i + 2], v.food[i + 3], t, q);
    }
    for (const s of next.values())
      if (
        s.path.some(
          (p) => Math.abs(p.x - x) < a + 65 && Math.abs(p.y - y) < b + 65,
        )
      )
        serpent(c, s, t, q, v.tick, s.id === f.id);
    c.restore();
  }
}
