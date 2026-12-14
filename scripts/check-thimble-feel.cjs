// Chrome mouse and emulated touch against the loopback player, with real audio nodes.
const { chromium } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3128";
const key = "oeeco.thimble-greens.v1";

async function test(browser, width, height) {
  const mobile = width < 500;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  });
  const page = await context.newPage();
  const cd = await page.context().newCDPSession(page),
    errors = [];
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    window.probe = {
      samples: [],
      times: { aim: [], rolling: [] },
      frames: 0,
      hidden: 0,
    };
    window.inputs = [];
    for (const name of [
      "pointerdown",
      "pointerup",
      "pointercancel",
      "click",
      "touchcancel",
    ])
      document.addEventListener(
        name,
        (e) =>
          window.inputs.push([name, e.target.nodeName, e.clientX, e.clientY]),
        true,
      );
    window.probe.lifecycle = [];
    for (const e of [
      "visibilitychange",
      "freeze",
      "resume",
      "pagehide",
      "blur",
    ])
      window.addEventListener(e, () =>
        window.probe.lifecycle.push([e, document.visibilityState]),
      );
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) window.probe.hidden++;
    });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.audioProbe = this.context;
      if (this.buffer?.duration > 2)
        window.probe.samples.push({
          index: Math.round(args[1] * 5),
          rate: this.playbackRate.value,
        });
      return start.apply(this, args);
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args) {
      if (this.canvas.dataset.mode) {
        const probe = window.probe;
        probe.frames++;
        const mode = this.canvas.dataset.mode;
        const state =
          mode === "rolling"
            ? "rolling"
            : document.querySelector("[data-thimble] meter")?.value
              ? "aim"
              : "idle";
        const now = performance.now();
        if (
          state !== "idle" &&
          state === probe.lastState &&
          this.canvas === window.lastBoard
        )
          probe.times[state].push(now - probe.at);
        probe.at = now;
        probe.lastState = state;
        window.lastBoard = this.canvas;
      }
      return draw.apply(this, args);
    };
  });
  const board = page.locator("[data-thimble] canvas");
  const click = async (name) => {
    const button = page.getByRole("button", {
      name,
      exact: typeof name === "string",
    });
    return mobile ? button.tap() : button.click();
  };
  const ready = () =>
    page.waitForSelector("[data-thimble] canvas[data-mode=ready]");
  const send = async (type, x, y) => {
    if (mobile)
      return cd.send("Input.dispatchTouchEvent", {
        type: "touch" + type,
        touchPoints:
          type === "Start" || type === "Move" ? [{ x, y, id: 1 }] : [],
      });
    if (type === "Start") {
      await page.mouse.move(x, y);
      return page.mouse.down();
    }
    if (type === "Move") return page.mouse.move(x, y);
    return page.mouse.up();
  };
  const down = async () => {
    await ready();
    const rect = await board.boundingBox();
    const [u, v] = (await board.getAttribute("data-ball"))
      .split(",")
      .map(Number);
    const k = Math.min(rect.width, rect.height) / 440;
    const x = rect.x + rect.width / 2 + (u - 220) * k,
      y = rect.y + rect.height / 2 + (v - 220) * k;
    await send("Start", x, y);
    return { x, y, k };
  };
  const lie = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)).active?.lie,
      key,
    );
  const samples = () => page.evaluate(() => window.probe.samples);
  try {
    await page.goto(base + "/preview/thimble-greens");
    await page.addStyleTag({
      content: "nextjs-portal{display:none!important}",
    });
    await click("Tee off");
    await ready();
    await page.waitForFunction(() => window.audioProbe?.state === "running");
    const version = await page
      .locator("[data-thimble]")
      .getAttribute("data-rapier");
    const { x, y, k } = await down();
    await send("Move", x - 26 * k, y + 60 * k);
    await page.waitForFunction(
      () => document.querySelector("meter")?.value > 50,
    );
    if (mobile) await send("Cancel");
    else {
      await send("Move", x, y);
      await send("End");
    }
    await page.waitForSelector("meter", { state: "hidden" });
    assert.equal((await lie()).strokes, 0);
    assert.equal((await samples()).length, 0);
    for (let group = 0; group < 4; group++) {
      console.log(width, group);
      if (group) {
        await page.waitForTimeout(500);
        await click("Pause");
        await page.waitForSelector("[data-screen=pause]");
        await click("Restart hole");
      }
      const { x, y, k } = await down();
      const d = [19, 38, 61, 84][group];
      await send("Move", x, y + d * k);
      await page.waitForFunction(
        () => document.querySelector("meter")?.value > 0,
      );
      const expected = JSON.parse(await board.getAttribute("data-prediction"));
      await send("End");
      await page.waitForSelector("canvas[data-mode=rolling]");
      await send("Start", x, y);
      await page.waitForTimeout(45);
      await send("Move", x - 40 * k, y + 13 * k);
      await page.waitForTimeout(55);
      await send("End");
      if (group === 2) {
        await cd.send("Emulation.setFocusEmulationEnabled", { enabled: false });
        const other = await context.newPage();
        await other.bringToFront();
        await page.waitForTimeout(350);
        await page.bringToFront();
        await other.close();
        await cd.send("Emulation.setFocusEmulationEnabled", { enabled: true });
        console.log(
          await page.evaluate(() => [
            window.probe.lifecycle,
            document.visibilityState,
            document.querySelector("[data-thimble]").dataset.screen,
            window.audioProbe.state,
          ]),
        );
        await page.waitForSelector("[data-screen=pause]");
        await page.waitForFunction(
          () => window.audioProbe.state === "suspended",
        );
        const frames = await page.evaluate(() => window.probe.frames);
        await page.waitForTimeout(400);
        assert.equal(await page.evaluate(() => window.probe.frames), frames);
        assert.equal((await lie()).strokes, 0);
        await page.evaluate(() => {
          window.probe.lastState = "idle";
        });
        await click("Resume");
        await page.waitForFunction(() => window.audioProbe.state === "running");
      }
      await ready();
      const s = await lie();
      assert.equal(s.strokes, 1);
      assert.deepEqual([s.x, s.y, s.mode, s.penalties], expected);
      if (!group) assert.ok(s.y < 350);
      const records = await samples();
      assert.equal(records.length, group + 1);
      assert.equal(Math.floor(records[group].index / 2), group);
    }
    await click("Pause");
    await click("Choose a hole");
    await click("Gardens");
    await click(/Clockwork Garden/);
    await click(/Grand Mechanism/);
    const pointer = await down();
    const frozen = await board.getAttribute("data-time");
    for (let j = 0; j < 65; j++) {
      await send(
        "Move",
        pointer.x + Math.sin(j * 0.12) * 28 * pointer.k,
        pointer.y + (66 + 10 * Math.cos(j * 0.28)) * pointer.k,
      );
    }
    assert.equal(await board.getAttribute("data-time"), frozen);
    await send("End");
    await page.waitForSelector("canvas[data-mode=rolling]");
    await ready();
    const probe = await page.evaluate(() => window.probe);
    assert.ok(probe.lifecycle.some(([e]) => e === "blur") || probe.hidden > 0);
    function summarize(probe) {
      const timing = {};
      for (const [state, times] of Object.entries(probe.times)) {
        // Only contiguous intervals within the same shot/aim count. Menus and
        // pauses otherwise add their full duration to the next frame.
        const intervals = times.sort((a, b) => a - b);
        assert.ok(intervals.length >= 25, state);
        timing[state] = {
          frames: intervals.length,
          meanFps: +(
            (1000 * intervals.length) /
            intervals.reduce((n, v) => n + v, 0)
          ).toFixed(1),
          p95ms: +intervals[Math.floor(0.95 * intervals.length)].toFixed(2),
        };
      }
      return timing;
    }
    const timing = summarize(probe);
    // Load the Adventure section of an actual campaign as a pre-expansion
    // save in this disposable browser context. No Expert results are seeded.
    const record = require(
      "../docs/thimble-greens/campaign-" + width + ".json",
    );
    const legacy = {
      version: 1,
      best: record.best.slice(0, 18),
      earned: record.earned.slice(0, 8),
      next: 0,
      music: false,
      sound: true,
    };
    await page.evaluate(
      ([key, v]) => {
        localStorage.setItem(key, JSON.stringify(v));
        localStorage.removeItem(key + ".backup");
      },
      [key, legacy],
    );
    const read = () =>
      page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    await page.reload();
    await page.getByRole("button", { name: "Play hole 19" }).waitFor();
    await click("Choose a course");
    await click("Adventure Course");
    await click("Expert Course");
    await click(/Moonlit Master/);
    await click(/Last Light/);
    await ready();
    const migrated = await read();
    assert.deepEqual(migrated.best.slice(0, 18), legacy.best);
    assert.deepEqual(migrated.earned.slice(0, 8), legacy.earned);
    assert.deepEqual(migrated.best.slice(18), Array(18).fill(0));
    assert.deepEqual(migrated.earned.slice(8), Array(4).fill(false));
    assert.ok(migrated.expertUnlocked && !migrated.music && migrated.sound);
    assert.equal(await board.getAttribute("data-assist"), "off");
    const at = await down();
    const time = await board.getAttribute("data-time");
    for (let j = 0; j < 70; j++) {
      await send(
        "Move",
        at.x - (50 + 8 * Math.cos(j * 0.18)) * at.k,
        at.y + Math.sin(j * 0.14) * at.k,
      );
    }
    await send("Move", at.x - 58 * at.k, at.y);
    assert.equal(await board.getAttribute("data-prediction"), null);
    assert.equal(await board.getAttribute("data-time"), time);
    await send("End");
    await page.waitForSelector("canvas[data-mode=rolling]");
    await ready();
    const expertTiming = summarize(await page.evaluate(() => window.probe));
    const checkpoint = await read();
    assert.equal(checkpoint.active.i, 35);
    assert.equal(checkpoint.active.lie.strokes, 1);
    await click("Pause");
    await click("Save & exit");
    await page.evaluate((k) => localStorage.setItem(k, "{"), key);
    await page.reload();
    await click("Resume hole 36");
    await ready();
    const restored = await read();
    assert.deepEqual(restored.best, checkpoint.best);
    for (const field of ["x", "y", "strokes", "penalties", "time"])
      assert.equal(restored.active.lie[field], checkpoint.active.lie[field]);
    await board.focus();
    await page.keyboard.press("ArrowUp");
    await page.getByRole("meter").waitFor();
    assert.equal(await board.getAttribute("data-prediction"), null);
    await click("Pause");
    await click("Restart hole");
    await ready();
    assert.equal((await lie()).strokes, 0);
    assert.deepEqual((await read()).best, checkpoint.best);
    assert.deepEqual(errors, []);
    const result = {
      width,
      height,
      touch: mobile,
      version,
      samples: probe.samples,
      hiddenEvents: probe.hidden,
      lifecycle: probe.lifecycle,
      cancel: true,
      ignoredSecondInput: true,
      pausedFrames: 0,
      resumePrediction: true,
      timing,
      expertTiming,
      legacyMigration: true,
      expertBackupRestore: true,
      expertRestart: true,
      expertKeyboardUnguided: true,
      errors,
    };
    console.log(width, timing);
    return result;
  } catch (e) {
    console.log(
      await page.evaluate(() => [
        window.probe.lifecycle,
        document.visibilityState,
        document.querySelector("[data-thimble]")?.dataset.screen,
        window.audioProbe?.state,
        document.body.innerText.slice(0, 180),
        window.inputs.slice(-16),
      ]),
    );
    await page.screenshot({
      path: "node_modules/.cache/thimble/failedfeel.jpg",
    });
    throw e;
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    ignoreDefaultArgs: [
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
    ],
    args: ["--disable-background-networking", "--no-first-run"],
  });
  const results = [];
  try {
    for (const [width, height] of [
      [390, 844],
      [320, 640],
      [1280, 900],
    ])
      results.push(await test(browser, width, height));
    fs.writeFileSync(
      "docs/thimble-greens/feel.json",
      JSON.stringify({ chrome: browser.version(), results }, null, 2) + "\n",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
