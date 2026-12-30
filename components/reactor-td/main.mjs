import {
  preferences,
  persist,
  glyph,
  toggleFull,
  fullChanged,
  syncFull,
  viewport,
  arrange,
  updateStatus,
} from "./display.mjs";
import {
  Battle,
  building,
  upgrade,
  refund,
  DT,
  range,
  stats,
  slots,
} from "../../lib/reactor-td/battle.mjs";
import {
  coverage,
  snap,
  xs,
  ys,
  gap,
  radius,
  dist,
  clamp,
} from "../../lib/reactor-td/route.mjs";
import {
  levels,
  towerType,
  weapons,
  names,
  research,
  priorities,
  modules,
  pad,
} from "../../lib/reactor-td/design.mjs";
import {
  W,
  H,
  loadArt,
  primeArt,
  surface,
  Meadow,
  world,
  tower,
  oval,
} from "./paint.mjs";
import { paintHUD, icon } from "./hud.mjs";
import { byId } from "../../lib/reactor-td/perks.mjs";
import {
  difference,
  draftPanel,
  active,
  details,
  resultPanel,
} from "./rewards.mjs";
import { Mixer } from "./audio.mjs";
const $ = (s) => document.querySelector(s),
  c = $("canvas").getContext("2d", { alpha: false }),
  hud = surface(1, 1),
  actions = $("#actions"),
  screen = $("#screen"),
  tip = $("#tip"),
  toast = $("#toast"),
  zoom = $("#zoom"),
  tools = $("#tools"),
  alert = $("#alert");
const pref = preferences(),
  mixer = new Mixer(pref);
const ui = { speed: 1, paused: false, buttons: [], choice: -1, tab: 0 };
const pages = [
  [0, 1, 2, 3, 4, 5],
  [6, 7, 8, 9, 5, 0],
  [10, 11, 12, 13, 14, 9],
];
let prefsOrigin = "",
  wasPaused = false,
  pendingExit = "",
  fromDialog = "",
  zoomTimer,
  layoutPending = false,
  drawTime = 0;
const play = $("#play");
let uninstall,
  inspecting = "",
  selecting = false;
let g,
  terrain,
  focus,
  preview,
  vertical = false,
  rotation = 0,
  automatic = true,
  menu = "",
  dirty = true,
  toastTimer,
  acc = 0,
  last = 0,
  view,
  previousGold,
  previousHp,
  thumbs = [],
  holding = false;
const camera = { x: W / 2, y: H / 2, z: 1 },
  pointers = new Map();
