import { surface, piece, tower, glow, oval, line, W, H } from "./paint.mjs";
import { prices, names, building } from "../../lib/reactor-td/battle.mjs";
function fill(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function grad(c, y, h, colors) {
  let g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
export function panel(c, x, y, w, h, r, lit = false) {
  c.save();
  c.shadowColor = "#210e04e0";
  c.shadowBlur = 8;
  c.shadowOffsetY = 4;
  fill(c, x, y, w, h, r, "#431e09");
  c.restore();
  fill(
    c,
    x + 1,
    y + 1,
    w - 2,
    h - 3,
    r - 1,
    grad(c, y, h, ["#fff597", "#c67d2b", "#6c3912", "#e39f39", "#fff08e"]),
  );
  fill(
    c,
    x + 2.5,
    y + 2.5,
    w - 5,
    h - 6,
    r - 2,
    grad(c, y, h, ["#fff6cc", "#bd7b34", "#75431c", "#9b5a18", "#e6a550"]),
  );
  fill(c, x + 5, y + 5, w - 10, h - 11, r - 4, "#613814");
  fill(c, x + 6, y + 6, w - 12, h - 12, r - 5, "#0a1313");
  fill(
    c,
    x + 8,
    y + 8,
    w - 16,
    h - 16,
    r - 7,
    grad(
      c,
      y,
      h,
      lit
        ? ["#547f68", "#185b50", "#143f39"]
        : ["#2b433f", "#1e3733", "#0e211e"],
    ),
  );
  fill(c, x + 19, y + 1.5, w - 38, 1.3, 1, "#fffdd692");
}
export function label(c, text, x, y, size, color = "#fff0c7") {
  c.save();
  c.fillStyle = color;
  c.textBaseline = "middle";
  c.textAlign = "center";
  c.font = "900 " + size + 'px "Segoe UI Black","Arial Black",sans-serif';
  c.lineJoin = "round";
  c.strokeStyle = "#130f0acc";
  c.lineWidth = size * 0.067;
  c.shadowBlur = 2;
  c.shadowColor = "#000";
  c.shadowOffsetY = 1.8;
  c.strokeText(text, x, y);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.fillText(text, x, y);
  c.restore();
}
function rivet(c, x, y) {
  oval(c, x, y + 1, 7, 7, "#0c120d");
  oval(
    c,
    x,
    y,
    6,
    6,
    grad(c, y - 6, 12, ["#fffccd", "#f9bb34", "#653005", "#d88e23"]),
  );
  oval(c, x - 1, y - 2, 2, 1.4, "white");
}
const icons = [];
export function icon(type) {
  if (!icons[type]) {
    let c = surface(260, 166);
    c.scale(2, 2);
    if (!type) piece(c, "fence", 15, 12);
    else {
      c.translate(65, type === 5 || type >= 10 ? 49 : 61);
      const k =
        [1, 0.753, 0.706, 0.69, 0.596, 1.27][type] ??
        (type >= 10 ? 1.1 : 0.655);
      c.scale(k, k);
      let b = building(type, 0, 0);
      if (type === 2) b.aim = -0.63;
      tower(c, b, 0, true);
    }
    icons[type] = c.canvas;
  }
  return icons[type];
}
function card(c, type, x, y, w, h, active, mobile, price) {
  c.save();
  c.translate(x, y);
  c.shadowBlur = 5;
  c.shadowOffsetY = 4;
  c.shadowColor = "#000c";
  fill(c, 0, 0, w, h, w * 0.18, "#06120f");
  c.shadowBlur = c.shadowOffsetY = 0;
  fill(
    c,
    0,
    0,
    w,
    h,
    w * 0.18,
    grad(
      c,
      0,
      h,
      active
        ? ["#fffccb", "#ffa22b", "#ffed72"]
        : ["#98a8a0", "#425450", "#152222", "#76827a"],
    ),
  );
  fill(
    c,
    2.5,
    2.5,
    w - 5,
    h - 5,
    w * 0.16,
    grad(c, 0, h, active ? ["#567952", "#225140"] : ["#283e3a", "#1b2f2d"]),
  );
  let ih = Math.min(h * 0.71, w * 0.65);
  c.drawImage(icon(type), w / 2 - ih * 0.79, mobile ? 4 : 2, ih * 1.58, ih);
  let s = Math.min(h * 0.248, w * 0.3),
    offset = String(price).length * s * 0.31;
  piece(c, "coin", w / 2 - offset - s * 0.8, h - s * 1.27, s * 0.96, s * 0.96);
  label(c, String(price), w / 2 + s * 0.45, h - s * 0.72, s);
  c.restore();
}
export function paintHUD(c, g, ui) {
  let {
    left,
    top,
    aw,
    ah,
    hudFit: k,
    mobile,
    buttons,
    choice,
    speed,
    paused,
  } = ui;
  function zone(action, x, y, width, height) {
    buttons.push({ action, x, y, w: width, h: height });
  }
  if (!mobile) {
    const ox = left + (aw - W * k) / 2,
      oy = top + ah - H * k;
    c.save();
    c.translate(ox, top);
    c.scale(k, k);
    panel(c, 15, 10, 162, 66, 33);
    panel(c, 197, 10, 187, 66, 33);
    piece(c, "heart");
    piece(c, "coin");
    label(c, g.hp, 124, 46, 40);
    label(c, g.gold, 317, 46, g.gold >= 1000 ? 32 : 41);
    const centered =
      g.phase === "fight" && !g.focus && choice < 0 && !ui.notice;
    panel(c, centered ? 674 : 400, 10, centered ? 324 : 246, 64, 32);
    for (let x of centered ? [694, 978] : [419, 627]) rivet(c, x, 42);
    label(
      c,
      "WAVE  " + g.wave + "/" + g.info.waves,
      centered ? 836 : 523,
      45,
      centered ? 36 : 29,
    );
    panel(c, 1456, 10, 109, 65, 32);
    label(c, speed + "×", 1511, 45, 42);
    panel(c, 1575, 10, 82, 65, 31);
    if (paused) {
      c.beginPath();
      c.moveTo(1607, 27);
      c.lineTo(1607, 57);
      c.lineTo(1633, 42);
      c.fillStyle = "#fff2cf";
      c.fill();
    } else
      for (let x of [1603, 1620]) {
        fill(c, x - 1, 26, 14, 34, 4, "#100d06");
        fill(c, x, 27, 11, 31, 3, grad(c, 27, 31, ["#fffadf", "#efdaa1"]));
      }
    zone("speed", ox + 1450 * k, top, 120 * k, 76 * k);
    zone("pause", ox + 1570 * k, top, 100 * k, 76 * k);
    c.translate(0, (oy - top) / k);
    panel(c, 372, 782, 929, 144, 34);
    for (let i = 0; i < 6; i++) {
      let x = 398 + i * 148.6;
      let type = ui.items[i];
      if (type === undefined) continue;
      card(c, type, x, 794, 135, 120, type === choice, false, g.price(type));
      zone(type, ox + x * k, oy + 790 * k, 140 * k, 128 * k);
    }
    c.restore();
  }
}
