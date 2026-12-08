import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const preview = new URL(process.env.UPDRAFT_PREVIEW_URL ?? "http://127.0.0.1:3182/preview/updraft");
const local = ["127.0.0.1", "localhost"].includes(preview.hostname);
const embedded = preview.pathname === "/works/updraft";
assert.ok((local && (embedded || preview.pathname === "/preview/updraft")) ||
  (embedded && preview.protocol === "https:" && preview.hostname === "oeeco.com"), "Use the local game or the public OEECO work page");
const chromePath = process.env.UPDRAFT_CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const screenshotDir = new URL(embedded ? "../docs/updraft-production/" : "../docs/updraft-phase2/", import.meta.url);
const routes = JSON.parse(await fs.readFile(new URL("../lib/updraft/qa-routes.json", import.meta.url), "utf8"));
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "updraft-chrome-"));
const names = [
  ["Sunrise Isles", "sunrise-isles"], ["Meadow Run", "meadow-run"], ["Lift Off", "lift-off"], ["Beacon Ridge", "beacon-ridge"],
  ["Cloudbreak", "cloudbreak"], ["Crosswind Passage", "crosswind-passage"], ["Cloud Ladder", "cloud-ladder"], ["The Split Current", "split-current"],
  ["Storm Gate", "storm-gate"], ["Turbulence", "turbulence"], ["Eye of the Storm", "eye-of-the-storm"], ["Lighthouse Run", "lighthouse-run"],
];
const chapterNames = ["Sunrise Isles", "Cloudbreak", "Stormline"];
const screenshots = new Map([
  [0, { leg: 3, tick: 50, name: "05-sunrise-updraft-1280" }],
  [5, { leg: 2, tick: 45, name: "07-cloudbreak-headwind-1280" }],
  [6, { leg: 2, tick: 40, name: "08-cloud-ladder-touch-390" }],
  [8, { leg: 0, tick: 45, name: "10-storm-gate-touch-320" }],
  [11, { leg: 9, tick: 140, name: "12-lighthouse-approach-1280" }],
]);
const storageKey = "oeeco.updraft.v2";
const legacyKey = "oeeco.updraft.v1";
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await fs.mkdir(screenshotDir, { recursive: true });

