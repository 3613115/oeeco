// Play against the loopback preview. Isolate the phase cues from music,
// rolling and putt samples by listening on the tee with music disabled.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = "http://127.0.0.1:3128";
const key = "oeeco.thimble-greens.v1";
const record = require("../docs/thimble-greens/campaign-1280.json");
const legacy = {
  version: 1,
  best: record.best.slice(0, 18),
  earned: record.earned.slice(0, 8),
  next: 0,
  music: false,
  sound: true,
};
const cases = [
  [23, "Lily Crown", [420], [450]],
  [25, "Pendulum Passage", [470], [1100]],
  [26, "Counterweight Lift", [142, 935], [660]],
  [27, "Gearbox Switchyard", [1540, 1510], [2500]],
  [29, "Escapement Run", [358, 420], [950, 450]],
  [30, "Clockmaker's Maze", [1690, 1740], [2500]],
  [32, "Crosswind Needle", [], [880]],
  [33, "Lantern Orbit", [732, 1098], []],
  [35, "Eclipse Gate", [735, 470, 1140], []],
  [36, "Last Light", [420], [450, 880]],
];
async function run() {
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-background-networking", "--no-first-run"],
  });
  const errors = [],
    results = [];
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    p.setDefaultTimeout(7500);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (r) =>
      r.request().url().startsWith(url) ? r.continue() : r.abort(),
    );
    await p.addInitScript(
      ([key, legacy]) => {
        localStorage.setItem(key, JSON.stringify(legacy));
        window.cues = { tone: [], noise: [] };
        const freqs = new WeakSet();
        const osc = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function () {
          const o = osc.call(this);
          freqs.add(o.frequency);
          return o;
        };
        const set = AudioParam.prototype.setValueAtTime;
        AudioParam.prototype.setValueAtTime = function (...args) {
          if (freqs.has(this)) window.cues.tone.push(args[0]);
          return set.apply(this, args);
        };
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (...args) {
          const filter = args[0];
          if (filter instanceof BiquadFilterNode && filter.type === "bandpass")
            window.cues.noise.push(filter.frequency.value);
          return connect.apply(this, args);
        };
      },
      [key, legacy],
    );
    const click = (name) =>
      p.getByRole("button", { name, exact: typeof name === "string" }).tap();
    await p.goto(url + "/preview/thimble-greens");
    for (const [id, title, tone, noise] of cases) {
      await click("Choose a course");
      await click(
        [/Greenhouse Master/, /Clockwork Master/, /Moonlit Master/][
          Math.floor((id - 19) / 6)
        ],
      );
      await p.evaluate(() => {
        window.cues = { tone: [], noise: [] };
      });
      await click(new RegExp(title));
      await p.waitForFunction(
        () =>
          Number(
            document.querySelector("canvas[data-mode=ready]")?.dataset.time,
          ) >= 4.2,
      );
      const cues = await p.evaluate(() => window.cues);
      console.log(id, cues);
      for (const f of tone)
        assert.ok(cues.tone.includes(f), title + " tone " + f);
      for (const f of noise)
        assert.ok(cues.noise.includes(f), title + " noise " + f);
      if (id === 35) {
        const canvas = p.locator("canvas[data-mode]");
        await canvas.focus();
        await p.keyboard.press("ArrowUp");
        const phase = await canvas.getAttribute("data-time");
        const frozen = await p.evaluate(() => window.cues);
        await p.waitForTimeout(2200);
        assert.equal(await canvas.getAttribute("data-time"), phase);
        assert.deepEqual(await p.evaluate(() => window.cues), frozen);
      }
      results.push({ id, title, ...cues });
      await click("Pause");
      await click("Save & exit");
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      "docs/thimble-greens/mechanisms.json",
      JSON.stringify(
        {
          chrome: b.version(),
          music: false,
          secondsPerHole: 4.2,
          results,
          frozenCues: true,
          errors,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
