import { clamp } from "../../lib/reactor-td/route.mjs";
import { W, H, surface, piece } from "./paint.mjs";
import { icon } from "./hud.mjs";
import { names } from "../../lib/reactor-td/design.mjs";
const $ = (s) => document.querySelector(s);
const settingsKey = "oeeco.reactor-td.preferences.v1";
export function preferences() {
  let prev = {},
    music = 80,
    sfx = 85;
  try {
    prev = JSON.parse(localStorage.getItem(settingsKey)) || {};
    if (localStorage.getItem("reactor.music") === "off") music = 0;
    if (localStorage.getItem("reactor.fx") === "off") sfx = 0;
  } catch {}
  return {
    music,
    sfx,
    graphics: "High",
    shake: !matchMedia("(prefers-reduced-motion:reduce)").matches,
    numbers: false,
    grid: true,
    ...prev,
  };
}
export function persist(pref) {
  try {
    localStorage.setItem(settingsKey, JSON.stringify(pref));
  } catch {}
}
export function glyph(name) {
  return (
    '<svg class="glyph" aria-hidden="true" viewBox="0 0 32 32"><use href="#art-' +
    name +
    '"/></svg>'
  );
}
export function full() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
export function syncFull() {
  for (const b of document.querySelectorAll('[data-act="full"]')) {
    const on = full(),
      text = on ? "Exit fullscreen" : "Fullscreen";
    b.title = text;
    b.ariaLabel = text;
    b.setAttribute("aria-pressed", String(on));
    b.innerHTML =
      glyph(on ? "shrink" : "expand") +
      (b.hasAttribute("data-label") ? "<span>" + text + "</span>" : "");
  }
}
let requesting = false,
  locked = false;
export async function toggleFull(mobile, msg) {
  if (requesting) return;
  requesting = true;
  const root = document.documentElement,
    orientation = window.screen.orientation;
  const unavailable = () =>
    msg(
      mobile
        ? "Rotate your phone or open from the Home Screen for more space."
        : "Use your browser’s fullscreen command.",
    );
  try {
    if (full()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) await exit.call(document);
    } else {
      const enter = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!enter) return unavailable();
      if (root.requestFullscreen)
        await enter.call(root, { navigationUI: "hide" });
      else await enter.call(root);
      if (mobile && orientation?.lock && full()) {
        orientation
          .lock("landscape")
          .then(() => {
            if (full()) locked = true;
            else orientation.unlock();
          })
          .catch(() => {});
      }
      if (mobile && innerHeight > innerWidth)
        setTimeout(() => {
          if (full() && innerHeight > innerWidth)
            msg("Rotate your phone for a wider battlefield.");
        }, 450);
    }
  } catch {
    unavailable();
  } finally {
    requesting = false;
    syncFull();
  }
}
export function fullChanged() {
  if (!full() && locked) {
    try {
      window.screen.orientation?.unlock();
    } catch {}
    locked = false;
  }
  syncFull();
}
// Grid centres span [184,1510] × [113,752]. Include the track edges,
// entrances, seed and the overhang of upright sprites on a rotated board.
const field = { left: 68, right: 1604, top: 16, bottom: 812 };
export function viewport(ui, pref) {
  const vv = window.visualViewport;
  const w = vv?.width || innerWidth,
    h = vv?.height || innerHeight;
  const style = getComputedStyle(document.body);
  const [top, right, bottom, left] = ["Top", "Right", "Bottom", "Left"].map(
    (side) => parseFloat(style["padding" + side]) || 0,
  );
  const aw = w - left - right,
    ah = h - top - bottom,
    portrait = ah > aw;
  const mobile =
    portrait ||
    aw <= 850 ||
    ah <= 500 ||
    aw / ah < 1.3 ||
    (matchMedia("(pointer: coarse)").matches && ah <= 820);
  const dpr = Math.min(
    { High: 2, Standard: 1.5, "Power saver": 1 }[pref.graphics] || 2,
    devicePixelRatio,
  );
  const hudFit = Math.min(aw / W, ah / H);
  const side = Math.round(clamp(aw * 0.105, 81, 106)),
    rack = Math.round(clamp(aw * 0.133, 99, 132));
  const cell = Math.min(aw / 6, 83),
    tray = Math.round(clamp(cell * 1.1, 58, 86)),
    header = ah < 630 ? 46 : 52;
  const notice = 29;
  let box;
  if (!mobile) {
    // Desktop controls occupy the bands above and below the play area.
    const header = 76 * hudFit,
      cards = (H - 792) * hudFit;
    box = {
      x: left,
      y: top + header,
      w: aw,
      h: ah - header - cards,
    };
  } else if (portrait) {
    box = {
      x: left,
      y: top + header + notice,
      w: aw,
      h: ah - header - notice - tray - 52,
    };
  } else {
    box = {
      x: left + side + 5,
      y: top + notice,
      w: aw - side - rack - 10,
      h: ah - notice,
    };
  }
  box.w = Math.max(1, box.w);
  box.h = Math.max(1, box.h);
  // Fit the complete playable field once, reserving the largest HUD footprint.
  // Hiding the deck, selecting a tower or starting a wave cannot move the world.
  const fit = Math.min(
    (portrait ? box.h : box.w) / (field.right - field.left),
    (portrait ? box.w : box.h) / (field.bottom - field.top),
  );
  const origin = {
    x: (field.left + field.right) / 2,
    y: (field.top + field.bottom) / 2,
  };
  Object.assign(ui, {
    dpr,
    w,
    h,
    top,
    right,
    bottom,
    left,
    aw,
    ah,
    mobile,
    portrait,
    side,
    rack,
    header,
    tray,
    fit,
    hudFit,
    cx: box.x + box.w / 2,
    cy: box.y + box.h / 2,
    origin,
    box,
  });
  document.body.dataset.layout = !mobile ? "desk" : portrait ? "tall" : "wide";
  document.body.style.setProperty("--vhpx", h + "px");
  document.body.style.setProperty("--vwpx", w + "px");
  document.body.style.setProperty(
    "--button",
    clamp(Math.min(aw / 8, ah * 0.142), 36, 46) + "px",
  );
  document.body.style.setProperty("--safeh", ah + "px");
  document.body.style.setProperty("--safew", aw + "px");
}
export function rect(el, x, y, w, h) {
  Object.assign(el.style, {
    left: x + "px",
    top: y + "px",
    width: w + "px",
    height: h + "px",
    transform: "none",
  });
}
let tiles = [],
  coin = "",
  heart = "";
