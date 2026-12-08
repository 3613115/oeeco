import { ellipse, kite, messenger, polygon, shape, stroke, type Ink } from "./art";
import type { View } from "./camera";
import { clamp } from "./wind";
import { cloud, distantIsle, island, landingStrip, lighthouse, station, variation, windsock } from "./scenery";
import type { Level, WindZone } from "./levels";
import type { Game, Player } from "./physics";

function atmosphere(ctx: Ink, w: number, h: number, cold: boolean, cover: boolean) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, cold ? "#83afc3" : cover ? "#a9cdd0" : "#92beca");
  sky.addColorStop(0.60, cold ? "#bbccd6" : "#ccdfd8");
  sky.addColorStop(1, cold ? "#eee5da" : "#f5e9c9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
}

function mountainBand(ctx: Ink, w: number, y: number, offset: number, color: string, scale: number) {
  const first = Math.floor(offset / 235) - 1;
  const last = first + Math.ceil(w / 235) + 3;
  shape(ctx, color, () => {
    ctx.moveTo(-300, y + 140);
    for (let i = first; i <= last; i++) {
      const x = i * 235 - offset;
      ctx.lineTo(x, y - variation(i + 14) * 49 * scale);
      ctx.lineTo(x + 58, y - (34 + variation(i + 45) * 61) * scale);
      ctx.lineTo(x + 107, y - (52 + variation(i + 38) * 68) * scale);
      ctx.lineTo(x + 172, y - variation(i + 28) * 53 * scale);
    }
    ctx.lineTo(w + 300, y + 140);
  });
}

const skyAccents: { [id: string]: [upper: string, horizon: string, sun: string] } = {
  "meadow-run": ["#9fcfce", "#eee6be", "#fff1c2"],
  "lift-off": ["#91bbd4", "#e8edf0", "#fff6db"],
  "beacon-ridge": ["#9abed0", "#f4d9b8", "#fce0a3"],
  "crosswind-passage": ["#769eb7", "#d9e2e3", "#fff2d4"],
  "cloud-ladder": ["#7cabc2", "#e7f1ed", "#fff6e1"],
  "split-current": ["#80a8b4", "#d8ded7", "#fff1d9"],
  "storm-gate": ["#606783", "#eeb994", "#ffe0a0"],
  turbulence: ["#575871", "#d7a39b", "#ffdcac"],
  "eye-of-the-storm": ["#70687e", "#f0c5aa", "#ffebc4"],
  "lighthouse-run": ["#575e79", "#f5bb88", "#ffe5aa"],
};

const routeWindsocks: { [id: string]: [number, number, boolean] } = {
  "meadow-run": [1625, 483, false], "lift-off": [1045, 401, false], "beacon-ridge": [1755, 399, false],
  "crosswind-passage": [618,410,true], "cloud-ladder": [1040,495,false], "split-current": [1301,429,false],
  "storm-gate": [553,483,true], turbulence: [1038,397,false], "eye-of-the-storm": [2812,493,false], "lighthouse-run": [4175,346,true],
};

