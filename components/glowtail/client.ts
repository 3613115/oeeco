import { CANVAS, Game, Scene, Scale } from "phaser";
import { Client, type Room } from "@colyseus/sdk";
import {
  World,
  W,
  H,
  HZ,
  RULES,
  order,
  areas,
  colors,
  names,
  bound,
  region,
  reactions,
  result,
  packPickup,
  burstOf,
  energyPercent,
  type Mode,
  type Result,
} from "../../lib/glowtail/core";
import {
  level,
  threshold,
  unlocked,
  awards,
  earned,
  skinRules,
  boardTitles,
  type Board,
  type Frame,
  type Entry,
  type Lobby,
} from "../../lib/glowtail/progress";
import { Draw, type View } from "./draw";
import { OnlineMotion } from "./motion";
import { Sound } from "./sound";
import { Account, guestTest } from "./account";

const el = (id: string) => document.getElementById(id)!;
const motion = new OnlineMotion();
const diagnostics = new URLSearchParams(location.search).get("net") === "1";
if (diagnostics)
  Object.assign(window, {
    glowtailNet: () => ({
      underruns: motion.link.gaps,
      metrics: motion.link.metrics.report(),
    }),
  });
function observeSocket(r: Room) {
  const socket = (r.connection.transport as { ws?: WebSocket }).ws;
  socket?.addEventListener("message", (e) => {
    if (room === r)
      motion.link.metrics.record(
        "wsMessageBytes",
        e.data.byteLength ?? e.data.size,
      );
  });
}
const home = el("home"),
  hud = el("hud"),
  overlay = el("overlay"),
  panel = el("panel"),
  stage = el("stage");
const account = new Account(),
  prefs = account.settings,
  sound = new Sound(prefs),
  draw = new Draw();
