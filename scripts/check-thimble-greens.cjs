const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:3128";
const dir = "docs/thimble-greens";
const key = "oeeco.thimble-greens.v1";
async function main() {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-background-networking", "--no-first-run"],
  });
  const p = await b.newPage({
    viewport: { width: 1280, height: 900 },
    hasTouch: false,
  });
  const errors = [],
    checks = [],
    fps = [];
  const ok = (v, label) => {
    assert.ok(v, label);
    checks.push(label);
    console.log(label);
  };
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  const click = async (name) =>
    p.getByRole("button", { name, exact: typeof name === "string" }).click();
  const data = () =>
    p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const screen = async (name) =>
    p.waitForSelector('[data-thimble][data-screen="' + name + '"]');
  const ready = () =>
    p.waitForSelector("[data-thimble] canvas[data-mode=ready]");
  const canvas = p.locator("[data-thimble] canvas");
  async function putt(dx, dy, cancel = false) {
    await ready();
    const box = await canvas.boundingBox(),
      r = Math.min(box.width, box.height) / 440;
    const [u, v] = (await canvas.getAttribute("data-ball"))
      .split(",")
      .map(Number);
    const x = box.x + box.width / 2 + (u - 220) * r,
      y = box.y + box.height / 2 + (v - 220) * r;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx * r, y + dy * r);
    if (cancel) await p.mouse.move(x, y);
    await p.mouse.up();
  }
  try {
    await p.goto(base + "/preview/thimble-greens");
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await click("Settings");
    await click("Music on");
    await click("Effects on");
    await click("Home");
    await click("Tee off");
    await ready();
    let d = await data();
    ok(!d.sound && !d.music, "Settings saved");
    await putt(20, 20, true);
    await p.waitForTimeout(250);
    ok((await data()).active.lie.strokes === 0, "Return to ball cancels");
    await putt(-16, 42);
    await p.waitForSelector("canvas[data-mode=rolling]");
    await click("Pause");
    await screen("pause");
    await p.waitForTimeout(1100);
    ok(
      (await data()).active.lie.strokes === 0,
      "Pause holds an in-flight ball",
    );
    await click("Resume");
    await ready();
    d = await data();
    ok(d.active.lie.strokes === 1, "Resume settles the shot once");
    await click("Pause");
    await click("Save & exit");
    await p.evaluate((k) => localStorage.setItem(k, "{broken"), key);
    await p.reload();
    await click("Resume hole 01");
    await ready();
    let recovered = await data();
    ok(
      recovered.active.lie.x === d.active.lie.x &&
        recovered.active.lie.y === d.active.lie.y &&
        recovered.music === false,
      "Backup restores a corrupted primary and the exact lie",
    );
    await click("Pause");
    await click("Restart hole");
    await ready();
    ok((await data()).active.lie.strokes === 0, "Restart current hole");
    for (let i = 0; i < 6; i++) {
      await putt(0, 9);
      await p.waitForTimeout(290);
    }
    await screen("failed");
    await click("Try again");
    await ready();
    ok((await data()).active.lie.strokes === 0, "Stroke limit and retry");
    await click("Pause");
    await click("Choose a hole");
    await click(/Lily Pad Crossing/);
    await ready();
    await putt(28, 65);
    await p.waitForTimeout(950);
    await ready();
    d = (await data()).active.lie;
    ok(
      d.strokes === 2 && d.penalties === 1 && d.y === 347,
      "Splash recovery and one penalty",
    );
    await click("Pause");
    await click("Effects off");
    await click("Music off");
    await click("Choose a hole");
    await click("Gardens");
    await click(/Clockwork Garden/);
    await click(/Grand Mechanism/);
    await ready();
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [320, 640],
      [844, 390],
      [640, 320],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(220);
      const box = await canvas.boundingBox();
      ok(
        box.x >= 0 &&
          box.x + box.width <= width + 1 &&
          box.y >= 0 &&
          box.y + box.height <= height + 1,
        "Canvas fits " + width + "x" + height,
      );
      const result = await p.evaluate(
        () =>
          new Promise((resolve) => {
            const t = [];
            function frame(now) {
              t.push(now);
              if (t.length < 100) return requestAnimationFrame(frame);
              const diffs = t
                .slice(1)
                .map((a, i) => a - t[i])
                .sort((a, b) => a - b);
              resolve({
                meanFps: Math.round((99000 / (t[99] - t[0])) * 10) / 10,
                p95ms: +diffs[94].toFixed(2),
              });
            }
            requestAnimationFrame(frame);
          }),
      );
      fps.push({ width, height, ...result });
      console.log(result);
      if (height === 320)
        await p.screenshot({ path: dir + "/landscape-640.jpg", quality: 91 });
    }
    await canvas.focus();
    await p.keyboard.press("ArrowUp");
    await p.keyboard.press("Enter");
    await p.waitForSelector("canvas[data-mode=rolling]");
    await ready();
    ok((await data()).active.lie.strokes === 1, "Keyboard putt in landscape");
    await p.setViewportSize({ width: 1280, height: 900 });
    const category = await p.request.get(base + "/api/games/catalog");
    const games = await category.json();
    ok(
      games.length === 9 && games.some((g) => g.id === "thimble-greens"),
      "Local catalog has original eight plus Thimble Greens",
    );
    const map = await (await p.request.get(base + "/sitemap.xml")).text();
    ok(
      games.every((g) => map.includes("/works/" + g.id)),
      "Sitemap includes all nine work URLs",
    );
    const response = await p.request.get(base + "/play/thimble-greens", {
      maxRedirects: 0,
    });
    ok(
      response.status() === 307 &&
        response
          .headers()
          .location.endsWith("/works/thimble-greens#play-thimble-greens"),
      "Standard play redirect",
    );
    await p.goto(base + "/");
    const card = p.locator('a[href="/works/thimble-greens"]').first();
    await p
      .getByRole("link", { name: /Last played: Thimble Greens/i })
      .waitFor();
    await p.mouse.move(2, 2);
    await card.hover();
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll("video")).some(
        (v) => v.currentSrc.includes("thimble-greens") && v.currentTime > 0.03,
      ),
    );
    ok(true, "Actual hover preview plays");
    await p.goto(base + "/works/thimble-greens");
    ok(
      (await p.locator('link[rel="canonical"]').getAttribute("href")).endsWith(
        "/works/thimble-greens",
      ),
      "Canonical metadata",
    );
    ok(
      await p
        .locator('script[type="application/ld+json"]')
        .evaluateAll((els) =>
          els.some(
            (el) =>
              el.textContent.includes("VideoGame") &&
              el.textContent.includes("Thimble Greens"),
          ),
        ),
      "VideoGame schema",
    );
    await click("Play Thimble Greens");
    await screen("home");
    await click("Fullscreen");
    await p.waitForTimeout(400);
    ok(
      await p.evaluate(
        () =>
          !!document.fullscreenElement ||
          !!document.querySelector(".arc-expanded"),
      ),
      "Player fullscreen",
    );
    await click("Exit fullscreen");
    await click("Reload game");
    await screen("home");
    ok(
      await p.getByRole("button", { name: "Resume hole 12" }).isVisible(),
      "Player reload retains progress",
    );
    for (const id of ["updraft", "prism-relay", "hopscape", "little-harbor"]) {
      const r = await p.request.get(base + "/works/" + id);
      ok(
        r.ok() && (await r.text()).includes("play-" + id),
        id + " player preserved",
      );
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      dir + "/checks.json",
      JSON.stringify({ checks, fps, errors }, null, 2),
    );
  } catch (e) {
    console.error(errors);
    await p.screenshot({ path: "node_modules/.cache/thimble/smoke-fail.jpg" });
    throw e;
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
