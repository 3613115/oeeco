import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";

const strategy = process.argv[2] ?? "normal";
const campaign = process.argv[3] === "campaign";
const expansion = campaign || process.argv[3] === "regional";
const dimensions = { normal: [1280, 900], capacity: [390, 844], conservative: [320, 640] };
assert.ok(Object.hasOwn(dimensions, strategy), "Use normal, capacity, or conservative");
const [width, height] = dimensions[strategy];
const mobile = width < 500;
const url = new URL(process.env.LITTLE_HARBOR_URL ?? "http://127.0.0.1:3193/preview/little-harbor");
const local = ["127.0.0.1", "localhost"].includes(url.hostname);
const embedded = url.pathname === "/works/little-harbor";
assert.ok((local && (embedded || url.pathname === "/preview/little-harbor")) ||
  (embedded && url.protocol === "https:" && url.hostname === "oeeco.com"));
const key = "oeeco.little-harbor.v3";
const legacyKey = "oeeco.little-harbor.v1";
const out = new URL(embedded ? (local ? "../.tmp/little-harbor-release-local/" : "../docs/little-harbor-production/") :
  (expansion ? "../docs/little-harbor-campaign/" : "../docs/little-harbor-phase1/"), import.meta.url);
await fs.mkdir(out, { recursive: true });
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "little-harbor-chrome-"));
const chrome = spawn(process.env.LITTLE_HARBOR_CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--disable-gpu", "--disable-extensions", "--disable-background-networking", "--disable-component-update",
  "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  ...(process.env.LITTLE_HARBOR_CHROME_NO_SANDBOX === "1" ? ["--no-sandbox"] : []), "about:blank",
], { stdio: "ignore", windowsHide: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, name, timeout = 22000) {
  const deadline = performance.now() + timeout;
  do {
    const result = await check();
    if (result) return result;
    await wait(100);
  } while (performance.now() < deadline);
  throw new Error(`Timed out waiting for ${name}`);
}

