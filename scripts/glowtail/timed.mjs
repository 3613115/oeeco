import { chromium } from "playwright-core";
import { setTimeout as delay } from "node:timers/promises";
import fs from "node:fs";
import assert from "node:assert/strict";
const root = "http://127.0.0.1:3177",
  dir = ".tools/glowtail/shots/";
assert.equal(
  (await fetch(root + "/api/glowtail/config").then((r) => r.json())).supabase,
  "http://127.0.0.1:54811",
);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
  ],
});
const errors = [],
  events = [];
function record(...items) {
  events.push(items);
  console.log(...items);
  fs.writeFileSync(
    ".tools/glowtail/timed.json",
    JSON.stringify({ events, errors }, null, 2),
  );
}
const click = (page, act) =>
  page
    .locator('[data-act="' + act + '"]:visible')
    .first()
    .click();
const has = (page, txt, timeout = 12000) =>
  page
    .getByText(txt, { exact: false })
    .filter({ visible: true })
    .first()
    .waitFor({ timeout });
async function tab(touch, invite = "") {
  const p = await browser.newPage({
    viewport: touch
      ? { width: 390, height: 844 }
      : { width: 1024, height: 660 },
    hasTouch: touch,
    isMobile: touch,
  });
  p.on("pageerror", (err) => errors.push(err.message));
  p.setDefaultTimeout(12000);
  await p.goto(root + "/glowtail/index.html" + invite);
  await has(p, "LV 1");
  return p;
}
async function play(p, mobile) {
  await p.locator("#timer small").waitFor({ timeout: 36000 });
  const start = await p.locator("#timer").textContent();
  if (mobile) {
    const session = await p.context().newCDPSession(p);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 125, y: 480 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 220, y: 480 }],
    });
    await delay(250);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else {
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.down("Space");
    await delay(550);
    await p.keyboard.up("Space");
  }
  record("Joined", start);
  await has(p, "WATCHING", 56000);
  await click(p, "watch");
  await delay(550);
  const tag = start.includes("FRIENDS")
    ? mobile
      ? "private-phone"
      : "private-desktop"
    : "public";
  await p.screenshot({ path: dir + tag + "-watch.png" });
  record(tag, "eliminated, switched spectator view");
  await has(p, "Final place", 312000);
  const panel = await p.locator("#panel").innerText();
  record(tag, panel);
  assert.match(panel, /Unranked/);
  assert.doesNotMatch(panel, /No steering/);
  await p.screenshot({ path: dir + tag + "-result.png" });
}
try {
  const host = await tab(false);
  await click(host, "friends");
  await click(host, "create:timed");
  const code = await host.locator("code").innerText();
  const guest = await tab(true, "?room=" + code);
  await click(guest, "enter");
  await has(host, "2 / 24");
  const single = await tab(false);
  await click(single, "online");
  await click(single, "join:timed");
  await has(single, "Matching");
  await click(host, "act:start");
  await Promise.all([
    play(host, false),
    play(guest, true),
    play(single, false),
  ]);
  await host.locator('#panel [data-act="social"]').click();
  await has(host, "Play again");
  await click(host, "act:start");
  for (const p of [host,guest]) {
    await p.locator("#overlay").waitFor({state: "hidden"});
    await p.locator("#timer small").filter({hasText:"FRIENDS"}).waitFor();
  }
  await click(host, "social");
  await click(host, "act:close");
  await guest.locator("#home").waitFor();
  await click(single, "join:timed");
  await has(single, "Matching");
  await click(single, "quit");
  await single.locator("#home").waitFor();
  assert.deepEqual(errors, []);
  record("Timed Friends host rematch, public requeue and exit PASS");
} finally {
  await browser.close();
}
