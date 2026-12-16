// Reproduce a natural AI collision through the shared simulation, then render
// the same frames with the real Canvas renderer. No test commands in the game.
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright-core";
const require = createRequire(import.meta.url);
require("tsx/cjs");
const {
  World,
  packPickup,
  burstOf,
  RULES,
} = require("../../lib/glowtail/core.ts");
const output = ".tools/glowtail";
mkdirSync(output + "/shots", { recursive: true });
function advance(w) {
  if (w.tick % 6 === 0) w.balance(1);
  w.step();
}
function view(w, id) {
  const focus = w.snakes.get(id);
  const food = [];
  w.pellets.near(focus, 1050, (f) => packPickup(food, f));
  return {
    focus,
    food,
    bodies: [...w.snakes.values()].filter((s) => !s.death),
    tick: w.tick,
  };
}
const w = new World(20);
let target, serial;
while (!target && w.tick < 9000) {
  serial = w.serial;
  advance(w);
  target = w.deaths.find((s) => s.mass >= 950 && s.cause === "Head to head");
}
assert.ok(target, "Expected a giant AI head-on collision");
const events = w.deaths.map(burstOf);
const drops = [...w.food.values()].filter((f) => f.id > serial && f.kind === 3);
const released = drops.reduce((total, f) => total + f.value, 0);
const lost = events.reduce((total, s) => total + s.mass, 0);
assert.ok(released > 0 && released <= lost * RULES.drops);
assert.ok(drops.length > 35 && drops.some((f) => f.value >= 8));
assert.ok(w.looseMass <= RULES.maxLooseMass);
const after = view(w, target.id);
const replay = new World(20);
while (replay.tick < w.tick - 9) advance(replay);
const before = view(replay, target.id);
const bundle = await build({
  entryPoints: ["components/glowtail/draw.ts"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "Glow",
});
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-background-networking"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 680 },
  });
  // Render on the same local origin so that the image paths resolve.
  await page.route("**/glowtail/render-test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<body style="margin:0"><canvas width="1100" height="680"></canvas></body>',
    }),
  );
  await page.goto("http://127.0.0.1:3177/glowtail/render-test");
  const texture = page.waitForResponse((r) => r.url().endsWith("/grove.webp"));
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  assert.equal((await texture).ok(), true);
  await page.evaluate(async (before) => {
    const image = new Image();
    image.src = "grove.webp";
    await image.decode();
    window.draw = new Glow.Draw();
    window.ctx = document.querySelector("canvas").getContext("2d");
    draw.paint(ctx, before, 0, 2, 16);
  }, before);
  await page.screenshot({ path: output + "/shots/giants.png" });
  const rendered = await page.evaluate(
    ({ after, events }) => {
      for (const e of events) draw.explode(e);
      draw.paint(ctx, after, 300, 2, 16);
      draw.paint(ctx, after, 540, 2, 240);
      return draw.bursts.length;
    },
    { after, events },
  );
  assert.ok(rendered >= 2);
  await page.screenshot({ path: output + "/shots/giant-burst.png" });
  const evidence = {
    seed: 20,
    tick: w.tick,
    events,
    rendered,
    orbs: drops.length,
    released,
    lost,
  };
  writeFileSync(output + "/bloom.json", JSON.stringify(evidence, null, 2));
  console.log(evidence);
} finally {
  await browser.close();
}