function badge(key) {
  const ctx = surface(72, 72);
  piece(ctx, key, 1, 2, 70, 67);
  return ctx.canvas.toDataURL();
}
export function updateStatus(g, ui) {
  if (!ui.mobile) return;
  $("#hp").textContent = g.hp;
  $("#money").textContent = g.gold;
  $("#wave").textContent = g.wave + "/" + g.info.waves;
  $("#rate").textContent = ui.speed + "×";
  const pause = $("#stop");
  pause.innerHTML = glyph(ui.paused ? "play" : "pause");
  pause.ariaLabel = ui.paused ? "Resume" : "Pause";
}
export function arrange(ui, g, focused) {
  const {
    mobile,
    portrait,
    aw,
    ah,
    top,
    left,
    tray,
    header,
    side,
    rack,
    box,
    hudFit: fit,
  } = ui;
  const status = $("#status"),
    gear = $("#gear"),
    keys = $("#keys"),
    deck = $("#deck"),
    tip = $("#tip"),
    tools = $("#tools"),
    actions = $("#actions"),
    alert = $("#alert"),
    toast = $("#toast");
  const build = g.phase === "build",
    choosing = ui.choice >= 0;
  const context =
    focused ||
    choosing ||
    (g.focus && !build) ||
    (!build && ui.paused && actions.childElementCount);
  const deskX = left + (aw - W * fit) / 2;
  document.body.classList.toggle("in-combat", !build);
  document.body.classList.toggle("context", !!context);
  gear.hidden = false;
  syncFull();
  status.hidden = keys.hidden = deck.hidden = !mobile;
  if (!mobile) {
    rect(gear, deskX + 1260 * fit, top + 10 * fit, 179 * fit, 65 * fit);
    return;
  }
  if (!coin) {
    coin = badge("coin");
    heart = badge("heart");
    status.innerHTML =
      '<div><img src="' +
      heart +
      '" alt="Health"><b id="hp"></b></div><div><img src="' +
      coin +
      '" alt="Gold"><b id="money"></b></div><div><i>W</i><b id="wave"></b></div>';
  }
  updateStatus(g, ui);
  for (let el of [tip, alert, toast, tools, actions, deck])
    el.style.cssText =
      el === tip && tip.style.background
        ? "background:" + tip.style.background
        : "";
  const showDeck = build && !focused;
  deck.hidden = !showDeck;
  if (showDeck) {
    const group = ui.items
      .map((type) => {
        tiles[type] ??= icon(type).toDataURL();
        return (
          '<button data-act="pick-' +
          type +
          '" aria-label="' +
          names[type] +
          " " +
          g.price(type) +
          '" aria-pressed="' +
          (type === ui.choice) +
          '"><img class="model" src="' +
          tiles[type] +
          '" alt=""><span><img src="' +
          coin +
          '" alt="">' +
          g.price(type) +
          "</span></button>"
        );
      })
      .join("");
    if (deck.innerHTML !== group) deck.innerHTML = group;
  }
  if (context) tools.hidden = true;
  else tools.hidden = false;

  if (!portrait) {
    const dx = left + 5,
      rx = left + aw - rack - 3,
      rw = rack,
      sw = side - 3;
    const bh = clamp(Math.floor(ah * 0.136), 36, 48),
      statsH = clamp(Math.round(ah * 0.304), 78, 113);
    document.body.style.setProperty("--rail", left + side + 12 + "px");
    const y = top + 6;
    rect(status, dx, y, sw, statsH);
    rect(keys, dx, y + statsH + 5, sw, bh);
    rect(gear, rx, y, rw, bh);
    const from = y + statsH + bh + 15,
      room = top + ah - from - 5;
    rect(tools, dx, from, sw, room);
    const band = clamp(ah * 0.132, 35, 46);
    const controls = actions.childElementCount;
    const deckTop = y + bh + 6;
    if (choosing || (build && !focused && controls > 1)) {
      rect(actions, dx, from, sw, room);
      if (!choosing) {
        // Keep all categories accessible when a build can be undone.
        if (!tools.hidden && tools.childElementCount) {
          const undo = actions.querySelector("[data-act=undo]");
          if (undo) tools.append(undo);
          rect(actions, rx, top + ah - band - 5, rw, band);
        } else rect(actions, dx, from, sw, room);
      }
    } else if (!build || focused) {
      rect(actions, rx, deckTop, rw, ah - bh - 21);
    } else rect(actions, rx, top + ah - band - 5, rw, band);
    if (showDeck) {
      const room = ah - bh - 25 - (!choosing ? band + 4 : 0);
      const dh = Math.min(room, 1.86 * rw);
      rect(deck, rx, deckTop + (room - dh) / 2, rw, dh);
    }
    rect(tip, box.x + box.w * 0.04, top, box.w * 0.92, box.y - top);
    rect(alert, box.x + box.w * 0.31, top, box.w * 0.38, box.y - top);
    rect(toast, box.x, top, box.w, box.y - top);
  } else {
    const unit = clamp(aw * 0.11, 36, 46),
      rh = header - 6;
    const width = aw - 4 * unit - 12;
    rect(status, left + 4, top + 3, width, rh);
    rect(keys, left + width + 6, top + 3, unit * 2, rh);
    rect(gear, left + width + 8 + 2 * unit, top + 3, unit * 2, rh);
    rect(tip, left + 4, top + header - 1, aw - 8, 29);
    rect(alert, left + aw * 0.14, top + header - 1, aw * 0.72, 29);
    rect(toast, left + 4, top + header - 1, aw - 8, 29);
    const end = top + ah - 4;
    rect(deck, left + 3, end - tray, aw - 6, tray);
    const wideActions = (!showDeck && actions.childElementCount > 0) || context;
    const n = tools.childElementCount;
    const part =
      wideActions || !n
        ? 0
        : Math.min(
            aw * 0.69,
            (n + (actions.childElementCount > 1 ? 1 : 0)) * 69,
          );
    if (!wideActions && n) {
      if (build && actions.childElementCount > 1) {
        const undo = actions.querySelector("[data-act=undo]");
        if (undo) {
          if (aw < 425) {
            undo.ariaLabel = "Undo";
            undo.textContent = "↶";
            undo.title = "Undo";
          }
          tools.append(undo);
        }
      }
      rect(tools, left + 3, end - tray - 46, part - 4, 44);
    }
    if (!showDeck) {
      rect(
        actions,
        left + 6,
        end - (build ? 99 : 48),
        aw - 12,
        build ? 94 : 48,
      );
      if (!context)
        rect(tools, left + 5, end - 48, Math.min(aw * 0.5, 158), 46);
    } else rect(actions, left + part + 3, end - tray - 46, aw - part - 6, 44);
  }
}
