import { predict } from "../../lib/reactor-td/orbit.mjs";
import { nature, pad } from "../../lib/reactor-td/design.mjs";
import {
  point,
  clamp,
  dist,
  nearest,
  radius,
} from "../../lib/reactor-td/route.mjs";
import { range } from "../../lib/reactor-td/battle.mjs";
export const W = 1672,
  H = 941,
  TAU = Math.PI * 2;
export const assets = {};
let trim, models;
const sheets = new Map();
export async function loadArt(progress) {
  [trim, models] = await Promise.all(
    ["trim", "models"].map((n) => fetch(n + ".json").then((v) => v.json())),
  );
  const keys = [...Object.keys(models), "trim", "sand", "moss", "verge"];
  let complete = 0;
  await loadSheets(keys, () => progress?.(++complete / keys.length));
}
// Menu and maps can share sheets without decoding them twice.
export function loadSheets(names, onLoad) {
  return Promise.all(
    names.map((key) => {
      if (!sheets.has(key)) {
        const task = fetch(key + ".webp")
          .then((r) => r.blob())
          .then(createImageBitmap.bind(window))
          .then((bitmap) => {
            assets[key] = bitmap;
          })
          .catch((error) => {
            sheets.delete(key);
            throw error;
          });
        sheets.set(key, task);
      }
      return sheets.get(key).then(onLoad);
    }),
  );
}
export function primeArt() {
  const scratch = surface(160, 160);
  const keys = [
    "ant",
    "head",
    "beetle",
    "gun",
    "bow",
    "shell",
    "pads",
    "kit",
    "mantle",
    "runner",
  ];
  function warm() {
    const key = keys.shift();
    model(scratch, key, 80, 95);
    if (keys.length) schedule();
    else {
      for (const kind of ["blast", "shatter", "crack", "arc", "beam"])
        effect(
          scratch,
          { time: 0, enemies: [], effects: [] },
          {
            kind,
            x: 55,
            y: 55,
            bx: 90,
            by: 90,
            age: 0.1,
            duration: 0.3,
            id: 17,
            link: 0,
            type: 6,
          },
        );
      scratch.canvas.width = 1;
    }
  }
  const schedule = () =>
    window.requestIdleCallback
      ? requestIdleCallback(warm, { timeout: 340 })
      : setTimeout(warm, 30);
  schedule();
}
export function surface(width = W, height = H, readback = false) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c.getContext("2d", { willReadFrequently: readback });
}
export function piece(c, name, x, y, w, h) {
  const [u, v, a, b, l, t] = trim[name];
  c.drawImage(assets.trim, u, v, a, b, x ?? l, y ?? t, w ?? a, h ?? b);
}
function model(c, name, x, y, angle = 0, phase = 0, size = 1, look = angle) {
  if (name === "ant") {
    // Keep the neck joint fixed while the head anticipates a bend.
    const a =
      angle +
      clamp(
        Math.atan2(Math.sin(look - angle), Math.cos(look - angle)),
        -0.48,
        0.48,
      );
    const head = () =>
      model(
        c,
        "head",
        x + 6 * size * (Math.cos(angle) - Math.cos(a)),
        y + 4 * size * (Math.sin(angle) - Math.sin(a)),
        a,
        phase,
        size,
      );
    if (Math.sin(angle) < -0.62) head();
    sprite(c, name, x, y, angle, phase, size);
    if (Math.sin(angle) >= -0.62) head();
    return;
  }
  sprite(c, name, x, y, angle, phase, size);
}
function sprite(c, name, x, y, angle, phase, size) {
  const [w, h, u, v, n, m, s, cols] = models[name];
  const frame =
    (((Math.round((angle / TAU) * n) % n) + n) % n) + Math.floor(phase % m) * n;
  c.drawImage(
    assets[name],
    (frame % cols) * w * s,
    Math.floor(frame / cols) * h * s,
    w * s,
    h * s,
    x - u * size,
    y - v * size,
    w * size,
    h * size,
  );
}
export function oval(c, x, y, w, h, fill) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
export function glow(c, x, y, r, inner, outer = "#ffbc0000") {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  oval(c, x, y, r, r, g);
}
const shadows = new Map();
function shadow(c, x, y, r, h, a = 0.6) {
  let key = r + ":" + h;
  if (!shadows.has(key)) {
    let s = surface(r * 3, h * 3),
      g = s.createRadialGradient(0, 0, 0, 0, 0, 1.5);
    g.addColorStop(0, "#1b0b00");
    g.addColorStop(0.51, "#200e00a8");
    g.addColorStop(0.84, "#37160000");
    s.translate(1.5 * r, 1.5 * h);
    s.scale(r, h);
    oval(s, 0, 0, 1.5, 1.5, g);
    shadows.set(key, s.canvas);
  }
  c.save();
  c.globalAlpha *= a;
  c.drawImage(shadows.get(key), x - 1.5 * r, y - 1.5 * h);
  c.restore();
}
export function line(c, x, y, a, b, color, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
export function track(c, r, color, w) {
  c.beginPath();
  for (let p of r.path) c.lineTo(p.x, p.y);
  c.lineJoin = "round";
  c.lineCap = "round";
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function noise(x, y) {
  let i = Math.imul(x, 92837111) ^ Math.imul(y, 689287499);
  i = Math.imul(i ^ (i >>> 13), 1274126177);
  return ((i ^ (i >>> 16)) >>> 0) / 4294967296;
}
function grass() {
  const c = surface(W, H, true);
  c.fillStyle = c.createPattern(assets.moss, "repeat");
  c.fillRect(0, 0, W, H);
  for (let x = 88; x < W; x += 75.1) {
    line(c, x, 0, x, H, "#edff971c", 2);
    line(c, x + 1, 0, x + 1, H, "#22390626", 1.5);
  }
  for (let y = 83; y < H; y += 69.2) {
    line(c, 0, y, W, y, "#fcffb31e", 2);
    line(c, 0, y + 1, W, y + 1, "#2339072a", 1.5);
  }
  for (let i = 0; i < 3800; i++) {
    const x = noise(i, 1) * W,
      y = noise(i, 2) * H;
    oval(c, x, y, noise(i, 3) * 1.8, 0.64, i % 2 ? "#d5e06e3d" : "#69732038");
  }
  // Clusters of blades with dark roots, sunlit tips and occasional seed heads.
  for (let i = 0; i < 1030; i++) {
    const x = noise(i, 91) * W,
      y = noise(i, 92) * H;
    if (noise(x >> 6, y >> 6) < 0.26) continue;
    oval(c, x + 1, y + 1, 5, 1.7, "#2c410c38");
    for (let k = -1; k <= 1; k++) {
      const h = 1.6 + noise(i, k + 51) * 3.4;
      line(c, x + k, y + 1, x + k * 2.4, y - h, "#62710d88", 1.6);
      line(
        c,
        x + k * 1.4,
        y - h * 0.32,
        x + k * 2.4 - 1,
        y - h,
        "#e7e85d99",
        1,
      );
    }
  }
  glow(c, 680, 300, 413, "#ffef7d0f", "#ffffcc00");
  const g = c.createRadialGradient(800, 400, 295, 833, 435, 940);
  g.addColorStop(0, "#a2ab0012");
  g.addColorStop(0.7, "#b29a0016");
  g.addColorStop(1, "#17250191");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  return c.canvas;
}
// Feather inside each source region, including the flat atlas cut lines.
let patches;
function foliage() {
  return (patches ??= [
    ["dews", 100, 139, 99],
    ["clover", 107, 147, 63],
    ["dews", 247, 196, 58],
    ["west", 80, 175, 79],
    ["ivy", 327, 63, 62],
  ].map(([key, x, y, r]) => {
    const p = surface(2 * r, 2 * r, true);
    piece(p, key, r - x, r - y);
    const fade = p.createRadialGradient(r, r, r * 0.54, r, r, r);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(1, "#fff0");
    p.globalCompositeOperation = "destination-in";
    p.fillStyle = fade;
    p.fillRect(0, 0, 2 * r, 2 * r);
    return p.canvas;
  }));
}
// Make a single, world-anchored repeat tile from the existing meadow atlas.
function roadTextures() {
  const ctx = surface(W, H, true);
  ctx.fillStyle = ctx.createPattern(assets.sand, "repeat");
  ctx.fillRect(0, 0, W, H);
  return ctx.getImageData(0, 0, W, H).data;
}
export function border(c) {
  for (const name of [
    "west",
    "east",
    "trunk",
    "sky",
    "ivy",
    "burrow",
    "dews",
    "clover",
  ])
    piece(c, name);
  // The upper edge used to sit underneath the fixed counters.
  const [leaf, stone, , sprig] = foliage();
  c.drawImage(sprig, 340, -53, 120, 114);
  c.drawImage(leaf, -53, -71, 200, 200);
  c.drawImage(stone, 82, -28, 108, 108);
  c.drawImage(sprig, 218, -24, 116, 116);
}
export class Meadow {
  constructor() {
    this.grass = grass();
    this.keys = new Map();
  }
  prepareSoil() {
    if (this.soil) return;
    this.sand = roadTextures();
    this.soil = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
    this.soil.canvas.width = W;
    this.soil.canvas.height = H;
    this.final = surface();
    this.soil.drawImage(this.grass, 0, 0);
  }
  surround(c, view, ui, tint) {
    // Only fill outside the opaque terrain. Include the HUD margins and shake.
    const dx = (Math.max(ui.cx, ui.w - ui.cx) + 5) / view.k;
    const dy = (Math.max(ui.cy, ui.h - ui.cy) + 5) / view.k;
    const w = view.portrait ? dy : dx,
      h = view.portrait ? dx : dy;
    const x = view.x - w,
      y = view.y - h;
    if (x > 58 && y > 58 && view.x + w < W - 58 && view.y + h < H - 58) return;
    const left = Math.min(x, 0),
      top = Math.min(y, 0);
    c.beginPath();
    c.rect(
      left,
      top,
      Math.max(W, view.x + w) - left,
      Math.max(H, view.y + h) - top,
    );
    c.rect(58, 58, W - 116, H - 116);
    c.fillStyle = this.verge ??= c.createPattern(assets.verge, "repeat");
    c.fill("evenodd");
    if (tint) {
      c.fillStyle = tint;
      c.fill("evenodd");
    }
  }
  // Only repaint tiles whose local road geometry changed.
  update(g) {
    performance.clearMarks("soil-start");
    performance.clearMeasures("soil");
    performance.mark("soil-start");
    this.prepareSoil();
    const r = g.route,
      ctx = this.soil;
    // The same terrain often survives a tower placement, upgrade or replay.
    const signature = JSON.stringify([
      g.level,
      g.routes.map((v) => v.line),
      g.board.filter((b) => !b.type).map(({ x, y, dx, dy }) => [x, y, dx, dy]),
    ]);
    if (this.signature === signature) {
      this.route = r;
      return;
    }
    this.signature = signature;
    for (let y = 0; y < H; y += 128)
      for (let x = 0; x < W; x += 128) {
        const w = Math.min(W - x, 128),
          h = Math.min(H - y, 128),
          segments = [];
        for (const r of g.routes)
          for (let i = 1; i < r.path.length; i++) {
            const a = r.path[i - 1],
              b = r.path[i];
            if (
              Math.max(a.x, b.x) < x - 54 ||
              Math.max(a.y, b.y) < y - 54 ||
              Math.min(a.x, b.x) > x + w + 54 ||
              Math.min(a.y, b.y) > y + h + 54
            )
              continue;
            segments.push([
              a.x,
              a.y,
              b.x - a.x,
              b.y - a.y,
              1 / ((a.x - b.x) ** 2 + (a.y - b.y) ** 2),
            ]);
          }
        const key = segments.join("/"),
          id = y * W + x;
        if ((this.keys.get(id) || "") === key) continue;
        this.keys.set(id, key);
        ctx.drawImage(this.grass, x, y, w, h, x, y, w, h);
        if (!segments.length) continue;
        const pixels = ctx.getImageData(x, y, w, h),
          data = pixels.data;
        // Bound each short bend and reuse one distance tile across reroutes.
        const distances = (this.distances ??= new Float32Array(128 * 128));
        distances.fill(5000);
        for (const [ax, ay, dx, dy, inv] of segments) {
          const l = Math.max(x, Math.floor(ax + Math.min(dx, 0) - 47)),
            r = Math.min(x + w, Math.ceil(ax + Math.max(dx, 0) + 47)),
            top = Math.max(y, Math.floor(ay + Math.min(dy, 0) - 47)),
            end = Math.min(y + h, Math.ceil(ay + Math.max(dy, 0) + 47));
          for (let j = top; j < end; j++) {
            const v = j - ay,
              offset = (j - y) * w - x;
            for (let i = l; i < r; i++) {
              const u = i - ax,
                t = clamp((u * dx + v * dy) * inv, 0, 1);
              const d = (u - dx * t) ** 2 + (v - dy * t) ** 2;
              if (d < distances[i + offset]) distances[i + offset] = d;
            }
          }
        }
        for (let j = y; j < y + h; j++) {
          const warmth = clamp((j - 450) / 245, 0, 1);
          for (let i = x; i < x + w; i++) {
            const best = distances[(j - y) * w + i - x];
            // Edge displacement is bounded by 5.15. The solid interior and
            // untouched grass need neither trigonometry nor edge blending.
            if (best >= 41 * 41) continue;
            const p = 4 * ((j - y) * w + i - x),
              q = (i + j * W) * 4;
            if (best <= 15 * 15) {
              const grain = (noise(i, j) - 0.5) * 7;
              data[p] = this.sand[q] + grain - 4 + 7 * warmth;
              data[p + 1] = this.sand[q + 1] + grain - 6 + 9 * warmth;
              data[p + 2] = this.sand[q + 2] + grain - 5 + 6 * warmth;
              continue;
            }
            const n = noise(i, j),
              m = noise(i >> 1, j >> 1),
              l = noise(i >> 2, j >> 2);
            const d =
              Math.sqrt(best) -
              33 +
              (n - 0.5) * 1.8 +
              (m - 0.5) * 2.3 +
              (l - 0.5) * 2.1 +
              Math.sin(i * 0.096 + j * 0.043) * 1.25 +
              Math.cos(j * 0.13 - i * 0.065) * 0.8;
            if (d > 10) continue;
            const side = noise(i, j - 1) < 0.58;
            const alpha = clamp(0.65 - d * 0.32, 0, 1),
              shade = clamp(1 - Math.abs(d + 1) / 11, 0, 1) ** 2;
            const rock = d > -12 && d < 1 && n > 0.98,
              blade = d > -2 && d < 7 && m > 0.77;
            for (let c = 0; c < 3; c++) {
              let s =
                this.sand[q + c] * (1 - (side ? 0.37 : 0.19) * shade) +
                (n - 0.5) * 7 +
                (c === 0
                  ? -4 + 7 * warmth
                  : c === 2
                    ? -5 + 6 * warmth
                    : -6 + 9 * warmth);
              if (rock) s *= 0.76;
              if (d > -8 && d < 2 && m > 0.96) s *= 0.79 + n * 0.23;
              const green = data[p + c] * (blade ? 1.13 : 1 - shade * 0.39);
              data[p + c] = green + (s - green) * alpha;
            }
          }
        }
        ctx.putImageData(pixels, x, y);
      }
    const c = this.final;
    c.drawImage(ctx.canvas, 0, 0);
    // Small, irregular clumps rooted at the re-computed edge of the cut.
    for (const r of g.routes)
      for (let side of [-1, 1])
        for (let s = 6; s < r.length; s += 2 + noise(Math.floor(s), 11) * 6) {
          let a = point(r, s),
            k = Math.floor(s),
            v = noise(k, 1),
            l = noise(k, 5),
            d = (33 + v * 4 + 1.5 * Math.sin(s * 0.09)) * side;
          let x = a.x - d * Math.sin(a.angle),
            y = a.y + d * Math.cos(a.angle);
          if (l > 0.77 && Math.sin(k * 0.038) < 0.28) continue;
          if (l < 0.023) {
            oval(c, x + 1, y + 1, 3, 2, "#3b1d0b87");
            oval(c, x, y, 2.5, 1.8, "#ae7e47");
            oval(c, x - 1, y - 1, 1.7, 0.7, "#ffe7a2");
          } else {
            oval(c, x + 1, y + 1.8, 3.8, 1.9, "#55431c66");
            for (let b = -1; b <= 1; b++) {
              let u = noise(k, b),
                h = 0.85 + (2.6 + 1.5 * Math.sin(k * 0.051)) * u;
              line(
                c,
                x,
                y + 1,
                x + 2 * b,
                y - h,
                u > 0.6 ? "#c9cf39bf" : "#788921ce",
                1.55,
              );
              if (v > 0.72) oval(c, x + 2 * b, y - h, 1.42, 0.88, "#d5df4c99");
            }
          }
        }
    this.fringe = Array.from({ length: 78 }, (_, i) => {
      const x = 73 + noise(i, 213) * 1526,
        y = 86 + noise(i, 214) * 700;
      return g.routes.every((r) => nearest(r, { x, y }).d > 48);
    });
    border(c);
    if (g.info.tint) {
      c.fillStyle = g.info.tint;
      c.fillRect(0, 0, W, H);
      if (g.routes.length > 1) {
        const burrow = surface(411, 373);
        piece(burrow, "burrow");
        const [leaf, stone, , sprig] = foliage();
        burrow.drawImage(sprig, -21, -26, 139, 139);
        burrow.drawImage(leaf, 78, -68, 140, 140);
        burrow.drawImage(stone, 226, -17, 115, 115);
        const mask = burrow.createLinearGradient(255, 0, 377, 0);
        mask.addColorStop(0, "#fff");
        mask.addColorStop(1, "#fff0");
        burrow.globalCompositeOperation = "destination-in";
        burrow.fillStyle = mask;
        burrow.fillRect(0, 0, 411, 373);
        c.save();
        c.translate(W, 0);
        c.scale(-1, 1);
        c.drawImage(burrow.canvas, 0, 0);
        c.restore();
      }
      for (let [x, y, size] of [
        [324, 86, 0.74],
        [378, 65, 0.62],
        [109, 662, 0.64],
        [104, 707, 0.37],
        [1396, 850, 0.71],
        [1351, 867, 0.52],
        [390, 902, 0.7],
      ]) {
        model(c, "grove", x, y, 0, g.info.flora, size);
      }
    }
    for (let b of g.board) if (!b.type) fence(c, b);
    shadow(c, 1530, 727, 85, 38, 0.72);
    // Bridge the feather into the outlying foliage with small leaf groups.
    const leaves = foliage();
    for (let i = 0; i < 52; i++) {
      const horizontal = i < 31;
      const x = horizontal ? noise(i, 93) * W : i % 2 ? W : 0;
      const y = horizontal ? (i % 2 ? H : 0) : noise(i, 94) * H;
      const size = 60 + noise(i, 95) * 48;
      if (y === 0 && x > 410 && x < 1100) continue;
      c.save();
      c.translate(x, y);
      c.rotate((noise(i, 96) - 0.5) * 1.4);
      c.drawImage(leaves[i % 3 ? 0 : 4], -size / 2, -size / 2, size, size);
      c.restore();
    }
    c.save();
    c.globalCompositeOperation = "destination-in";
    for (const [w, h] of [
      [W, 0],
      [0, H],
    ]) {
      const fade = c.createLinearGradient(0, 0, w, h);
      fade.addColorStop(0, "#fff0");
      fade.addColorStop(54 / (w + h), "#fff");
      fade.addColorStop(1 - 54 / (w + h), "#fff");
      fade.addColorStop(1, "#fff0");
      c.fillStyle = fade;
      c.fillRect(0, 0, W, H);
    }
    c.restore();
    this.route = r;
    performance.measure("soil", "soil-start");
  }
}
function fence(c, t) {
  c.save();
  c.translate(t.x, t.y);
  let d = Math.hypot(t.dx, t.dy);
  c.save();
  c.rotate(Math.atan2(t.dy, t.dx));
  shadow(c, 5, 10, Math.floor(d * 0.75), 16, 0.41);
  piece(c, "timber", -d / 2, -15, d, 28);
  c.restore();
  for (let s of [-0.5, 0.5]) {
    const x = t.dx * s,
      y = t.dy * s;
    shadow(c, x + 4, y + 15, 17, 10, 0.45);
    piece(c, "stud", x - 14, y - 25);
  }
  c.restore();
}
function base(c) {
  // Swivel socket under the embossed rim
  const g = c.createLinearGradient(-38, -18, 39, 2);
  ["#744627", "#ffce72", "#865124", "#56361d", "#362511", "#c28c46"].forEach(
    (k, i) => g.addColorStop(i / 5, k),
  );
  oval(c, 0, -6, 44, 24, g);
  oval(c, 0, -10, 39, 21, "#38281d");
  oval(c, 0, -13, 36, 19, "#e3a85d");
  oval(c, 0, -13, 33, 18, "#344543");
  oval(c, 0, -15, 26, 16, "#121d20");
  const mount = c.createLinearGradient(-19, 0, 20, 0);
  ["#110f11", "#826856", "#302e27", "#191917", "#38392f"].forEach((k, i) =>
    mount.addColorStop(i / 4, k),
  );
  c.fillStyle = mount;
  c.fillRect(-20, -42, 40, 27);
  oval(c, 0, -16, 20, 10, mount);
  oval(c, 0, -39, 22, 13, "#684d2e");
  oval(c, 0, -42, 21, 12, "#e9b34e");
  piece(c, "brass", -55, -43);
}
export function tower(c, t, time, icon = false, portrait = false) {
  c.save();
  c.translate(t.x, t.y);
  const turn = portrait ? Math.PI / 2 : 0;
  if (turn) c.rotate(-turn);
  const age = time - (t.fire ?? -10),
    kick = Math.max(0, age) / (t.type === 2 ? 0.067 : 0.035),
    recoilCurve = kick * Math.exp(1 - kick),
    energy = t.period
      ? 1 - clamp(t.cd / t.period, 0, 1)
      : 0.35 + 0.14 * Math.sin(time * 2),
    fired = Math.max(0, 1 - age / 0.29),
    yaw = (t.yaw ?? t.aim) + turn;
  if (t.prop) {
    shadow(c, 6, 5, 44, 25, 0.64);
    const ratio = t.hp / t.max;
    if (t.kind === "bud" || t.kind === "scrap")
      glow(c, 0, -28, 57 + 6 * Math.sin(time * 2), "#cc7fffaa", "#8000ff00");
    model(
      c,
      "grove",
      0,
      0,
      0,
      Object.keys(nature).indexOf(t.kind),
      ratio < 0.33 ? 0.76 : ratio < 0.67 ? 0.89 : 1,
    );
    if (t.kind === "pond") {
      for (let i = 0; i < 2; i++) {
        const a = (time * 0.48 + i * 0.5) % 1;
        c.save();
        c.globalAlpha = 0.78 * Math.sin(a * Math.PI);
        ring(c, -4, -3, 4 + a * 21, 2 + a * 8, "#d6ffff", 1.55);
        c.restore();
      }
    }
    if (ratio < 1) {
      line(c, -26, -72, 26, -72, "#241612", 8);
      line(c, -25, -72, -25 + 50 * ratio, -72, "#f9dc6e", 4);
      for (let n = 0; n < (ratio < 0.5 ? 3 : 1); n++) {
        let x = -12 + n * 11;
        line(c, x, -33, x + 7, -20, "#27170eab", 2);
        line(c, x + 7, -20, x - 1, -10, "#27170eab", 2);
      }
    }
    c.restore();
    return;
  }
  if (t.level > 2)
    glow(c, 0, -20, 73, t.branch ? "#5ceaffac" : "#ff952899", "#ffc10000");
  if (!icon && !pad(t.type)) {
    shadow(c, 15, 10, 61, 34, 0.39);
    shadow(c, 3, 8, 48, 23, 0.62);
  }
  if (t.type === 1 || t.type === 2) {
    base(c);
    if (t.type === 1) {
      model(
        c,
        "bow",
        -recoilCurve * 5 * Math.cos(yaw),
        -46 - recoilCurve * 4 * Math.sin(yaw),
        yaw,
        age < 0.075
          ? 0
          : age < Math.min(0.3, (t.period || 0.43) * 0.77)
            ? 1
            : 2,
        1.08,
      );
    } else {
      let recoil = recoilCurve * 13 - 3;
      model(
        c,
        "gun",
        -recoil * Math.cos(yaw),
        -33 - recoil * 0.69 * Math.sin(yaw),
        yaw,
        age < 0.11 ? 2 : 1,
        1.18,
      );
    }
    if (t.type === 1 && fired > 0.63) {
      const k = t.type === 1 ? 50 : 43,
        x = Math.cos(yaw) * k,
        y = (t.type === 1 ? -46 : -48) + Math.sin(yaw) * k;
      glow(
        c,
        x,
        y,
        (fired - 0.56) * (t.type === 1 ? 41 : 86),
        "#fffab9dd",
        "#ffb92700",
      );
      line(
        c,
        x,
        y,
        x + Math.cos(yaw) * 13,
        y + Math.sin(yaw) * 13,
        "#ffefac",
        t.type === 1 ? 2 : 5,
      );
    }
  } else if (t.type === 3) {
    piece(c, "frost", -55, -32);
    glow(c, 0, -35, 31 + energy * 19 + fired * 30, "#20fbffff", "#00ffff00");
    piece(c, "quartz", -34, -78);
    glow(c, 3, -49, 14, "#ffffffb8", "#03f9ff00");
  } else if (t.type === 4) {
    piece(c, "coil", -56, -75);
    let a = 3 * Math.sin(time * 4) + fired * 15 + 12 * (energy - 0.5);
    glow(c, 0, -82, 30 + a, "#42ddffff", "#007aff00");
    let g = c.createRadialGradient(-6, -89, 1, 0, -82, 17);
    ["#ffffff", "#5ef7ff", "#0875ff", "#fcffff"].forEach((k, i) =>
      g.addColorStop([0, 0.29, 0.8, 1][i], k),
    );
    oval(c, 0, -82, 17, 17, g);
    glow(c, 0, -62, 14 + a * 0.45, "#6d7dffae", "#0033ff00");
  } else if (t.type === 5) {
    piece(c, "plate", -37, -29 - fired * 14, 74, 54);
  }
  if (t.type >= 6 && t.type <= 9) {
    base(c);
    const angle = t.type === 9 ? (t.dir * Math.PI) / 4 + turn : 0;
    model(c, "kit", -fired * 6 * Math.cos(angle), -35, angle, t.type - 6, 1.02);
    const color = ["#ff7800", "#14ecff", "#a452ff", "#ff8322"][t.type - 6];
    glow(c, 0, -67, 28 + energy * 14 + fired * 24, color + "84", color + "00");
    if (t.type === 6 || t.type === 7)
      for (let i = 0; i < 5; i++) {
        let a = (time * 1.5 + i * 0.2) % 1;
        glow(
          c,
          Math.sin(i * 37 + time) * 10,
          -53 - 40 * a,
          8 * (1 - a) + 1,
          t.type === 6 ? "#fff087" : "#d3ffff",
          color + "00",
        );
      }
  }
  if (t.type >= 10) {
    shadow(c, 5, 5, 34, 16, 0.49);
    model(
      c,
      "pads",
      0,
      -fired * 5,
      t.type === 14 ? 0 : (t.dir * Math.PI) / 4 + turn,
      t.type === 14 ? 4 + t.dir : t.type - 10,
    );
    if (t.type === 14)
      glow(
        c,
        0,
        -18,
        28,
        ["#ff802ab0", "#41ffffb0", "#bc63ffb0"][t.dir],
        "#0088ff00",
      );
  }
  if (pad(t.type) && !icon) {
    const phase = time * 1.7 + t.x * 0.01;
    glow(
      c,
      18 * Math.cos(phase),
      -11 + 10 * Math.sin(phase),
      7,
      "#fff99dbb",
      "#fff99d00",
    );
  }
  if (t.type === 5 && !t.auto)
    arrow(c, 0, -14, (t.dir * Math.PI) / 4 + turn, "#fff9bd");
  if (t.level >= 3)
    model(c, "mantle", 0, 0, 0, t.branch + (t.level >= 5 ? 2 : 0));
  if (t.level >= 4) ring(c, 0, -9, 49, 27, "#ffd572", 2);
  if (t.over > 0) {
    glow(c, 0, -30, 76, "#ff620087");
    ring(c, 0, 0, 56, 33, "#ff9c28", 4);
  }
  if (t.level > 1) {
    const color = t.branch === 1 ? "#7bfaff" : "#ffd464";
    const w = 7 * t.level;
    line(c, -w, 13, w, 13, "#362311", 13);
    line(c, -w, 12, w, 12, "#193237", 9);
    for (let j = 0; j < t.level; j++) {
      const x = 14 * j - w + 7;
      oval(c, x, 12, 5, 5, "#b57023");
      oval(c, x, 11, 3.8, 4, color);
      oval(c, x - 1, 10, 1.8, 1.7, "white");
    }
  }
  c.restore();
}
function seed(c, time, hp) {
  let p = Math.sin(time * 2.6);
  glow(c, 1518, 669, 110 + p * 8, hp < 6 ? "#ff561eff" : "#ffec17ff");
  piece(c, "seed");
  c.save();
  c.translate(1521, 634);
  c.rotate(p * 0.048);
  piece(c, "leaves", -46, -57);
  c.restore();
  c.save();
  c.globalCompositeOperation = "lighter";
  glow(c, 1519, 667, 47, "rgba(255,187,39," + (0.19 + 0.09 * p) + ")");
  for (let i = 0; i < 12; i++) {
    let a = (time * 0.32 + i * 0.13) % 1;
    glow(
      c,
      1519 + Math.sin(i * 19 + a * 2) * 62,
      699 - a * 102,
      1.7 + 1.5 * Math.sin(a * 3),
      "#fffaae",
    );
  }
  c.restore();
}
let flash;
function flashStamp() {
  const c = surface(288, 288, true);
  const r = 100;
  c.translate(144, 144);
  c.globalCompositeOperation = "lighter";
  glow(c, 0, 0, r * 1.4, "#ff8400ff", "#fa460000");
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    let a = (i * TAU) / 16,
      k = i % 2 ? 0.13 * r : i % 4 ? 0.59 * r : r;
    c.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  c.closePath();
  c.fillStyle = "#fff49a";
  c.fill();
  glow(c, 0, 0, r * 0.49, "#fff");
  return c.canvas;
}
function spark(c, x, y, r, phase = 0) {
  flash ??= flashStamp();
  c.save();
  c.translate(x, y);
  c.rotate(phase);
  c.globalCompositeOperation = "lighter";
  const d = 1.44 * r;
  c.drawImage(flash, -d, -d, 2 * d, 2 * d);
  c.restore();
}
// One soft puff at 3x. Vary only position, size and opacity per particle.
let puff;
function smoke(c, x, y, r, alpha) {
  if (!puff) {
    const ctx = surface(96, 96, true);
    const g = ctx.createRadialGradient(33.6, 14.4, 0, 48, 48, 48);
    g.addColorStop(0, "#fddaaa");
    g.addColorStop(0.62, "#c69970");
    g.addColorStop(1, "#71503944");
    oval(ctx, 48, 48, 48, 48, g);
    puff = ctx.canvas;
  }
  c.save();
  c.globalAlpha *= alpha;
  c.drawImage(puff, x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
function projectile(c, shot, portrait) {
  // Reproject the socket in screen space. Leave all physics coordinates intact.
  let b = shot;
  const a = shot.angle;
  if (a != null) {
    const yaw =
        (Math.round(((a + (portrait ? Math.PI / 2 : 0)) * 48) / TAU) * TAU) /
        48,
      s = Math.sin(yaw);
    const pitch = 0.757 + Math.max(-s, 0) * 0.26 + Math.max(s, 0) * 0.15;
    const reach = shot.mortar ? 3 + 1.18 * (42 * Math.cos(pitch) - 5) : 64;
    const lift = shot.mortar
      ? 33 + 1.18 * 0.724 * (1 + 42 * Math.sin(pitch))
      : 54;
    const dx = reach * Math.cos(yaw),
      dy = 0.69 * reach * s - lift;
    b = {
      ...shot,
      x: shot.t.x + (portrait ? dy : dx),
      y: shot.t.y + (portrait ? -dx : dy),
    };
  }
  const f = b.age / b.life,
    dx = b.bx - b.x,
    dy = b.by - b.y;
  if (!b.mortar) {
    let x = b.x + dx * f,
      y = b.y + dy * f - 48 * f * (1 - f);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(dy - 48 + 96 * f, dx));
    const mods = b.t.mods;
    const ink = b.fragment
      ? "#ffce72"
      : mods.includes(3)
        ? "#9bfaff"
        : mods.includes(4)
          ? "#ff7719"
          : mods.includes(6)
            ? "#68aaff"
            : null;
    if (ink) {
      line(c, -37, 0, 1, 0, ink + "ba", 4);
      glow(c, 0, 0, 14, ink, ink + "00");
    }
    if (b.fragment) c.scale(0.68, 0.68);
    line(c, -22, 0, 2, 0, "#572411", 3);
    line(c, -22, -0.6, 2, -0.6, "#f4c056", 1.3);
    line(c, 1, 0, 6, 0, "#fdf7e6", 3);
    c.restore();
    return;
  }
  const px = (t) => b.x + dx * t - (portrait ? 202 * t * (1 - t) : 0),
    py = (t) => b.y + dy * t - (portrait ? 0 : 202 * t * (1 - t));
  let x = px(f),
    y = py(f);
  shadow(
    c,
    b.t.x + f * (b.bx - b.t.x),
    b.t.y + f * (b.by - b.t.y),
    14,
    6,
    0.36,
  );
  for (let i = 1; i < 9; i++) {
    const trail = (9 - i) * 0.045;
    if (trail > f) continue;
    const a = f - trail;
    smoke(
      c,
      px(a) + Math.cos(i * 5) * 2,
      py(a) + Math.sin(i * 11) * 3 - trail * 17,
      8 + trail * 19,
      (0.84 - trail * 1.6) * Math.min(1, (1 - f) * 2),
    );
  }
  if (b.age < 0.395) {
    const a = Math.atan2(dy, dx);
    const flare = clamp((0.395 - b.age) / 0.09, 0, 1);
    glow(c, b.x, b.y, 37 * flare, "#ffd45ac9", "#ff790000");
    spark(c, b.x + Math.cos(a) * 22, b.y + Math.sin(a) * 19, 34 * flare, a);
  }
  glow(c, x, y, 23, "#ff6400", "#ffbc1000");
  oval(c, x, y, 13, 13, "#ffbe40");
  let g = c.createRadialGradient(x - 4, y - 6, 0.3, x, y, 12);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.23, "#7c6051");
  g.addColorStop(0.67, "#352422");
  g.addColorStop(1, "#090d16");
  oval(c, x, y, 11.5, 11.5, g);
}
// The golden trails are rigid in shell coordinates.
let streak;
function shellStreak() {
  const c = surface(480, 384, true);
  c.scale(3, 3);
  c.translate(157, 64);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4; i++) {
    let y = [-38, -27, 8, 42][i],
      s = i % 2 ? 1 : -1,
      l = [112, 154, 106, 93][i];
    let grad = c.createLinearGradient(-l, 0, 0, 0);
    grad.addColorStop(0, "#f7550000");
    grad.addColorStop(0.44, "#f99600be");
    grad.addColorStop(1, "#fff59a");
    c.beginPath();
    c.moveTo(-l, y + 6 * s);
    c.quadraticCurveTo(-65, y + s * 29, 0, y);
    c.quadraticCurveTo(-58, y + s * 20, -l, y + 6 * s);
    c.fillStyle = grad;
    c.fill();
  }
  return c.canvas;
}
function shell(c, g, b) {
  shadow(c, b.x + 7, b.y + 13, 51 * b.size, 22 * b.size, 0.55);
  c.save();
  c.translate(b.x, b.y - 17);
  c.rotate(b.a);
  c.scale(b.size, b.size);
  c.save();
  c.globalCompositeOperation = "lighter";
  streak ??= shellStreak();
  c.drawImage(streak, -157, -64, 160, 128);
  c.restore();
  for (let i = 0; i < 12; i++) {
    let v = (i / 12 + g.time * 2) % 1;
    smoke(c, 45 - v * 80, 40 + Math.sin(i) * 7, 13 * (1 - v), 1 - v);
  }
  c.restore();
  for (let el of b.elements) {
    const color = tints[el];
    const r = b.size * 46;
    glow(c, b.x, b.y - 17, r * 1.7, color, color + "00");
    for (let i = 0; i < 9; i++) {
      let a = (i / 9 + g.time * 1.6) * TAU,
        x = b.x + r * Math.cos(a),
        y = b.y - 17 + r * Math.sin(a);
      line(
        c,
        x,
        y,
        x - 36 * Math.cos(b.a),
        y - 36 * Math.sin(b.a),
        color + "bc",
        4,
      );
      glow(c, x, y, 15, color, color + "00");
    }
  }
  model(c, "shell", b.x, b.y - 17, b.a, (b.roll / TAU) * 110, b.size);
}
const tints = {
  fire: "#ff6b12",
  flame: "#ff5b12",
  arc: "#5695ff",
  water: "#19e3fa",
  ice: "#92faff",
  bees: "#ffc130",
  spore: "#bcff4b",
  heal: "#71ff73",
  pull: "#cc77ff",
};
function ring(c, x, y, w, h, color, width) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.stroke();
}
function arrow(c, x, y, a, color) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  for (let w of [7, 4])
    for (let k of [-1, 1])
      line(c, -7, 9 * k, 5, 0, w === 7 ? "#29201d" : color, w);
  c.restore();
}
function field(c, t, time) {
  const color = tints[t.kind];
  glow(c, t.x, t.y, t.r, color + "ac", color + "00");
  ring(c, t.x, t.y, t.r, t.r, color + "88", 2);
  for (let i = 0; i < 18; i++) {
    let a = time + i * 14.5,
      k = (i * 0.13 + time * 0.9) % 1,
      r = t.r * noise(i, 7);
    let x = t.x + Math.cos(a) * r,
      y = t.y + Math.sin(a) * r;
    if (t.kind === "flame")
      glow(c, x, y - 30 * k, 20 * (1 - k) + 5, "#ffec6b", color + "00");
    else if (t.kind === "bees") {
      oval(c, x, y, 6, 3, "#492110");
      oval(c, x, y, 3, 3, "#ffb40a");
      oval(c, x, y - 3, 2, 4, "#fffbc3ce");
    } else glow(c, x, y, 7, "#ffffff", color + "00");
  }
}
function effect(c, g, f, light = false, portrait = false) {
  let v = f.age / f.duration,
    { x, y } = f;
  if (f.rise && portrait) {
    x -= f.rise;
    y += f.rise;
  }
  if (f.from != null) {
    const prev = g.enemies.find((e) => e.id === f.from);
    if (prev) {
      x = prev.x - (portrait ? 12 : 0);
      y = prev.y - (portrait ? 0 : 12);
    }
  }
  c.save();
  if (f.kind === "coin" || f.kind === "crit") {
    c.globalAlpha = Math.min(1, (1 - v) * 3);
    c.translate(x, y);
    if (c.getTransform().b > 0) c.rotate(-Math.PI / 2);
    if (f.kind === "coin") {
      const w = 6 + 13 * Math.abs(Math.cos(v * 5));
      piece(c, "coin", -w / 2, -26 - 45 * v, w, 19);
    } else spark(c, 0, -v * 18, 20 * (1 - v), v);
  } else if (["build", "pulse", "crack", "queen"].includes(f.kind)) {
    const boss = f.kind === "queen",
      build = f.kind === "build",
      pulse = f.kind === "pulse",
      r = f.r || (boss ? 132 : 61);
    c.globalAlpha = (1 - v) ** 0.8;
    const tint = build
      ? "#bfff8e"
      : pulse
        ? "#7cf6ff"
        : boss
          ? "#ffb850"
          : "#ffefb9";
    ring(c, x, y, r * v, r * v * (build ? 0.54 : 1), tint, 4 * (1 - v) + 1);
    if (boss || pulse) glow(c, x, y, r * 0.65, tint + "a3", tint + "00");
    for (let j = 0; j < (boss ? 16 : 8); j++) {
      const a = (TAU * j) / (boss ? 16 : 8) + 0.25,
        d = r * (build ? 0.69 : v),
        u = x + Math.cos(a) * d,
        w =
          y +
          Math.sin(a) * d * (build ? 0.55 : 1) -
          Math.sin(v * Math.PI) * (boss ? 55 : 17);
      if (build || pulse) line(c, u, w, u, w - 8, tint, 2.4);
      else {
        c.save();
        c.translate(u, w);
        c.rotate(a + v * 5);
        c.beginPath();
        c.moveTo(-8, -8);
        c.lineTo(8, -3);
        c.lineTo(5, 6);
        c.lineTo(-5, 10);
        c.closePath();
        c.fillStyle = j % 2 ? "#203974" : "#6589bd";
        c.fill();
        line(c, -8, -8, 8, -3, "#ffe478", 2.8);
        line(c, 8, -3, 5, 6, "#a57629", 2);
        c.restore();
      }
    }
  } else if (f.kind === "reward") {
    if (c.getTransform().b > 0) {
      c.translate(x, y);
      c.rotate(-Math.PI / 2);
      c.translate(-x, -y);
    }
    c.font = "900 21px Segoe UI";
    c.lineWidth = 4;
    c.strokeStyle = "#2e2409";
    c.fillStyle = "#fff87b";
    c.textAlign = "center";
    c.strokeText(f.text, x, y - 39 - v * 36);
    c.fillText(f.text, x, y - 39 - v * 36);
  } else if (f.kind === "beam" || f.kind === "bee") {
    const color =
      tints[["", "", "", "ice", "arc", "", "fire", "water", "pull"][f.type]] ||
      "#ffc02e";
    c.globalAlpha = 1 - v;
    if (f.target != null) {
      const target = g.enemies.find((e) => e.id === f.target);
      if (target)
        f = {
          ...f,
          bx: target.x - (portrait ? 12 : 0),
          by: target.y - (portrait ? 0 : 12),
        };
    }
    line(c, x, y, f.bx, f.by, color + "65", 15);
    line(c, x, y, f.bx, f.by, color, 5);
    line(c, x, y, f.bx, f.by, "#fff9ce", 1.6);
    glow(c, f.bx, f.by, 36, color, color + "00");
    for (let j = 0; j < 7; j++) {
      let k = (j * 0.14 + v) % 1;
      glow(
        c,
        x + (f.bx - x) * k + Math.sin(k * 22) * 6,
        y + (f.by - y) * k + Math.cos(k * 22) * 6,
        12,
        "#fff",
        color + "00",
      );
    }
  } else if (f.kind === "heal" || f.kind === "pull") {
    const color = tints[f.kind],
      r = f.r * (f.kind === "pull" ? 1 - v : v);
    glow(c, x, y, r + 1, color + "88", color + "00");
    ring(c, x, y, r, r, color, 3);
  } else if (f.kind === "shatter") {
    c.globalAlpha = 1 - v;
    for (let i = 0; i < 9; i++) {
      let a = (i * TAU) / 9,
        r = 12 + v * 76;
      c.save();
      c.translate(x + r * Math.cos(a), y + r * Math.sin(a));
      c.rotate(a);
      piece(c, "quartz", -9, -12, 19, 22);
      c.restore();
    }
  } else if (f.kind === "arc") {
    let b = g.enemies.find((e) => e.id === f.target);
    let X = b ? b.x - (portrait ? 12 : 0) : f.bx,
      Y = b ? b.y - (portrait ? 0 : 12) : f.by;
    const progress = clamp((v - f.link * 0.048) * 5, 0, 1);
    X = x + (X - x) * progress;
    Y = y + (Y - y) * progress;
    c.globalAlpha = (f.link ? 0.72 : 1) * Math.min(1, (1 - v) * 3);
    const length = Math.hypot(X - x, Y - y);
    if (length < 1) {
      c.restore();
      return;
    }
    const count = clamp(Math.ceil(length / 13), 3, 17);
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const jitter =
        ((noise(i + f.id * 17, Math.floor(g.time * 26)) - 0.5) *
          Math.min(16, length * 0.18) *
          Math.sin(Math.PI * t)) /
        length;
      c.lineTo(
        x + (X - x) * t - (Y - y) * jitter,
        y + (Y - y) * t + (X - x) * jitter,
      );
    }
    c.lineTo(X, Y);
    c.lineJoin = "round";
    c.globalCompositeOperation = "lighter";
    for (let [width, stroke] of [
      [25, "#001afa14"],
      [16, "#0428f829"],
      [10, "#035cfd54"],
      [5, "#00a4ff9a"],
      [2.4, "#eaffff"],
    ]) {
      c.strokeStyle = stroke;
      c.lineWidth = width / (f.link + 1);
      c.stroke();
    }
    glow(c, X, Y, 31, "#00aaff", "#0055ff00");
  } else if (f.kind === "fly") {
    const impulse = f.sign > 0 ? 513 : 427,
      side = f.sign * Math.sin(v * Math.PI) * 51;
    let px = x - v * impulse * Math.cos(f.angle) + side * Math.sin(f.angle),
      ground = y - v * impulse * Math.sin(f.angle) - side * Math.cos(f.angle),
      py = ground - Math.sin(v * Math.PI) * 79;
    shadow(c, px, ground, 21, 7, 0.24 * (1 - v));
    c.globalAlpha = clamp((0.61 - v) * 3.4, 0, 1);
    model(
      c,
      f.heavy ? "runner" : "ant",
      px,
      py,
      f.angle + v * 12 * f.sign,
      Math.floor(v * 5),
      1.11,
    );
  } else if (f.kind === "ice" || f.kind === "leak") {
    let r = f.kind === "leak" ? 67 : f.r;
    c.globalAlpha = 1 - v;
    glow(
      c,
      x,
      y,
      r * v + 3,
      f.kind === "ice" ? "#00dbff80" : "#ff5533",
      "#efffff00",
    );
    c.strokeStyle = f.kind === "ice" ? "#aaeeff" : "#ff8355";
    c.lineWidth = 5 - 4 * v;
    c.beginPath();
    c.arc(x, y, r * v, 0, TAU);
    c.stroke();
  } else {
    if (f.kind === "dust" && !light && v < 0.74) {
      c.save();
      c.globalAlpha = 1 - v / 0.74;
      c.translate(x, y - 21 * Math.sin(v * 4));
      c.rotate(v * f.sign * 2.4);
      model(
        c,
        f.heavy ? (f.armored ? "beetle" : "runner") : "ant",
        0,
        0,
        f.angle,
        v * 7,
        (1 - v * 0.84) * (f.species === "nurse" ? 1.33 : 1),
      );
      c.restore();
    }
    const blast = f.kind === "blast",
      hit = f.kind === "burst";
    let r = blast ? f.r || 79 : hit ? 46 : 21;
    c.globalAlpha = (1 - v) ** 1.5;
    if (f.kind !== "dust" && !hit && f.direction == null)
      spark(c, x, y, r * (1 - v), 0.37 + v);
    if (blast && r >= 60) ring(c, x, y, r * v, r * v, "#ffda86", 3);
    const count = blast ? 22 : 10;
    for (
      let i = 0;
      i < (light || g.effects.length > 54 ? count * 0.45 : count);
      i++
    ) {
      const a =
          f.direction == null
            ? i * 14.34 + f.id
            : f.direction +
              (noise(f.id, i) - 0.5) * 1.78 +
              (f.split ? (i % 2 ? 1 : -1) * 0.55 : 0),
        d = (v + 0.2) * r * (1 + noise(f.id, i) * 1.4),
        px = x + d * Math.cos(a),
        py = y + d * Math.sin(a);
      if (f.direction != null && !hit)
        line(
          c,
          px,
          py,
          px + Math.cos(a) * 9,
          py + Math.sin(a) * 9,
          f.material === "rock" ? "#c1b29c" : f.split ? "#deb1ff" : "#ffdf62",
          2,
        );
      else if (blast && i % 4 === 0)
        line(
          c,
          px,
          py,
          px + 7 * Math.cos(a),
          py - 8 * Math.sin(v * 3.14),
          "#98b533",
          3,
        );
      else if (i % 3 === 1 && (!hit || i === 4))
        smoke(c, px, py + (hit ? 18 : 0), r * (0.28 - v * 0.22), 0.82);
      else
        oval(
          c,
          px,
          py,
          2.8 - (i % 2),
          2,
          i % 2
            ? "#fff280"
            : f.species === "nurse"
              ? "#81c23a"
              : f.armored
                ? "#2e4672"
                : "#86441a",
        );
    }
    if (hit && v < 0.32) spark(c, x, y, r * (1 - v), 0.37 + v);
  }
  c.restore();
}
export function world(c, g, terrain, time, preview, selected, grid, view) {
  const visible = (x, y, r) =>
    Math.abs(view.x - x) < view.hw + r && Math.abs(view.y - y) < view.hh + r;
  c.drawImage(terrain.final.canvas, 0, 0);
  if (!view.light) {
    for (let i = 0; i < 78; i++) {
      const x = 73 + noise(i, 213) * 1526,
        y = 86 + noise(i, 214) * 700;
      if (!visible(x, y, 24)) continue;
      if (i < 15) {
        const a = (time * 0.14 + i * 0.71) % 1;
        oval(
          c,
          x + 13 * Math.sin(time * 0.66 + i),
          y - 50 * a,
          1.8,
          1.6,
          "rgba(255,246,158," + 0.7 * Math.sin(a * Math.PI) + ")",
        );
      } else if (terrain.fringe?.[i]) {
        const wind = Math.sin(time * 2 + x * 0.014 + y * 0.01) * 2;
        for (let j = -1; j <= 1; j++)
          line(
            c,
            x,
            y,
            x + wind + 3 * j,
            y - 6 + Math.abs(j),
            "#c0c93aaf",
            1.6,
          );
      }
    }
  }
  if (grid) {
    c.save();
    c.globalAlpha = 0.27;
    for (let x of grid.xs) line(c, x, 100, x, 768, "#fff8c2");
    for (let y of grid.ys) line(c, 160, y, 1540, y, "#fff8c2");
    c.restore();
  }
  if (preview) {
    c.save();
    c.setLineDash([11, 9]);
    c.lineDashOffset = -time * 24;
    for (let [i, r] of (preview.routes || g.routes).entries())
      track(c, r, preview.error ? "#ff5034" : i ? "#94ffff" : "#fffac7", 5);
    c.restore();
  }
  for (let t of [selected, preview?.t])
    if (t) {
      const reach = range(t, g.perks);
      const color = preview?.error ? "#ee33007f" : "#35ffcf27";
      c.save();
      if (reach) {
        oval(c, t.x, t.y, reach, reach, color);
      } else {
        // Directed rollers, contact pads and walls have no radial attack.
        const r = radius(t);
        c.setLineDash([5, 4]);
        if (t.type === 0) {
          c.translate(t.x, t.y);
          c.rotate(Math.atan2(t.dy, t.dx));
          const length = Math.hypot(t.dx, t.dy);
          c.beginPath();
          c.roundRect(-length / 2 - r, -r, length + r * 2, r * 2, r);
          c.fillStyle = color;
          c.fill();
        } else oval(c, t.x, t.y, r, r, color);
      }
      c.strokeStyle = preview?.error ? "#ff3a20" : "#fff5bd";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }
  for (let f of g.fields) field(c, f, time);
  if (
    g.info.hintSite &&
    g.phase === "build" &&
    !g.board.some((t) => t.type === 9)
  ) {
    ring(c, ...g.info.hintSite, 36, 28, "#aa6404", 6);
    ring(c, ...g.info.hintSite, 36, 28, "#fff9ad", 3);
    arrow(c, ...g.info.hintSite, 0, "#ffdd52");
  }
  if (visible(1520, 668, 136)) {
    c.save();
    if (view.portrait) {
      c.translate(1519, 716);
      c.rotate(-Math.PI / 2);
      c.translate(-1519, -716);
    }
    seed(c, time, g.hp);
    c.restore();
  }
  for (let t of g.board)
    if (t.type && visible(t.x, t.y, 133))
      tower(c, t, time, false, view.portrait);
  if (preview) {
    c.save();
    c.globalAlpha = 0.78;
    if (!preview.t.type) for (let t of preview.list) fence(c, t);
    else tower(c, preview.t, time, false, view.portrait);
    c.restore();
  }
  const aim = preview?.t || selected;
  if (aim && [5, 9, 10, 11, 12, 13, 14].includes(aim.type)) {
    const board = preview?.board || g.board;
    for (let t of board)
      if (t === aim || (aim.type >= 10 && [5, 9].includes(t.type))) {
        if (![5, 9].includes(t.type)) continue;
        for (let l of predict(
          t,
          board,
          preview?.routes || g.routes,
          g.tech,
          g.perks,
        )) {
          c.save();
          c.setLineDash([10, 7]);
          c.lineDashOffset = -time * 36;
          track(c, { path: l }, "#5728009c", 6);
          track(c, { path: l }, "#fff285", 3);
          c.restore();
          for (let i = 5; i < l.length; i += 6)
            arrow(
              c,
              l[i].x,
              l[i].y,
              Math.atan2(l[i].y - l[i - 1].y, l[i].x - l[i - 1].x),
              tints[l[i].element] || "#fff371",
            );
        }
      }
  }
  if (g.focus) {
    let { x, y } = g.focus;
    ring(c, x, y, 41, 29, "#8f1914", 5);
    ring(c, x, y, 41, 29, "#fff497", 2);
    arrow(c, x, y - 73 + 4 * Math.sin(time * 6), Math.PI / 2, "#ff7132");
  }
  for (let b of g.enemies) {
    let { x, y, heavy, armored } = b;
    if (!visible(x, y, heavy ? 90 : 50)) continue;
    if (view.portrait) {
      c.save();
      c.translate(x, y);
      c.rotate(-Math.PI / 2);
      c.translate(-x, -y);
    }
    const look = (b.look ?? b.angle) + (view.portrait ? Math.PI / 2 : 0);
    const facing =
      b.angle +
      (view.portrait ? Math.PI / 2 : 0) +
      Math.sin(b.step * 0.6) * (heavy ? 0.045 : 0.1);
    const size =
      b.kind === "queen"
        ? 1.52
        : b.kind === "guard"
          ? 1.17
          : heavy
            ? 1
            : b.kind === "runner"
              ? 0.92
              : b.kind === "nurse"
                ? 1.34
                : 1.11;
    shadow(
      c,
      x + (heavy ? 14 : 6),
      y + 8,
      heavy ? 57 : 23,
      heavy ? 20 : 8,
      0.33,
    );
    if (heavy) {
      // Project the grounded feet with the same 24 headings and eight poses
      // as models.mjs. Keep the cast shadow down-right on rotated boards.
      const a = (Math.round((facing * 24) / TAU) * TAU) / 24;
      c.save();
      c.translate(x, y);
      c.scale(size, size * 0.69);
      c.rotate(a);
      shadow(c, -3, 2, 49, 28, 0.62);
      if (!view.light)
        for (const side of [-1, 1])
          for (let j = -1; j <= 1; j++) {
            const step =
              (Math.floor(b.step % 8) * TAU) / 8 +
              j * 0.1 +
              ((side === 1) === (j === 0) ? 0 : Math.PI);
            const stride = -Math.cos(step);
            shadow(
              c,
              (j * 18.5 + stride * 5) * 2.06,
              side * (15 - j * j * 2 + stride) * 2.06,
              7,
              4,
              0.53 - 0.46 * Math.max(0, Math.sin(step)),
            );
          }
      c.restore();
    } else shadow(c, x, y + 2, 15, 6, 0.5);
    if (b.slow > 0)
      glow(c, x, y - 6, heavy ? 50 : 27, "#38edffdc", "#039aff00");
    model(
      c,
      heavy ? (armored ? "beetle" : "runner") : "ant",
      x,
      y +
        (heavy ? 0 : 1) -
        (b.flinch > 0
          ? Math.sin(b.flinch * 26) * (heavy ? 4 : 7)
          : b.flash > 0
            ? 1.9
            : 0),
      facing,
      b.step,
      size,
      look,
    );
    if (armored && b.hp < b.max * 0.68) {
      c.save();
      c.translate(x - 10 * Math.cos(b.angle), y - 22);
      c.rotate(b.angle + (view.portrait ? Math.PI / 2 : 0));
      for (let j = 0; j < (b.hp < b.max * 0.33 ? 2 : 1); j++) {
        c.translate(j * 12, 0);
        for (let [dy, color, w] of [
          [1, "#c1d4e9", 1.6],
          [0, "#111833", 2.3],
        ]) {
          line(c, -10, -10 + dy, -4, dy, color, w);
          line(c, -4, dy, -9, 3 + dy, color, w);
          line(c, -9, 3 + dy, -3, 11 + dy, color, w);
        }
      }
      c.restore();
    }
    if (b.kind === "nurse") {
      glow(c, x, y - 15, 24, "#9bff39", "#98ff0000");
      line(c, x - 6, y - 16, x + 6, y - 16, "#f6ffd6", 4);
      line(c, x, y - 22, x, y - 10, "#f6ffd6", 4);
    }
    if (armored && (b.kind === "queen" || b.kind === "guard")) {
      model(
        c,
        "mantle",
        x,
        y - 24,
        0,
        b.kind === "queen" ? 2 : 1,
        b.kind === "queen" ? 1.06 : 0.62,
      );
      if (b.kind === "queen") glow(c, x, y - 28, 50, "#ff572887", "#ff000000");
    }
    if (b.kind === "runner")
      line(
        c,
        x,
        y - 6,
        x - Math.cos(b.angle) * 35,
        y - 6 - Math.sin(b.angle) * 35,
        "#fff6bc87",
        2,
      );
    if (b.kind === "queen") {
      if (!armored) ring(c, x, y - 18, 49, 34, "#ff793999", 3);
      if (b.flash > 0) glow(c, x, y - 20, 48, "#ff84288a", "#ff692000");
    }
    if (b.charged > 0) {
      const u = x + (heavy ? 24 : 14);
      line(c, u, y - 30, u - 9, y - 18, "#56dcff", 4);
      line(c, u - 9, y - 18, u, y - 18, "white", 3);
      line(c, u, y - 18, u - 8, y - 6, "#56dcff", 4);
    }
    if (b.shield > 0) ring(c, x, y - 12, 36, 28, "#76ffa5aa", 2);
    if (b.wet > 0) ring(c, x, y, heavy ? 36 : 17, 8, "#6afcff", 2);
    if (b.burn > 0)
      for (let j = -1; j <= 1; j++)
        glow(
          c,
          x + j * 7,
          y - 15 - Math.sin(time * 14 + j) * 6,
          15,
          "#fff35e",
          "#ff370000",
        );
    if (b.frost > 0) {
      c.save();
      c.globalAlpha = 0.67;
      piece(c, "quartz", x - 22, y - 44, 44, 48);
      c.restore();
    }
    if (b.flash > 0) glow(c, x, y - 14, 22, "#fff4b1ab");
    if (b.kind === "queen" || (heavy && b.hp < b.max && b.armored)) {
      if (b.kind === "queen") {
        c.save();
        c.translate(x, y - 92);
        c.fillStyle = "#261616";
        c.beginPath();
        c.roundRect(-83, -18, 166, 27, 9);
        c.fill();
        c.textAlign = "center";
        c.fillStyle = "#ffd979";
        c.font = "900 15px Segoe UI";
        c.fillText(
          "QUEEN · " +
            (b.frost > 0
              ? "FROZEN"
              : b.shield > 0
                ? "SHIELD"
                : b.armored
                  ? "ARMORED"
                  : "EXPOSED"),
          0,
          1,
        );
        c.restore();
      }
      c.fillStyle = "#180f06";
      c.beginPath();
      c.roundRect(x - 37, y - 67, 74, 11, 4);
      c.fill();
      c.fillStyle = "#d31b0c";
      c.fillRect(x - 34, y - 64, 68, 5);
      let grad = c.createLinearGradient(x - 34, 0, x + 28, 0);
      grad.addColorStop(0, "#adf81c");
      grad.addColorStop(1, "#ffe137");
      c.fillStyle = grad;
      c.fillRect(x - 34, y - 64, (68 * b.hp) / b.max, 5);
      c.fillStyle = "#ffffff9c";
      c.fillRect(x - 34, y - 64, 68, 1.6);
    }
    if (view.portrait) c.restore();
  }
  for (let f of g.effects) if (f.kind === "fly") effect(c, g, f);
  for (let b of g.shells) shell(c, g, b);
  for (let b of g.shots) projectile(c, b, view.portrait);
  for (let b of g.fragments) projectile(c, b);
  for (let f of g.effects) {
    if (f.kind === "fly") continue;
    if (
      view.light &&
      f.id % 2 === 1 &&
      ["dust", "coin", "spark"].includes(f.kind)
    )
      continue;
    effect(c, g, f, view.light, view.portrait);
  }
}
