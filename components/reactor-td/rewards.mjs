import { icon } from "./hud.mjs";
import { surface, piece, oval, glow } from "./paint.mjs";
import { byId, qualities, fits } from "../../lib/reactor-td/perks.mjs";
import {
  stats,
  range,
  blastRadius,
  penetration,
} from "../../lib/reactor-td/battle.mjs";
import { volleys } from "../../lib/reactor-td/orbit.mjs";
import {
  names,
  modules,
  weapons,
  research,
} from "../../lib/reactor-td/design.mjs";
const techMarks = [
  "spring",
  "ice",
  "arc",
  "spread",
  "mortar",
  "ricochet",
  "boost",
  "haste",
  "mass",
  "push",
  "charge",
  "twin",
];
function ready(g, id, isTech) {
  const has = (...types) => g.board.some((t) => types.includes(t.type));
  const mod = (n) => g.board.some((t) => t.mods?.includes(n));
  const cold = has(3) || mod(3),
    arc = has(4) || mod(6),
    fire = has(6) || mod(4);
  const wet = has(7) || g.board.some((t) => t.kind === "pond");
  const heavy = has(2, 5, 9);
  if (isTech)
    return [
      has(5, 9),
      cold,
      arc && has(10, 11, 12, 13, 14),
      fire,
      has(2),
      has(5, 9),
      has(1, 2, 3, 4, 6, 7, 8, 9),
      true,
      g.board.some((t) => t.prop),
      heavy,
      wet,
      has(1, 9),
    ][id];
  const special = {
    prism: cold && arc,
    ice: cold && heavy,
    echo: cold || (wet && arc),
    slow: cold || has(8),
    burn: fire,
    spread: fire,
    charge: arc,
    arc,
  };
  return special[id] ?? g.board.some((t) => fits(byId[id], t));
}
const gems = ["#a5f7aa", "#75dbff", "#e0abff", "#ffcf55"],
  cache = new Map();