let socket;
let startupError;
chrome.on("error", (error) => { startupError = error; });
const timeline = [];
try {
  const port = await until(async () => {
    if (startupError || chrome.exitCode !== null) throw startupError ?? new Error(`Chrome exited with ${chrome.exitCode}`);
    const data = await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
    return data.split(/\r?\n/)[0];
  }, "Chrome DevTools port");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(({ type }) => type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let seq = 0;
  let audio = 0;
  const pending = new Map();
  const errors = [];
  const external = [];
  const assets = [];
  const siteScripts = ["pagead2.googlesyndication.com", "static.cloudflareinsights.com"];
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    } else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    } else if (message.method === "Network.requestWillBeSent" && /^https?:/.test(message.params.request.url)) {
      const request = new URL(message.params.request.url);
      if (request.origin !== url.origin && !(embedded && siteScripts.includes(request.hostname))) external.push(request.href);
    } else if (message.method === "Network.responseReceived") {
      const { type, response } = message.params;
      if (["Image", "Stylesheet", "Script"].includes(type) && response.status >= 400) assets.push(response.url);
    } else if (message.method === "WebAudio.audioNodeCreated" && message.params.node.nodeType === "Oscillator") audio++;
  });
  function send(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Chrome did not answer ${method}`));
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
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  const locator = (label, parent = "[data-little-harbor]", tag = "button") =>
    `[...(document.querySelector(${JSON.stringify(parent)})?.querySelectorAll(${JSON.stringify(tag)}) ?? [])].find(el => el.getAttribute("aria-label") === ${JSON.stringify(label)} || el.textContent.trim() === ${JSON.stringify(label)})`;
  async function click(label, parent, tag) {
    const point = await until(() => evaluate(`(() => {
      const el = ${locator(label, parent, tag)};
      if (!el || el.disabled) return null;
      for (const block of ["nearest", "center"]) {
        el.scrollIntoView({ block, behavior: "instant" });
        const {x,y,width,height} = el.getBoundingClientRect();
        const point = {x: Math.round(x+width/2),y: Math.round(y+height/2)};
        if (el.contains(document.elementFromPoint(point.x,point.y))) return point;
      }
      return null;
    })()`), label, 6000).catch(async (error) => {
      throw new Error(`${error.message}\n${await text('[data-little-harbor]')}`);
    });
    if (mobile) {
      // Give the compositor a frame to apply a programmatic scroll before tapping.
      await wait(80);
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", clickCount: 1 });
    }
  }
  const state = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(key)}))?.harbor`);
  const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText`);
  const top = () => evaluate(embedded ?
    'document.querySelector("[data-little-harbor]").scrollIntoView({block:"start",behavior:"instant"})' :
    'window.scrollTo({top:0,behavior:"instant"})');
  const blocked = async (label, reason, parent) => {
    const result = await evaluate(`(() => { const el = ${locator(label, parent)}; return el?.disabled && el.closest("article")?.innerText })()`);
    assert.match(result ?? "", reason, label);
  };
  async function screenshot(name, scroll = true) {
    if (scroll) await top();
    await wait(120);
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await fs.writeFile(new URL(`${name}-${width}.png`, out), Buffer.from(data, "base64"));
  }
  async function sizeCheck() {
    const [viewport, client, page, small] = await evaluate(`[innerWidth, document.documentElement.clientWidth, document.documentElement.scrollWidth,
      [...document.querySelectorAll("[data-little-harbor] button")].filter(el=>el.offsetHeight && el.offsetHeight < 44).map(el=>el.textContent)]`);
    assert.equal(viewport, width);
    assert.equal(client, page, "Horizontal overflow");
    assert.deepEqual(small, [], "Undersized controls");
  }

  const routeTitles = ["Cedar Inlet", "Sawmill Point", "Golden Marsh", "Millers’ Quay", "Mackerel Run", "Lantern Market",
    "North Sound", "Farwater Co-op", "Local supply", "Local buyers", "Weavers’ Channel", "Market Cross",
    "Granite Banks", "Breakwater Works", "Iron Shoals", "Shipwrights’ Reach",
    "Saltgrass Basin", "Pelican Exchange", "Meridian Foundry", "Bluewater Consortium", "Biscay Roads", "Transoceanic Exchange"];
  async function tab(name) {
    const nav = 'nav[aria-label="Harbor office panels"]';
    const selected = () => evaluate(`${locator(name, nav)}?.getAttribute("aria-pressed") === "true"`);
    if (await selected()) return;
    await click(name, nav);
    try { await until(selected, `${name} panel`, 550); }
    catch { await click(name, nav); await until(selected, `${name} panel`); }
  }
  const fleet = (call) => `[data-call="${call.id}"]`;
  async function book(route) {
    await tab("Trade");
    if ((route === 8 || route === 9) && !await evaluate('document.querySelector("details")?.open')) await click("Local trade", "details", "summary");
    const previous = await state();
    await click(`Accept ${routeTitles[route]}`);
    const call = await until(async () => (await state()).calls.find((item) => item.route === route && item.phase === "accepted"), "booked call");
    const next = await state();
    if (call.direction === "import") {
      assert.equal(previous.cash, next.cash, "Import reserves cash until settlement");
      const reserved = next.calls.filter((item) => item.direction === "import" && !["departing","completed"].includes(item.phase))
        .reduce((sum, item) => sum + item.quantity * item.price, 0);
      assert.equal(await text("[data-cash]"), (next.cash - reserved).toLocaleString("en-US") + "c");
    }
    await click("Schedule", fleet(call));
    return call;
  }
  async function berth(call, number) {
    await tab("Fleet");
    await click(`Assign berth ${number}`, fleet(call));
    await until(async () => (await state()).calls.find((item) => item.id === call.id)?.berth === number, "assigned berth");
  }
  async function settled(call, before) {
    const after = await until(async () => {
      const next = await state();
      return next.calls.every((item) => item.id !== call.id || item.phase === "completed") && next;
    }, `${call.title} departure`, 68000);
    const amount = call.quantity * call.price;
    const entry = after.entries.find((item) => item.text.startsWith(call.title + " settled") && item.tick >= before.tick);
    assert.equal(entry?.change, call.direction === "import" ? -amount : amount);
    assert.equal(after.cash, 198 + after.ledger.exports - after.ledger.imports - after.ledger.construction);
    timeline.push({ trade: call.title, direction: call.direction, qty: call.quantity, cargo: call.cargo, change: entry.change,
      rep: after.reputation, cash: after.cash, tick: after.tick, ship: call.ship });
    console.log(`${strategy} · ${call.title} · tick ${after.tick} · ${after.cash}c`);
    return after;
  }
  async function trade(route, number = 1) {
    const call = await book(route);
    const before = await state();
    await berth(call, number);
    const after = await settled(call, before);
    assert.equal(after.stock[call.cargo] - before.stock[call.cargo], (call.direction === "import" ? 1 : -1) * call.quantity);
    return after;
  }
  const names = { warehouse: "Warehouse expansion", berth: "Second berth", handling: "Cargo crane", cold: "Cold storage", office: "Harbor office upgrade",
    yard: "Freight yard", regionalPier: "Third berth", gantry: "Regional gantry", regionalStore: "Regional warehouse",
    oceanPier: "Ocean terminal", bonded: "Bonded warehouses", authority: "Port authority", rail: "Rail interchange" };
  async function build(project) {
    const before = await state();
    await tab("Works");
    await click(`Build ${names[project]}`);
    const after = await state();
    assert.ok(after.built[project]);
    timeline.push({ build: project, cost: before.cash - after.cash, cash: after.cash, tick: after.tick });
  }
  async function reloadRun(label) {
    await click("Pause simulation");
    const checkpoint = await state();
    await send("Page.reload");
    await until(() => evaluate(`Boolean(${locator("Continue Game")})`), label);
    assert.deepEqual(await state(), checkpoint);
    await top();
    await wait(140);
    await click("Continue Game");
    const playing = () => evaluate('document.querySelector("[data-little-harbor]")?.dataset.view === "game"');
    try { await until(playing, "continued game", 650); }
    catch { await click("Continue Game"); await until(playing, "continued game"); }
    await click("Double speed");
    return checkpoint;
  }
  function matchTransition(before, after, stage) {
    assert.equal(after.stage, stage);
    for (const field of ["cash", "stock", "costs", "ledger", "reputation", "completed", "built", "calls", "exported", "fleetDone", "revisions"]) {
      assert.deepEqual(after[field], before[field], field);
    }
  }

  await Promise.all(["Page.enable", "Runtime.enable", "Network.enable", "WebAudio.enable"].map((method) => send(method)));
  if (embedded) await send("Network.setBlockedURLs", { urls: siteScripts.map((host) => `*://${host}/*`) });
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: 1 });
  await send("Page.navigate", { url: url.href });
  await until(() => evaluate('document.querySelector("[data-view=menu]") && !document.querySelector("[data-view=menu] button:disabled") && true'), "New Game");
  assert.equal(await evaluate('document.querySelector("meta[name=robots]").content'), embedded ? "index, follow" : "noindex, nofollow");
  assert.equal(await evaluate('document.querySelector(".topbar") !== null'), embedded);
  if (embedded) {
    assert.deepEqual(await evaluate('[...document.querySelectorAll("h1")].map(h=>h.textContent.trim())'), ["Little Harbor"]);
    assert.equal(await evaluate('document.querySelector("link[rel=canonical]").href'), "https://oeeco.com/works/little-harbor");
    assert.match(await text("#harbor-how-to-play"), /assign a compatible berth/);
    await screenshot("00-public-work", false);
    await click("Play Little Harbor", ".detail-actions", "a");
    await until(() => evaluate('location.hash === "#play-little-harbor"'), "Play link anchor");
  }
  assert.equal(await evaluate(`Boolean(${locator("Continue Game")})`), false);
  await sizeCheck();
  await screenshot("01-menu");
  const playStart = performance.now();
  await click("New Game");
  await until(() => state(), "fresh save");
  await sizeCheck();

  let legacyFixture;
  if (strategy === "normal") {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await until(() => evaluate('Boolean(document.querySelector("dialog[open]"))'), "Escape opens pause menu");
    await click("Sound off");
    await until(() => audio > 0, "Web Audio oscillator");
    await click("Resume");
    await click("Pause simulation");
    const paused = (await state()).tick;
    await wait(1020);
    assert.equal((await state()).tick, paused);
    await click("Normal speed");
    const normal = (await state()).tick;
    await wait(1250);
    const normalTicks = (await state()).tick - normal;
    await click("Double speed");
    const fast = (await state()).tick;
    await wait(1250);
    const fastTicks = (await state()).tick - fast;
    assert.ok(normalTicks >= 4 && normalTicks <= 6 && fastTicks >= 8 && fastTicks <= 11 && fastTicks > normalTicks);
    timeline.push({ normalTicks, fastTicks, sampledMs: 1250 });
    await blocked("Accept Sawmill Point", /Need 2 more available timber/);
    await blocked("Accept Mackerel Run", /Build cold storage/);
    await tab("Works");
    await blocked("Build Second berth", /Expand the warehouse first/);
    await tab("Trade");
    await click("Decline Millers’ Quay");
    assert.equal((await state()).revisions[3], 1);
    await screenshot("02-opening-trade");
    const timber = await book(0);
    await berth(timber, 1);
    await tab("Trade");
    await blocked("Accept Golden Marsh", /Insufficient unreserved dry storage/);
    await tab("Stores");
    assert.match(await text('section[aria-label="Harbor office"]'), /10 stored · 8 inbound · 24 spaces/);
    const local = await book(8);
    const queued = await until(async () => {
      const h = await state();
      return h.calls.find(({ id }) => id === local.id)?.phase === "waiting" && h.calls.find(({ id }) => id === timber.id)?.moved > 0 && h;
    }, "queued boat and partial timber", 16000);
    assert.match(await text(fleet(local)), /Waiting for a compatible berth/);
    await blocked("Berth 1 busy", /Waiting for a compatible berth/, fleet(local));
    await screenshot("03-queue-and-unloading");
    await click("Pause simulation");
    const checkpoint = await state();
    assert.ok(checkpoint.calls.find(({ id }) => id === timber.id).moved < timber.quantity);
    const { tick, seed, cash, reputation, stock, costs, built, revisions, calls, lastServed, completed, ledger, entries, milestoneSeen } = checkpoint;
    legacyFixture = JSON.stringify({ version: 1, harbor: { tick, seed, cash, reputation,
      stock: { timber: stock.timber, grain: stock.grain, seafood: stock.seafood },
      costs: { timber: costs.timber, grain: costs.grain, seafood: costs.seafood },
      built: Object.fromEntries(["warehouse", "berth", "handling", "cold", "office"].map((project) => [project, built[project]])),
      revisions: revisions.slice(0, 10), calls, lastServed, completed, ledger, entries, milestoneSeen,
    } });
    await send("Page.reload");
    await until(() => evaluate(`Boolean(${locator("Continue Game")})`), "Continue after reload");
    await wait(700);
    assert.deepEqual(await state(), checkpoint, "Exact in-flight save and no menu/offline progression");
    await click("Continue Game");
    await click("Double speed");
    await settled(timber, queued);
    assert.equal((await state()).stock.timber, 14);
    await berth(local, 1);
    await settled(local, queued);
    assert.equal((await state()).stock.timber, 16);
    await trade(1);
    await build("warehouse");
    await trade(2);
    await trade(3);
    await build("cold");
    await trade(4);
    await trade(5);
    await build("berth");
  } else if (strategy === "capacity") {
    await click("Double speed");
    await build("warehouse");
    await build("berth");
    assert.equal((await state()).cash, 15);
    const starter = await book(8);
    assert.equal(await text("[data-cash]"), "3c");
    await berth(starter, 1);
    await tab("Trade");
    await blocked("Accept Golden Marsh", /Insufficient available cash/);
    const buyer = await book(9);
    const before = await state();
    await berth(buyer, 2);
    await until(async () => (await state()).calls.filter(({ phase }) => phase === "handling").length === 2, "two ships handling simultaneously");
    await screenshot("04-two-berths");
    await settled(starter, before);
    await settled(buyer, before);
    await trade(9, 2);
    await trade(2);
    await trade(3);
    await trade(0);
    await trade(1);
    await build("cold");
    await trade(4, 2);
    await trade(5, 2);
  } else {
    await click("Double speed");
    await trade(9);
    await trade(2);
    await trade(3);
    await build("warehouse");
    await build("handling");
    await trade(0);
    await trade(1);
    await build("cold");
    await trade(4);
    await trade(5);
    await build("berth");
  }

  await until(() => evaluate('Boolean(document.querySelector("dialog[open]")?.innerText.includes("The charter is fulfilled"))'), "milestone");
  const achieved = await state();
  const wallSeconds = (performance.now() - playStart) / 1000;
  assert.ok(achieved.reputation >= 14 && achieved.completed >= 6 && achieved.ledger.seafoodSales > 0 && achieved.ledger.margin > 0);
  assert.equal(await evaluate('document.querySelectorAll("[data-done=true]").length'), 8);
  await sizeCheck();
  await screenshot("05-charter-complete");
  let regional, grand, regionalSeconds, grandSeconds, migrationChecked;
  if (expansion) {
    await click("Open Trading Harbor", "dialog");
    const opened = await state();
    matchTransition(achieved, opened, 2);
    assert.equal(opened.milestoneSeen, true);
    await sizeCheck();
    await screenshot("08-trading-harbor");
    const regionalStart = performance.now();
    if (strategy === "capacity") {
      await build("yard");
      await build("regionalPier");
    }
    await trade(10, 1);
    await trade(11, 2);
    if (strategy !== "capacity") await build("yard");
    if (strategy === "conservative") {
      await trade(14, 2);
      await trade(15, 2);
    }
    if (strategy !== "capacity") await build("regionalPier");
    const stone = await book(12);
    assert.equal(await evaluate(`Boolean(${locator("Assign berth 2", fleet(stone))})`), false);
    const beforeStone = await state();
    await berth(stone, 3);
    if (strategy === "normal") {
      await until(async () => (await state()).calls.find(({ id }) => id === stone.id)?.moved > 0, "partial regional cargo");
      await screenshot("09-regional-freighter");
      await reloadRun("regional Continue");
    }
    const stoneAfter = await settled(stone, beforeStone);
    assert.equal(stoneAfter.stock.stone, 16);
    await trade(13, 3);
    if (strategy !== "conservative") {
      await trade(14, 2);
      await trade(15, 2);
    }
    await build("gantry");
    await until(() => evaluate('Boolean(document.querySelector("dialog[open]")?.innerText.includes("Regional charter fulfilled"))'), "regional charter");
    regional = await state();
    assert.equal(regional.exported.stone, 16);
    assert.equal(regional.exported.metal, 8);
    assert.equal(regional.exported.textiles, 6);
    assert.equal(regional.fleetDone.freighter, 2);
    assert.equal(await evaluate('document.querySelectorAll("[data-done=true]").length'), 8);
    regionalSeconds = (performance.now() - regionalStart) / 1000;
    await screenshot("10-regional-charter");
    if (campaign) {
      await click("Open Grand Harbor", "dialog");
      const grandStart = performance.now();
      matchTransition(regional, await state(), 3);
      assert.equal((await state()).regionalSeen, true);
      await sizeCheck();
      await screenshot("11-grand-harbor");
      if (strategy === "normal") {
        await reloadRun("Grand Harbor stage transition persisted");
        await blocked("Accept Meridian Foundry", /Build the ocean terminal/);
      }
      if (strategy === "capacity") { await build("oceanPier"); await build("bonded"); }
      await trade(16, 3);
      await trade(17, 3);
      if (strategy !== "capacity") { await build("oceanPier"); await build("bonded"); }
      await build("authority");
      if (strategy === "conservative") await reloadRun("Grand Harbor construction persisted");
      const machine = await book(18);
      assert.equal(await evaluate(`Boolean(${locator("Assign berth 3", fleet(machine))})`), false);
      const beforeMachine = await state();
      await berth(machine, 4);
      await until(async () => (await state()).calls.find(({ id }) => id === machine.id)?.moved > 0, "ocean merchant unloading machinery");
      if (strategy === "normal") {
        await screenshot("12-machinery-terminal");
        await reloadRun("Ocean unloading persisted");
      }
      const machineAfter = await settled(machine, beforeMachine);
      assert.equal(machineAfter.stock.machinery, 24);
      await trade(19, 4);
      await build("rail");
      if (strategy === "normal") { await tab("Trade"); await blocked("Accept Biscay Roads", /Insufficient unreserved dry storage/); }
      if (strategy !== "capacity") await build("regionalStore");
      await trade(20, 4);
      await trade(21, 4);
      await until(() => evaluate('Boolean(document.querySelector("dialog[open]")?.innerText.includes("Grand Harbor is complete"))'), "grand charter");
      grand = await state();
      grandSeconds = (performance.now() - grandStart) / 1000;
      assert.equal(grand.oceanGrain, 40);
      assert.equal(grand.exported.machinery, 24);
      assert.equal(grand.fleetDone.ocean, 4);
      assert.ok(grand.oceanMargin >= 500);
      assert.equal(await evaluate('document.querySelectorAll("[data-done=true]").length'), 8);
      await sizeCheck();
      await screenshot("13-grand-charter");
      await click("Enter free play", "dialog");
      assert.equal((await state()).grandSeen, true);
      if (strategy === "capacity") await build("regionalStore");
      if (strategy === "normal") await build("handling");
      await trade(9, 2);
      assert.ok((await state()).completed > grand.completed);
      if (strategy === "normal") {
        await reloadRun("free play persisted");
        assert.equal((await state()).grandSeen, true);
        assert.match(await text('section[aria-label="Grand Harbor waterfront"]'), /Free play/);
      }
      await tab("Ledger");
      await screenshot("14-free-play");
    } else {
      await click("Keep operating", "dialog");
      assert.equal((await state()).regionalSeen, true);
    }
    console.log(`Regional harbor reached in ${regionalSeconds.toFixed(1)} seconds`);
  } else {
    await click("Keep operating", "dialog");
    assert.equal((await state()).milestoneSeen, true);
  }
  if (strategy === "normal" && !expansion) {
    // Post-charter trading funds the office and exercises merchant traffic through the regular market.
    for (let cycle = 0; cycle < 6 && (await state()).cash < 176; cycle++) {
      const stock = (await state()).stock;
      if (stock.timber > 0 || stock.grain > 0) await trade(9, 2);
      else { await trade(8, 2); await trade(9, 2); }
    }
    if ((await state()).cash < 176) {
      if ((await state()).stock.grain < 10) await trade(2, 2);
      await trade(3, 2);
    }
    await build("office");
    await tab("Trade");
    const merchantIssue = await evaluate(`document.querySelector('[data-route="7"]')?.querySelector("p[class*=issue]")?.textContent`);
    assert.equal(merchantIssue, undefined);
    const merchant = await book(7);
    assert.equal(await evaluate(`Boolean(${locator("Assign berth 1", fleet(merchant))})`), false);
    await berth(merchant, 2);
    await until(async () => (await state()).calls.find(({ id }) => id === merchant.id)?.phase === "handling", "merchant at deep-water berth");
    await screenshot("06-merchant-call");
    await settled(merchant, achieved);
    await tab("Ledger");
    await screenshot("07-harbor-ledger");
    await click("Menu");
    await click("Main menu");
    await click("New Game");
    await click("Keep current save");
    assert.ok(await evaluate(`Boolean(${locator("Continue Game")})`));
  } else {
    await click("Menu");
    await click("Main menu");
  }
  const final = await state();
  assert.ok(final.milestoneSeen);
  if (campaign && strategy === "normal") {
    // A separate migration check follows the campaign. The fixture comes from the earlier live queue.
    await evaluate(`localStorage.setItem(${JSON.stringify(legacyKey)}, ${JSON.stringify(legacyFixture)}); localStorage.removeItem(${JSON.stringify(key)});`);
    await send("Page.reload");
    await until(() => evaluate(`Boolean(${locator("Continue Game")})`), "legacy Continue");
    await click("Continue Game");
    const migrated = await state();
    assert.equal(migrated.stage, 1);
    const legacy = JSON.parse(legacyFixture).harbor;
    for (const field of ["calls", "cash", "tick", "completed", "ledger", "reputation"]) assert.deepEqual(migrated[field], legacy[field], field);
    assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(legacyKey)})`), legacyFixture);
    await reloadRun("campaign save preferred on a second reload");
    migrationChecked = true;
  }
  if (strategy === "normal" && !expansion) {
    await evaluate(`localStorage.setItem(${JSON.stringify(key)}, '{"version":1,"harbor":{"cash":500}}')`);
    await send("Page.reload");
    await until(() => evaluate('document.querySelector("[data-view=menu]") && !document.querySelector("[data-view=menu] button:disabled") && true'), "main menu after invalid save");
    assert.equal(await evaluate(`Boolean(${locator("Continue Game")})`), false);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.deepEqual(assets, []);
  console.log(JSON.stringify({ strategy, width, height, controls: mobile ? "native touch events" : "native mouse and keyboard events",
    wallSeconds: +wallSeconds.toFixed(1), milestone: { tick: achieved.tick, cash: achieved.cash, reputation: achieved.reputation,
      stock: achieved.stock, margin: achieved.ledger.margin, calls: achieved.completed },
    regionalSeconds: regionalSeconds && +regionalSeconds.toFixed(1),
    regional: regional && { tick: regional.tick, cash: regional.cash, reputation: regional.reputation, stock: regional.stock,
      margin: regional.ledger.margin, calls: regional.completed },
    grandSeconds: grandSeconds && +grandSeconds.toFixed(1),
    grand: grand && { tick: grand.tick, cash: grand.cash, reputation: grand.reputation, stock: grand.stock,
      margin: grand.ledger.margin, oceanMargin: grand.oceanMargin, calls: grand.completed },
    migrationChecked, audioOscillators: audio, timeline }, null, 2));
} finally {
  socket?.close();
  chrome.kill();
  await fs.rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