const paths: Record<string, string> = {
  solo: "M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0Z",
  online:
    "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q9 10 0 20-9-10 0-20",
  friends:
    "M3 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M1 21a6 6 0 0 1 12 0M15 4a4 4 0 1 1 0 8M16 15q6 0 6 6",
  settings:
    "M9 4l1-2h4l1 2 3 1 2 0 2 4-2 2v2l2 2-2 4-3 0-2 1-1 2h-4l-1-2-2-1H4l-2-4 2-2v-2L2 9l2-4h2ZM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0",
  mute: "M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 4q7 8 0 16",
  muted: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M16 15l6-6",
  scores: "M3 20v-8h4v8ZM10 20V4h4v16ZM17 20V8h4v12Z",
  awards: "M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 6 7M18 5h4q0 7-6 7M12 15v5M7 21h10",
  skins: "M3 9l4-6h10l4 6-9 12ZM3 9h18M12 21L9 9l3-6 3 6Z",
  pause: "M6 5h3v14H6zM15 5h3v14h-3z",
  close: "M6 6l12 12M18 6L6 18",
  boost: "M13 2L4 14h7l-1 8 10-13h-8Z",
};
const icon = (k: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="${paths[k]}"/></svg>`;
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (act: string, label: string, cls = "", disabled = false) =>
  `<button data-act="${act}" class="${cls}" ${disabled ? "disabled" : ""}>${label}</button>`;
const row = (a: string, b: string) =>
  `<div class="stat"><b>${a}</b><strong>${b}</strong></div>`;
const actions = (...s: string[]) => '<div class="row">' + s.join("") + "</div>";
const duration = (n: number) =>
  Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
const actionButton = (name: string) =>
  document.querySelector<HTMLButtonElement>('button[data-act="' + name + '"]')!;
for (const k of ["solo", "online", "friends"])
  actionButton(k).querySelector("b")!.innerHTML = icon(k);
for (const k of [
  "mute",
  "settings",
  "pause",
  "social",
  "skins",
  "scores",
  "awards",
])
  actionButton(k).insertAdjacentHTML(
    "afterbegin",
    icon(k === "social" ? "friends" : k),
  );
const boostButton = el("boost");
boostButton.innerHTML =
  icon("boost") +
  '<span id="boostLabel">Boost</span><span id="energy">100%</span>';
document.querySelector(".fireflies")!.innerHTML = Array.from(
  { length: 40 },
  () =>
    `<em style="top:${10 + Math.random() * 80}%;left:${Math.random() * 97}%;animation-delay:-${Math.random() * 7}s"></em>`,
).join("");
let room: Room<any, any> | undefined,
  lobby: Lobby | undefined,
  local: World | undefined,
  mode: Mode = "endless";
let view: View | undefined,
  me = "",
  time = 0,
  active = false,
  paused = false,
  watching = false,
  reconnecting = false,
  connecting = false;
let standings: Entry[] = [],
  seq = 0,
  serverDelta = 0,
  direction = 0,
  steering = false,
  boost = false,
  elapsed = 0,
  lastEat = 0,
  lastSend = 0,
  lastHud = 0;
let toastUntil = 0,
  messageUntil = 0,
  menu = "",
  back = "",
  runKey = "",
  final: Result | undefined,
  soloDead = 0;
let quality = 2,
  automatic = true,
  frames = 0,
  since = 0,
  perf = 60;
const invite =
  new URLSearchParams(location.search)
    .get("room")
    ?.toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6) || "";
function toast(s: string, ms = 2800) {
  el("toast").textContent = s;
  el("toast").hidden = false;
  toastUntil = performance.now() + ms;
}
function message(s: string, ms = 2000) {
  el("message").textContent = s;
  messageUntil = performance.now() + ms;
}
function show(key: string, title: string, html: string, exit = "close") {
  menu = key;
  overlay.hidden = false;
  panel.innerHTML = `<header><h2>${title}</h2>${exit ? btn(exit, icon("close"), "icon") : ""}</header>${html}`;
  panel.scrollTop = 0;
  panel.querySelector(".icon")?.setAttribute("aria-label", "Close");
  hold(false);
}
function hide() {
  overlay.hidden = true;
  menu = "";
  paused = false;
}
const boostSources = new Set<string>();
function hold(down: boolean, source?: string) {
  if (!source) boostSources.clear();
  else if (down) boostSources.add(source);
  else boostSources.delete(source);
  boost = boostSources.size > 0;
}
function meter(energy: number, running: boolean, exhausted: boolean) {
  const percent = Math.min(100, Math.max(0, Math.round(energy)));
  const locked = exhausted && !running && boost;
  if (running && !boostButton.classList.contains("active"))
    sound.tone(186, 0.34);
  boostButton.classList.toggle("active", running);
  boostButton.classList.toggle("spent", locked);
  const label = locked ? "Release" : "Boost";
  if (el("boostLabel").textContent !== label)
    el("boostLabel").textContent = label;
  if (el("energy").textContent !== percent + "%") {
    el("energy").textContent = percent + "%";
    boostButton.style.setProperty("--energy", percent + "%");
  }
  boostButton.setAttribute("aria-label", label + " · " + percent + "% energy");
}
function mute() {
  actionButton("mute").innerHTML = icon(prefs.mute ? "muted" : "mute");
  actionButton("mute").setAttribute(
    "aria-label",
    prefs.mute ? "Enable audio" : "Mute audio",
  );
  sound.adjust();
  account.prefs();
}
account.changed = () => {
  if (account.ready && !unlocked(account.progress, prefs.skin)) prefs.skin = 0;
  el("user").innerHTML =
    icon("solo") +
    "<strong>" +
    esc(account.name) +
    "</strong><span>LV " +
    level(account.progress) +
    "</span>";
  if ((active || room || connecting) && runKey && runKey !== account.current) {
    quit();
    toast("Account changed · session closed");
  }
};
function settings() {
  automatic = prefs.quality === 2;
  show(
    "settings",
    "Settings",
    ["music", "effects", "ambient"]
      .map(
        (k, i) =>
          `<label>${["Music", "Effects", "Ambient"][i]}<input aria-label="${k}" type="range" data-sound="${k}" value="${prefs[k as "music"]}" min="0" max="100"><span>${prefs[k as "music"]}%</span></label>`,
      )
      .join("") +
      `<label>Graphics<select id="quality">${["Light", "Balanced", "Auto · Full"].map((s, i) => `<option value="${i}" ${prefs.quality === i ? "selected" : ""}>${s}</option>`).join("")}</select></label>` +
      actions(
        btn("mute", prefs.mute ? "Enable sound" : "Mute all"),
        btn("controls", "Controls"),
      ) +
      `<small>${account.storage ? "Preferences saved on this device." : "Storage unavailable · settings last this session."} <a href="./notices.txt" target="_blank" rel="noopener" style="color:inherit">Licenses</a></small>`,
    back || "close",
  );
}
function controls() {
  show(
    "controls",
    "Controls",
    `<p>Aim with the mouse, arrow keys or WASD. Hold the mouse button or Space to boost. Press Esc to pause or open the live menu.</p>
    <p>Drag in any direction on touch. Hold Boost with your other thumb for 70% extra speed. A full charge lasts 3 seconds and recovers 10% per second while resting. Release after it runs out, then press again.</p>
    <p>Double back through your own trail safely. Avoid other serpents and the outer edge. Collect the pink energy left behind by fallen rivals.</p>
    <p>Online play continues while menus are open. Solo can pause at any time.</p>`,
    "settings",
  );
}
function profile() {
  const p = account.progress,
    lv = level(p);
  show(
    "profile",
    esc(account.name),
    `<h3>LEVEL ${lv} / 20</h3><progress value="${p.xp - threshold(lv)}" max="${lv === 20 ? 1 : threshold(lv + 1) - threshold(lv)}"></progress>
  <p>${p.xp} XP · ${lv === 20 ? "Max level" : threshold(lv + 1) - p.xp + " XP to next level"}</p>` +
      row("Peak mass", String(p.peak)) +
      row("Best survival", duration(p.seconds)) +
      row("Ranked wins", String(p.wins)) +
      row("Achievements", earned(p) + " / 24") +
      (!account.storage
        ? "<p>Device storage is unavailable. Local progress will end with this session.</p>"
        : "") +
      (account.token && account.cloudUnavailable
        ? actions(btn("retry", "Cloud unavailable · Retry sync"))
        : "") +
      (account.token
        ? actions(
            btn("import", "Import guest progress"),
            btn("logout", "Sign out"),
          ) +
          "<small>Import keeps higher personal milestones. Ranked wins and scores never transfer.</small>"
        : account.local
          ? `<form id="auth"><h3>Local OEECO account</h3><label>Email<input type="email" name="email" required></label><label>Password<input type="password" name="password" required minlength="8"></label>${actions('<button type="submit" value="login">Sign in</button>', '<button type="submit" value="signup">Create account</button>')}</form>`
          : guestTest
            ? "<p>Guest test · Progress stays on this device. Official rankings are off.</p>"
            : `<p>Guest progress stays on this device. Sign in for official rankings.</p><a target="_top" href="/account">OEECO Account ↗</a>`),
  );
}
function skins() {
  show(
    "skins",
    "Serpent skins",
    '<div class="grid">' +
      names
        .map((n, i) =>
          btn(
            "skin:" + i,
            `<svg style="width:82px;height:36px;margin:auto" viewBox="0 0 85 36"><path d="M4 22Q20 -4 36 17T73 17" stroke="${colors[i]}" stroke-width="10" stroke-linecap="round" fill="none"/><ellipse cx="72" cy="13" rx="11" ry="9" fill="${colors[i]}"/><circle cx="76" cy="10" r="3" fill="#052035"/><path d="M6 21Q20 -2 36 17T69 20" stroke="#fff9" stroke-width="2" stroke-dasharray="3 4" fill="none"/></svg>${n}<small>${prefs.skin === i ? "Equipped" : unlocked(account.progress, i) ? "Equip" : skinRules[i]}</small>`,
            "skin" + (prefs.skin === i ? " selected" : ""),
            !unlocked(account.progress, i),
          ),
        )
        .join("") +
      "</div>",
  );
}
function achievements() {
  const p = account.progress;
  show(
    "awards",
    "Achievements · " + earned(p) + "/24",
    awards
      .map(([key, n, name, desc]) =>
        row(
          name + "<small>" + desc + "</small>",
          p[key] >= n
            ? "✓"
            : key === "regions"
              ? p.regions.toString(2).replaceAll("0", "").length + "/5"
              : p[key] + "/" + n,
        ),
      )
      .join(""),
  );
}
let boardRequest = 0;
async function scores(tab = 0) {
  if (guestTest)
    return show(
      "scores",
      "Unranked test",
      "<p>Official rankings are off. Guest progress stays on this device.</p>",
    );
  const request = ++boardRequest;
  show(
    "scores",
    "World rankings",
    '<div class="tabs">' +
      boardTitles
        .map((s, i) => btn("tab:" + i, s, i === tab ? "selected" : ""))
        .join("") +
      '</div><section id="board"><p>Loading…</p></section>',
  );
  try {
    if (!account.api) throw Error();
    const r = await fetch(account.api + "/scores", {
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) throw Error();
    const boards: Board = await r.json();
    if (request !== boardRequest) return;
    if (menu === "scores")
      el("board").innerHTML =
        (boards[tab]
          .map((e, i) => row(i + 1 + ". " + esc(e.name), String(e.score)))
          .join("") || "<p>No verified scores yet.</p>") +
        "<small>Public matches with at least four signed-in players. Weekly mass resets Monday UTC.</small>";
  } catch {
    if (request === boardRequest && menu === "scores")
      el("board").innerHTML = "<p>Rankings unavailable while offline.</p>";
  }
}
function online(friends = false) {
  const prefix = friends ? "create:" : "join:";
  show(
    friends ? "friends" : "online",
    friends ? "Friends Room" : "Online Arena",
    btn(
      prefix + "endless",
      "<strong>Endless Survival</strong><small>Grow for as long as you can · Safe respawns</small>",
      "choice",
    ) +
      btn(
        prefix + "timed",
        "<strong>Timed Arena</strong><small>5 minutes · One life · Spectate after elimination</small>",
        "choice",
      ) +
      (friends
        ? `<h3>JOIN WITH A CODE</h3>${actions('<input aria-label="Invite code" type="text" id="code" maxlength="6" value="' + invite + '" placeholder="ABC123">', btn("enter", "Join", "primary"))}<small>Private · Limited XP · No global ranking</small>`
        : guestTest
          ? "<p>Public guest test · Unranked · One room per mode. A sleeping server may take a few seconds to wake.</p>"
          : "<p>Guests can play. Rankings require four signed-in players.</p>"),
  );
}
function social(wait = false) {
  if (!room || !lobby) return;
  const l = lobby,
    host = me === l.host;
  const list = l.members
    .map(
      (m) =>
        `<div class="stat"><b>${esc(m.name)}${me === m.id ? " · You" : ""}<small>${m.away ? "Reconnecting" : l.host === m.id ? "Host" : m.registered ? "Player" : "Guest"}</small></b>${l.code && me !== m.id ? btn("member:" + m.id, "Manage") : ""}</div>`,
    )
    .join("");
  const top = l.code
    ? actions("<code>" + l.code + "</code>", btn("invite", "Copy invite"))
    : guestTest
      ? `<p>Unranked · Starting in ${l.remaining}s</p>`
      : `<p>${l.qualified} / 4 ranked players · ${l.qualified >= 4 ? "Starting" : "Searching"} in ${l.remaining}s</p>`;
  const commands =
    host && l.code && l.phase !== "playing"
      ? btn(
          "act:start",
          l.phase === "finished" ? "Play again" : "Start match",
          "primary",
        )
      : "";
  const chat = !wait
    ? '<div class="tabs">' +
      reactions.map((r, i) => btn("say:" + i, r)).join("") +
      "</div>"
    : "";
  show(
    wait ? "lobby" : "social",
    l.code ? "Friends Room" : "Matching",
    top +
      "<h3>" +
      (l.mode === "timed" ? "TIMED ARENA" : "ENDLESS SURVIVAL") +
      " · " +
      l.members.length +
      " / 24</h3>" +
      list +
      chat +
      actions(
        commands,
        host && l.code ? btn("act:close", "Close room") : "",
        btn("quit", "Leave"),
      ) +
      (wait && !host && l.code ? "<p>Waiting for the host to start.</p>" : ""),
    wait ? "quit" : "close",
  );
}
function pause() {
  paused = !!local;
  show(
    "pause",
    paused ? "Paused" : "Live menu",
    (paused
      ? ""
      : "<p>The arena is still live. Your serpent keeps moving.</p>") +
      actions(
        btn("resume", "Resume", "primary"),
        btn("settings", "Settings"),
        btn("quit", "Leave arena"),
      ),
  );
}
function endScreen(r: Result, xp: number) {
  final = r;
  const win = r.timed && !r.cause;
  show(
    "finish",
    win ? "Time’s up" : r.cause || "Run complete",
    row("Peak mass", String(r.peak)) +
      row("Survival", duration(r.seconds)) +
      row("Eliminations", String(r.kills)) +
      (r.timed
        ? row("Final place", "#" + r.rank) +
          (r.ranked ? row("Ranked points", "+" + r.points) : "<p>Unranked</p>")
        : "") +
      (xp >= 0 ? row("Progress", "+" + xp + " XP") : "") +
      (r.idle
        ? "<p>No steering or boost input recorded. No rewards earned.</p>"
        : "") +
      actions(
        btn("quit", "Menu"),
        lobby?.code
          ? btn("social", "Friends Room", "primary")
          : btn(
              local ? "solo" : "join:timed",
              local ? "New Solo run" : "Next match",
              "primary",
            ),
      ),
    "quit",
  );
}

function activate() {
  motion.reset();
  active = true;
  runKey = account.current;
  final = undefined;
  home.hidden = true;
  hud.hidden = false;
  elapsed = 0;
  lastEat = 0;
  steering = false;
  watching = false;
  hold(false);
  el("watch").hidden = true;
  el("boost").hidden = false;
  meter(100, false, false);
  actionButton("social").hidden = !lobby?.code;
  message("", 0);
  hide();
  draw.clear();
  sound.start();
  if (parent !== window)
    parent.postMessage({ type: "glowtail:start" }, location.origin);
}
function quit() {
  motion.reset();
  const old = room;
  if (active && parent !== window)
    parent.postMessage({ type: "glowtail:menu" }, location.origin);
  room = undefined;
  local = undefined;
  view = undefined;
  lobby = undefined;
  active = false;
  final = undefined;
  connecting = false;
  reconnecting = false;
  watching = false;
  paused = false;
  soloDead = 0;
  steering = false;
  standings = [];
  seq = 0;
  back = "";
  runKey = "";
  try {
    sessionStorage.removeItem("glow-seat");
  } catch {}
  if (old) void old.leave();
  sound.running = false;
  sound.adjust();
  hold(false);
  hide();
  home.hidden = false;
  hud.hidden = true;
  el("standings").innerHTML = "";
  el("mass").textContent = "";
  el("timer").textContent = "";
}
function solo() {
  quit();
  me = "solo";
  mode = "endless";
  activate();
  const w = (local = new World(crypto.getRandomValues(new Uint32Array(1))[0]));
  const s = w.spawn(me, account.playerName, prefs.skin)!;
  w.balance(1);
  direction = s.a;
  soloView();
}
function soloView() {
  const w = local!,
    s = w.snakes.get(me)!;
  const list = [...w.snakes.values()].filter((p) => !p.death).sort(order);
  standings = list.map((p) => ({
    id: p.id,
    name: p.name,
    skin: p.skin,
    ai: !!p.ai,
    mass: Math.floor(p.mass),
    dead: false,
    points: 0,
  }));
  const food: number[] = [];
  w.pellets.near(s, 1030, (f) => packPickup(food, f));
  meter(energyPercent(s), s.boost, s.exhausted);
  view = { focus: s, bodies: list, food, tick: w.tick };
  time = Math.floor((w.tick - s.born) / HZ);
  if (s.eaten > lastEat) sound.tone(s.mass > s.peak - 1 ? 410 : 370);
  lastEat = s.eaten;
}
function life(r: Result) {
  sound.tone(121, 0.65);
  if (runKey !== account.current) return 0;
  const before = account.progress,
    xp = account.finish(r, !!local),
    after = account.progress;
  const rewards: string[] = [];
  if (level(after) > level(before)) rewards.push("Level " + level(after));
  const newAwards = awards.filter(([k, n]) => before[k] < n && after[k] >= n);
  if (newAwards.length)
    rewards.push(
      newAwards.length === 1
        ? newAwards[0][2]
        : newAwards.length + " achievements",
    );
  for (let i = 1; i < names.length; i++)
    if (!unlocked(before, i) && unlocked(after, i))
      rewards.push(names[i] + " unlocked");
  if (rewards.length) toast(rewards.join(" · "), 3500);
  return xp;
}
function simulate(dt: number) {
  if (!local || paused || !active) return;
  const w = local;
  elapsed += Math.min(140, dt);
  while (elapsed >= 1000 / HZ) {
    const s = w.snakes.get(me)!;
    elapsed -= 1000 / HZ;
    if (!s.death) {
      if (steering) s.target = direction;
      s.push = boost;
    }
    if (w.tick % 6 === 0) w.balance(1);
    w.step();
    for (const dead of w.deaths) draw.explode(burstOf(dead));
    if (s.death && !soloDead) {
      soloDead = w.tick;
      const r = result(
        s,
        w.tick,
        false,
        false,
        standings.findIndex((e) => e.id === me) + 1 || 1,
      );
      const xp = life(r);
      message(r.cause + " · +" + xp + " XP · Respawning…", 2100);
      steering = false;
      hold(false);
    }
    if (s.death && w.tick - s.death >= RULES.respawn && w.tick % 3 === 0) {
      const born = w.spawn(me, account.playerName, prefs.skin);
      if (born) {
        soloDead = 0;
        direction = born.a;
        steering = false;
        lastEat = 0;
      }
    }
    soloView();
  }
}
function remember() {
  if (!room) return;
  try {
    sessionStorage.setItem(
      "glow-seat",
      JSON.stringify({
        token: room.reconnectionToken,
        at: Date.now(),
        key: account.current,
        seq,
      }),
    );
  } catch {}
}
let attempts = 0;
// Wake only on an explicit join or a pending reconnection. A cold Railway
// proxy can return 502 before the container is ready to accept WebSockets.
async function openGuestRoom(
  join: () => Promise<Room>,
  attempt: number,
  resume: boolean,
) {
  const end = Date.now() + (resume ? 12000 : 35000);
  const current = () => connecting && attempts === attempt;
  for (let i = 0; current() && Date.now() < end && i < 7; i++) {
    el("connectionHint").textContent = i
      ? "Server waking up · Retrying (" + (i + 1) + "/7)…"
      : "Waking the arena. This can take a few seconds…";
    try {
      const check = await fetch("/ready", {
        cache: "no-store",
        signal: AbortSignal.timeout(
          Math.max(1, Math.min(5000, end - Date.now())),
        ),
      });
      if (!check.ok || !(await check.json()).guest)
        throw Error("Waiting for the arena");
      if (!current()) break;
      el("connectionHint").textContent =
        "Server ready · Connecting to your room…";
      const pending = join();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          pending,
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => {
                void pending.then(
                  (r) => r.leave(),
                  () => {},
                );
                reject(Error("Join timed out"));
              },
              Math.max(1, end - Date.now()),
            );
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    } catch (e) {
      const code = Number((e as { code?: number }).code);
      if (code && ![502, 503, 504, 1006].includes(code)) throw e;
      if (!current() || i === 6 || Date.now() >= end) break;
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(600 * 2 ** i, 4000, end - Date.now())),
      );
    }
  }
  throw Error("Server not ready");
}
async function connect(type: string, selected: Mode, code = "", token = "") {
  if (connecting) return;
  const attempt = ++attempts;
  if (room || local) quit();
  sound.start();
  connecting = true;
  mode = selected;
  show(
    "connecting",
    token ? "Reconnecting…" : "Joining arena…",
    '<p id="connectionHint">Contacting the room server.</p>' +
      btn("quit", "Cancel"),
    "quit",
  );
  try {
    await account.connect();
    if (!connecting || attempt !== attempts) return;
    if (!account.server) throw Error();
    runKey = account.current;
    const client = new Client(account.server);
    const data = {
      smooth: 2,
      skin: prefs.skin,
      guest: account.guest,
      token: account.token,
      mode: selected,
      code,
    };
    const join = () =>
      token
        ? client.reconnect(token)
        : type === "create"
          ? client.create("friends", data)
          : type === "enter"
            ? client.joinById(code, data)
            : client.joinOrCreate(selected, data);
    const r = guestTest
      ? await openGuestRoom(join, attempt, !!token)
      : await join();
    if (attempt !== attempts || !connecting) {
      void r.leave();
      return;
    }
    room = r;
    motion.link.newRoom();
    observeSocket(r);
    me = r.sessionId;
    connecting = false;
    if (!token) seq = 0;
    r.reconnection.minUptime = 0;
    r.reconnection.maxDelay = 1600;
    r.reconnection.maxRetries = 14;
    r.reconnection.maxEnqueuedMessages = 0;
    const current = () => room === r;
    r.onDrop(() => {
      if (current()) {
        reconnecting = true;
        hold(false);
        message("Reconnecting · defensive AI active", 15000);
        remember();
      }
    });
    r.onReconnect(() => {
      if (current()) {
        observeSocket(r);
        reconnecting = false;
        message("Reconnected");
        remember();
      }
    });
    r.onLeave((code) => {
      if (current()) {
        quit();
        toast(
          code === 4003 ? "Removed from room" : "Room closed · return to play",
        );
      }
    });
    r.onError(() => {
      if (current()) toast("Connection interrupted");
    });
    r.onMessage("*", (kind, data) => {
      if (!current()) return;
      switch (kind) {
        case "lobby": {
          const previous = lobby;
          lobby = data;
          mode = data.mode;
          if (
            (data.phase === "waiting" ||
              (data.phase === "finished" && !final)) &&
            (menu === "connecting" ||
              (menu === "lobby" &&
                JSON.stringify(previous) !== JSON.stringify(lobby)))
          )
            social(true);
          if (
            data.phase === "playing" &&
            (!active || (previous?.phase === "finished" && !final))
          ) {
            activate();
          }
          if (active) actionButton("social").hidden = !data.code;
          if (
            menu === "social" &&
            JSON.stringify(previous?.members) !== JSON.stringify(data.members)
          )
            social(false);
          remember();
          break;
        }
        case "born":
          if (!active || final) {
            activate();
            final = undefined;
          }
          serverDelta = data.at - Date.now();
          motion.reset();
          draw.clear();
          view = undefined;
          steering = false;
          lastEat = 0;
          watching = false;
          hold(false);
          message("", 0);
          break;
        case "resume":
          motion.reset();
          draw.clear();
          view = undefined;
          steering = false;
          seq = data.seq;
          serverDelta = data.at - Date.now();
          reconnecting = false;
          if (
            data.phase === "waiting" ||
            (data.phase === "finished" && !data.result)
          )
            break;
          if (!active) activate();
          if (data.result?.timed) endScreen(data.result, -1);
          else {
            message("Reconnected");
            void account.sync();
          }
          break;
        case "frame":
          if (!final && !reconnecting) networkFrame(data);
          break;
        case "death": {
          motion.eliminated();
          const xp = life(data);
          hold(false);
          steering = false;
          message(data.cause + " · +" + xp + " XP · Respawning…", 2100);
          break;
        }
        case "out":
          motion.eliminated();
          spectate(data);
          break;
        case "finish": {
          const xp = life(data);
          endScreen(data, xp);
          break;
        }
        case "saved":
          void account.sync();
          break;
        case "notice":
        case "reaction":
          toast(String(data));
          break;
      }
    });
    remember();
  } catch (error) {
    if (attempt !== attempts) return;
    quit();
    toast(
      guestTest && (error as { code?: number }).code === 409
        ? "Test room busy. Try another mode or come back shortly."
        : type === "enter"
          ? "Room unavailable. Check the invite code."
          : "Online unavailable. Check your connection or try Solo.",
      4200,
    );
  }
}
function spectate(reason: string) {
  watching = true;
  hold(false);
  el("watch").hidden = false;
  el("boost").hidden = true;
  message(reason + " · Spectating", 3200);
  sound.tone(128, 0.61);
}
function networkFrame(frame: Frame) {
  if (!active) activate();
  serverDelta = frame.serverTime - Date.now() + motion.link.srtt / 2;
  if (frame.entries) standings = frame.entries;
  time = frame.time;
  for (const burst of frame.bursts || []) draw.explode(burst, view?.focus);
  const self = motion.ingest(frame, me, standings, performance.now());
  if (self && !steering) direction = self.a;
  meter(frame.energy, !!self?.boost, frame.exhausted);
  if (mode === "timed" && frame.focus !== me && !watching)
    spectate("Eliminated");
  if (frame.stats && frame.stats[0] > lastEat) sound.tone(440);
  lastEat = frame.stats?.[0] || 0;
  hud.dataset.ranked = String(frame.ranked);
}
function status() {
  if (!view) return;
  const f = view.focus,
    z = region(f);
  void sound.change(z);
  const tag = local
    ? "SOLO"
    : watching
      ? "WATCHING"
      : lobby?.code
        ? "FRIENDS"
        : hud.dataset.ranked === "true"
          ? "RANKED"
          : "UNRANKED";
  el("timer").innerHTML =
    duration(Math.max(0, time)) + "<small>" + tag + "</small>";
  el("zone").textContent = areas[z];
  el("mass").textContent = "◆ " + Math.floor(f.mass);
  const rank = standings.findIndex((s) => s.id === me);
  el("standings").innerHTML = standings
    .map((s, i) =>
      i < 5 || rank === i
        ? `<div class="${s.id === me ? "self" : ""}">${i + 1}<em>${esc(s.name)}${s.ai ? " · AI" : ""}</em><b>${s.dead ? "—" : s.mass}</b></div>`
        : "",
    )
    .join("");
  const c = (el("map") as HTMLCanvasElement).getContext("2d")!;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = ["#27664f", "#1a5981", "#183c30", "#533956"][i];
    c.fillRect((i % 2) * 63, Math.floor(i / 2) * 44, 63, 44);
  }
  c.fillStyle = "#906f47";
  c.beginPath();
  c.arc(63, 44, 17, 0, 7);
  c.fill();
  c.fillStyle = "white";
  c.beginPath();
  c.arc((126 * f.x) / W, (88 * f.y) / H, 4, 0, 7);
  c.fill();
}
function frame(ms: number, dt: number) {
  if (ms >= toastUntil) el("toast").hidden = true;
  if (messageUntil && ms >= messageUntil) {
    message("", 0);
    messageUntil = 0;
  }
  if (!active) return;
  simulate(dt);
  const now = performance.now();
  const r = room;
  if (r && !final && !reconnecting) {
    motion.link.render(now, () =>
      r.ping((ms) => {
        if (room === r) motion.link.ping(ms);
      }),
    );
    view = motion.paint(now, direction, boost) ?? view;
  }
  if (
    room &&
    !final &&
    !reconnecting &&
    !watching &&
    ms - lastSend >= 33 &&
    view
  ) {
    motion.send({ n: ++seq, at: now, a: direction, b: boost });
    room.send("move", {
      n: seq,
      a: direction,
      b: boost,
      at: Date.now() + serverDelta,
    });
    lastSend = ms;
  }
  frames++;
  if (ms - since >= 1500) {
    perf = (1000 * frames) / (ms - since);
    since = ms;
    frames = 0;
    if (automatic && perf < 42 && quality > 0) quality--;
    if (automatic && perf > 58 && quality < 2) quality++;
    hud.dataset.fps = String(Math.round(perf));
  }
  if (ms - lastHud > 130) {
    status();
    lastHud = ms;
  }
}
class ArenaScene extends Scene {
  create() {
    this.game.events.on(
      "postrender",
      (_renderer: unknown, t: number, dt: number) => {
        if (view && active) {
          const begin = performance.now();
          draw.paint(this.game.canvas.getContext("2d")!, view, t, quality, dt);
          if (room)
            motion.link.metrics.record("renderMs", performance.now() - begin);
        }
      },
    );
  }
  update(t: number, dt: number) {
    frame(t, dt);
  }
}
function act(kind: string, id = "", value = 0) {
  room?.send("act", { kind, id, value });
}
async function choose(action: string) {
  const [kind, id] = action.split(":");
  switch (kind) {
    case "close":
    case "resume":
      if (menu === "social" && final) {
        endScreen(final, -1);
        return;
      }
      hide();
      return;
    case "quit":
      attempts++;
      if (local && !soloDead) {
        const s = local.snakes.get(me)!;
        if (!s.death && local.tick - s.born >= HZ * 5) {
          const xp = life(
            result(
              s,
              local.tick,
              false,
              false,
              1 + standings.findIndex((p) => p.id === me),
            ),
          );
          toast("Solo run saved · +" + xp + " XP");
        }
      }
      quit();
      return;
    case "solo":
      solo();
      return;
    case "friends":
      online(true);
      return;
    case "online":
      online();
      return;
    case "pause":
      pause();
      return;
    case "controls":
      controls();
      return;
    case "settings":
      if (menu !== "settings" && menu !== "controls")
        back = menu === "pause" ? "pause" : "";
      settings();
      return;
    case "mute":
      prefs.mute = !prefs.mute;
      mute();
      if (menu === "settings") settings();
      return;
    case "skin":
      if (unlocked(account.progress, +id)) {
        prefs.skin = +id;
        account.prefs();
        skins();
      }
      return;
    case "profile":
      profile();
      return;
    case "retry":
      await account.retry();
      if (menu === "profile") profile();
      return;
    case "logout":
      await account.auth?.auth.signOut({ scope: "local" });
      await account.select(null);
      profile();
      return;
    case "import":
      toast(
        (await account.migrate())
          ? "Guest milestones merged"
          : "Sync unavailable",
      );
      profile();
      return;
    case "awards":
      achievements();
      return;
    case "skins":
      skins();
      return;
    case "scores":
    case "tab":
      await scores(+id || 0);
      return;
    case "join":
    case "create":
      await connect(kind, id as Mode);
      return;
    case "enter": {
      const code = (el("code") as HTMLInputElement).value.trim().toUpperCase();
      if (!/^[A-Z2-9]{6}$/.test(code)) {
        toast("Enter a six-character code");
        return;
      }
      await connect("enter", "endless", code);
      return;
    }
    case "social":
      social(lobby?.phase !== "playing");
      return;
    case "watch": {
      const alive = standings.filter((p) => !p.dead);
      const i = alive.findIndex((s) => s.id === view?.focus.id);
      if (alive.length) act("watch", alive[(i + 1) % alive.length].id);
      return;
    }
    case "say":
      act("say", "", +id);
      if (!final) hide();
      return;
    case "act":
      act(id);
      return;
    case "member": {
      const target = lobby?.members.find((p) => p.id === id);
      if (!target) return;
      show(
        "member",
        esc(target.name),
        actions(
          btn("block:" + id, "Block"),
          guestTest ? "" : btn("report:" + id, "Report"),
        ) +
          (lobby?.host === me
            ? actions(
                btn("transfer:" + id, "Make host"),
                btn("remove:" + id, "Remove"),
              )
            : ""),
        "social",
      );
      return;
    }
    case "report":
      show(
        "report",
        "Report player",
        actions(
          btn("reason:" + id + ":0", "Name"),
          btn("reason:" + id + ":1", "Harassment"),
          btn("reason:" + id + ":2", "Unfair play"),
        ),
        "social",
      );
      return;
    case "reason":
    case "block":
    case "transfer":
    case "remove":
      act(
        kind === "reason" ? "report" : kind,
        id,
        Number(action.split(":")[2]) || 0,
      );
      social(lobby?.phase !== "playing");
      return;
    case "invite": {
      const link = location.origin + "/glowtail/index.html?room=" + lobby?.code;
      try {
        await navigator.clipboard.writeText(link);
        toast("Invite link copied");
      } catch {
        prompt("Copy this private link", link);
      }
      return;
    }
  }
}
document.addEventListener("click", (e) => {
  const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")
    ?.dataset.act;
  if (act) {
    window.focus();
    void choose(act);
  }
});
panel.addEventListener("input", (e) => {
  const input = e.target as HTMLInputElement;
  const channel = input.dataset.sound as "music" | "effects" | "ambient";
  if (channel) {
    prefs[channel] = Number(input.value);
    input.nextElementSibling!.textContent = input.value + "%";
    sound.adjust();
  } else if (input.id === "quality") {
    quality = prefs.quality = Number(input.value);
    automatic = quality === 2;
  }
  account.prefs();
});
panel.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!account.local || !account.auth) return;
  const form = new FormData(e.target as HTMLFormElement);
  const credentials = {
    email: String(form.get("email")),
    password: String(form.get("password")),
  };
  const signup =
    (e as SubmitEvent).submitter?.getAttribute("value") === "signup";
  const { data, error } = signup
    ? await account.auth.auth.signUp(credentials)
    : await account.auth.auth.signInWithPassword(credentials);
  if (error) {
    toast(error.message);
    return;
  }
  await account.select(data.session);
  profile();
});
let drag: { x: number; y: number; id: number } | null = null;
function aim(e: PointerEvent) {
  if (!active || !overlay.hidden || watching) return;
  if (e.pointerType !== "mouse" && drag?.id !== e.pointerId) return;
  const x = e.clientX - (drag?.x ?? innerWidth / 2),
    y = e.clientY - (drag?.y ?? innerHeight / 2);
  if (Math.hypot(x, y) < 5) return;
  steering = true;
  direction = Math.atan2(y, x);
  if (drag)
    el("stick").firstElementChild!.setAttribute(
      "style",
      `transform:translate(${Math.cos(direction) * 32}px,${Math.sin(direction) * 32}px)`,
    );
}
stage.onpointerdown = (e) => {
  if (!active || watching) return;
  stage.setPointerCapture(e.pointerId);
  if (e.pointerType === "mouse") {
    aim(e);
    hold(true, "mouse");
  } else {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    el("stick").hidden = false;
    el("stick").style.left = e.clientX + "px";
    el("stick").style.top = e.clientY + "px";
  }
};
stage.onpointermove = aim;
stage.onpointerup = stage.onpointercancel = (e) => {
  if (e.pointerType === "mouse") hold(false, "mouse");
  if (drag?.id === e.pointerId) {
    drag = null;
    el("stick").hidden = true;
  }
};
el("boost").onpointerdown = (e) => {
  el("boost").setPointerCapture(e.pointerId);
  hold(true, "button" + e.pointerId);
};
boostButton.onpointerup = boostButton.onpointercancel = (e) =>
  hold(false, "button" + e.pointerId);
const keys = new Set<string>();
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (menu)
      void choose(
        panel.querySelector<HTMLElement>("header button")?.dataset.act ||
          "close",
      );
    else if (active) pause();
    return;
  }
  if (!active || menu || watching) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) hold(true, "space");
    return;
  }
  if (!/^(Arrow(Left|Up|Right|Down)|Key[WASD])$/.test(e.code)) return;
  e.preventDefault();
  keys.add(e.code);
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const x = down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA"),
    y = down("ArrowDown", "KeyS") - down("ArrowUp", "KeyW");
  if (x || y) {
    direction = Math.atan2(y, x);
    steering = true;
  }
});
window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === "Space") hold(false, "space");
});
window.addEventListener("blur", () => {
  keys.clear();
  hold(false);
  drag = null;
  el("stick").hidden = true;
});
document.addEventListener("visibilitychange", () => {
  sound.adjust();
  if (document.hidden && local && !menu) pause();
});
window.addEventListener("online", () => {
  void account
    .connect()
    .then(() => account.retry())
    .catch(() => {});
  navigator.serviceWorker?.controller?.postMessage("prepare");
});
async function init() {
  await account.init();
  automatic = prefs.quality === 2;
  quality = prefs.quality;
  mute();
  if (!account.storage)
    toast("Device storage unavailable · session only", 5000);
  new Game({
    type: CANVAS,
    parent: "stage",
    scene: ArenaScene,
    banner: false,
    backgroundColor: "#041729",
    audio: { noAudio: true },
    scale: { mode: Scale.RESIZE, width: innerWidth, height: innerHeight },
    fps: { target: 60 },
  });
  if (guestTest) {
    el("offline").textContent = "Guest test · Unranked";
  } else if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      el("offline").textContent =
        e.data === "offline"
          ? "●  Solo ready offline"
          : "Offline download pending";
    });
    void navigator.serviceWorker
      .register("./sw.js", { scope: "./" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        el("offline").textContent = "Preparing offline Solo…";
        setTimeout(() => reg.active?.postMessage("prepare"), 6000);
      })
      .catch(() => {
        el("offline").textContent = "Session only";
      });
  }
  try {
    await account.connect();
  } catch {
    el("offline").textContent = "Offline · Solo available";
  }
  if (active || menu) return;
  try {
    const saved = JSON.parse(sessionStorage.getItem("glow-seat") || "null");
    if (
      saved &&
      (!invite || saved.token.startsWith(invite + ":")) &&
      saved.key === account.current &&
      Date.now() - saved.at < 14500
    ) {
      seq = saved.seq;
      await connect("resume", "endless", "", saved.token);
    }
  } catch {
    /* browser session storage is optional */
  }
  if (invite && !room && !menu) online(true);
}
void init();
