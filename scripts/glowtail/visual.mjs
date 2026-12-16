import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3177";
const dir = ".tools/glowtail/shots";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-background-networking", "--no-first-run"],
});
const samples = [];
try {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [320, 510],
    [844, 390],
    [568, 320],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1100,
      isMobile: width < 1100,
    });
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning")
        console.log(m.text().slice(0, 220));
    });
    page.on("pageerror", (e) => console.log("error", e.stack?.slice(0, 700)));
    await page.goto(base + "/glowtail/index.html");
    await page.waitForTimeout(800);
    const clipped = await page.locator("#home button").evaluateAll((all) =>
      all
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.left < 0 ||
            r.top < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight
          );
        })
        .map((el) => el.dataset.act),
    );
    assert.deepEqual(clipped, []);
    await page.screenshot({ path: dir + "/home-" + width + ".png" });
    await page.click('[data-act="solo"]', { timeout: 3500 });
    await page.waitForTimeout(2850);
    samples.push({
      width,
      height,
      fps: Number(await page.locator("#hud").getAttribute("data-fps")),
    });
    fs.writeFileSync(
      ".tools/glowtail/screens.json",
      JSON.stringify(samples, null, 2),
    );
    console.log(
      width,
      await page.locator("#hud").innerText(),
      await page.locator("#stage canvas").count(),
    );
    await page.screenshot({ path: dir + "/play-" + width + ".png" });
    await page.close();
  }
} finally {
  await browser.close();
}