const saveKey = "oeeco.reactor-td.campaign.v2",
  starsKey = saveKey + ".stars";
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
function save() {
  if (
    g.phase === "build" &&
    !g.archive &&
    !["home", "levels"].includes(menu) &&
    !(menu === "settings" && ["home", "levels"].includes(prefsOrigin))
  )
    try {
      localStorage.setItem(saveKey, JSON.stringify(g.snapshot()));
      sessionStorage.setItem(saveKey, String(g.level));
    } catch {}
}
function center() {
  camera.z = 1;
  updateView();
}
// One world -> CSS pixel transform for the terrain, every entity and input.
// Canvas backing-store resolution is applied separately in layout().
function updateView() {
  const { box, fit, portrait, origin, cx, cy } = ui;
  const k = fit * camera.z,
    hw = (portrait ? box.h : box.w) / (2 * k),
    hh = (portrait ? box.w : box.h) / (2 * k);
  if (camera.z === 1) Object.assign(camera, origin);
  else {
    camera.x = clamp(
      camera.x,
      Math.min(hw, origin.x),
      Math.max(W - hw, origin.x),
    );
    camera.y = clamp(
      camera.y,
      Math.min(hh, origin.y),
      Math.max(H - hh, origin.y),
    );
  }
  const matrix = new DOMMatrix()
    .translateSelf(cx, cy)
    .rotateSelf(portrait ? 90 : 0)
    .scaleSelf(k)
    .translateSelf(-camera.x, -camera.y);
  view = {
    x: camera.x,
    y: camera.y,
    hw,
    hh,
    portrait,
    k,
    matrix,
    inverse: matrix.inverse(),
    shakeX: 0,
    shakeY: 0,
  };
  dirty = true;
}
function requestLayout() {
  layoutPending = true;
}
function layout() {
  viewport(ui, pref);
  const { w, h, dpr } = ui;
  updateView();
  pointers.clear();
  const width = Math.round(w * dpr),
    height = Math.round(h * dpr);
  for (let ctx of [c, hud]) {
    if (ctx.canvas.width !== width) ctx.canvas.width = width;
    if (ctx.canvas.height !== height) ctx.canvas.height = height;
    ctx.canvas.style.width = w + "px";
    ctx.canvas.style.height = h + "px";
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
  }
  toast.style.cssText = "";
  place(toast, ui.left + ui.aw / 2, ui.top + ui.ah * 0.18);
  if (g) refresh();
  if (menu) play.hidden = true;
  if (menu === "home" || menu === "levels") home(menu === "levels");
}
function place(el, x, y) {
  el.style.left = x + "px";
  el.style.top = y + "px";
}
function msg(text, error = false) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.className = error ? "err" : "";
  dirty = true;
  toastTimer = setTimeout(() => {
    toast.textContent = "";
    dirty = true;
  }, 2100);
}
function btn(a, text, primary = false, attr = "") {
  return (
    '<button data-act="' +
    a +
    '" class="' +
    (primary ? "primary" : "") +
    '" ' +
    attr +
    ">" +
    text +
    "</button>"
  );
}
function close() {
  menu = "";
  screen.hidden = true;
  screen.replaceChildren();
  play.hidden = false;
  screen.className = "";
  last = 0;
  dirty = true;
}
function startGame(value = 1) {
  inspecting = "";
  selecting = false;
  floats.length = 0;
  shake = 0;
  combo = null;
  settle = 0;
  zoom.hidden = true;
  g = typeof value === "object" ? Battle.restore(value) : new Battle(value);
  ui.paused = false;
  ui.speed = 1;
  ui.choice = -1;
  ui.tab = g.info.tab ?? 0;
  c.canvas.ariaLabel = "Reactor TD · " + g.info.name;
  preview = focus = null;
  acc = 0;
  last = 0;
  close();
  toast.textContent = "";
  center();
  refresh();
  if (typeof value === "object") save();
  if (g.pending.length) modal("draft");
  else if (g.offers.length) modal("research");
}
function home(levelsOnly = false) {
  try {
    sessionStorage.removeItem(saveKey);
  } catch {}
  if (!thumbs.length)
    thumbs = levels.slice(1).map((_, i) => "map" + (i + 1) + ".webp");
  tip.textContent =
    actions.innerHTML =
    tools.innerHTML =
    zoom.innerHTML =
    alert.textContent =
      "";
  const stars = read(starsKey) || {},
    s = read(saveKey);
  inspecting = "";
  play.hidden = true;
  menu = levelsOnly ? "levels" : "home";
  screen.className = "home";
  screen.hidden = false;
  ui.paused = true;
  dirty = true;
  screen.innerHTML =
    (levelsOnly
      ? '<section><small>MICRO INVASION</small><h1>Level Select</h1><h2>Choose a battlefield</h2><div id="maps">'
      : '<section><small>OEECO STUDIO · 1.0</small><h1>REACTOR <span>TD</span></h1><h2>Micro Invasion</h2><div id="maps">') +
    levels
      .slice(1)
      .map(
        (l, i) =>
          '<button class="map" data-act="level-' +
          (i + 1) +
          '"><img alt="" src="' +
          thumbs[i] +
          '"><i>0' +
          (i + 1) +
          "</i><b>" +
          l.name +
          "</b><em>" +
          l.waves +
          " waves · " +
          l.theme +
          "</em><strong>" +
          "★".repeat(stars[i + 1] || 0) +
          "☆".repeat(3 - (stars[i + 1] || 0)) +
          "</strong></button>",
      )
      .join("") +
    "</div><nav>" +
    (levelsOnly
      ? btn("home", "Main Menu")
      : btn("level-1", "Start game", true) +
        (s ? btn("load", "Continue · " + s.level + " / W" + s.wave) : "")) +
    btn("full", "Fullscreen", true, "data-label") +
    btn("settings", "Settings") +
    '</nav><p class="orientation">Rotate your phone for a wider battlefield.</p></section>';
  syncFull();
}
function settings() {
  if (menu !== "confirmExit" && menu !== "settings") {
    prefsOrigin = menu;
    wasPaused = ui.paused;
  }
  ui.paused = true;
  menu = "settings";
  dirty = true;
  play.hidden = true;
  screen.className = "";
  screen.hidden = false;
  const inGame = !["home", "levels"].includes(prefsOrigin);
  if (!inGame) screen.className = "foyer";
  const slider = (key, label) =>
    "<label>" +
    label +
    '<input aria-label="' +
    label +
    '" type="range" min="0" max="100" data-volume="' +
    key +
    '" value="' +
    pref[key] +
    '"><output>' +
    pref[key] +
    "%</output></label>";
  const toggle = (key, label) =>
    btn(
      "toggle-" + key,
      label + '<span class="switch"></span>',
      false,
      'role="switch" aria-checked="' + pref[key] + '"',
    );
  screen.innerHTML =
    '<article class="settings"><header>' +
    glyph("gear") +
    "<h1>Settings</h1>" +
    btn("returnPrefs", "×", false, 'aria-label="Close settings"') +
    "</header>" +
    '<div class="prefgrid"><section>' +
    slider("music", "Music") +
    slider("sfx", "Sound") +
    '<label>Graphics<select aria-label="Graphics">' +
    ["High", "Standard", "Power saver"]
      .map(
        (x) =>
          "<option " +
          (x === pref.graphics ? "selected" : "") +
          ">" +
          x +
          "</option>",
      )
      .join("") +
    "</select></label></section>" +
    "<section>" +
    toggle("shake", "Screen Shake") +
    toggle("numbers", "Damage Numbers") +
    toggle("grid", "Show Grid") +
    "</section></div>" +
    "<nav>" +
    btn("full", "Fullscreen", false, "data-label") +
    (inGame
      ? btn("restart", "Restart") +
        btn("levels", "Level Select") +
        btn("home", "Main Menu")
      : "") +
    btn("returnPrefs", inGame ? "Resume" : "Done", true) +
    "</nav></article>";
  syncFull();
}
function returnPrefs() {
  ui.paused = wasPaused;
  if (prefsOrigin === "home" || prefsOrigin === "levels")
    home(prefsOrigin === "levels");
  else if (prefsOrigin === "pause") modal("pause");
  else {
    close();
    refresh();
  }
}
function confirmExit(action) {
  pendingExit = action;
  fromDialog = menu;
  menu = "confirmExit";
  play.hidden = true;
  screen.hidden = false;
  dirty = true;
  const title = {
    restart: "Restart this level?",
    levels: "Go to Level Select?",
    home: "Return to Main Menu?",
  }[action];
  screen.innerHTML =
    "<article><small>" +
    g.info.name +
    " · WAVE " +
    g.wave +
    "</small><h1>" +
    title +
    "</h1><p>" +
    (action === "restart"
      ? "Your current run will start again from wave 1."
      : "Continue will return to your last saved preparation.") +
    "</p><nav>" +
    btn("stay", "Cancel", true) +
    btn("leave", action === "restart" ? "Restart" : "Leave") +
    "</nav></article>";
}
function modal(which) {
  screen.scrollTop = 0;
  play.hidden = true;
  pointers.clear();
  menu = which;
  screen.className = "";
  screen.hidden = false;
  dirty = true;
  if (which === "draft" || which === "research") {
    screen.className = "draft";
    screen.innerHTML = draftPanel(g, which === "research");
    return;
  }
  let title = "Paused",
    body = "",
    nav = btn("back", "Back");
  if (which === "pause") {
    title = g.info.name;
    body =
      "<p>Wave " +
      g.wave +
      " / " +
      g.info.waves +
      " · " +
      g.kills +
      " defeated</p><p>Drag fences to shape the dirt trail. Tap scenery to aim. Select a tower to evolve or overload it.</p>";
    nav =
      btn("continue", "Resume", true) +
      btn("plan", "Plan while paused") +
      (g.phase === "fight" && g.before ? btn("retry", "Retry wave") : "") +
      btn("restart", "Restart") +
      btn("home", "Levels") +
      btn("settings", "Settings") +
      (g.level > 1 ? btn("run", "Run boosts") : "");
  }
  if (which === "result") {
    const win = g.phase === "won",
      n = win ? 1 + +(g.hp >= 15) + +(g.hp === 20) : 0;
    title = win ? "Seed saved" : "Seed lost";
    if (win && !g.archive) {
      const s = read(starsKey) || {};
      s[g.level] = Math.max(s[g.level] || 0, n);
      try {
        localStorage.setItem(starsKey, JSON.stringify(s));
        sessionStorage.removeItem(saveKey);
        localStorage.removeItem(saveKey);
      } catch {}
    }
    nav =
      (!win && g.before
        ? btn("retry", "Retry wave", true)
        : win && g.level < levels.length - 1
          ? btn("level-" + (g.level + 1), "Next level", true)
          : "") +
      btn("restart", "Retry level", win && g.level === 3) +
      btn("home", "Levels");
    screen.innerHTML = resultPanel(g, n, nav);
    return;
  }
  if (which === "sell") {
    title = "Sell " + names[focus.type] + "?";
    body =
      "<p>Recover " +
      refund(focus) +
      " gold. Installed modules return to your supply.</p>";
    nav = btn("accept", "Sell", true) + nav;
  }
  if (which === "branch" || which === "improve") {
    const evolving = which === "branch",
      cost = upgrade(focus),
      level = focus.level + 1;
    screen.className = "workbench";
    title = evolving ? "Choose an evolution" : "Upgrade " + names[focus.type];
    const extra = [3, 5].includes(level) ? " · +1 module slot" : "";
    const shortfall =
      cost > g.gold ? " · Need " + (cost - g.gold) + " more" : "";
    body =
      `<p>Level ${focus.level} → ${level} · ${cost} gold${extra}${shortfall}</p>
      <div class="buildOptions">` +
      (evolving ? [0, 1] : [focus.branch])
        .map((branch) => {
          const next = { ...focus, level, branch };
          const [name, desc] = weapons[focus.type][6 + branch]?.split("|") || [
            names[focus.type],
            weapons[focus.type][5],
          ];
          return btn(
            evolving ? "branch-" + branch : "buyUpgrade",
            `<div class="spec"><img alt="" src="${towerImg(next)}"><strong>${name}</strong>
          <span>${desc.replace(", then ", " · Lv 5: ")}</span></div>${difference(g, focus, next)}
          <span class="purchase">${evolving ? "Evolve" : "Upgrade"} · ${cost} gold</span>`,
            false,
            shortfall ? "disabled" : "",
          );
        })
        .join("") +
      "</div>";
  }
  if (which === "remove") {
    title = "Remove " + modules[uninstall][0] + "?";
    body =
      "<p>Return to supply · No cost</p>" +
      difference(
        g,
        focus,
        { ...focus, mods: focus.mods.filter((m) => m !== uninstall) },
        true,
      );
    nav = btn("module", "Keep fitted", true) + btn("detach", "Remove");
  }
  if (which === "module") {
    screen.className = "workbench modules";
    title =
      names[focus.type] +
      " · " +
      focus.mods.length +
      "/" +
      slots(focus) +
      " slots";
    const groups = [[], [], [], []];
    modules.forEach(([name, desc, types], i) => {
      const fitted = focus.mods.includes(i),
        err = g.moduleError(focus, i);
      const next = {
        ...focus,
        mods: fitted ? focus.mods.filter((m) => m !== i) : [...focus.mods, i],
      };
      const status = fitted ? "✓ Fitted · Remove…" : err || "Install";
      const group = fitted ? 1 : !err ? 0 : types.includes(focus.type) ? 2 : 3;
      const effect = moduleEffect(focus, i, desc);
      groups[group].push(
        btn(
          "mod-" + i,
          `<b>${name}</b><span>${effect}</span>
        ${err ? "" : difference(g, focus, next, true)}<em>${status}</em>`,
          fitted,
          err ? "disabled" : "",
        ),
      );
    });
    body =
      '<div class="socketList">' +
      groups[0].concat(groups[1]).join("") +
      "</div>";
    for (const i of [2, 3])
      if (groups[i].length)
        body +=
          "<details><summary>" +
          (i === 2 ? "Unavailable" : "Incompatible") +
          " · " +
          groups[i].length +
          '</summary><div class="socketList">' +
          groups[i].join("") +
          "</div></details>";
    nav = btn("back", "Done", true);
  }
  if (which === "priority") {
    title = "Target priority";
    body =
      '<div class="list">' +
      priorities
        .map((n, i) => btn("prio-" + i, n, i === focus.priority))
        .join("") +
      "</div>";
  }
  if (which === "detail") {
    title = names[focus.type];
    body = details(g, focus, towerImg(focus));
  }
  if (which === "tech" || which === "run") {
    title = "Run boosts";
    body =
      (active(g) ||
        "<p>Boosts after waves 4 and 8" +
          (g.level === 3 ? " and 12" : "") +
          ".</p>") +
      "<p>" +
      g.tech.length +
      " discoveries · " +
      g.stock.length +
      ' modules</p><div class="list research">' +
      g.tech
        .map((i) => {
          const [name, desc, type, m] = research[i];
          return `<div class="picked"><img alt="" src="${icon(type).toDataURL()}"><div>${name}<span>${desc} + ${modules[m][0]}</span></div></div>`;
        })
        .join("") +
      "</div>";
    if (which === "run") nav = btn("pauseMenu", "Back");
  }
  if (screen.classList.contains("workbench")) {
    // Keep dismissal outside the scrolling content, away from purchase targets.
    screen.innerHTML = `<article><header><h1>${title}</h1><nav>${nav}</nav></header>
      <div class="benchBody">${body}</div></article>`;
    return;
  }
  screen.innerHTML =
    "<article><small>MICRO INVASION · 0" +
    g.level +
    "</small><h1>" +
    title +
    "</h1>" +
    body +
    "<nav>" +
    nav +
    "</nav></article>";
}
function moduleEffect(t, i, desc) {
  const roller = t.type === 9,
    bolt = t.type === 1;
  return (
    [
      roller ? "+3 hits per shell" : "+3 pierces",
      roller
        ? "Launch split shells at 66% power"
        : bolt
          ? t.branch === 1 ||
            t.mods.includes(0) ||
            g.perks.fork ||
            g.perks.pierce
            ? "2 splinters after piercing"
            : "2 side bolts at 46%"
          : "+2 clusters at 31%",
      roller ? "+2 bounces · reflect off edges" : "Ricochet at 68% damage",
      "Chill 1.65s · freeze wet bugs",
      "Burn for " + (3 + (g.perks.burn || 0)) + "s",
      roller ? "38% splash · radius 79" : "31% splash · radius 66",
      t.type === 4
        ? "+2 jumps"
        : roller
          ? "Arc at 38% power"
          : "Arc at 39% power",
      "25% faster firing",
      roller
        ? "+32% power · +30% size"
        : t.type === 2
          ? "+32% power · +23% radius"
          : "+32% power",
      roller ? "Return pass at 65% power" : "Return hit at 52% power",
    ][i] || desc
  );
}
function towerImg(t) {
  const s = surface(154, 140);
  s.translate(77, 105);
  tower(s, { ...t, x: 0, y: 0 }, g.time, true);
  return s.canvas.toDataURL();
}
function refresh() {
  dirty = true;
  if (menu === "home" || menu === "levels") return;
  actions.style.cssText =
    tip.style.cssText =
    tools.style.cssText =
    alert.style.cssText =
      "";
  tools.hidden = false;
  zoom.hidden = true;
  play.hidden = !!menu;
  const { aw, ah, hudFit: k, mobile: m, left, top, choice } = ui;
  ui.items = pages[ui.tab];
  let ix = 0;
  for (const b of ui.buttons)
    if (typeof b.action === "number") b.action = ui.items[ix++];
  const ox = left + (aw - W * k) / 2,
    bar = top + ah - 77 * k;
  tip.textContent = "";
  actions.innerHTML = "";
  zoom.innerHTML = "";
  tools.innerHTML = "";
  if (!g.info.coreOnly) {
    tools.innerHTML =
      (g.phase === "build"
        ? ["Core", "Towers", "Devices"]
            .map((name, i) => btn("tab-" + i, name, i === ui.tab))
            .join("")
        : "") + btn("tech", "Boosts");
    tools.className = "compact";
    if (!m) {
      tools.style.transform = "translate(-50%,-50%)";
      place(tools, ox + 185 * k, bar);
      tools.style.width = 353 * k + "px";
    }
  }
  let build = g.phase === "build";
  if (choice >= 0) {
    const tower = building(choice, 0, 0),
      radius = range(tower, g.perks),
      raw = stats(tower, g.perks);
    const attr = towerType(choice)
      ? (radius ? " · Range " + radius : " · Aim line") +
        " · " +
        Math.round(raw.power) +
        " / " +
        raw.cd.toFixed(2) +
        "s"
      : "";
    const price =
      preview?.cost ?? g.price(choice) * (preview?.list.length || 1);
    const desc = names[choice] + " · " + price + "g" + attr;
    tip.textContent = desc + "\n" + weapons[choice][5];
    actions.innerHTML =
      ([0, 5, 9, 10, 11, 12, 13, 14].includes(choice)
        ? btn(
            "rotate",
            choice === 14
              ? ["Fire", "Ice", "Bolt"][rotation % 3]
              : choice === 5 && automatic
                ? "Auto ↻"
                : "Rotate",
          )
        : "") +
      (preview
        ? btn(
            "confirm",
            preview.error ? "Blocked" : "Build " + price,
            true,
            preview.error ? "disabled" : "",
          )
        : "") +
      btn("cancel", "Cancel");
    if (preview) {
      const data = preview.routes?.map((r, i) => {
        const change = preview.change[i];
        const pct = coverage(r, preview.t, radius) * 100;
        const reach = pct > 0 && pct < 0.1 ? "<0.1" : +pct.toFixed(1);
        return (
          (g.routes.length > 1 ? "G" + (i + 1) + " " : "") +
          (radius ? reach + "%" : (change > 0 ? "+" : "") + change + "%")
        );
      });
      const shortcut = preview.change?.some((x) => x < -9);
      const status =
        preview.error ||
        (shortcut ? "Shortcut! " : "✓ ") +
          (radius ? "In range " : "Path length ") +
          data.join(" / ");
      tip.textContent = desc + "\n" + status;
      if (!m && preview && !preview.error)
        tip.textContent += " · " + weapons[choice][5].split(" · ")[0];
    }
  } else if (focus && g.board.includes(focus)) {
    const t = focus;
    if (t.prop) {
      const shooters = g.board.filter(
        (b) => towerType(b.type) && dist(b, t) <= range(b, g.perks),
      );
      tip.textContent =
        (g.focus === t ? "Target · " : "") +
        t.name +
        " · " +
        t.tip +
        (shooters.length ? "" : " · No tower in range");
      actions.innerHTML =
        (build && t.kind === "scrap" ? btn("repair", "Repair 55", true) : "") +
        btn("cancel", "Cancel target") +
        (build && shooters.length && g.focus === t
          ? btn("start", "Start wave", true)
          : "");
    } else {
      const gun = towerType(t.type),
        rot = t.type === 5 || t.type >= 9;
      const text = gun
        ? "Lv " +
          t.level +
          (t.branch == null
            ? ""
            : " · " + weapons[t.type][6 + t.branch].split("|")[0]) +
          " · " +
          Math.round(stats(t, g.perks).power) +
          " power · " +
          stats(t, g.perks).cd.toFixed(2) +
          "s"
        : weapons[t.type][5];
      tip.textContent = names[t.type] + " · " + text;
      actions.innerHTML =
        (rot
          ? btn(
              "rotate",
              t.type === 14
                ? ["Fire", "Ice", "Bolt"][t.dir] + " ↻"
                : t.auto
                  ? "Auto ↻"
                  : "Rotate",
            )
          : "") +
        (build && gun && t.level < 5
          ? btn(
              "upgrade",
              (t.level === 2 ? "Evolve " : "Upgrade ") + upgrade(t),
              true,
            )
          : "") +
        (build && slots(t)
          ? btn("module", "Mods " + t.mods.length + "/" + slots(t))
          : "") +
        (gun ? btn("detail", "Stats") : "") +
        (gun && t.type !== 9 ? btn("priority", priorities[t.priority]) : "") +
        (!build && gun ? btn("overload", powerText(t), true) : "") +
        (build ? btn("sell", "Sell " + refund(t)) : "") +
        btn("cancel", "Close");
    }
  } else if (build) {
    tip.textContent = g.info.tips[g.wave - 1] || "";
    if (g.wave === g.info.waves && g.info.finalTip)
      tip.textContent = g.info.finalTip;
    actions.innerHTML =
      (g.history.length ? btn("undo", "Undo") : "") +
      (g.offers.length
        ? btn("research", "Research", true)
        : btn("start", "Start wave", true));
  } else if (g.focus) {
    tip.textContent = "Focus · " + (g.focus.name || g.focus.kind);
    actions.innerHTML = btn("cancel", "Cancel focus");
  } else if (ui.paused && !g.archive)
    actions.innerHTML = btn("continue", "Resume") + btn("pauseMenu", "Menu");
  if (inspecting) {
    tools.innerHTML = "";
    actions.innerHTML = btn(
      "returnReward",
      inspecting === "draft" ? "Choose boost" : "Discovery",
      true,
    );
    tip.textContent = "Inspecting field · Your cards are saved";
  }
  ui.notice = !!(tip.textContent || alert.textContent || toast.textContent);
  tip.style.background =
    preview?.error || preview?.change?.some((x) => x < -9) ? "#921f12" : "";
  if (!m) {
    for (const el of [tip, toast, alert]) {
      place(el, ox + 952 * k, top + 43 * k);
      el.style.maxWidth = 590 * k + "px";
    }
    place(actions, ox + 1486 * k, bar);
    actions.style.width = 350 * k + "px";
  }
  arrange(ui, g, focus);
  // A cold terrain upload can postpone the first RAF after a menu click.
  if (!m && !ui.buttons.length && !menu) paintHUD(hud, g, ui);
  if (m && choice >= 0 && preview?.error) {
    const b = actions.querySelector("[data-act=confirm]");
    if (b) b.disabled = true;
  }
  if (m && ui.portrait && !build && !focus && !g.focus && !ui.paused)
    tip.textContent = "";
}
function powerText(t) {
  return t.over > 0
    ? "Boost " + Math.ceil(t.over) + "s"
    : t.cool > 0
      ? "Ready " + Math.ceil(t.cool) + "s"
      : "Overload";
}
function cancel(all = true) {
  if (all) g.focus = null;
  ui.choice = -1;
  focus = preview = null;
  holding = false;
  toast.textContent = "";
  refresh();
}
function modify(action, t, value) {
  const err = g.edit(action, t, value);
  if (err) {
    msg(err, true);
    mixer.play("leak");
    return;
  }
  if (action === "place" || action === "upgrade") {
    const q = Array.isArray(t) ? t.at(-1) : t;
    g.fx("build", q.x, q.y, 0.42);
  }
  mixer.play(
    action === "place"
      ? "build"
      : ["upgrade", "module", "repair"].includes(action)
        ? "upgrade"
        : "tap",
  );
  save();
  if (["upgrade", "module", "repair"].includes(action)) {
    focus = t;
    refresh();
    return;
  }
  cancel(false);
}
function reportPlay() {
  if (parent !== window) parent.postMessage({ type: "reactor-td:start" }, location.origin);
}
function act(action) {
  if (settle > 0) return;
  if (selecting) return;
  if (menu === "draft" || menu === "research") {
    if (action === "inspect") {
      inspecting = menu;
      close();
      cancel();
      return;
    }
    const tech = menu === "research";
    if (
      typeof action !== "string" ||
      !action.startsWith(tech ? "tech-" : "boost-")
    )
      return;
    const id = action.slice(tech ? 5 : 6);
    if (tech ? !!g.edit("tech", null, Number(id)) : !g.choose(id)) return;
    selecting = true;
    save();
    mixer.play("pick" + (tech ? 1 : byId[id].quality));
    screen.querySelector(".hand").classList.add("chosen");
    screen
      .querySelector('[data-act="' + action + '"]')
      .classList.add("pickedBoost");
    setTimeout(() => {
      selecting = false;
      close();
      refresh();
      msg((tech ? "Discovery" : "Boost") + " active · Wave " + g.wave);
    }, 245);
    return;
  }
  if (inspecting) {
    if (["returnReward", "start", "back", "cancel"].includes(action)) {
      const reward = inspecting;
      inspecting = "";
      modal(reward);
    }
    if (!["fit", "plus", "minus", "full"].includes(action)) return;
  }
  if (typeof action === "number") {
    if (g.phase !== "build") {
      msg(names[action] + " · Build between waves");
      return;
    }
    if (action === ui.choice) {
      cancel();
      return;
    }
    focus = preview = null;
    holding = false;
    ui.choice = action;
    automatic = true;
    rotation = action === 11 ? 1 : 0;
    refresh();
    mixer.play();
    return;
  }
  if (action === "settings") return settings();
  if (action === "full") return toggleFull(ui.mobile, msg);
  if (action === "returnPrefs") return returnPrefs();
  if (
    ["restart", "home", "levels"].includes(action) &&
    ["pause", "settings"].includes(menu)
  )
    return confirmExit(action);
  if (action === "leave") {
    if (pendingExit === "restart") {
      startGame(g.level);
      save();
    } else home(pendingExit === "levels");
    return;
  }
  if (action === "stay") {
    if (fromDialog === "settings") settings();
    else modal("pause");
    return;
  }
  const [key, num] = action.split("-"),
    i = Number(num);
  if (
    [
      "research",
      "priority",
      "module",
      "tech",
      "settings",
      "sell",
      "detail",
      "run",
    ].includes(action)
  ) {
    modal(action);
    return;
  }
  switch (key) {
    case "pick":
      act(i);
      break;
    case "toggle": {
      const keyName = num;
      pref[keyName] = !pref[keyName];
      persist(pref);
      $('[data-act="' + action + '"]').setAttribute(
        "aria-checked",
        String(pref[keyName]),
      );
      if (!pref.numbers) floats.length = 0;
      if (!pref.shake) shake = 0;
      dirty = true;
      mixer.play();
      break;
    }
    case "tab":
      ui.tab = i;
      cancel(false);
      break;
    case "level":
      startGame(i);
      reportPlay();
      break;
    case "home":
      home();
      break;
    case "load":
      startGame(read(saveKey));
      reportPlay();
      break;
    case "retry":
      startGame(g.before);
      break;
    case "back":
      close();
      refresh();
      break;
    case "pauseMenu":
      modal("pause");
      break;
    case "pause":
      if (!ui.paused) {
        ui.paused = true;
        modal("pause");
      } else act("continue");
      break;
    case "plan":
      close();
      ui.paused = true;
      refresh();
      break;
    case "continue":
      close();
      ui.paused = false;
      refresh();
      break;
    case "speed":
      ui.speed = (ui.speed % 3) + 1;
      updateStatus(g, ui);
      dirty = true;
      mixer.play();
      break;
    case "restart":
      startGame(g.level);
      break;

    case "start":
      if (g.pending.length) return modal("draft");
      if (!g.offers.length) {
        save();
        g.start();
        ui.paused = false;
        cancel(false);
        mixer.play("charge");
      } else modal("research");
      break;
    case "cancel":
      cancel();
      break;
    case "rotate":
      if (focus) {
        g.rotate(focus);
        save();
        refresh();
        break;
      }
      if (!ui.choice) vertical = !vertical;
      else {
        let t = { type: ui.choice, dir: rotation, auto: automatic };
        g.rotate(t);
        rotation = t.dir;
        automatic = t.auto;
      }
      if (preview) plan(preview.t, null, true);
      refresh();
      break;
    case "confirm":
      if (preview) modify("place", preview.list);
      break;
    case "undo":
      modify("undo");
      break;
    case "upgrade":
      if (focus.level === 2) modal("branch");
      else modal("improve");
      break;
    case "buyUpgrade":
      close();
      modify("upgrade", focus);
      break;
    case "branch":
      close();
      modify("upgrade", focus, i);
      break;
    case "mod":
      if (focus.mods.includes(i)) {
        uninstall = i;
        modal("remove");
        break;
      }
      modify("module", focus, i);
      modal("module");
      break;
    case "detach":
      modify("module", focus, uninstall);
      modal("module");
      break;
    case "prio":
      focus.priority = i;
      close();
      save();
      refresh();
      break;
    case "overload":
      if (!g.overload(focus)) msg("Overload recharging");
      refresh();
      break;
    case "accept":
      close();
      modify("sell", focus);
      break;
    case "repair":
      modify("repair", focus);
      break;
    case "plus":
      changeZoom(1.35);
      break;
    case "minus":
      changeZoom(1 / 1.35);
      break;
    case "fit":
      center();
      zoom.hidden = true;
      break;
  }
}
function plan(p, from = null, force = false) {
  const { x, y } = snap(p.x, p.y);
  if (!force && !from && preview?.t.x === x && preview?.t.y === y) return;
  let list = [];
  if (from && ui.choice === 0) {
    let a = snap(from.x, from.y);
    vertical = Math.abs(x - a.x) < Math.abs(y - a.y);
    let span = vertical ? y - a.y : x - a.x;
    for (let i = 0; i <= Math.round(Math.abs(span) / 73); i++) {
      let offset = i * 73 * Math.sign(span);
      const q = snap(
        a.x + (vertical ? 0 : offset),
        a.y + (vertical ? offset : 0),
      );
      list.push(building(0, q.x, q.y, vertical));
    }
  } else
    list.push({
      ...building(ui.choice, x, y, vertical),
      dir: rotation,
      auto: automatic && ui.choice === 5,
    });
  const t = list[0];
  preview = { ...g.plan(list), list, t };
  refresh();
}
function localDelta(dx, dy) {
  return view.inverse.transformPoint({ x: dx, y: dy, w: 0 });
}
function screenPoint(x, y) {
  const p = view.matrix.transformPoint({ x, y });
  return { x: p.x + view.shakeX, y: p.y + view.shakeY };
}
function placeZoom() {
  place(
    zoom,
    ui.portrait ? ui.left + ui.aw - 27 : ui.box.x + ui.box.w - 27,
    ui.cy,
  );
}
function showZoom() {
  if (!ui.mobile || menu) return;
  if (!zoom.childElementCount)
    zoom.innerHTML =
      btn("plus", "+", false, 'aria-label="Zoom in"') +
      btn("minus", "−", false, 'aria-label="Zoom out"') +
      btn("fit", "⤢", false, 'aria-label="Overview"');
  zoom.hidden = false;
  placeZoom();
  clearTimeout(zoomTimer);
  zoomTimer = setTimeout(() => (zoom.hidden = true), 2750);
}
function changeZoom(f, x = ui.cx, y = ui.cy, prevX = x, prevY = y) {
  const z = clamp(camera.z * f, 1, Math.max(2.4, 1.9 / ui.fit));
  const anchor = worldPoint(prevX, prevY);
  const p = localDelta(x - ui.cx - view.shakeX, y - ui.cy - view.shakeY);
  camera.x = anchor.x - (p.x * camera.z) / z;
  camera.y = anchor.y - (p.y * camera.z) / z;
  camera.z = z;
  updateView();
  if (z === 1) zoom.hidden = true;
  else showZoom();
}
function worldPoint(x, y) {
  return view.inverse.transformPoint({
    x: x - view.shakeX,
    y: y - view.shakeY,
  });
}
function buttonAt(x, y) {
  return ui.buttons.find(
    (b) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h,
  );
}
function tap(x, y, touch) {
  const hit = buttonAt(x, y);
  if (hit) {
    act(hit.action);
    return;
  }
  if (inspecting) return;
  const p = worldPoint(x, y);
  if (ui.choice >= 0) {
    // The upright sprite of a selectable tower can overhang the build area.
    if (p.x < 140 || p.x > 1560 || p.y < 88 || p.y > 780) {
      cancel();
      return;
    }
    plan(p, null, true);
    holding = touch || ui.mobile || preview.change?.some((v) => v < -9);
    if (!holding && !preview.error) act("confirm");
  } else {
    const distanceTo = (b, offset) => {
      const q = screenPoint(b.x, b.y);
      return Math.hypot(x - q.x, y - q.y + offset * view.k);
    };
    const hit = (b, r, offset) =>
      distanceTo(b, offset) < Math.max(touch ? 16 : 0, r * view.k);
    const enemy = g.enemies
      .filter((e) => hit(e, e.heavy ? 47 : 25, 12))
      .sort((a, b) => distanceTo(a, 12) - distanceTo(b, 12))[0];
    if (enemy) {
      focus = null;
      g.focus = g.focus === enemy ? null : enemy;
    } else {
      const score = (b) =>
        Math.min(
          gap(p, b) * view.k,
          distanceTo(b, b.type && !pad(b.type) ? 31 : 0),
        );
      focus = g.board
        .filter(
          (b) => score(b) < Math.max(touch ? 17 : 0, (radius(b) + 5) * view.k),
        )
        .sort((a, b) => score(a) - score(b))[0];
      if (focus?.prop) {
        g.focus = g.focus === focus ? null : focus;
        if (!g.focus) focus = null;
      } else if (!focus) g.focus = null;
    }
    refresh();
  }
}
function wire() {
  addEventListener("resize", requestLayout);
  window.visualViewport?.addEventListener("resize", requestLayout);
  window.visualViewport?.addEventListener("scroll", requestLayout);
  window.screen.orientation?.addEventListener?.("change", requestLayout);
  addEventListener("orientationchange", () => {
    requestLayout();
    setTimeout(requestLayout, 300);
  });
  for (const name of ["fullscreenchange", "webkitfullscreenchange"])
    document.addEventListener(name, () => {
      fullChanged();
      requestLayout();
    });
  document.addEventListener("input", (e) => {
    const key = e.target.dataset.volume;
    if (!key) return;
    mixer.open();
    mixer.volume(key, Number(e.target.value));
    e.target.nextElementSibling.textContent = e.target.value + "%";
    persist(pref);
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.volume === "sfx") mixer.play("charge");
    if (e.target.matches(".settings select")) {
      pref.graphics = e.target.value;
      persist(pref);
      requestLayout();
    }
  });
  const pos = (e) => {
    const box = c.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) * ui.w) / box.width,
      y: ((e.clientY - box.top) * ui.h) / box.height,
    };
  };
  addEventListener("pointerdown", (e) => {
    mixer.open();
    if (e.target !== c.canvas || menu || !view) return;
    if (e.button === 2) {
      cancel();
      return;
    }
    const { x, y } = pos(e);
    c.canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x,
      y,
      startX: x,
      startY: y,
      drag: false,
      bar: ui.choice === 0 && !buttonAt(x, y),
      aim: e.pointerType === "touch" && ui.choice > 0 && !buttonAt(x, y),
    });
    if (pointers.size >= 2)
      for (const p of pointers.values()) {
        p.drag = true;
        p.bar = p.aim = false;
      }
  });
  c.canvas.oncontextmenu = (e) => e.preventDefault();
  c.canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const { x, y } = pos(e);
      changeZoom(Math.exp(-e.deltaY * 0.001), x, y);
    },
    { passive: false },
  );
  c.canvas.onpointermove = (e) => {
    const { x, y } = pos(e),
      p = pointers.get(e.pointerId);
    if (!p) {
      if (menu || !view) return;
      if (
        ui.choice >= 0 &&
        !ui.mobile &&
        !holding &&
        e.pointerType === "mouse"
      ) {
        if (buttonAt(x, y)) return;
        const q = worldPoint(x, y);
        if (q.y > 88 && q.y < 773 && q.x > 138 && q.x < 1550) plan(q);
      }
      return;
    }
    if (pointers.size > 1) {
      let other = [...pointers.values()].find((t) => t !== p);
      other.drag = p.drag = true;
      other.bar = p.bar = false;
      changeZoom(
        dist({ x, y }, other) / Math.max(1, dist(p, other)),
        (x + other.x) / 2,
        (y + other.y) / 2,
        (p.x + other.x) / 2,
        (p.y + other.y) / 2,
      );
    } else if (p.drag || Math.hypot(x - p.startX, y - p.startY) > 8) {
      p.drag = true;
      if (p.bar) plan(worldPoint(x, y), worldPoint(p.startX, p.startY));
      else if (p.aim) {
        const q = worldPoint(x, Math.max(ui.box.y + 6, y - 49));
        plan({ x: clamp(q.x, 160, 1530), y: clamp(q.y, 100, 760) });
        holding = true;
      } else if (camera.z > 1) {
        const d = localDelta(x - p.x, y - p.y);
        camera.x -= d.x;
        camera.y -= d.y;
        updateView();
        showZoom();
      }
    }
    p.x = x;
    p.y = y;
  };
  c.canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
  c.canvas.onpointerup = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (p && !p.drag && !menu) {
      const { x, y } = pos(e);
      if (Math.hypot(x - p.startX, y - p.startY) < 13)
        tap(x, y, e.pointerType === "touch");
    } else if (p?.bar) holding = true;
  };
  let prior = "",
    priorTime = 0,
    priorX = -100,
    priorY = -100;
  // Some Android browsers suppress the synthetic click just after a pinch.
  // Accept a single, stationary finger release. Suppress its later compatibility click.
  let finger = null,
    releasedButton = false,
    releaseAt = -1000;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    const b = e.target.closest("button[data-act]");
    finger =
      e.isPrimary && b && !b.disabled
        ? { id: e.pointerId, b, x: e.clientX, y: e.clientY }
        : null;
  });
  document.addEventListener("pointercancel", () => {
    finger = null;
  });
  document.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch") return;
    const f = finger;
    finger = null;
    releasedButton = false;
    releaseAt = performance.now();
    if (
      !f ||
      f.id !== e.pointerId ||
      !f.b.isConnected ||
      f.b.disabled ||
      Math.hypot(e.clientX - f.x, e.clientY - f.y) > 12
    )
      return;
    if (
      document.elementFromPoint(e.clientX, e.clientY)?.closest("button") !== f.b
    )
      return;
    releasedButton = true;
    activate(e, f.b.dataset.act);
  });
  document.onclick = (e) => {
    if (
      e.detail &&
      performance.now() - releaseAt < 500 &&
      (e.pointerType === "touch" ||
        !e.pointerType ||
        e.sourceCapabilities?.firesTouchEvents)
    ) {
      // A tap can replace the panel before its compatibility click arrives.
      // Don't let that click toggle a newly exposed <summary> or checkbox.
      if (releasedButton) e.preventDefault();
      return;
    }
    activate(e, e.target.closest("button")?.dataset.act);
  };
  function activate(e, a) {
    if (!a) return;
    const now = performance.now();
    if (
      e.pointerType === "touch" &&
      prior === a &&
      now - priorTime < 225 &&
      !["rotate", "speed", "plus", "minus"].includes(a)
    )
      return;
    if (
      e.pointerType === "touch" &&
      now - priorTime < 280 &&
      Math.hypot(e.clientX - priorX, e.clientY - priorY) < 24 &&
      prior !== a &&
      [
        "leave",
        "accept",
        "start",
        "sell",
        "confirm",
        "restart",
        "upgrade",
        "detach",
        "buyUpgrade",
        "branch-0",
        "branch-1",
      ].includes(a)
    )
      return;
    prior = a;
    priorTime = now;
    priorX = e.clientX;
    priorY = e.clientY;
    act(a);
  }
  document.onkeydown = (e) => {
    if (e.repeat || (e.target.matches("input,select") && e.code !== "Escape"))
      return;
    if (e.code === "Escape") {
      if (inspecting) return act("returnReward");
      if (menu === "remove") return modal("module");
      if (
        menu === "home" ||
        menu === "result" ||
        menu === "draft" ||
        menu === "research"
      )
        return;
      if (menu === "settings") returnPrefs();
      else if (menu === "levels") home();
      else if (menu === "run") modal("pause");
      else if (menu === "confirmExit") act("stay");
      else if (menu) act(menu === "pause" ? "continue" : "back");
      else cancel();
    } else if (e.code === "Space" && (!menu || menu === "pause")) {
      e.preventDefault();
      act("pause");
    } else if (!menu && /^[1-6]$/.test(e.key)) act(ui.items[+e.key - 1]);
    else if (!menu && e.code === "KeyQ" && !g.info.coreOnly)
      act("tab-" + ((ui.tab + 1) % 3));
    else if (
      !menu &&
      e.code === "KeyE" &&
      ([0, 5, 9, 10, 11, 12, 13, 14].includes(ui.choice) ||
        focus?.type === 5 ||
        focus?.type >= 9)
    )
      act("rotate");
  };
  const background = () => {
    acc = last = 0;
    save();
    mixer.ctx?.suspend().catch(() => {});
    if (g.phase === "fight" && !ui.paused) {
      ui.paused = true;
      refresh();
    }
  };
  // Mobile task switchers may blur the window before visibility changes.
  // Reopening audio must never advance combat without the player's input.
  const foreground = () => {
    last = acc = 0;
    if (!document.hidden) mixer.ctx?.resume().catch(() => {});
  };
  addEventListener("pagehide", background);
  addEventListener("pageshow", (event) => {
    if (event.persisted) foreground();
  });
  addEventListener("blur", () => {
    if (ui.mobile) background();
  });
  addEventListener("focus", () => {
    if (ui.mobile) foreground();
  });
  document.addEventListener("freeze", background);
  document.addEventListener("resume", foreground);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) background();
    else foreground();
  });
}

