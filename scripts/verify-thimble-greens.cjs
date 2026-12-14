// Run against the local development server only. Compile the course tests first.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { courses } = require("../node_modules/.cache/thimble/courses");
const { pullRoom } = require("../node_modules/.cache/thimble/input");
const {
  fresh,
  initPhysics,
  PULL,
} = require("../node_modules/.cache/thimble/physics");
const {
  expertRounds,
  alternateRounds,
  pull,
} = require("../node_modules/.cache/thimble/expert-rounds");
const { medal } = require("../node_modules/.cache/thimble/progress");
const { aim, routes } = require("../node_modules/.cache/thimble/routes");
const base = "http://127.0.0.1:3128";
const path = "docs/thimble-greens";
const width = Number(process.argv[2] || 1280),
  height = { 1280: 900, 390: 844, 320: 640 }[width],
  touch = width < 500;
assert.ok(height);
fs.mkdirSync(path, { recursive: true });
const errors = [],
  results = [],
  starts = [];
const key = "oeeco.thimble-greens.v1";
async function run() {
  const version = await initPhysics();
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-background-networking", "--no-first-run"],
  });
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1,
  });
  const client = await page.context().newCDPSession(page);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().endsWith("/thimble-greens/start")) starts.push(r.status());
    if (r.status() >= 400)
      errors.push(r.status() + " " + r.url().split("?")[0]);
  });
  await page.route("**/*", (r) =>
    r.request().url().startsWith(base) ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    window.sounds = { oscillators: 0, noise: 0, peak: 0, shots: [], cups: 0 };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 2) {
        if (args[1] === 1.6) window.sounds.cups++;
        else window.sounds.shots.push(Math.round(args[1] * 5));
      }
      return start.apply(this, args);
    };
    const proto = AudioContext.prototype;
    for (const [fn, n] of [
      ["createOscillator", "oscillators"],
      ["createBufferSource", "noise"],
    ]) {
      const make = proto[fn];
      proto[fn] = function (...args) {
        if (!window.meter) {
          const a = this.createAnalyser();
          window.meter = a;
          const gain = proto.createGain;
          proto.createGain = function () {
            const g = gain.call(this);
            g.connect(a);
            return g;
          };
          const buf = new Float32Array(512);
          setInterval(() => {
            a.getFloatTimeDomainData(buf);
            window.sounds.peak = Math.max(window.sounds.peak, ...buf);
          }, 50);
        }
        window.sounds[n]++;
        return make.apply(this, args);
      };
    }
  });
  const game = page.locator("[data-thimble]"),
    board = game.locator("canvas");
  const click = async (name) => {
    const button = game.getByRole("button", {
      name,
      exact: typeof name === "string",
    });
    if (touch) await button.tap({ timeout: 6000 });
    else await button.click({ timeout: 6000 });
  };
  const screen = (name) =>
    page
      .locator('[data-thimble][data-screen="' + name + '"]')
      .waitFor({ state: "visible", timeout: 8000 });
  const save = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
  const shot = (name) =>
    game.screenshot({
      path: path + "/" + name + "-" + width + ".jpg",
      quality: 92,
    });
  const drag = async (type, x, y) => {
    if (touch)
      return client.send("Input.dispatchTouchEvent", {
        type: "touch" + type,
        touchPoints: type === "End" ? [] : [{ x, y, id: 1 }],
      });
    if (type === "Start") {
      await page.mouse.move(x, y);
      await page.mouse.down();
    } else if (type === "Move") await page.mouse.move(x, y);
    else await page.mouse.up();
  };
  try {
    await page.goto(base + "/works/thimble-greens", {
      waitUntil: "domcontentloaded",
    });
    await page.addStyleTag({
      content: "nextjs-portal{display:none!important}",
    });
    await page.getByRole("button", { name: "Play Thimble Greens" }).click();
    await screen("home");
    assert.equal(await game.getAttribute("data-rapier"), version);
    await shot("home");
    assert.equal(starts.length, 0);
    await click("Choose a course");
    assert.ok(
      await game.getByRole("button", { name: /Expert Course/ }).isDisabled(),
    );
    await shot("locked");
    await click("Home");
    await click("Tee off");
    for (let i = 0; i < 36; i++) {
      const hole = courses[i];
      await screen("play");
      await game.getByText(hole.name, { exact: true }).waitFor();
      await page.waitForFunction(
        () =>
          document.querySelector("[data-thimble] canvas")?.dataset.mode ===
          "ready",
      );
      if ([0, 11, 17, 18, 25, 27, 32, 35].includes(i))
        await shot("hole-" + (i + 1));
      const record = {
        hole: i + 1,
        drags: [],
        par: hole.par,
        assist: await board.getAttribute("data-assist"),
      };
      assert.equal(record.assist, i >= 18 ? "off" : "trajectory");
      for (const target of i >= 18
        ? i === 30 || i === 33
          ? alternateRounds[i + 1]
          : expertRounds[i - 18]
        : [...routes[i], hole.cup, hole.cup, hole.cup, hole.cup]) {
        const box = await board.boundingBox(),
          k = Math.min(box.width, box.height) / 440;
        assert.ok(
          box.x >= -2 &&
            box.x + box.width <= width + 2 &&
            box.y >= -2 &&
            box.y + box.height <= height + 2,
          JSON.stringify(box),
        );
        if (i >= 18) {
          await page.waitForFunction(
            (t) =>
              Number(
                document.querySelector("[data-thimble] canvas").dataset.time,
              ) >=
              t - 0.004,
            target[2],
            { timeout: 6500 },
          );
        }
        const [u, v] = (await board.getAttribute("data-ball"))
          .split(",")
          .map(Number);
        const x = box.x + box.width / 2 + (u - 220) * k,
          y = box.y + box.height / 2 + (v - 220) * k;
        await drag("Start", x, y);
        await game.getByRole("meter").waitFor({ timeout: 2000 });
        const s = {
          ...fresh(hole),
          x: u,
          y: v,
          time: Number(await board.getAttribute("data-time")),
          open: (await board.getAttribute("data-open")) === "true",
        };
        // Expert replays are fixed pulls from a scorecard. Never query a
        // prediction or search from the browser's current position.
        const [dx, dy] = i >= 18 ? pull(target) : aim(i, s, target);
        const [ballX, ballY] = (await board.getAttribute("data-ball"))
          .split(",")
          .map(Number);
        assert.ok(Math.hypot(dx, dy) >= 4);
        const scale =
          pullRoom(
            { left: box.x, top: box.y, width: box.width, height: box.height },
            [width, height],
            [ballX, ballY],
            dx,
            dy,
          ) / PULL;
        const px = x + (ballX - u + dx * scale) * k,
          py = y + (ballY - v + dy * scale) * k;
        assert.ok(
          px >= 0 && py >= 0 && px < width && py < height,
          "pointer inside viewport",
        );
        await drag("Move", px, py);
        await page.waitForFunction(
          () => document.querySelector("[data-thimble] meter")?.value > 0,
        );
        const prediction = JSON.parse(
          await board.getAttribute("data-prediction"),
        );
        if (i >= 18) assert.equal(prediction, null);
        if (i === 0 && !record.drags.length) await shot("aim");
        if (i === 18 && !record.drags.length) await shot("expert-aim");
        await drag("End");
        record.drags.push([s.time, dx, dy].map((n) => +n.toFixed(4)));
        await page.waitForFunction(
          (n) => {
            const g = document.querySelector("[data-thimble]");
            const r = JSON.parse(
              localStorage.getItem("oeeco.thimble-greens.v1"),
            );
            return (
              g.dataset.screen !== "play" ||
              (r.active?.lie.strokes >= n &&
                g.querySelector("canvas")?.dataset.mode === "ready")
            );
          },
          record.drags.length,
          { timeout: 11500 },
        );
        const state = await game.getAttribute("data-screen");
        if (i >= 18) {
          record.unguided = (record.unguided || 0) + 1;
        } else if (state === "play") {
          const lie = (await save()).active.lie;
          assert.deepEqual([lie.x, lie.y, lie.mode, lie.penalties], prediction);
        } else if (state === "won") assert.equal(prediction[2], "sunk");
        if (i < 18) record.matched = (record.matched || 0) + 1;
        if (state === "play" && i >= 18)
          console.log(
            i + 1,
            record.drags.length,
            +s.time.toFixed(4),
            await board.getAttribute("data-ball"),
          );
        if (state === "won") break;
        assert.equal(state, "play");
      }
      assert.equal(
        await game.getAttribute("data-screen"),
        "won",
        JSON.stringify(record),
      );
      await screen("won");
      const progress = await save();
      assert.equal(progress.expertUnlocked, i >= 17);
      record.score = progress.best[i];
      assert.ok(record.score > 0 && record.score <= hole.par + 4);
      results.push(record);
      console.log(width, hole.name, record.score);
      if (i % 6 === 5) {
        await click("Garden results");
        await screen("world");
        await shot("medal-" + (i + 1));
        if (i === 17) {
          assert.ok(progress.earned.slice(0, 8).every(Boolean));
          assert.ok(progress.earned.slice(8).every((v) => !v));
          await click("Play Expert Course");
        } else if (i === 35) {
          await click("Final results");
          await screen("victory");
          const awardsButton = await game
            .getByRole("button", { name: "View awards" })
            .boundingBox();
          assert.ok(
            awardsButton &&
              awardsButton.y >= 0 &&
              awardsButton.y + awardsButton.height <= height,
          );
          await shot("victory");
        } else await click("Next garden");
      } else await click("Next hole");
    }
    const all = await save();
    assert.ok(all.best.every(Boolean));
    assert.ok(all.earned.every(Boolean));
    const medals = Array.from({ length: 6 }, (_, w) => medal(all, w));
    assert.ok(medals.every((m) => m === "Gold"));
    const sound = await page.evaluate(() => window.sounds);
    assert.ok(
      sound.oscillators > 18 && sound.noise >= 1 && sound.peak > 0,
      JSON.stringify(sound),
    );
    assert.equal(sound.cups, 36);
    assert.equal(
      sound.shots.length,
      results.reduce((n, h) => n + h.drags.length, 0),
    );
    assert.deepEqual(starts, [204]);
    assert.deepEqual(errors, []);
    await page.reload();
    await page.getByRole("button", { name: "Play Thimble Greens" }).click();
    await screen("home");
    await click("Choose a course");
    await click("Expert Course");
    await shot("master");
    await click("Home");
    await click("Awards");
    await shot("awards");
    await game
      .getByText("Grand Champion", { exact: true })
      .scrollIntoViewIfNeeded();
    await shot("expert-awards");
    assert.deepEqual(await save(), all);
    fs.writeFileSync(
      path + "/campaign-" + width + ".json",
      JSON.stringify(
        {
          width,
          height,
          touch,
          engine: browser.version(),
          rapier: version,
          results,
          medals,
          expertUnlocked: all.expertUnlocked,
          best: all.best,
          earned: all.earned,
          sound,
          starts,
          errors,
        },
        null,
        2,
      ),
    );
  } catch (e) {
    console.log(errors);
    await page.screenshot({
      path: "node_modules/.cache/thimble/fail" + width + ".jpg",
    });
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
