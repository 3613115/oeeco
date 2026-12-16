import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const base = "http://127.0.0.1:3177",
  game = base + "/glowtail/index.html",
  dir = ".tools/glowtail/shots/";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--disable-background-networking",
    "--no-first-run",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const logs = [],
  errors = [],
  adRequests = [];
fs.mkdirSync(dir, { recursive: true });
const note = (...args) => {
  logs.push(args);
  console.log(...args);
  fs.writeFileSync(
    ".tools/glowtail/browser.json",
    JSON.stringify({ logs, errors, adRequests }, null, 2),
  );
};
const click = (page, k) =>
  page
    .locator('[data-act="' + k + '"]:visible')
    .first()
    .click();
const snap = (p, k) => p.screenshot({ path: dir + k + ".png" });
const choose = async (p, k) => {
  await p.locator(k).first().waitFor({ state: "visible" });
};
const has = (p, text) =>
  p
    .getByText(text, { exact: false })
    .filter({ visible: true })
    .first()
    .waitFor({ state: "visible" });
async function tab(width, height, touch = false, path = game) {
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 200));
  });
  p.on("request", (r) => {
    if (/googlesyndication|doubleclick/.test(r.url())) adRequests.push(r.url());
  });
  await p.goto(path);
  return p;
}
let a, b;
try {
  const cfg = await fetch(base + "/api/glowtail/config").then((r) => r.json());
  assert.equal(cfg.supabase, "http://127.0.0.1:54811");
  a = await tab(1280, 720);
  await has(a, "LV 1");
  await has(a, "Solo ready offline");
  const sizes = await a.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((r) => [r.name.split("/").pop(), r.transferSize]),
  );
  note("Offline cache ready", sizes);
  await a.context().setOffline(true);
  await a.reload();
  await click(a, "solo");
  await has(a, "0:02");
  await a.mouse.move(900, 240);
  await a.keyboard.down("Space");
  await a.waitForSelector("#boost.active");
  await delay(500);
  await a.keyboard.up("Space");
  await snap(a, "offline");
  await a.keyboard.press("Escape");
  await has(a, "Paused");
  await delay(250); // Let the throttled HUD paint the last simulated tick.
  const t = await a.locator("#timer").textContent();
  await delay(1150);
  assert.equal(await a.locator("#timer").textContent(), t);
  await click(a, "resume");
  await a.keyboard.press("ArrowUp");
  await a.waitForFunction(
    () => document.querySelector("#message").textContent.includes("Respawning"),
    null,
    { timeout: 40000 },
  );
  await snap(a, "solo-death");
  await delay(2500);
  note(
    "Offline reload, real Solo, keyboard boost, pause, death, safe respawn",
    await a.locator("#timer").textContent(),
    await a.locator("#hud").getAttribute("data-fps"),
  );
  await click(a, "pause");
  await click(a, "quit");
  await a.context().setOffline(false);
  await a.reload();
  await choose(a, "#user span");
  await delay(500);
  await click(a, "awards");
  assert.equal(await a.locator("#panel .stat").count(), 24);
  await click(a, "close");
  await click(a, "skins");
  assert.equal(await a.locator(".skin").count(), 8);
  await click(a, "close");
  await click(a, "profile");
  await a.fill(
    'input[name="email"]',
    "glow-" + crypto.randomUUID().slice(0, 8) + "@example.com",
  );
  await a.fill('input[name="password"]', crypto.randomUUID());
  await a.click('button[value="signup"]');
  await has(a, "Import guest progress");
  await click(a, "import");
  await has(a, "milestones merged");
  await click(a, "close");
  await a.reload();
  await delay(900);
  await click(a, "profile");
  await has(a, "Import guest");
  const profile = await a.locator("#panel").innerText();
  assert.doesNotMatch(profile, /Peak mass\s+0\b/);
  note(
    "Real Auth signup, migration, reload, 24 achievements and 8 skins",
    profile,
  );
  await click(a, "close");
  await click(a, "scores");
  await a.waitForFunction(
    () => !document.querySelector("#board").innerText.includes("Loading"),
  );
  assert.doesNotMatch(await a.locator("#board").innerText(), /unavailable/i);
  await click(a, "close");
  await click(a, "settings");
  for (const q of [0, 1, 2])
    await a.locator("#quality").selectOption(String(q));
  await click(a, "close");
  await click(a, "online");
  await click(a, "join:endless");
  await has(a, "UNRANKED");
  await has(a, "0:01");
  await click(a, "pause");
  await has(a, "Live menu");
  const start = await a.locator("#timer").textContent();
  await delay(1300);
  assert.notEqual(await a.locator("#timer").textContent(), start);
  await click(a, "quit");
  note(
    "Live leaderboard, graphics settings and public Endless during live menu",
  );
  await click(a, "friends");
  await click(a, "create:endless");
  await choose(a, "code");
  const code = await a.locator("code").textContent();
  assert.match(code, /^[A-Z2-9]{6}$/);
  b = await tab(390, 844, true, game + "?room=" + code);
  await click(b, "enter");
  await has(a, "2 / 24");
  await b.reload();
  await has(b, "2 / 24");
  await snap(a, "friends");
  await click(a, "act:start");
  await has(a, "FRIENDS");
  await has(b, "FRIENDS");
  const cdp = await b.context().newCDPSession(b);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 98, y: 470, id: 1 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: 152, y: 420, id: 1 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: 152, y: 420, id: 1 },
      { x: 340, y: 785, id: 2 },
    ],
  });
  await b.waitForSelector("#boost.active");
  await delay(550);
  await snap(b, "touch");
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await click(b, "social");
  await click(b, "say:2");
  await has(a, "Well played!");
  note(
    "Two independent browser contexts in Friends Room, invite lobby recovery, multitouch, reaction",
    await a.locator("#timer").textContent(),
    await b.locator("#timer").textContent(),
    await b.locator("#hud").getAttribute("data-fps"),
  );
  const old = await a.evaluate(
    () => JSON.parse(sessionStorage.getItem("glow-seat")).token,
  );
  await a.reload();
  await has(a, "FRIENDS");
  await delay(1300);
  const fresh = await a.evaluate(
    () => JSON.parse(sessionStorage.getItem("glow-seat")).token,
  );
  assert.notEqual(old, fresh);
  assert.equal(old.split(":")[0], fresh.split(":")[0]);
  note("Original room restored after reload, rotated reconnect token");
  await click(a, "social");
  await a.locator('button[data-act^="member:"]').first().click();
  await a.locator('button[data-act^="transfer:"]').click();
  await delay(900);
  await click(b, "social");
  await has(b, "Close room");
  await click(b, "act:close");
  await choose(a, "#home");
  note("Host transfer and closure");
  await b.close();
  await a.close();
  a = await tab(1280, 850, false, base + "/works/glowtail");
  await a.getByRole("button", { name: "Play GLOWTAIL" }).click();
  const frame = a.frameLocator('iframe[title="GLOWTAIL"]');
  await click(frame, "solo");
  await has(frame, "0:01");
  assert.equal(
    await a.evaluate(() => localStorage.getItem("oeeco.last-game.v1")),
    "glowtail",
  );
  await snap(a, "platform");
  assert.equal(adRequests.length, 0);
  note("OEECO shared player, history, no ad requests");
  assert.deepEqual(errors, []);
  note("PASS");
} catch (e) {
  for (const p of [a, b])
    if (p && !p.isClosed())
      await snap(p, p === a ? "error-a" : "error-b").catch(() => {});
  note("FAIL", String(e));
  throw e;
} finally {
  await browser.close();
}
