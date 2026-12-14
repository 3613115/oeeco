import {
  atBridge,
  bladeAngle,
  deckCenter,
  shutterState,
  passage,
  windFactor,
  atGate,
  powerOf,
  R,
  type Course,
  type Point,
  type Round,
  type Sound,
  type predict,
} from "./physics";
type C = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const TAU = Math.PI * 2;
const palettes = [
  [
    "#174c42",
    "#368f7b",
    "#06443d",
    "#aee268",
    "#72bd54",
    "#398745",
    "#2e6444",
    "#fa7768",
    "#ffcf71",
  ],
  [
    "#4e312b",
    "#a47140",
    "#3a2528",
    "#bcd371",
    "#7ea961",
    "#497959",
    "#443735",
    "#f68141",
    "#ffe19f",
  ],
  [
    "#191743",
    "#345285",
    "#171732",
    "#5897a8",
    "#467691",
    "#375483",
    "#272249",
    "#ff7da9",
    "#72fff3",
  ],
];
function disk(c: C, x: number, y: number, r: number, color: Ink, ry = r) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, TAU);
  c.fill();
}
function ring(c: C, x: number, y: number, r: number, color: Ink, w = 1) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
}
function line(
  c: C,
  x: number,
  y: number,
  u: number,
  v: number,
  color: Ink,
  w = 1,
) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function grad(
  c: C,
  x: number,
  y: number,
  u: number,
  v: number,
  ...colors: string[]
) {
  const g = c.createLinearGradient(x, y, u, v);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function light(c: C, x: number, y: number, r: number, a: string, b: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function aura(c: C, x: number, y: number, r: number, a: string) {
  disk(c, x, y, r, light(c, x, y, r, a, a.slice(0, 7) + "00"));
}
function brass(c: C, x: number, y: number, r: number) {
  return grad(
    c,
    x - r * 0.6,
    y - r,
    x + r * 0.6,
    y + r,
    "#a85922",
    "#ffe898",
    "#d79942",
    "#935122",
    "#ffd881",
  );
}
function bolt(c: C, x: number, y: number, r: number) {
  disk(c, x, y + 1, r + 1, "#33212388");
  disk(c, x, y, r, brass(c, x, y, r));
  ring(c, x, y, r, "#683419", 0.7);
  line(
    c,
    x - r * 0.45,
    y + r * 0.4,
    x + r * 0.45,
    y - r * 0.4,
    "#783d20",
    r * 0.33,
  );
}
function cog(c: C, x: number, y: number, r: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  for (let i = 0; i < 40; i++) {
    const a = (i * TAU) / 40,
      k = i % 4 < 2 ? r + 2 : r - 2;
    c.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  c.closePath();
  c.fillStyle = brass(c, 0, 0, r);
  c.fill();
  c.strokeStyle = "#753f29";
  c.lineWidth = 1.2;
  c.stroke();
  ring(c, 0, 0, r * 0.72, "#ffea98", 1);
  disk(c, 0, 0, r * 0.64, "#562f24");
  ring(c, 0, 0, r * 0.64, "#b86823", 1.5);
  for (let a = 0; a < 6; a++) {
    c.rotate(TAU / 6);
    line(c, 0, 0, r * 0.64, 0, "#da9347", r * 0.18);
    line(c, 0, -1, r * 0.63, -1, "#ffdc86", 1);
  }
  bolt(c, 0, 0, r * 0.28);
  c.restore();
}
function leaf(
  c: C,
  x: number,
  y: number,
  len: number,
  a: number,
  hue: string,
  width = 0.32,
) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(len, len * width);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(0.25, -0.8, 0.8, -0.72, 1, 0);
  c.quadraticCurveTo(0.35, 0.96, 0, 0);
  c.fillStyle = hue;
  c.fill();
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(0.25, -0.8, 0.8, -0.72, 1, 0);
  c.fillStyle = "#faffac35";
  c.fill();
  if (len > 33) {
    line(c, 0, 0, 0.87, 0, "#f4feac58", 0.018);
    for (let j = 1; j <= 5; j++)
      for (const side of [-1, 1]) {
        const u = j * 0.121;
        line(
          c,
          u,
          0,
          u + 0.19,
          side * 0.3 * Math.sin((u + 0.13) * Math.PI),
          "#16393340",
          0.013,
        );
      }
    disk(c, 0.32, -0.22, 0.031, "#083b445c", 0.067);
    disk(c, 0.31, -0.235, 0.026, "#ccffe6c0", 0.054);
    disk(c, 0.302, -0.25, 0.012, "white", 0.026);
  }
  c.restore();
}
function flower(c: C, x: number, y: number, r: number, tint: string) {
  disk(c, x + 1, y + 4, r, "#09284040", r * 0.79);
  for (let i = 0; i < 8; i++) leaf(c, x, y, r, (i * TAU) / 8, tint, 0.61);
  for (let i = 0; i < 6; i++)
    leaf(c, x, y, r * 0.7, (i * TAU) / 6 + 0.3, "#fff6ce", 0.69);
  disk(c, x, y, r * 0.26, "#ef922b");
  disk(c, x - 0.6, y - 1, r * 0.17, "#ffe990");
}
function pad(c: C, x: number, y: number, r: number, world: number) {
  disk(c, x, y + 3, r, "#082c4166", r * 0.88);
  c.save();
  c.translate(x, y);
  c.scale(1, 0.88);
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, r, 0.5, TAU + 0.12);
  c.closePath();
  c.fillStyle = grad(
    c,
    0,
    -r,
    0,
    r,
    ...(world === 2 ? ["#6191ca", "#305783"] : ["#a6d569", "#448950"]),
  );
  c.fill();
  c.strokeStyle = "#d5fcaa77";
  c.lineWidth = 0.85;
  c.stroke();
  for (let i = 0; i < 10; i++) {
    const a = 0.55 + i * 0.58;
    line(
      c,
      0,
      0,
      Math.cos(a) * r * 0.83,
      Math.sin(a) * r * 0.83,
      "#16323633",
      0.7,
    );
  }
  disk(c, -r * 0.38, -r * 0.4, r * 0.11, "#fff9d39c");
  c.restore();
}
function cap(c: C, x: number, y: number, r: number, moon: boolean) {
  disk(c, x + 2, y + 6, r + 1, "#11243c70", r * 0.91);
  disk(c, x, y + 3, r, "#ffdeb4");
  disk(
    c,
    x,
    y,
    r,
    light(
      c,
      x - r * 0.32,
      y - r * 0.45,
      r * 1.36,
      moon ? "#ffeaff" : "#ffb75b",
      moon ? "#924ce4" : "#cb2d22",
    ),
  );
  ring(c, x, y, r, "#fff5c788", 1.5);
  for (const [dx, dy, k] of [
    [-0.42, -0.49, 0.18],
    [0.29, -0.52, 0.11],
    [0.56, 0.2, 0.17],
    [-0.3, 0.49, 0.14],
    [-0.06, -0.02, 0.12],
    [-0.68, 0.09, 0.09],
  ]) {
    disk(c, x + dx * r, y + dy * r, k * r, "#fff8dc");
  }
}
function landscape(
  c: C,
  w: number,
  b: number,
  t: number,
  width: number,
  height: number,
  id: number,
) {
  const p = palettes[w],
    moon = w === 2;
  let seed = 1877 + id * 523;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  c.fillStyle = grad(c, b, t, b + width, t + height, p[0], p[1], p[2]);
  c.fillRect(b, t, width, height);
  // Reflected panes or timber strips behind the raised course
  for (let i = -10; i <= 10; i++) {
    const x = 220 + i * 92;
    if (w === 1) {
      line(c, x, t, x, t + height, "#24182277", 3);
      line(c, x + 3, t, x + 3, t + height, "#eeb77055", 1);
      for (let n = 0; n < 36; n++) {
        const q = x + random() * 85;
        line(
          c,
          q,
          t + random() * height,
          q + 2,
          t + random() * height,
          "#492b241f",
          random() * 2,
        );
      }
      for (let n = 0; n < 4; n++) bolt(c, x + 10, n * 155, 3);
    } else {
      line(c, x - 90, -50, x + 165, 520, "#072f4850", 9);
      line(c, x - 86, -50, x + 169, 520, "#feffcd33", 1);
    }
  }
  for (let n = 0; n < 650; n++) {
    const x = b + random() * width,
      y = t + random() * height;
    line(c, x, y, x + random() * 23, y, "#fffbd52b", random() * 1.5);
  }
  for (let j = 0; j < Math.ceil(width / 42); j++) {
    const x = b + random() * width,
      y = t + random() * height,
      r = 10 + random() * 31;
    if (w === 1) {
      disk(c, x, y + 6, r + 4, "#38162388");
      cog(c, x, y, r, j * 0.32);
    } else {
      pad(c, x, y, r, w);
      if (j % 4 === 0)
        flower(c, x - 3, y - 4, r * 0.68, moon ? "#e0a9ff" : "#ff9db4");
    }
  }
  const leaves = moon
    ? ["#285790", "#398da2", "#674db1", "#253361", "#50baae"]
    : w
      ? ["#636338", "#99502a", "#c58532", "#47654c", "#819549"]
      : ["#0b624c", "#228958", "#57aa50", "#1e714e", "#7cb347"];
  // Layer broad leaves, curled fern fronds and blossom clusters around the perimeter.
  for (let j = 0; j < Math.ceil(width / 9); j++) {
    const horiz = j % 4 < 2;
    const x = horiz
      ? b + width * random()
      : j % 2
        ? b + random() * width * 0.22
        : b + width - random() * width * 0.22;
    const y = horiz
      ? j % 2
        ? t + random() * 54
        : t + height - random() * 51
      : t + height * random();
    const a = Math.atan2(220 - y, 220 - x) + random() * 1.6 - 0.8;
    const l = 30 + random() * 76;
    aura(c, x, y, l * 0.93, "#061d36bf");
    for (let i = 0; i < 6; i++)
      leaf(
        c,
        x,
        y,
        l * (0.46 + random() * 0.6),
        a + i * 0.65 - 1.6,
        leaves[(j + i) % 5],
        0.55,
      );
    if (j % 3 === 0) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      for (let i = 0; i < 11; i++) {
        const k = i / 11;
        for (const d of [-1, 1])
          leaf(
            c,
            k * l,
            12 * k * k,
            l * (0.32 - 0.19 * k),
            d * (1.1 - k * 0.42) + k * 0.2,
            leaves[(i % 2) + 1],
            0.48,
          );
      }
      c.restore();
    }
    if (j % 3 === 1)
      flower(
        c,
        x + 15,
        y,
        7 + random() * 9,
        moon ? "#b79bff" : w ? "#f9a43c" : "#ff8498",
      );
    if (j % 7 === 0) {
      cap(c, x, y, 12, moon);
      cap(c, x + 15, y + 11, 7, moon);
    }
  }
  if (w !== 1) {
    for (let i = 0; i < 6; i++) {
      const x = i % 2 ? 410 - random() * 29 : 26 + random() * 28,
        y = 40 + Math.floor(i / 2) * 152 + random() * 46;
      pad(c, x, y, 27, w);
      flower(c, x, y - 5, 18, moon ? "#cf93ff" : "#ff9e9d");
    }
  }
  aura(c, 94, -35, 285, moon ? "#9f96ff67" : "#fff09160");
}
function outline(c: C, h: Course, size: number, color: Ink, offset = 0) {
  c.strokeStyle = color;
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const l of h.lanes) {
    c.beginPath();
    for (const [x, y] of l.path) c.lineTo(x, y + offset);
    c.lineWidth = l.r * 2 + size * 2;
    c.stroke();
  }
}
function shape(h: Course) {
  const path = new Path2D();
  for (const { r, path: pts } of h.lanes) {
    for (let j = 0; j < pts.length; j++) {
      const [x, y] = pts[j];
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
      if (j === 0) continue;
      const [a, b] = pts[j - 1],
        len = Math.hypot(x - a, y - b),
        u = ((b - y) * r) / len,
        v = ((x - a) * r) / len;
      path.moveTo(a - u, b - v);
      path.lineTo(x - u, y - v);
      path.lineTo(x + u, y + v);
      path.lineTo(a + u, b + v);
      path.closePath();
    }
  }
  return path;
}
function fields(c: C, h: Course, w: number) {
  const p = palettes[w],
    moon = w === 2;
  outline(c, h, 13, "#11112c44", 18);
  outline(c, h, 11, "#071c306b", 14);
  outline(c, h, 10, p[6], 11);
  outline(c, h, 10, w === 1 ? "#b87128" : moon ? "#4f60a1" : "#658849", 7);
  outline(c, h, 10, p[6], 5);
  outline(c, h, 10, w === 1 ? "#ffe499" : moon ? "#90b0e6" : "#cbdf85");
  outline(
    c,
    h,
    8,
    grad(
      c,
      70,
      20,
      310,
      409,
      ...(w === 1
        ? ["#eca84f", "#804531", "#d79457"]
        : moon
          ? ["#69629f", "#414280", "#7e73a7"]
          : ["#76bc4a", "#458a3f", "#397b38"]),
    ),
  );
  outline(c, h, 3, "#21444980", 1);
  outline(c, h, 1, "#eefbb387");
  c.save();
  c.clip(shape(h));
  c.fillStyle = grad(c, 76, 35, 338, 420, p[3], p[4], p[5]);
  c.fillRect(0, 0, 440, 440);
  // The darker outer cut is the rough, beneath the existing stripes.
  c.fillStyle = "#0a392c36";
  c.fillRect(0, 0, 440, 440);
  outline(c, h, -17, grad(c, 76, 35, 338, 420, p[3], p[4], p[5]));
  c.save();
  c.translate(220, 220);
  c.rotate(0.56);
  for (let i = -10; i <= 10; i++) {
    c.fillStyle = "#eefcc814";
    c.fillRect(i * 52, -360, 26, 720);
  }
  c.restore();
  for (const z of h.patches) {
    const { x, y, w: width, h: height, kind } = z;
    c.save();
    c.beginPath();
    if (kind === "sand")
      c.ellipse(
        x + width / 2,
        y + height / 2,
        width / 2,
        height / 2,
        0,
        0,
        TAU,
      );
    else c.rect(x, y, width, height);
    c.clip();
    if (kind === "water") {
      c.fillStyle = grad(
        c,
        x,
        y,
        x,
        y + height,
        "#13384d",
        moon ? "#3460a1" : "#42c6bb",
        "#167283",
      );
      c.fillRect(x, y, width, height);
      line(c, x, y, x + width, y, "#f6fff0", 3);
      line(c, x, y + height, x + width, y + height, "#acf7ec", 4);
      for (let i = 0; i < 35; i++) {
        const u = x + ((i * 53) % width),
          v = y + 5 + ((i * 97) % (height - 8));
        line(c, u, v, u + 9, v - 1, "#bcffff55", 1.3);
      }
    } else if (kind === "sand" || kind === "dust") {
      c.fillStyle =
        kind === "dust"
          ? grad(c, x, y, x, y + height, "#ded1ff", "#96a1da")
          : grad(c, x, y, x, y + height, "#c89653", "#f5d391");
      c.fillRect(x, y, width, height);
      c.strokeStyle = "#ffffff7d";
      c.lineWidth = 2;
      c.stroke();
      if (kind === "sand") {
        c.strokeStyle = "#94562399";
        c.lineWidth = 5;
        c.stroke();
      }
      for (let i = 0; i < 220; i++)
        disk(
          c,
          x + ((i * 79.3) % width),
          y + ((i * 113.2) % height),
          i % 6 === 0 ? 1.2 : 0.6,
          i % 2 ? "#fff9dbaf" : "#68534652",
        );
    } else {
      c.fillStyle = kind === "wind" ? "#7fd9ff44" : "#15804c40";
      c.fillRect(x, y, width, height);
      if (!z.cycle)
        for (let u = x + 16; u < x + width; u += 35)
          for (let v = y + 17; v < y + height; v += 34) {
            c.save();
            c.translate(u, v);
            c.rotate(Math.atan2(z.ay, z.ax));
            if (kind === "wind") {
              line(c, -13, -3, 5, -3, "#bdfaffab", 1);
              line(c, -8, 3, 4, 3, "#bdfaffcc", 1);
            }
            for (const a of [-1, 1]) line(c, -1, a * 4, 5, 0, "#edffcbab", 2);
            c.restore();
          }
    }
    c.restore();
  }
  // A soft inner bank shadow follows the exact grassy outline.
  c.save();
  const inv = new Path2D();
  inv.rect(-30, -30, 500, 500);
  // Draw ambient shadows only from outside the union via a composited mask.
  const mask = document.createElement("canvas");
  mask.width = c.canvas.width;
  mask.height = c.canvas.height;
  const shade = mask.getContext("2d")!;
  shade.setTransform(c.getTransform());
  shade.fill(inv);
  shade.globalCompositeOperation = "destination-out";
  shade.fill(shape(h));
  c.resetTransform();
  c.shadowColor = "#18311fa1";
  c.shadowOffsetX = 2;
  c.shadowOffsetY = 4;
  c.shadowBlur = 10;
  c.drawImage(mask, 0, 0);
  c.restore();
  for (let i = 0; i < 4900; i++) {
    const x = (i * 177.51) % 440,
      y = (i * i * 61.81) % 440;
    line(c, x, y, x + 0.7, y - 1.3, i % 2 ? "#fff9c32a" : "#0c463123", 0.8);
  }
  c.restore();
  const [x, y] = h.tee;
  ring(c, x, y, 15, "#ffffd88c", 1.3);
  disk(c, x - 19, y, 2, "#fffbd3");
  disk(c, x + 19, y, 2, "#fffbd3");
  for (const post of h.posts) {
    const { x, y, r, kind } = post;
    if (kind === "stone") {
      disk(c, x + 1, y + 4, r + 1, "#10253566");
      disk(
        c,
        x,
        y,
        r,
        light(c, x - r * 0.4, y - r * 0.6, r * 1.6, "#dbd9ba", "#535969"),
      );
      ring(c, x, y, r, "#435155");
    }
    if (kind === "cap") cap(c, x, y, r, moon);
    if (kind === "gear") {
      disk(c, x + 1, y + 5, r + 2, "#26212780");
    }
  }
}
export function scenery(
  h: Course,
  id: number,
  width: number,
  height: number,
  scale: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!,
    b = (440 - width / scale) / 2,
    t = (440 - height / scale) / 2;
  c.setTransform(scale, 0, 0, scale, -b * scale, -t * scale);
  const w = Math.floor(id / 6) % 3;
  landscape(c, w, b, t, width / scale, height / scale, id);
  fields(c, h, w);
  if (h.expert) masterFields(c, h, w);
  return canvas;
}
// Expert details use the same phase and shapes as the physical mechanisms.
function masterFields(c: C, h: Course, w: number) {
  for (const p of h.posts) {
    const { x, y, r } = p;
    if (p.style === "root" || p.style === "planter") {
      disk(c, x, y + 3, r + 2, "#35211688");
      disk(
        c,
        x,
        y,
        r,
        grad(c, x - r, y - r, x + r, y + r, "#f9c978", "#9c542d", "#48251c"),
      );
      ring(c, x, y, r, "#67381f", 2);
      if (p.style === "root") {
        for (let i = 0; i < 5; i++) {
          const a = (i * TAU) / 5;
          c.save();
          c.translate(x, y);
          c.rotate(a);
          c.beginPath();
          c.moveTo(0, -3);
          c.quadraticCurveTo(r * 0.74, -r * 0.51, r + 5, 1);
          c.quadraticCurveTo(r + 2, -1, 0, 7);
          c.fillStyle = "#774225";
          c.fill();
          line(c, 3, -3, r, -2, "#ffcc80", 1.3);
          c.restore();
        }
        disk(c, x, y - 2, r * 0.72, "#e7ac5f");
        for (const k of [0.22, 0.48, 0.7])
          ring(c, x + 1, y - 2, k * r, "#864224", 1.2);
      } else {
        disk(c, x, y - 1, r * 0.82, "#623d26");
        ring(c, x, y - 1, r * 0.84, "#ffcd99", 2.3);
        for (let j = 0; j < 8; j++) {
          const a = j * 0.785;
          disk(
            c,
            x + Math.cos(a) * r * 0.54,
            y + Math.sin(a) * r * 0.47,
            r * 0.26,
            j % 2 ? "#a9d953" : "#499044",
          );
        }
        flower(c, x, y - 2, r * 0.37, "#ffac6a");
      }
    }
    if (p.impulse) {
      const ink = p.impulse >= 300 ? "#ffda66" : "#a4fff7";
      ring(c, x, y, r + 2, ink, 1.7);
      if (p.bias) {
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(p.bias[1], p.bias[0]));
        for (const k of [-2, 5])
          for (const sign of [-1, 1]) {
            line(c, k - 3, sign * 6, k + 2, 0, "#322456", 4.2);
            line(c, k - 3, sign * 6, k + 2, 0, ink, 2.3);
          }
        c.restore();
      }
    }
    if (p.style === "pendulum") {
      c.beginPath();
      c.arc(x, y, r, 0.52, Math.PI - 0.52);
      c.setLineDash([2, 5]);
      c.strokeStyle = "#fff3b38c";
      c.lineWidth = 2;
      c.stroke();
      c.setLineDash([]);
    }
  }
  if (w === 2 && h.decks) {
    disk(c, 239, 220, 32, light(c, 239, 220, 33, "#080621", "#452260"));
    for (const k of [22, 27, 32]) ring(c, 239, 220, k, "#c4a3fb88", 1.6);
    ring(c, 239, 220, 74, "#cbf6ff77", 1.5);
    for (let i = 0; i < 16; i++)
      disk(
        c,
        239 + 74 * Math.cos((i * TAU) / 16),
        220 + 74 * Math.sin((i * TAU) / 16),
        1.9,
        "#e7f9ff",
      );
  }
  if (w === 2 && h.banks) {
    const [x, y] = h.cup;
    for (let j = -2; j <= 2; j++) {
      const a = -Math.PI / 2 + j * 0.36;
      line(
        c,
        x + Math.cos(a) * 22,
        y + Math.sin(a) * 22,
        x + Math.cos(a) * 29,
        y + Math.sin(a) * 29,
        "#ffdd78",
        2,
      );
      disk(c, x + Math.cos(a) * 31, y + Math.sin(a) * 31, 2.2, "#ffffc7");
    }
  }
}
function movingDetails(c: C, h: Course, s: Round, w: number) {
  for (const p of h.patches) {
    if (!p.cycle) continue;
    const k = windFactor(p, s.time);
    c.save();
    c.clip(shape(h));
    for (let x = p.x + 15; x < p.x + p.w - 6; x += 31)
      for (let y = p.y + 18; y < p.y + p.h - 7; y += 29) {
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(p.ay, p.ax) + (k < 0 ? Math.PI : 0));
        const len = 3 + 10 * Math.abs(k);
        line(c, -len, 0, len, 0, "#d7ffff", 2);
        for (const q of [-1, 1]) line(c, len - 4, q * 4, len, 0, "#d7ffff", 2);
        c.restore();
      }
    c.restore();
  }
  for (const d of h.decks ?? []) {
    const [x, y] = deckCenter(d, s.time),
      r = d.r;
    if (d.kind === "lift") {
      for (const q of [-1, 1]) {
        const cx = x + q * 30;
        line(c, cx, 147, cx, 287, "#301e29", 6);
        line(c, cx, 147, cx, 287, "#e5b566", 2);
        bolt(c, cx, 147, 5);
        bolt(c, cx, 287, 5);
        disk(c, cx + q * 12, 2 * d.y - y, 6, "#5c3829", 13);
        ring(c, cx + q * 12, 2 * d.y - y, 5, "#ffe4a2", 1.6);
      }
      disk(c, x + 1, y + 4, r, "#34272a87");
      disk(c, x, y, r, brass(c, x, y, r));
      disk(c, x, y, r - 5, "#764235");
      ring(c, x, y, r - 7, "#ffe288", 1.2);
      for (let j = -2; j <= 2; j++)
        line(c, x - 17, y + j * 7, x + 17, y + j * 7, "#c89050", 4);
      for (const q of [-1, 1]) bolt(c, x + q * 30, y, 5);
    } else {
      aura(c, x, y, r * 1.7, "#72f3ffac");
      disk(c, x, y, r, "#150f3e");
      ring(c, x, y, r - 1, "#a0ffff", 2.5);
      disk(
        c,
        x,
        y,
        r - 5,
        light(c, x - 9, y - 9, r * 1.3, "#eee0ff", "#674cb7"),
      );
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + s.time * d.rate;
        disk(
          c,
          x + (r - 4) * Math.cos(a),
          y + (r - 4) * Math.sin(a),
          2.7,
          "#ffdb83",
        );
      }
    }
  }
  if (h.banks) {
    const b = h.banks;
    for (const side of [-1, 1]) {
      const x = b.x + side * b.half,
        lit = s.open || s.sides & (side < 0 ? 1 : 2);
      line(c, x, b.top, x, b.bottom, "#3c2543", 7);
      line(c, x, b.top, x, b.bottom, lit ? "#83ffee" : "#ffcf54", 4);
      for (let y = b.top; y <= b.bottom; y += 12) disk(c, x, y, 1.4, "#fffadb");
    }
  }
  if (h.shutter) {
    const g = h.shutter,
      { warn, phase } = shutterState(g, s.time);
    const open = passage(h, s.time, s.open),
      color = open ? (warn ? "#ffb64c" : "#79fff1") : "#ff8a83";
    const left = g.x - g.half,
      right = g.x + g.half;
    if (!open) {
      line(c, left, g.y, right, g.y, "#201535", 14);
      line(c, left, g.y, right, g.y, w === 2 ? "#7854b6" : "#a36433", 9);
      c.setLineDash([3, 7]);
      line(c, left, g.y, right, g.y, color, 3);
      c.setLineDash([]);
    }
    for (const x of [left, right]) {
      aura(c, x, g.y, 21, color + "99");
      disk(c, x, g.y, 11, "#241f44");
      ring(c, x, g.y, 10, color, 2);
      disk(c, x, g.y, 6, color);
      if (g.rate) {
        disk(c, x + Math.sin(phase) * 5, g.y - 2, 5, "#241f44");
        c.beginPath();
        c.arc(x, g.y, 14, -Math.PI / 2, -Math.PI / 2 + (phase % Math.PI) * 2);
        c.lineWidth = 2.5;
        c.strokeStyle = color;
        c.stroke();
      }
    }
  }
}
function machinery(c: C, h: Course, s: Round, w: number, t: number) {
  if (h.expert) movingDetails(c, h, s, w);
  for (const b of h.bridges) {
    const x = atBridge(b, s.time),
      y = b.y,
      r = b.r;
    const height = h.patches.find(
      (p) => p.kind === "water" && p.y < y && p.y + p.h > y,
    )!.h;
    c.save();
    c.translate(x, y);
    const edge = height / 2 + 2;
    c.fillStyle = "#21263555";
    c.fillRect(-r + 3, -edge + 4, r * 2, height + 4);
    if (w === 0) {
      c.fillStyle = "#6cac52";
      c.fillRect(-r, -edge, 2 * r, edge * 2);
      for (let i = -1; i <= 1; i++) pad(c, 0, i * 15, r, 0);
    } else {
      c.fillStyle = w === 1 ? "#603628" : "#8b78bc";
      c.fillRect(-r, -edge, 2 * r, edge * 2);
      for (let i = 0; i < 6; i++) {
        c.fillStyle =
          w === 1
            ? grad(
                c,
                0,
                (i * edge) / 3 - edge,
                0,
                (i * edge) / 3 - edge + edge / 3,
                "#e8c87b",
                "#ad6432",
              )
            : grad(c, -r, 0, r, 0, "#88f4ff", "#a2a1ee", "#88f4ff");
        c.fillRect(-r + 1, (i * edge) / 3 - edge, r * 2 - 2, edge / 3 - 1);
      }
    }
    for (const dx of [-r, r]) {
      line(c, dx, -edge, dx, edge, "#163e4e", 4);
      line(c, dx, -edge, dx, edge, w === 2 ? "#b4ffff" : "#ffe198", 2);
      for (const dy of [-edge, edge]) bolt(c, dx, dy, 3);
    }
    c.restore();
  }
  for (const g of h.gates) {
    c.save();
    c.clip(shape(h));
    line(c, g.x - 98, g.y, g.x + 98, g.y, "#38432e60", 4);
    const x = atGate(g, s.time),
      l = g.span * 0.62;
    c.save();
    c.translate(x, g.y);
    line(c, -l, 3, l, 3, "#43262781", 15);
    line(
      c,
      -l,
      0,
      l,
      0,
      grad(c, 0, -6, 0, 6, "#fff49c", "#c97732", "#803725"),
      12,
    );
    for (let i = -l + 7; i < l - 4; i += 12)
      line(c, i, -4, i - 4, 4, "#42281c", 5);
    bolt(c, -l, 0, 5);
    bolt(c, l, 0, 5);
    c.restore();
    c.restore();
  }
  for (const p of h.posts) {
    const { x, y, r, kind } = p,
      a = bladeAngle(p, s.time);
    if (kind === "gear") cog(c, x, y, r, a);
    if (p.style === "pendulum" || p.style === "wall") {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      const left = p.style === "pendulum" ? 0 : -r;
      line(c, left, 2, r, 2, "#34202077", 16);
      line(c, left, 0, r, 0, "#4d2b28", 13);
      line(c, left, 0, r, 0, brass(c, 0, 0, r), 10);
      for (let j = left + 9; j < r - 5; j += 12)
        line(c, j, -4, j - 4, 4, "#813e30", 2);
      if (!left) {
        disk(c, r, 0, 13, brass(c, r, 0, 13));
        disk(c, r, 0, 8, "#c05b38");
        ring(c, r, 0, 6, "#ffe9aa", 2);
      }
      bolt(c, 0, 0, 8);
      c.restore();
    } else if (kind === "mill") {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      line(c, -r, 4, r, 4, "#48261969", 15);
      line(c, -r, 0, r, 0, "#5e3227", 13);
      for (let j = 0; j < 2; j++) {
        c.rotate(Math.PI);
        c.fillStyle = "#ffecb2";
        c.fillRect(5, -5, r - 3, 10);
        for (let i = 7; i < r; i += 10) {
          c.fillStyle = "#da5927";
          c.fillRect(i, -5, 5, 10);
        }
      }
      bolt(c, 0, 0, 10);
      c.restore();
    }
  }
  if (h.portals)
    for (let n = 0; n < 2; n++) {
      const [x, y] = h.portals[n],
        color = n ? "#ffadfd" : "#76fcff";
      aura(c, x, y, 32, color + "b7");
      disk(c, x, y, 18, "#292460");
      ring(c, x, y, 18, color, 3);
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.arc(x, y, 6 + j * 4, t * 3 + j, t * 3 + j + 3);
        c.strokeStyle = color;
        c.lineWidth = 1.8;
        c.stroke();
      }
    }
  if (h.eclipse) {
    const {
        a,
        b,
        rune: [x, y],
      } = h.eclipse,
      color = s.open ? "#a3ffff" : "#ffdf65";
    if (!s.open) {
      line(c, ...a, ...b, "#291953", 13);
      line(c, ...a, ...b, "#8b65c7", 9);
      c.setLineDash([3, 6]);
      line(c, ...a, ...b, "#ffdd85", 3);
      c.setLineDash([]);
    }
    for (const p of [a, b]) disk(c, ...p, 7, color);
    aura(c, x, y, 30, color + "a0");
    disk(c, x, y, 16, "#2c2464");
    ring(c, x, y, 16, color, 2);
    for (let j = 0; j < 10; j++) {
      const a = t * 0.35 + j * 0.628;
      line(
        c,
        x + Math.cos(a) * 10,
        y + Math.sin(a) * 10,
        x + Math.cos(a) * 13,
        y + Math.sin(a) * 13,
        color,
        1.8,
      );
    }
    disk(c, x, y, 7, color);
    if (s.open) disk(c, x + 4, y - 3, 6, "#2c2464");
  }
}
function flag(c: C, x: number, y: number, t: number) {
  disk(c, x, y + 2, 15, "#17263866", 13);
  disk(c, x, y, 14, brass(c, x, y, 14), 12);
  disk(c, x, y, 11, "#17212e", 9);
  ring(c, x, y, 15, "#fff4b287", 1.2);
  line(c, x + 3, y, x + 23, y + 12, "#1e214955", 2);
  line(c, x, y - 4, x, y - 49, "#62452a", 3.5);
  line(c, x - 1, y - 4, x - 1, y - 49, "#fff8c9", 2);
  for (let j = 0; j < 3; j++)
    line(c, x - 1, y - 7 - j * 8, x - 1, y - 10 - j * 8, "#dd4332", 2);
  const v = Math.sin(t * 3) * 2;
  c.beginPath();
  c.moveTo(x, y - 47);
  c.bezierCurveTo(x + 9, y - 52, x + 17, y - 41 + v, x + 31, y - 45 + v);
  c.lineTo(x + 25, y - 37 + v);
  c.lineTo(x + 30, y - 30 + v);
  c.bezierCurveTo(x + 18, y - 26 + v, x + 10, y - 37, x, y - 30);
  c.closePath();
  c.fillStyle = grad(
    c,
    x,
    y,
    x + 30,
    y,
    "#c82929",
    "#ff6440",
    "#ce2431",
    "#ff7043",
  );
  c.fill();
  c.strokeStyle = "#93242a";
  c.lineWidth = 0.9;
  c.stroke();
  bolt(c, x - 1, y - 50, 3);
}
// Staggered latitude rings on a unit sphere. Rotate the surface normals,
// then project each visible recess as an ellipse against fixed sunlight.
const dimples: [number, number, number][] = [];
for (let row = 0; row <= 9; row++) {
  const angle = (row * Math.PI) / 9,
    radius = Math.sin(angle);
  const n = Math.max(1, Math.round(radius * 18));
  for (let j = 0; j < n; j++) {
    const theta = (TAU * (j + 0.5 * (row % 2))) / n;
    dimples.push([
      radius * Math.cos(theta),
      radius * Math.sin(theta),
      Math.cos(angle),
    ]);
  }
}
function ball(c: C, s: Round, r: number) {
  if (r < 0.03) return;
  c.save();
  c.translate(s.x, s.y);
  c.scale(r, r);
  c.save();
  c.translate(0.2, 0.62);
  c.scale(1.31, 0.72);
  disk(c, 0, 0, 1, light(c, 0, 0, 1, "#081827c9", "#08182700"));
  c.restore();
  disk(c, 0.05, 0.61, 0.78, "#12232975", 0.4);
  const pearl = c.createRadialGradient(-0.36, -0.48, 0.03, -0.1, -0.14, 1.18);
  pearl.addColorStop(0, "#fffef5");
  pearl.addColorStop(0.39, "#ffffff");
  pearl.addColorStop(0.68, "#ecf3fa");
  pearl.addColorStop(0.87, "#b7cad7");
  pearl.addColorStop(1, "#6a8398");
  disk(c, 0, 0, 1, pearl);
  const [a, b, d, w] = s.orientation;
  c.beginPath();
  c.arc(0, 0, 1, 0, TAU);
  c.clip();
  for (const [i, j, k] of dimples) {
    const tx = 2 * (b * k - d * j),
      ty = 2 * (d * i - a * k),
      tz = 2 * (a * j - b * i);
    const z = k + w * tz + a * ty - b * tx;
    if (z < 0.1) continue;
    const x = i + w * tx + b * tz - d * ty,
      y = j + w * ty + d * tx - a * tz;
    const angle = Math.atan2(y, x);
    // A recessed dimple catches light on its lower edge.
    c.beginPath();
    c.ellipse(x + 0.019, y + 0.036, 0.116 * z, 0.116, angle, 0, TAU);
    c.fillStyle = "#ffffffbf";
    c.fill();
    c.beginPath();
    c.ellipse(x - 0.009, y - 0.018, 0.108 * z, 0.108, angle, 0, TAU);
    c.fillStyle = "#425d805f";
    c.fill();
    c.beginPath();
    c.ellipse(x + 0.013, y + 0.014, 0.092 * z, 0.088, angle, 0, TAU);
    c.fillStyle = "#eef5ff7a";
    c.fill();
  }
  disk(
    c,
    -0.34,
    -0.5,
    0.46,
    light(c, -0.34, -0.5, 0.46, "#ffffffd9", "#ffffff00"),
  );
  ring(c, 0, 0, 0.979, "#ffffff75", 0.047);
  c.restore();
}
export type Burst = { x: number; y: number; fx: Sound; at: number };
export type Aim = {
  dx: number;
  dy: number;
  trail: ReturnType<typeof predict> | null;
};
export function paint(
  c: C,
  bg: HTMLCanvasElement,
  h: Course,
  s: Round,
  id: number,
  scale: number,
  t: number,
  aim: Aim | null,
  fx: Burst[],
) {
  const { width, height } = bg,
    w = Math.floor(id / 6) % 3,
    moon = w === 2;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(bg, 0, 0);
  c.setTransform(
    scale,
    0,
    0,
    scale,
    (width - 440 * scale) / 2,
    (height - 440 * scale) / 2,
  );
  c.lineCap = "round";
  machinery(c, h, s, w, t);
  for (let j = 0; j < (moon ? 42 : 15); j++) {
    const x = 220 + (Math.sin(j * 117 + t * 0.081) * width) / (scale * 2),
      y = 220 + Math.cos(j * 23 + t * 0.14) * 205;
    if (moon) aura(c, x, y, 9, "#9dfffc68");
    disk(
      c,
      x,
      y,
      1 + Math.sin(t * 2 + j) * 0.65,
      moon ? "#f2ffee" : "#fff9b8ac",
    );
  }
  flag(c, ...h.cup, t);
  if (aim) {
    let color = "#ffe574";
    if (!h.expert && aim.trail) {
      const { end, points } = aim.trail,
        good = end.mode === "sunk",
        water = end.penalties > s.penalties;
      color = good ? "#ffe574" : water ? "#ff957f" : "#f8ffff";
      for (const [x, y] of points) {
        disk(c, x, y, 3, "#1439388c");
        disk(c, x, y, 2, color);
      }
      if (!water && powerOf(aim.dx, aim.dy))
        ring(c, end.x, end.y, good ? 19 : R, color, 2.3);
    }
    const d = Math.hypot(aim.dx, aim.dy),
      a = Math.atan2(-aim.dy, -aim.dx);
    c.save();
    c.translate(s.x, s.y);
    c.rotate(a);
    if (h.expert && powerOf(aim.dx, aim.dy)) {
      line(c, 17, 0, 32, 0, "#183437", 5);
      line(c, 17, 0, 32, 0, color, 2.5);
      for (const q of [-1, 1]) line(c, 26, q * 5, 32, 0, color, 3);
    }
    if (powerOf(aim.dx, aim.dy)) {
      line(c, -17, 0, -21 - Math.min(25, d / 3), 0, "#452e24", 4);
      line(c, -18, 0, -21 - Math.min(25, d / 3), 0, "#fff2bc", 2);
      const dx = -18 - Math.min(25, d / 3);
      line(c, dx, -10, dx, 10, "#264155", 7);
      line(c, dx, -9, dx, 9, "#dbe7e4", 4);
    }
    ring(c, 0, 0, 15, "#113740ae", 3.5);
    c.beginPath();
    c.arc(0, 0, 15, 0, TAU * powerOf(aim.dx, aim.dy));
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  } else if (s.mode === "ready") {
    const k = (t * 0.72) % 1;
    ring(c, s.x, s.y, 13 + k * 10, "rgba(255,255,243," + (1 - k) + ")", 1.7);
  }
  if (s.mode !== "sunk") ball(c, s, R);
  else {
    const cup = fx.find((f) => f.fx === "cup");
    if (cup) {
      const k = Math.min(1, (t - cup.at) / 0.22);
      if (k < 1) ball(c, { ...s, y: s.y + 5 * k }, R * (1 - k));
    }
  }
  for (const f of fx) {
    const u = (t - f.at) / 0.62;
    if (u < 0 || u > 1) continue;
    if (f.fx === "cap") {
      const p = h.posts.find(
        (o) =>
          o.kind === "cap" && Math.hypot(o.x - f.x, o.y - f.y) <= o.r + R + 5,
      );
      if (p)
        cap(
          c,
          p.x,
          p.y,
          p.r * (1 + Math.sin(u * Math.PI * 2) * 0.17 * (1 - u)),
          moon,
        );
    }
    c.save();
    c.globalAlpha = 1 - u;
    const r = f.fx === "cup" ? 53 : f.fx === "splash" ? 37 : 23;
    const color =
      f.fx === "splash" ? "#b6ffff" : f.fx === "warp" ? "#ffbbff" : "#ffec9e";
    ring(c, f.x, f.y, 7 + r * u, color, 2);
    for (let k = 0; k < 12; k++) {
      const a = k * 2.4;
      disk(
        c,
        f.x + Math.cos(a) * r * u,
        f.y + Math.sin(a) * r * u * 0.6 - 4 * u * (1 - u) * r * 0.55,
        2.2,
        color,
      );
    }
    c.restore();
  }
}
