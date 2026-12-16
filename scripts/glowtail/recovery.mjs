import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import fs from "node:fs";
const url = "http://127.0.0.1:3177/glowtail/index.html";
assert.equal(
  (await fetch(new URL("/api/glowtail/config", url)).then((r) => r.json()))
    .supabase,
  "http://127.0.0.1:54811",
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [],
  events = [];
function note(...items) {
  events.push(items);
  console.log(...items);
  fs.writeFileSync(
    ".tools/glowtail/recovery.json",
    JSON.stringify({ events, errors }, null, 2),
  );
}
const click = (p, key) =>
  p
    .locator('[data-act="' + key + '"]:visible')
    .first()
    .click();
async function play(denied = false) {
  const p = await browser.newPage({
    viewport: { width: 768, height: 1024 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  if (denied)
    await p.addInitScript(() =>
      Object.defineProperty(window, "indexedDB", {
        value: undefined,
        configurable: true,
      }),
    );
  // Observe real Web Audio output in parallel, without replacing any tracks.
  await p.addInitScript(() => {
    const original = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        const meter = (window.meter ??= this.context.createAnalyser());
        original.call(this, meter);
      }
      return original.call(this, dest, ...args);
    };
  });
  await p.goto(url);
  await p.locator("#user span").waitFor();
  return p;
}
async function amplitude(p) {
  return p.evaluate(() => {
    const wave = new Float32Array(window.meter.fftSize);
    window.meter.getFloatTimeDomainData(wave);
    return Math.max(...wave.map(Math.abs));
  });
}
try {
  const guest = await play(true);
  await click(guest, "settings");
  await guest.getByText(/Storage unavailable/).waitFor();
  await click(guest, "close");
  await click(guest, "solo");
  await guest.getByText(/0:01/).waitFor();
  await guest.close();
  note("Unavailable IndexedDB surfaced, Solo remains playable");
  const p = await play();
  await click(p, "settings");
  await p.selectOption("#quality", "1");
  await p.locator("[data-sound=music]").focus();
  await p.keyboard.press("End");
  await p.keyboard.press("ArrowLeft");
  await click(p, "close");
  await p.reload();
  await p.locator("#user span").waitFor();
  await click(p, "settings");
  assert.equal(await p.locator("#quality").inputValue(), "1");
  assert.equal(await p.locator("[data-sound=music]").inputValue(), "99");
  await click(p, "close");
  await click(p, "solo");
  await p.getByText(/0:01/).waitFor();
  await p.setViewportSize({ width: 1024, height: 768 });
  await p.waitForFunction(
    () => document.querySelector("#stage canvas")?.width === 1024,
  );
  await p.waitForTimeout(2100);
  const loud = await amplitude(p);
  assert.ok(loud > 0.00001 && loud < 1);
  await click(p, "pause");
  await click(p, "settings");
  await click(p, "mute");
  await p.waitForTimeout(400);
  const quiet = await amplitude(p);
  assert.ok(quiet < 0.000001);
  note(
    "Tablet rotation, saved graphics and volume, measured sample peaks before and after mute",
    loud,
    quiet,
  );
  await p.locator('#panel header button').click();
  await click(p, "quit");
  await p.reload();
  await p.locator("#user span").waitFor();
  await p.locator('[aria-label="Enable audio"]').waitFor();
  await click(p, "mute");
  const email = "recover-" + crypto.randomUUID().slice(0, 9) + "@example.com";
  const password = crypto.randomUUID();
  async function signIn(p, method) {
    await p.waitForTimeout(700);
    await click(p, "profile");
    await p.fill("[name=email]", email);
    await p.fill("[name=password]", password);
    await p.click("button[value=" + method + "]");
    await p.getByText("Import guest progress").waitFor();
  }
  await signIn(p, "signup");
  await click(p, "close");
  await p.getByText(/Solo ready offline/).waitFor({ state: "attached" });
  await p.context().setOffline(true);
  await click(p, "solo");
  await p.keyboard.press("ArrowUp");
  await p.waitForFunction(
    () => document.querySelector("#message").textContent.includes("Respawning"),
    null,
    { timeout: 40000 },
  );
  await click(p, "pause");
  await click(p, "quit");
  await click(p, "profile");
  await p.getByText(/Retry sync/).waitFor();
  const before = await p.locator("#panel p").first().textContent();
  assert.doesNotMatch(before, /^0 XP/);
  await p.context().setOffline(false);
  await p.waitForTimeout(1300);
  const second = await play();
  await signIn(second, "login");
  assert.equal(await second.locator("#panel p").first().textContent(), before);
  note(
    "Signed-in Solo played offline, verified XP recovery from a new device session",
    before,
  );
  await click(second, "logout");
  await second.locator("#user").filter({ hasText: "Guest" }).waitFor();
  assert.match(await second.locator("#panel p").first().textContent(), /^0 XP/);
  note("Guest and registered account separated after logout");
  assert.deepEqual(errors, []);
  note("PASS");
} finally {
  await browser.close();
}