function tactical() {
  if (menu) return;
  const e = g.enemies.reduce(
    (p, q) =>
      !p || g.routes[q.lane].length - q.s < g.routes[p.lane].length - p.s
        ? q
        : p,
    null,
  );
  const danger = e && !ui.paused && g.routes[e.lane].length - e.s < 370;
  const text = danger
    ? "⚠ " + (ui.portrait ? "↓" : "→") + " Seed under threat"
    : ui.mobile && g.phase === "fight"
      ? g.routes
          .map(
            (r, i) =>
              "Gate " +
              (i + 1) +
              " · " +
              g.enemies.filter((e) => e.lane === i).length,
          )
          .join("   /   ")
      : "";
  alert.classList.toggle("danger", !!danger);
  if (alert.textContent !== text) {
    dirty = true;
    alert.textContent = text;
    alert.style.background = danger ? "#8b2e13ed" : "#102b28d9";
  }
  if (focus && $("#actions [data-act=overload]")) {
    const button = $("#actions [data-act=overload]"),
      text = powerText(focus);
    if (button.textContent !== text) button.textContent = text;
  }
}
const floats = [];
let shake = 0,
  combo,
  settle = 0;
function impactFeedback() {
  // Damage is read from the simulation at tick boundaries. Never consume its RNG.
  const snapshot = pref.numbers ? g.enemies.map((e) => [e, e.hp]) : null;
  const hp = g.hp,
    streak = g.streak,
    uid = g.uid;
  g.tick();
  if (
    g.streak >= 4 &&
    (streak < 4 || Math.floor(g.streak / 10) > Math.floor(streak / 10))
  )
    combo = { n: g.streak, time: g.time };
  if (
    pref.shake &&
    (g.hp < hp ||
      g.effects.some(
        (e) => e.id > uid && ["blast", "shatter"].includes(e.kind),
      ))
  )
    shake = g.hp < hp ? 4 : 2.2;
  if (snapshot)
    for (const [e, before] of snapshot) {
      const damage = before - Math.max(0, e.hp);
      if (damage <= 0 || e.s >= g.routes[e.lane].length) continue;
      let f = floats.find((q) => q.id === e.id && g.time - q.time < 0.24);
      if (f) f.damage += damage;
      else if (floats.length < 16)
        floats.push({ id: e.id, x: e.x, y: e.y, time: g.time, damage });
    }
}
function feedback() {
  c.save();
  c.textAlign = "center";
  c.font = "900 " + (ui.mobile ? 15 : 20) + 'px "Segoe UI",sans-serif';
  c.lineWidth = 3;
  c.strokeStyle = "#421d0c";
  c.lineJoin = "round";
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i],
      age = g.time - f.time;
    if (age > 0.8) {
      floats.splice(i, 1);
      continue;
    }
    const p = screenPoint(f.x, f.y),
      label = String(Math.max(1, Math.round(f.damage)));
    c.globalAlpha = Math.min(1, (0.8 - age) * 4);
    c.fillStyle = f.damage > 60 ? "#ffce42" : "#fff8db";
    c.strokeText(label, p.x, p.y - 19 - 34 * age);
    c.fillText(label, p.x, p.y - 19 - 34 * age);
  }
  c.restore();
}
// Hysteresis avoids flicker near the frame budget. This switches only particles.
let lastUI = 0,
  drawPressure = 0,
  lowEffects = false;
