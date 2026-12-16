import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3177";
assert.equal(
  (await fetch(base + "/api/glowtail/config").then((r) => r.json())).supabase,
  "http://127.0.0.1:54811",
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 820 },
});
const page = await context.newPage(),
  report = [];
const log = (...items) => {
  console.log(...items);
  report.push(items);
  fs.writeFileSync(
    ".tools/glowtail/regression.json",
    JSON.stringify(report, null, 2),
  );
};
page.setDefaultTimeout(10000);
await context.route("**/*", (route) => {
  const u = new URL(route.request().url());
  if (
    u.hostname === "127.0.0.1" ||
    (u.hostname === "3613115.github.io" && route.request().method() === "GET")
  )
    return route.continue();
  return route.abort();
});
try {
  const entries = await fetch(base + "/api/games/catalog").then((r) =>
    r.json(),
  );
  assert.equal(entries.length, 10);
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.locator('a[href="/works/glowtail"]').first().hover();
  await page.waitForFunction(() =>
    [...document.querySelectorAll("video")].some(
      (v) => v.currentSrc.includes("glowtail") && v.currentTime > 0.03,
    ),
  );
  log("Catalog and real video preview", entries.length);
  for (const item of entries.filter((x) => x.id !== "glowtail")) {
    const r = await page.goto(base + "/works/" + item.id, {
      waitUntil: "domcontentloaded",
    });
    assert.equal(r.status(), 200);
    await page.waitForLoadState("load");
    await page.waitForTimeout(500);
    await page.locator(".arc-launch").click();
    const player = page.locator(".arc-player-content");
    await player
      .locator(".arc-launch")
      .waitFor({ state: "hidden", timeout: 1800 })
      .catch(() => page.locator(".arc-launch").click());
    await player.locator(".arc-launch").waitFor({ state: "hidden" });
    await player
      .locator("canvas,iframe,button")
      .first()
      .waitFor({ state: "attached" });
    await page.waitForTimeout(850);
    const frame = player.locator("iframe").first();
    if (await frame.count()) {
      const f = await frame.elementHandle().then((h) => h.contentFrame());
      await f.waitForLoadState("domcontentloaded", { timeout: 45000 });
      await f.locator("body").waitFor({ state: "visible", timeout: 15000 });
      const text = (await f.locator("body").innerText()).slice(0, 120);
      log(
        item.title,
        "external",
        f.url().split("/").slice(0, 4).join("/"),
        "canvas",
        await f.locator("canvas").count(),
        (await f.title()).slice(0, 50),
        text,
      );
      assert.match(f.url(), /^https:\/\/3613115.github.io\//);
      assert.ok(text.trim() || (await f.locator("canvas").count()));
    } else {
      const info = await player.evaluate((node) => [
        node.querySelectorAll("canvas").length,
        node.innerText.slice(0, 90),
      ]);
      log(item.title, "native", ...info);
      assert.ok(info[0] || info[1]);
      assert.doesNotMatch(info[1], /could not load|download failed/i);
    }
  }
  await page.goto(base + "/account");
  await page.waitForTimeout(1400);
  log("Guest account", (await page.locator("main").innerText()).slice(0, 200));
  await page.goto(base + "/glowtail/index.html");
  await page.waitForTimeout(700);
  await page.click("#user");
  await page.fill(
    'input[name="email"]',
    "isolation-" + crypto.randomUUID().slice(0, 10) + "@example.com",
  );
  await page.fill('input[name="password"]', crypto.randomUUID());
  await page.click("button[value=signup]");
  await page.getByText("Import guest progress").waitFor();
  await page.goto(base + "/account");
  await page.getByLabel("Display name").waitFor();
  await page.waitForFunction(
    () => document.querySelector("main form input").value.length >= 2,
  );
  const name = "Lotus " + crypto.randomUUID().slice(0, 3);
  await page.getByLabel("Display name").fill(name);
  await page
    .locator("main form button")
    .filter({ hasText: /save/i })
    .first()
    .click();
  await page.getByText("Profile saved.").waitFor();
  assert.equal(await page.getByLabel("Display name").inputValue(), name);
  await page.waitForTimeout(1200);
  log(
    "Player account",
    (await page.locator("main").innerText())
      .replace(/\S+@\S+/g, "[local]")
      .slice(0, 200),
  );
  await page.goto(base + "/glowtail/index.html");
  await page.locator("#user").filter({ hasText: name }).waitFor();
  await page.click("#user");
  await page.click('[data-act="logout"]');
  await page.locator("#user").filter({ hasText: "Guest" }).waitFor();
  log("Shared identity, real display name update, logout PASS");
} finally {
  await browser.close();
}