const chrome = spawn(chromePath, [
  "--headless=new", "--disable-gpu", "--disable-extensions", "--disable-background-networking", "--disable-component-update",
  "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  ...(process.env.UPDRAFT_CHROME_NO_SANDBOX === "1" ? ["--no-sandbox"] : []), "about:blank",
], { stdio: "ignore", windowsHide: true });
let socket;
let chromeError;
chrome.on("error", (error) => { chromeError = error; });

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  const port = await until(async () => {
    if (chromeError) throw chromeError;
    if (chrome.exitCode !== null) throw new Error(`Chrome exited with status ${chrome.exitCode}`);
    const contents = await fs.readFile(portFile, "utf8").catch(() => "");
    return contents.split(/\r?\n/)[0];
  }, "Chrome DevTools port");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const tab = tabs.find((item) => item.type === "page");
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let messageId = 0;
  let oscillatorCount = 0;
  const pending = new Map();
  const errors = [];
  const external = [];
  const brokenAssets = [];
  const siteScripts = ["pagead2.googlesyndication.com", "static.cloudflareinsights.com"];
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const reply = pending.get(message.id);
      if (!reply) return;
      pending.delete(message.id);
      reply(message);
    } else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    } else if (message.method === "Network.requestWillBeSent") {
      const url = message.params.request.url;
      if (url.startsWith("http")) {
        const request = new URL(url);
        if (request.origin !== preview.origin && !(embedded && siteScripts.includes(request.hostname))) external.push(url);
      }
    } else if (message.method === "Network.responseReceived") {
      const { type, response } = message.params;
      if (["Image", "Stylesheet", "Script"].includes(type) && response.status >= 400 && response.url.startsWith(preview.origin)) {
        brokenAssets.push(`${response.status} ${response.url}`);
      }
    } else if (message.method === "WebAudio.audioNodeCreated" && message.params.node.nodeType === "Oscillator") {
      oscillatorCount++;
    }
  });

  async function send(method, params = {}) {
    const id = ++messageId;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Chrome timed out during ${method}`));
      }, 12000);
      pending.set(id, ({ result, error }) => {
        clearTimeout(timeout);
        if (error) reject(new Error(`${method} ${error.message}`));
        else resolve(result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  const select = (locator) => `Array.from(${locator.site ? "document" : "document.querySelector('[data-updraft]')"}.querySelectorAll(${JSON.stringify(locator.selector ?? "button")})).find((b) => ${locator.label ? `b.getAttribute("aria-label") === ${JSON.stringify(locator.label)}` : `b.textContent.trim() === ${JSON.stringify(locator.text)}`})`;
  const button = (text) => ({ text });
  const label = (text) => ({ label: text });
  const levelButton = (index) => label(`Level ${index + 1} ${names[index][0]}`);
  const chapterButton = (index) => ({ selector: 'nav[aria-label="Chapters"] button', text: chapterNames[index] });
  const homeChapter = (index) => ({ selector: 'section[aria-label="Flight routes"] button', text: `0${index + 1}${chapterNames[index]}${index === 0 ? "0/4 routes complete" : "Locked"}` });
  const mode = async (view) => {
    try {
      await until(() => evaluate(`document.querySelector("[data-updraft]")?.dataset.view === ${JSON.stringify(view)}`), view);
    } catch (error) {
      throw new Error(`${error.message}\n${await evaluate("document.body.innerText")}`);
    }
  };
  const record = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}))`);
  const tick = (count) => count ? evaluate(`window.advanceUpdraftBrowserClock(${count})`) : Promise.resolve();

  async function locate(locator) {
    return until(() => evaluate(`(() => {
      const button = ${select(locator)};
      if (!button || button.disabled) return null;
      button.scrollIntoView({ block: "nearest", behavior: "instant" });
      let bounds = button.getBoundingClientRect();
      let x = Math.round(bounds.x + bounds.width / 2), y = Math.round(bounds.y + bounds.height / 2);
      if (${embedded} && !button.contains(document.elementFromPoint(x, y))) {
        button.scrollIntoView({ block: "center", behavior: "instant" });
        bounds = button.getBoundingClientRect();
        x = Math.round(bounds.x + bounds.width / 2); y = Math.round(bounds.y + bounds.height / 2);
      }
      return bounds.width && button.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    })()`), `${locator.text ?? locator.label} button`);
  }

  async function click(locator) {
    const point = await locate(locator);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", clickCount: 1 });
  }

  async function key(code, down) {
    const [key, windowsVirtualKeyCode] = { KeyD: ["d", 68], Space: [" ", 32], Escape: ["Escape", 27] }[code];
    await send("Input.dispatchKeyEvent", { type: down ? "rawKeyDown" : "keyUp", code, key, windowsVirtualKeyCode });
  }

  const touch = (points) => send("Input.dispatchTouchEvent", { type: points.length ? "touchStart" : "touchEnd", touchPoints: points });

  async function viewport(width, height, mobile = false) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: 3 });
    await pause(80);
    if (embedded) await evaluate("document.querySelector('[data-updraft]').scrollIntoView({ block: 'start', behavior: 'instant' })");
    const [browser, available, content] = await evaluate("[innerWidth, document.documentElement.clientWidth, document.documentElement.scrollWidth]");
    assert.equal(browser, width);
    assert.equal(content, available, `Horizontal overflow at ${width}px`);
  }

  async function screenshot(name) {
    await pause(65);
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await fs.writeFile(new URL(`${name}.png`, screenshotDir), Buffer.from(data, "base64"));
  }

  async function ready() {
    await mode("playing");
    await tick(1);
  }

  async function fly(plan, { mobile = false, capture, delayTicks = 0, legs = plan.route.length } = {}) {
    await tick(delayTicks);
    const right = mobile ? { ...await locate(label("Move right")), id: 1 } : undefined;
    const jump = mobile ? { ...await locate(label("Jump / Glide")), id: 2 } : undefined;
    if (mobile) await touch([right]); else await key("KeyD", true);
    for (const [leg, [walk, flight, hold]] of plan.route.slice(0, legs).entries()) {
      await tick(walk);
      if (mobile) await touch([right, jump]); else await key("Space", true);
      if (capture?.leg === leg && capture.tick < hold) {
        await tick(capture.tick);
        await screenshot(capture.name);
        await tick(hold - capture.tick);
      } else await tick(hold);
      if (mobile) { await touch([]); await touch([right]); } else await key("Space", false);
      await tick(flight - hold);
    }
    if (legs === plan.route.length) await tick(plan.finish + 6);
    if (mobile) await touch([]); else await key("KeyD", false);
  }

  async function openChapter(chapter) {
    await click(chapterButton(chapter));
    await until(() => evaluate(`document.querySelector('[aria-label="Flight routes"] :is(h1,h2)')?.textContent === ${JSON.stringify(chapterNames[chapter])}`), chapterNames[chapter]);
  }

  async function pickLevel(index) {
    await openChapter(Math.floor(index / 4));
    await click(levelButton(index));
    await ready();
  }

  async function menuFromFlight() {
    await key("Escape", true);
    await key("Escape", false);
    await mode("paused");
    await tick(1);
    await click(button("Return to Menu"));
    await mode("menu");
    await tick(3);
  }

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Network.enable");
  if (embedded) await send("Network.setBlockedURLs", { urls: siteScripts.map((host) => `*://${host}/*`) });
  await send("WebAudio.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    let nextId = 0, now = 1000;
    const scheduled = new Map();
    window.requestAnimationFrame = (draw) => { scheduled.set(++nextId, draw); return nextId; };
    window.cancelAnimationFrame = (id) => scheduled.delete(id);
    window.advanceUpdraftBrowserClock = async (count) => {
      for (let i = 0; i < count; i++) {
        now += 1000 / 60;
        const frame = [...scheduled.values()]; scheduled.clear();
        for (const draw of frame) draw(now);
        if (i % 16 === 15) await new Promise((resolve) => setTimeout(resolve, 0));
      }
    };
  ` });
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: preview.href });
  await mode("menu");
  await until(() => evaluate("document.querySelector('[data-updraft] canvas')?.width >= 1200"), "ready canvas");
  await tick(4);
  if (embedded) {
    assert.equal(await evaluate("document.querySelectorAll('h1').length"), 1);
    await screenshot("00-public-work-1280");
    await click({ site: true, selector: 'a[href="#play-updraft"]', text: "Play UPDRAFT" });
    await evaluate("document.querySelector('[data-updraft]').scrollIntoView({ block: 'start', behavior: 'instant' })");
  }
  await screenshot("01-main-menu-1280");
  assert.equal(await evaluate("document.querySelector('meta[name=robots]').content"), embedded ? "index, follow" : "noindex, nofollow");
  assert.equal(await record(), null);
  await click(homeChapter(0));
  await mode("routes");
  assert.equal(await evaluate(`${select(levelButton(1))}.disabled`), true);
  await openChapter(1);
  assert.equal(await evaluate(`${select(levelButton(4))}.disabled`), true);
  await openChapter(2);
  assert.equal(await evaluate(`${select(levelButton(8))}.disabled`), true);
  await openChapter(0);
  await screenshot("02-chapter-sunrise-1280");
  await pickLevel(0);

  for (const [index, [name, id]] of names.entries()) {
    const mobile = index === 6 || index === 8;
    if (mobile) await viewport(index === 6 ? 390 : 320, index === 6 ? 844 : 640, true);
    if (index === 7 || index === 9) await viewport(1280, 800);
    if (mobile) {
      const sizes = await evaluate("Array.from(document.querySelectorAll('[aria-label=\"Touch flight controls\"] button')).map(b => [b.offsetWidth,b.offsetHeight])");
      assert.equal(sizes.length, 3);
      assert.ok(sizes.every(([w, h]) => w >= 44 && h >= 44));
      await click(label("Pause"));
      await mode("paused");
      await tick(1);
      await click(button("Resume"));
      await ready();
    }
    await fly(routes[id], { mobile, capture: screenshots.get(index) });
    await mode("complete");
    const progress = await record();
    const result = progress.records[id];
    assert.deepEqual(result.latest, { ticks: routes[id].ticks, tokens: 3, perfect: true }, name);
    assert.equal(result.speed && result.perfect && result.mostTokens === 3, true);
    assert.equal(await evaluate("document.querySelectorAll('dialog [data-earned=true]').length"), 3);
    console.log(`${mobile ? (index === 6 ? 390 : 320) + "px touch" : "1280px keyboard"} ${name}: ${result.latest.ticks} ticks, 3 tokens, 3 medals`);
    if (index === 0) {
      await click(button("Replay"));
      await ready();
      await key("Escape", true);
      await key("Escape", false);
      await mode("paused");
      await tick(1);
      await click(button("Restart Level"));
      await ready();
      await fly(routes[id], { delayTicks: 60 });
      await mode("complete");
      const replay = (await record()).records[id];
      assert.equal(replay.latest.ticks, result.latest.ticks + 60);
      assert.equal(replay.best, result.best);
    }
    if (index === 6 || index === 8) await screenshot(index === 6 ? "09-results-390" : "11-results-320");
    if (index === names.length - 1) {
      await screenshot("13-lighthouse-complete-1280");
      await click(button("Flight routes"));
      await mode("routes");
      await screenshot("04-chapter-stormline-1280");
    } else await click(button("Continue"));
    if (index < names.length - 1) await ready();
  }

  await openChapter(1);
  await screenshot("03-chapter-cloudbreak-1280");
  await viewport(390, 844, true);
  await screenshot("15-chapter-cloudbreak-390");
  await viewport(320, 640, true);
  await openChapter(2);
  await screenshot("16-chapter-stormline-320");
  await click(button("Main Menu"));
  await mode("menu");
  await until(() => evaluate("document.querySelector('[data-updraft] canvas')?.width >= 280"), "mobile cover canvas");
  await tick(8);
  await screenshot("17-main-menu-320");
  await viewport(1280, 800);
  await click({ selector: 'section[aria-label="Flight routes"] button', text: "01Sunrise IslesChapter complete" });
  await mode("routes");
  for (const [index, routeId] of [[1, "meadow-low"], [4, "cloudbreak-low"], [7, "split-low"]]) {
    await pickLevel(index);
    await fly(routes[routeId], { delayTicks: 120 });
    await mode("complete");
    const stored = (await record()).records[names[index][1]];
    assert.equal(stored.latest.tokens, 2);
    assert.equal(stored.latest.ticks, routes[routeId].ticks + 120);
    assert.equal(stored.mostTokens, 3);
    assert.equal(stored.best, routes[names[index][1]].ticks);
    assert.equal(stored.speed && stored.perfect, true);
    console.log(`${routeId} alternate: ${stored.latest.ticks} ticks, 2 tokens, previous best preserved`);
    await click(button("Continue"));
    await ready();
    await menuFromFlight();
    await click({ selector: 'section[aria-label="Flight routes"] button', text: "01Sunrise IslesChapter complete" });
    await mode("routes");
  }

  await pickLevel(4);
  await fly(routes.cloudbreak, { legs: 5 });
  await key("KeyD", true);
  await tick(22);
  await until(() => evaluate("document.querySelector('[role=status]').textContent.includes('Checkpoint reached')"), "checkpoint");
  await tick(132);
  await key("KeyD", false);
  await until(() => evaluate("document.querySelector('[role=status]').textContent.includes('Returning to checkpoint')"), "checkpoint recovery");
  await tick(32);
  assert.ok(await evaluate("document.querySelector('[aria-label=\"1 of 3 Wind Tokens\"]') !== null"));
  await screenshot("14-checkpoint-1280");

  const savedFullCampaign = await record();
  assert.equal(Object.values(savedFullCampaign.records).reduce((sum, item) => sum + item.mostTokens, 0), 36);
  await send("Page.reload");
  await mode("menu");
  await locate(button("Continue Game"));
  assert.deepEqual(await record(), savedFullCampaign);
  await click(button("Continue Game"));
  assert.equal(await evaluate("document.querySelector('[data-updraft] header :is(h1,h2)').textContent"), "Cloudbreak");

  const old = { active: 1, sound: false, records: {
    "sunrise-isles": { latest: { ticks: 1064, tokens: 2 }, best: 1004, mostTokens: 3 },
    cloudbreak: { latest: { ticks: 1820, tokens: 1 }, best: 1744, mostTokens: 2 },
  } };
  await evaluate(`localStorage.removeItem(${JSON.stringify(storageKey)}); localStorage.setItem(${JSON.stringify(legacyKey)}, ${JSON.stringify(JSON.stringify(old))});`);
  await send("Page.reload");
  await mode("menu");
  await locate(button("Continue Game"));
  const migrated = await record();
  assert.equal(migrated.active, 4);
  assert.equal(migrated.sound, false);
  assert.equal(migrated.records["sunrise-isles"].mostTokens, 3);
  assert.equal(migrated.records.cloudbreak.best, 1744);
  assert.equal(migrated.records.cloudbreak.speed || migrated.records.cloudbreak.perfect, false);
  await send("Page.reload");
  await mode("menu");
  await locate(button("Continue Game"));
  assert.deepEqual(await record(), migrated);
  assert.deepEqual(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(legacyKey)}))`), old);
  await click(button("Continue Game"));
  assert.equal(await evaluate("document.querySelector('[data-updraft] header :is(h1,h2)').textContent"), "Cloudbreak");
  assert.ok(oscillatorCount > 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.deepEqual(brokenAssets, []);
  console.log(`36/36 tokens persisted. Migration survived reload. Web Audio created ${oscillatorCount} oscillators. No page exceptions, broken assets, or unexpected third-party requests.`);
} finally {
  socket?.close();
  chrome.kill();
  await pause(130);
  await fs.rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}

async function until(check, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      if (!/Cannot find context|Execution context was destroyed|Inspected target navigated/.test(error.message)) throw error;
    }
    await pause(75);
  }
  throw new Error(`Timed out waiting for ${description}`);
}