function background(ctx: Ink, view: View, level: Level, t: number, reduced: boolean) {
  const { width: w, height: h, x, y } = view;
  const cold = level.sky === "cloudbreak";
  const storm = level.sky === "stormline";
  const accents = skyAccents[level.id];
  if (accents) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, accents[0]);
    sky.addColorStop(1, accents[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  } else atmosphere(ctx, w, h, cold, false);
  const sx = w * 0.76 - x * 0.021;
  const sy = (storm ? h * 0.66 : 112) - y * 0.10;
  ellipse(ctx, storm ? "#ffcd8d5e" : cold ? "#fff3d555" : "#fff4cb77", sx, sy, storm ? 96 : 73);
  ellipse(ctx, accents?.[2] ?? (cold ? "#fff2d5" : "#fff0bd"), sx, sy, storm ? 73 : 55);
  mountainBand(ctx, w, h * 0.83 - y * 0.12, x * 0.15, storm ? "#8b738c9d" : cold ? "#a8b9cb88" : "#adc7cb88", 1.0);
  mountainBand(ctx, w, h * 0.98 - y * 0.19, x * 0.28 + 115, storm ? "#62637ba8" : cold ? "#879fb488" : "#87aeb28c", 1.12);
  if (storm && level.id !== "eye-of-the-storm" && !reduced && t % 8 > 6.75 && t % 8 < 7.1) {
    const bolt = w * 0.81 - x * 0.032;
    const origin = h * 0.22;
    const opacity = Math.sin((t % 8 - 6.75) / 0.35 * Math.PI) * 0.38;
    ctx.save();
    ctx.globalAlpha = opacity;
    stroke(ctx, "#ffefd1", 1.5, () => {
      ctx.moveTo(bolt, origin); ctx.lineTo(bolt - 17, origin + 32); ctx.lineTo(bolt + 5, origin + 31); ctx.lineTo(bolt - 27, origin + 68);
      ctx.moveTo(bolt - 10, origin + 48); ctx.lineTo(bolt + 7, origin + 53);
    });
    ctx.restore();
  }
  for (let i = Math.floor(x * 0.24 / 342) - 2; i < (x * 0.24 + w) / 342 + 1; i++) {
    const dx = i * 342 + variation(i + 3) * 160 - x * 0.24;
    const dy = h * (0.36 + variation(i + 10) * 0.35) - y * 0.16;
    const size = 55 + variation(i + 34) * 115;
    distantIsle(ctx, dx, dy, size, size * 0.47, storm ? "#a8919c" : cold ? "#97aebc" : "#9eb9ae", storm ? "#887c93" : cold ? "#8b9fb3" : "#8eaca9", storm ? "#c0a394" : cold ? "#9dbbb8" : "#a7c5ab", i);
  }
  for (let i = Math.floor((x * 0.33 - t * 4.8) / 315) - 2; i < (x * 0.33 + w - t * 4.8) / 315 + 2; i++) {
    const dx = i * 315 + variation(i + 88) * 184 - x * 0.33 + t * 4.8;
    const dy = h * (0.20 + variation(i + 96) * 0.59) - y * 0.26;
    cloud(ctx, dx, dy, 151 + variation(i + 21) * 184, 30 + variation(i + 29) * 44,
      storm ? "#f7d1bcad" : "#fff9e7b3", storm ? "#b994a3b3" : "#eaf0e7a6");
  }
}

function airflow(ctx: Ink, zone: WindZone, t: number, storm: boolean) {
  const { x, y, width, height } = zone;
  const lift = zone.kind === "lift";
  const strong = zone.kind === "gust";
  const direction = lift ? -1 : Math.sign(zone.force.x);
  ctx.save();
  for (let i = 0; i < (lift ? 8 : strong ? 7 : 5); i++) {
    const seed = variation(i + x);
    const phase = (i * 0.383 + t * (lift ? 0.56 : strong ? 0.77 : 0.47)) % 1;
    const rhythm = storm && strong ? 0.66 + 0.19 * Math.sin(t * Math.PI) : strong ? 0.77 : 0.66;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * rhythm;
    const a = lift ? x + width * (0.13 + 0.74 * variation(i * 9 + x)) : x + width * (direction === 1 ? phase : 1 - phase);
    const b = lift ? y + height * (1 - phase) : y + height * (0.18 + 0.60 * variation(i * 3 + x));
    const length = 29 + seed * (lift ? 67 : 74);
    stroke(ctx, storm ? "#593c56" : "#447e80", strong ? 1.8 : 1.4, () => {
      if (lift) { ctx.moveTo(a, b); ctx.quadraticCurveTo(a - 13 - seed * 9, b - length * 0.53, a + 6, b - length); }
      else { ctx.moveTo(a, b); ctx.quadraticCurveTo(a + direction * length * 0.53, b + (seed - 0.4) * 24, a + direction * length, b - 8); }
    });
    stroke(ctx, "#f6f4d8", 2, () => {
      if (lift) {
        ctx.moveTo(a, b - length + 8); ctx.lineTo(a + 6, b - length); ctx.lineTo(a + 8, b - length + 9);
      } else {
        ctx.moveTo(a + direction * (length - 9), b - 12); ctx.lineTo(a + direction * length, b - 8);
        ctx.lineTo(a + direction * (length - 8), b - 3);
      }
    });
  }
  ctx.restore();
}

function token(ctx: Ink, x: number, y: number, time: number) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 3 + x) * 3);
  ellipse(ctx, "#fff6d5a6", 0, 0, 18);
  polygon(ctx, "#a67747", [0,-14, 13,-1, 0,14, -13,-1]);
  polygon(ctx, "#f9d483", [0,-12, 11,-1, 0,10, -11,-1]);
  polygon(ctx, "#fff0b5", [0,-12, 0,9, -11,-1]);
  stroke(ctx, "#947246", 1.25, () => {
    ctx.moveTo(-6, -1); ctx.quadraticCurveTo(-2, -4, 2, -3); ctx.quadraticCurveTo(7, -3, 3, -6);
    ctx.moveTo(-4, 2); ctx.quadraticCurveTo(0, 0, 5, 0); ctx.quadraticCurveTo(7, 1, 5, 3);
  });
  ctx.restore();
}