// The inset on each enamel badge is an engraving of its effect.
const marks = {
  ricochet: "M-10 7L-3 -6L10 6M4 7L11 7L11 0",
  fork: "M0 11V1L-9 -9M0 1L9 -9M4 -9H9V-4M-4 -9H-9V-4",
  pierce: "M-10 9L9 -10L7 -2M9 -10L1 -8M-7 -4L3 6",
  speed: "M-10 -8L-3 0L-10 8M1 -8L8 0L1 8",
  mass: "M-9 7H9L6 -4H-6ZM-3 -5V-9H3V-5",
  shards: "M-10 3L-7 -6L-3 1L2 -10L5 0L11 -4L8 8H-8Z",
  arc: "M-9 -7L0 1L8 -8M0 1L5 8L-4 10M-11 -4V-9H-6M6 -9H10V-5",
  ice: "M0 -11V11M-10 -5L10 5M-10 5L10 -5M-3 -9L0 -6L3 -9",
  spread: "M-9 6Q-11 -4 0 -8Q-1 -3 5 0L8 -4Q13 9 1 10Q4 3 0 2Q-5 4 -4 9Z",
  burn: "M-8 -10H8L-6 9H6L-8 -10M-3 6H3",
  charge: "M2 -11L-8 2H0L-2 11L9 -3H1Z",
  prism: "M-10 -4L0 -10L10 -4L0 10ZM0 -9V9M-10 -4H10",
  haste: "M-10 5L0 -5L10 5M-10 -2L0 -12L10 -2M-5 10L0 5L5 10",
  range: "M-8 0A8 8 0 1 0 8 0A8 8 0 1 0 -8 0M0 -12V-5M0 12V5M-12 0H-5M12 0H5",
  crit: "M0 -11L3 -3L11 0L3 3L0 11L-3 3L-11 0L-3 -3Z",
  mortar: "M-9 2L-5 6H6L9 2M0 -11V1M-5 -4L0 1L5 -4M-10 10H10",
  twin: "M-6 10V-8M-10 -4L-6 -9L-2 -4M6 10V-8M2 -4L6 -9L10 -4",
  pulse: "M-11 1H-6L-2 -9L2 9L6 1H11",
  fence: "M-10 6L-7 -7L-3 0L3 -7L6 0L10 -7M-10 6H10",
  spring: "M-8 10L8 6L-8 2L8 -2L-8 -6L8 -10",
  push: "M-10 -8L-2 0L-10 8M-2 -8L6 0L-2 8M11 -9V9",
  mist: "M-10 -5H5Q11 -5 8 -10M-7 1H11M-10 7H4",
  boost: "M-9 -3A10 10 0 1 0 9 -3M0 -11V1",
  echo: "M-7 -6Q-13 0 -7 6M7 -6Q13 0 7 6M0 -7L4 0L0 7L-4 0Z",
  guard: "M-9 -7L0 -10L9 -7Q9 6 0 11Q-9 6 -9 -7ZM0 -5V5",
  slow: "M-9 -7L0 2L9 -7M-9 1L0 10L9 1",
  salvo: "M-9 7L0 -10L9 7ZM0 -1V3",
};
function medal(p) {
  if (cache.has(p.id)) return cache.get(p.id);
  const c = surface(420, 300, true),
    color = gems[p.quality];
  c.scale(2, 2);
  c.translate(105, 73);
  glow(c, 0, 0, 77, color + "aa", color + "00");
  for (let i = 0; i < 20; i++) {
    c.rotate(Math.PI / 10);
    c.fillStyle = "#6c431e";
    c.fillRect(-6, 46, 12, 17);
    c.fillStyle = "#f2cb70";
    c.fillRect(-5, 46, 10, 14);
  }
  const metal = c.createLinearGradient(0, -58, 0, 58);
  ["#ffffc8", "#c48135", "#754016", "#ffda73", "#603819"].forEach((s, i) =>
    metal.addColorStop(i / 4, s),
  );
  for (const [r, fill] of [
    [58, metal],
    [53, "#38291f"],
    [51, color],
    [49, "#0f2424"],
  ])
    oval(c, 0, 0, r, r, fill);
  glow(c, 0, -4, 51, color + "95", color + "00");
  for (let s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.rotate(-0.24);
    piece(c, "leaves", 34, 19, 54, 36);
    c.restore();
  }
  c.drawImage(icon(p.icon), -102, -67, 204, 130);
  c.translate(45, 33);
  oval(c, 0, 1, 23, 23, "#2d1c0b");
  oval(c, 0, 0, 22, 22, metal);
  oval(c, 0, 0, 18, 18, color);
  oval(c, 0, 0, 16, 16, "#112b2b");
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = 2.7;
  c.strokeStyle = color;
  c.stroke(new Path2D(marks[p.mark || p.id]));
  const url = c.canvas.toDataURL();
  cache.set(p.id, url);
  return url;
}
const gem = (p) => 'style="--gem:' + gems[p.quality] + '"';
function total(p, n) {
  if (n === 1) return p.text;
  return {
    pierce: "Bolts pierce " + n + " more targets. Shells gain " + n + " hits.",
    speed: "Shells launch " + 12 * n + "% faster.",
    arc: "Lightning reaches " + 18 * n + "% farther and gains " + n + " jumps.",
    ice:
      "Shatter radius +" + 28 * n + ". Shards add " + 15 * n + "% of the hit.",
    burn:
      "Burns last " + n + "s longer with +" + 12 * n + "% damage per second.",
    haste: "Firing interval reduced by " + 8 * n + "% of base.",
    range: "Targeting range +" + 18 * n + ".",
    crit: 12 * n + "% chance to fire at double power.",
    mortar: "Main blasts gain " + 12 * n + " radius and " + 6 * n + "% damage.",
    spring:
      "Springs reset " +
      (0.45 * n).toFixed(1) +
      "s sooner with +" +
      15 * n +
      "% power.",
    push:
      "Knockback +" + 14 * n + ". Collisions add " + 10 * n + "% of the hit.",
    guard: "Deal " + 12 * n + "% more damage in the last 400 of the trail.",
    slow: "Deal " + 10 * n + "% more damage to slowed or frozen enemies.",
    salvo: "Base volley damage +" + 7 * n + "%.",
  }[p.id];
}
export function draftPanel(g, tech = false) {
  const cards = (tech ? g.offers : g.pending)
    .map((id) => {
      const [name, text, icon, m] = tech ? research[id] : [];
      const p = tech
        ? { id: "tech" + id, name, text, icon, quality: 1, mark: techMarks[id] }
        : byId[id];
      const rank = (g.perks[id] || 0) + 1;
      const live = ready(g, id, tech);
      const affinity = tech
        ? "+ " + modules[m][0] + " module"
        : p.tag + (rank > 1 ? " · Rank " + rank : "");
      return `<button class="relic" data-act="${tech ? "tech" : "boost"}-${id}" ${gem(p)}>
      <span class="grade">◆ ${tech ? "Discovery" : qualities[p.quality]} ◆</span>
      <img src="${medal(p)}" alt=""><strong>${p.name}</strong>
      <span class="affinity">${affinity}</span>
      <span class="benefit">${p.text}</span>
      <span class="fit ${live ? "ready" : ""}">${live ? "✓ Fits this field" : "For a later build"}</span>
    </button>`;
    })
    .join("");
  return `<section class="forge ${tech ? "discovery" : ""}"><header>
    <small>${g.info.name} &nbsp; ◆ &nbsp; WAVE ${g.wave - 1} CLEAR</small>
    <h1>${tech ? "Pick a discovery" : "Choose a boost"}</h1></header>
    <div class="hand">${cards}</div><footer>Free · This run
    <button data-act="inspect">Inspect field</button></footer></section>`;
}
const fmt = (n) => Math.round(n).toLocaleString("en-US");
function rows(pairs) {
  return (
    '<div class="ledger">' +
    pairs
      .map(([k, v]) => "<div><span>" + k + "</span><b>" + v + "</b></div>")
      .join("") +
    "</div>"
  );
}
export function resultPanel(g, n, nav) {
  const best = g.strongest,
    r = g.report;
  return (
    '<article class="outcome"><small>' +
    g.info.name.toUpperCase() +
    " &nbsp; ◆ &nbsp; WAVE " +
    g.wave +
    " / " +
    g.info.waves +
    "</small><h1>" +
    (n
      ? "Seed saved <span>" + "★".repeat(n) + "☆".repeat(3 - n) + "</span>"
      : "Seed lost") +
    "</h1>" +
    rows([
      ["Defeated", g.kills],
      ["Damage", fmt(r.damage)],
      ["Best chain", r.chain + " in a row"],
      ["Reactions", r.reactions],
      ["Core", g.hp + " / 20"],
      [
        "Top tower",
        best ? names[best.type] + " · " + fmt(best.damage) : "None",
      ],
    ]) +
    '<div class="trophies">' +
    Object.entries(g.perks)
      .map(
        ([id, count]) =>
          "<span " +
          gem(byId[id]) +
          '><img src="' +
          medal(byId[id]) +
          '">' +
          byId[id].name +
          (count > 1 ? " ×" + count : "") +
          "</span>",
      )
      .join("") +
    "</div>" +
    (!n ? "<p>" + g.advice + "</p>" : "") +
    "<nav>" +
    nav +
    "</nav></article>"
  );
}
export function active(g, t) {
  return Object.entries(g.perks)
    .filter(([id]) => !t || fits(byId[id], t))
    .map(([id, n]) => {
      const p = byId[id];
      return (
        '<div class="runitem" ' +
        gem(p) +
        '><img src="' +
        medal(p) +
        '"><div><b>' +
        p.name +
        " ×" +
        n +
        "</b><span>" +
        total(p, n) +
        "</span></div></div>"
      );
    })
    .join("");
}
function attributes(g, t) {
  const { power, cd } = stats(t, g.perks),
    type = t.type,
    l = t.level,
    a = t.branch === 0,
    b = t.branch === 1,
    u = l === 5;
  const roll = type === 9 ? volleys(t, g.routes, g.tech, power, g.perks) : null,
    rad = range(t, g.perks);
  let attack =
    type === 4 && b
      ? power * 1.68
      : type === 3 && a
        ? power * 4
        : type >= 6 && type <= 8
          ? power * (a ? (u ? 2.3 : 1.35) : b ? 0.67 : 1)
          : power;
  let lines = [
    [
      "Base hit",
      roll ? roll.map((s) => fmt(s.power)).join(" / ") : fmt(attack),
    ],
    ["Interval", cd.toFixed(2) + "s"],
    ["Reach", rad || "Aim line"],
    ["Damage dealt", fmt(g.report.byTower[t.serial]?.damage || 0)],
  ];
  if (type === 1)
    lines.push(
      ["Pierce", penetration(t, g.perks)],
      [
        "Bolts",
        1 +
          (u ? (a ? 1 : 2) : 0) +
          (t.mods.includes(1) && !penetration(t, g.perks) ? 2 : 0),
      ],
    );
  if (type === 2)
    lines.push(
      ["Blast radius", fmt(blastRadius(t, g.perks))],
      [
        "Clusters",
        (b ? (u ? 6 : 3) : 0) +
          (t.mods.includes(1) ? 2 : 0) +
          (g.tech.includes(4) ? 2 : 0),
      ],
    );
  if (type === 4)
    lines.push(
      [
        "Dry targets",
        (a ? 6 : b ? 1 : 3) + (t.mods.includes(6) ? 2 : 0) + (g.perks.arc || 0),
      ],
      ["Wet power", "+32%"],
    );
  if (roll)
    lines.push(
      ["Launch speed", fmt(roll[0].v)],
      ["Hits / shell", roll.map((s) => s.energy).join(" / ")],
    );
  const area = fmt((t.mods.includes(8) ? 1.3 : 1) * (b ? 124 : 86));
  if (type === 3)
    lines.push(
      ["Chill", "1.65s"],
      [a ? "Freeze" : "Frost radius", a ? "2.1s" : fmt(rad * (b ? 1.29 : 1))],
    );
  if (type === 6)
    lines.push(
      ["Burn", 3 + (g.perks.burn || 0) + "s"],
      ["Heat stacks", "Up to 3"],
    );
  if (type === 7)
    lines.push(
      ["Soak", "3s"],
      [b ? "Soak radius" : "Knockback", b ? area : a ? 44 : 0],
    );
  if (type === 8)
    lines.push(["Pull radius", area], ["Slow", b ? "1.8s" : "0.7s"]);
  if (roll) lines.push(["Bounces", roll[0].limit], ["Shells", roll.length]);
  return {
    lines,
    attack: roll ? roll.reduce((n, s) => n + s.power, 0) : attack,
    cd,
    rad,
  };
}
export function difference(g, t, next, compact = false) {
  const before = attributes(g, t),
    after = attributes(g, next);
  const values = [
    ["Hit", "attack", 1],
    ["Interval", "cd", 3],
    ["Range", "rad", 0],
  ];
  if (t.type === 9) values[0][0] = "Volley";
  let out = "";
  for (const [label, key, d] of values) {
    const x = before[key],
      y = after[key],
      unit = key === "cd" ? "s" : "";
    if (!(x || y) || (compact && x === y)) continue;
    const delta = +(y - x).toFixed(d);
    out += `<div><span>${label}</span><b>${+x.toFixed(d)}${unit} → ${+y.toFixed(d)}${unit}</b><em>${delta > 0 ? "+" : ""}${delta}${unit}</em></div>`;
  }
  for (const [key, v] of after.lines.slice(4)) {
    const old = before.lines.find(([n]) => n === key)?.[1];
    if (old === v) continue;
    out += `<div><span>${key}</span><b>${old ?? "–"} → ${v}</b><em>${old != null && Number.isFinite(+old) && Number.isFinite(+v) ? (+v > +old ? "+" : "") + (+v - old) : ""}</em></div>`;
  }
  return out ? '<div class="changes">' + out + "</div>" : "";
}
export function details(g, t, img) {
  const { lines } = attributes(g, t);
  const { type, level: l } = t,
    u = l === 5;
  const mechanism = t.mods
    .map(
      (i) =>
        modules[i][0] +
        " · " +
        (i === 1 && type === 1 && penetration(t, g.perks)
          ? "Two splinters after piercing"
          : modules[i][1]),
    )
    .join("<br>");
  const branch = weapons[type][6 + t.branch]?.split("|"),
    summary = branch
      ? branch[0] +
        " · " +
        branch[1]
          .split(", then ")
          .slice(0, u ? 2 : 1)
          .join(" + ")
      : weapons[type][5];
  return (
    '<div class="runitem"><img src="' +
    img +
    '"><div>Lv ' +
    l +
    " · " +
    summary +
    "<span>" +
    (mechanism || "No modules") +
    "</span></div></div>" +
    rows(lines) +
    active(g, t) +
    g.tech
      .filter((i) =>
        [
          [9],
          [3],
          [4],
          [6],
          [2],
          [9],
          [1, 2, 3, 4, 6, 7, 8, 9],
          [],
          [],
          [2, 9],
          [4, 7],
          [1, 9],
        ][i].includes(type),
      )
      .map((i) => "<p>" + research[i][0] + " · " + research[i][1] + "</p>")
      .join("")
  );
}