function frame(now) {
  // Resize the backing store and redraw it in the same animation frame.
  if (layoutPending) {
    layoutPending = false;
    layout();
  }
  let elapsed = last ? Math.min(0.15, (now - last) / 1000) : 0;
  last = now;
  requestAnimationFrame(frame);
  if (!ui.paused && !menu) {
    if (g.phase === "fight") {
      acc += elapsed * ui.speed;
      const prev = g.focus;
      while (acc >= DT && g.phase === "fight") {
        impactFeedback();
        acc -= DT;
      }
      if (prev !== g.focus) {
        if (focus?.prop) focus = null;
        refresh();
      }
      if (g.phase !== "fight") {
        cancel();
        acc = 0;
        if (g.phase === "build") {
          save();
          if (g.pending.length) modal("draft");
          else if (g.offers.length) modal("research");
          else msg("Wave cleared · +" + g.info.bonus + " gold");
          mixer.play("charge");
        } else settle = 0.78;
      }
    } else {
      if (g.phase === "build" || settle > 0) {
        g.time += elapsed;
        if (g.effects.length)
          g.effects = g.effects.filter((f) => (f.age += elapsed) < f.duration);
      }
      if (settle > 0 && (settle -= elapsed) <= 0) modal("result");
    }
  }
  if (now - lastUI > 130) {
    lastUI = now;
    tactical();
  }
  mixer.update(g.sounds, g, alert.classList.contains("danger"), menu);
  if ((ui.paused || menu) && !dirty) return;
  const limit =
    pref.graphics === "Power saver"
      ? 30
      : pref.graphics === "Standard"
        ? 60
        : 0;
  if (limit && !dirty && now - drawTime < 1000 / limit - 1) return;
  if (!menu && !ui.paused && g.phase === "fight" && elapsed > 0) {
    drawPressure = clamp(drawPressure + (elapsed > 0.026 ? 2 : -0.32), 0, 28);
    if (drawPressure > 16) lowEffects = true;
    if (drawPressure < 3) lowEffects = false;
  } else drawPressure = 0;
  view.light = lowEffects || pref.graphics === "Power saver";
  drawTime = now;
  const onHome =
    menu === "home" ||
    menu === "levels" ||
    (menu === "settings" && ["home", "levels"].includes(prefsOrigin));
  if (onHome) {
    dirty = false;
    return;
  }

  if (terrain.route !== g.route) terrain.update(g);
  const { w, h, mobile, portrait, box } = ui;
  const { hw, hh, matrix } = view;
  c.save();
  view.shakeX = view.shakeY = 0;
  if (shake > 0 && !ui.paused && !menu) {
    view.shakeX = Math.cos(g.time * 140) * shake;
    view.shakeY = Math.sin(g.time * 112) * shake;
    shake = Math.max(0, shake - elapsed * 18);
  }
  c.transform(
    matrix.a,
    matrix.b,
    matrix.c,
    matrix.d,
    matrix.e + view.shakeX,
    matrix.f + view.shakeY,
  );
  terrain.surround(c, view, ui, g.info.tint);
  world(
    c,
    g,
    terrain,
    g.time,
    preview,
    focus,
    ui.choice >= 0 && pref.grid ? { xs, ys } : null,
    view,
  );
  c.restore();
  if (floats.length) feedback();
  if (combo && g.time - combo.time < 1.05) {
    c.save();
    c.textAlign = "center";
    c.globalAlpha = Math.min(1, (combo.time + 1.05 - g.time) * 4);
    c.font = "italic 900 " + (mobile ? 16 : 24) + "px Georgia";
    c.strokeStyle = "#42240c";
    c.lineWidth = 4;
    c.fillStyle = "#ffdd77";
    const text = combo.n + "× chain",
      x = ui.cx,
      y = box.y + box.h * 0.12 - 6 * (g.time - combo.time);
    c.strokeText(text, x, y);
    c.fillText(text, x, y);
    c.restore();
  }
  if (dirty || g.hp !== previousHp || g.gold !== previousGold) {
    if (mobile) updateStatus(g, ui);
    hud.clearRect(0, 0, w, h);
    ui.buttons = [];
    ui.notice = !!(tip.textContent || alert.textContent || toast.textContent);
    paintHUD(hud, g, ui);
    previousGold = g.gold;
    previousHp = g.hp;
    dirty = false;
  }
  if (!mobile) c.drawImage(hud.canvas, 0, 0, w, h);
  if (camera.z > 1.1 && mobile) {
    c.save();
    c.translate(box.x + 6, box.y + 6);
    if (portrait) {
      c.translate(H * 0.06, 0);
      c.rotate(Math.PI / 2);
    }
    const mini = portrait ? 0.06 : 0.078;
    c.scale(mini, mini);
    c.drawImage(terrain.final.canvas, 0, 0);
    for (let e of g.enemies) oval(c, e.x, e.y, 27, 27, "#dd2222");
    c.strokeStyle = "#fff";
    c.lineWidth = 13;
    c.strokeRect(camera.x - hw, camera.y - hh, 2 * hw, 2 * hh);
    c.restore();
  }
}
async function boot() {
  performance.mark("decode");
  const bar = $(".loading");
  await loadArt((fraction) => {
    bar?.style.setProperty("--loaded", Math.round(5 + fraction * 95) + "%");
  });
  performance.measure("decode-art", "decode");
  await new Promise((resolve) => requestAnimationFrame(resolve));
  terrain = new Meadow();
  layout();
  const saved = read(saveKey);
  let resume = false;
  try {
    const nav = parent.performance.getEntriesByType("navigation")[0];
    resume = nav?.type === "reload" && saved && !saved.archive &&
      saved.level === Number(sessionStorage.getItem(saveKey)) && !!levels[saved.level];
  } catch {
    // Storage may be disabled. Guest play still works.
  }
  startGame(resume ? saved : 1);
  if (!resume) {
    home();
    if (window.requestIdleCallback)
      window.requestIdleCallback(() => terrain.prepareSoil(), { timeout: 900 });
  }
  wire();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  performance.mark("draw");
  frame(performance.now());
  performance.measure("draw-first", "draw");
  document.body.dataset.ready = "1";
  primeArt();
}
boot().catch((e) => {
  console.error(e);
  screen.hidden = false;
  screen.textContent = "Unable to load meadow. Please reload.";
});