export type Feedback = { type: "token" | "checkpoint" | "land"; x: number; y: number; start: number };

export function renderGame(ctx: Ink, view: View, level: Level, game: Game, blend: number, seconds: number, reduced: boolean, feedback?: Feedback) {
  const t = reduced ? 0 : seconds;
  const { width: w, height: h, x, y } = view;
  background(ctx, view, level, t, reduced);
  ctx.save();
  ctx.translate(-x, -y);
  for (const zone of level.winds) {
    if (zone.x + zone.width + 100 >= x && zone.x - 100 <= x + w) airflow(ctx, zone, t, level.sky === "stormline");
  }
  for (const [index, terrain] of level.islands.entries()) {
    if (terrain.x + terrain.width >= x - 15 && terrain.x <= x + w + 15) {
      const climate = level.sky === "stormline" || (level.sky === "cloudbreak" && level.id !== "cloudbreak") ? level.sky : undefined;
      island(ctx, terrain, t, 5 + index * 9, climate);
    }
  }
  if (level.landing.end >= x && level.landing.start <= x + w) landingStrip(ctx, level.landing.start, level.landing.end, level.goal.y, game.landingQualified && !game.checkpointRecovered);
  if (level.id === "lighthouse-run") lighthouse(ctx, level.goal.x, level.goal.y, game.complete);
  else station(ctx, level.goal.x, level.goal.y, true, false);
  const sign = routeWindsocks[level.id];
  if (sign && sign[0] >= x - 34 && sign[0] <= x + w + 34) windsock(ctx, sign[0], sign[1], t, sign[2]);
  if (level.checkpoint) station(ctx, level.checkpoint.x, level.checkpoint.y, game.checkpoint, true);
  level.tokens.forEach((point, i) => {
    if (!game.tokens.has(i) && point.x > x - 22 && point.x < x + w + 22) token(ctx, point.x, point.y, t);
  });
  if (feedback && seconds - feedback.start < 0.65) {
    const age = clamp((seconds - feedback.start) / 0.65, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - age;
    if (feedback.type === "land") {
      stroke(ctx, "#f4e5b1", 2, () => {
        ctx.moveTo(feedback.x - 7, feedback.y - 1); ctx.lineTo(feedback.x - 9 - 18 * age, feedback.y - 4 - 3 * age);
        ctx.moveTo(feedback.x + 7, feedback.y - 1); ctx.lineTo(feedback.x + 9 + 18 * age, feedback.y - 4 - 3 * age);
      });
    } else {
      const radius = 13 + (reduced ? 0 : 35 * age);
      stroke(ctx, "#fff2bc", 2.2, () => ctx.arc(feedback.x, feedback.y - 18, radius, 0, Math.PI * 2));
    }
    ctx.restore();
  }

  if (game.recovery === 0) {
    const p = game.player;
    const px = game.previous.x + (p.x - game.previous.x) * blend;
    const py = game.previous.y + (p.y - game.previous.y) * blend;
    if (p.ground) ellipse(ctx, "#2d524a66", px, py + 1, 16, 3);
    messenger(ctx, p, px, py, t, reduced);
  }
  ctx.restore();

  // This closest layer stays low, below the player and the readable edges of islands.
  for (let i = Math.floor((x * 1.14 - t * 7) / 500) - 1; i < (x * 1.14 + w - t * 7) / 500 + 1; i++) {
    const dx = i * 500 + variation(i + 59) * 192 - x * 1.14 + t * 7;
    const dy = Math.max(h * 0.92, level.bottom - y - 21) + variation(i + 31) * 53;
    cloud(ctx, dx, dy, 370, 60, "#fff8e9bb", "#e0e9e4a3");
  }
}

const coverPlayer: Player = {
  x: 0, y: 0, vx: 245, vy: 0, direction: 1,
  airTime: 1, coyote: 0, buffer: 0, gliding: true, folding: 0, landing: 0, stride: 0,
  wind: { x: 0, y: 0 },
};

export function renderCover(ctx: Ink, w: number, h: number, t: number) {
  atmosphere(ctx, w, h, false, true);
  const portrait = w / h < 1.05;
  const scale = portrait ? Math.max(0.60, w / 670) : Math.max(0.70, Math.min(w / 1190, h / 560));
  const cx = portrait ? w * 0.55 : w * 0.72;
  const cy = portrait ? h * 0.66 : h * 0.47;
  const sunX = portrait ? w * 0.76 : w * 0.78;
  const sunY = portrait ? h * 0.62 : h * 0.31;
  ellipse(ctx, "#fff3c94f", sunX, sunY, 124 * scale);
  ellipse(ctx, "#fff3cd", sunX, sunY, 101 * scale);
  mountainBand(ctx, w, h * 0.93, -106, "#b4cdca", 1.0);
  mountainBand(ctx, w, h * 1.04, 45, "#9cb9bb", 0.90);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const drift = Math.sin(t * 0.12) * 18;
  cloud(ctx, -185 + drift * 0.75, -90, 237, 40, "#fff8e2aa", "#e5eeea70");
  cloud(ctx, 243 + drift * 0.7, -170, 220, 38, "#fff8e4c9", "#e9efdf70");
  cloud(ctx, 122 + drift, 106, 426, 108, "#fff9e5d9", "#dce8dfbd");
  distantIsle(ctx, -441, 149, 220, 92, "#95aba2", "#849f9b", "#a9bd97", 11);
  distantIsle(ctx, 153, 29, 134, 70, "#9cb2a7", "#86a5a4", "#aec3a5", 4);
  distantIsle(ctx, -182, 137, 62, 38, "#9db2aa", "#88a7a5", "#b2c3a6", 13);
  island(ctx, { x: 138, y: 179, width: 490, depth: 210, style: "falls" }, t, 18);
  station(ctx, 385, 179, true, true);
  cloud(ctx, 276 + drift * 0.65, 257, 405, 87, "#fff6e2c5", "#e6ece5a6");
  cloud(ctx, -289 + drift * 0.45, 253, 309, 82, "#fff7dfba", "#dfe9ddaa");
  stroke(ctx, "#fff9dfba", 2.4, () => {
    ctx.moveTo(-293, 132); ctx.bezierCurveTo(-175, 149, -118, 77, -104, 6);
    ctx.moveTo(-280, 147); ctx.bezierCurveTo(-171, 160, -136, 112, -126, 88);
    ctx.moveTo(123, -27); ctx.bezierCurveTo(193, -44, 241, -28, 276, -42);
  });
  ctx.save();
  ctx.translate(-22, -17 + Math.sin(t * 1.6) * 3);
  ctx.rotate(-0.15 + Math.sin(t * 1.2) * 0.025);
  ctx.save();
  ctx.translate(0, -48);
  ctx.scale(3.0, 2.75);
  kite(ctx, 1);
  ctx.restore();
  stroke(ctx, "#364740", 2.8, () => { ctx.moveTo(-21, -3); ctx.lineTo(-12, 23); ctx.moveTo(28,-3); ctx.lineTo(28,20); });
  ctx.scale(2.3, 2.3);
  messenger(ctx, coverPlayer, 0, 51, t, t === 0);
  ctx.restore();
  ctx.restore();
}

export function renderChapterVignette(ctx: Ink, w: number, h: number, sky: Level["sky"]) {
  const storm = sky === "stormline";
  const cold = sky === "cloudbreak";
  const scale = Math.min(w / 300, h / 160);
  ctx.save();
  ctx.translate(w - 290 * scale, h - 160 * scale);
  ctx.scale(scale, scale);
  ellipse(ctx, storm ? "#eab78d" : cold ? "#f6eed5" : "#f5e6ae", 215, storm ? 91 : 58, 31);
  cloud(ctx, 216, 95, 171, 27, storm ? "#efd0bf" : "#f8f5df", storm ? "#d6b6b6" : "#d9e3d9");
  distantIsle(ctx, 58, 105, 82, 35, storm ? "#b49ea8" : cold ? "#a9bfc6" : "#aebe9c", storm ? "#a0899c" : "#98aeb1", storm ? "#d0b7a6" : "#c3d3ad", 11);
  distantIsle(ctx, 142, 116, 161, 79, storm ? "#a38291" : cold ? "#91aab4" : "#9bac92", storm ? "#89798d" : cold ? "#76919e" : "#879f94", storm ? "#beaa8c" : "#aec5a3", 4);
  if (storm) {
    stroke(ctx, "#f9e7ce", 1.7, () => { ctx.moveTo(170, 49); ctx.lineTo(160, 60); ctx.lineTo(174, 59); ctx.lineTo(159, 73); });
  } else if (cold) {
    stroke(ctx, "#d6ebea", 3.7, () => { ctx.moveTo(261, 118); ctx.bezierCurveTo(261,132, 267,142, 264,153); });
  }
  ctx.restore();
}
