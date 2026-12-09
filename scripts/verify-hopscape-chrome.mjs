import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const width = Number(process.argv[2] ?? 1280);
const kind = process.argv[3] ?? "campaign";
const height = { 320: 640, 390: 844, 1280: 900 }[width];
assert.ok(height, "Supported widths are 320, 390 and 1280");
const mobile = width < 500;
const url = new URL(process.env.HOPSCAPE_URL ?? "http://127.0.0.1:3193/preview/hopscape");
const local = ["127.0.0.1", "localhost"].includes(url.hostname);
const embedded = url.pathname === "/works/hopscape";
assert.ok((local && (embedded || url.pathname === "/preview/hopscape")) ||
  (embedded && url.origin === "https://oeeco.com"), "Use the local game or the public HOPSCAPE work page");
const evidenceFolder = process.env.HOPSCAPE_EVIDENCE ?? "hopscape";
assert.match(evidenceFolder,/^hopscape(?:-[a-z]+)?$/);
const out = new URL(`../docs/${evidenceFolder}/`, import.meta.url);
await fs.mkdir(out,{recursive:true});
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "hopscape-chrome-"));
const chrome = spawn(process.env.HOPSCAPE_CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
  "--disable-component-update", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const problems = [];
const requests = [];
const clears = [];
const audio = { oscillators: 0 };
let socket;
let seq = 0;
const pending = new Map();
const key = "oeeco.hopscape.v1";
const screen = '[data-hopscape]';
const stage = '[data-stage]';
const meter = '[role="meter"]';
const playLink = 'a.solid-button[href="#play-hopscape"]';
const siteScripts = new Set(["pagead2.googlesyndication.com", "static.cloudflareinsights.com"]);
const isSiteScript = (url) => {
  try { return siteScripts.has(new URL(url).hostname); }
  catch { return false; }
};

async function until(read, description, timeout = 5000, interval = 22) {
  const deadline = performance.now() + timeout;
  do {
    const value = await read();
    if (value) return value;
    await sleep(interval);
  } while (performance.now() < deadline);
  throw new Error(`Timed out waiting for ${description}`);
}

function cdp(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Chrome timed out on ${method}`));
    }, 15000);
    pending.set(id, message => {
      clearTimeout(timer);
      if (message.error) reject(new Error(`${method}: ${message.error.message}`));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

const current = () => evaluate(`document.querySelector('${screen}')?.dataset.screen`);
const heading = () => evaluate(`document.querySelector('${screen} :is(h1,h2)')?.textContent`);
const runStage = () => evaluate(`document.querySelector('${stage}')?.dataset.stage`);
const saved = () => evaluate(`JSON.parse(localStorage.getItem('${key}') || 'null')`);

async function pointer(point, down) {
  if (mobile) await cdp("Input.dispatchTouchEvent", { type: down ? "touchStart" : "touchEnd", touchPoints: down ? [point] : [] });
  else await cdp("Input.dispatchMouseEvent", { type: down ? "mousePressed" : "mouseReleased", ...point, button: "left", clickCount: 1 });
}

async function keyEvent(code, down, repeat = false) {
  const keys = { Space: 32, Escape: 27, ArrowLeft: 37, ArrowRight: 39 };
  await cdp("Input.dispatchKeyEvent", { type: down ? "rawKeyDown" : "keyUp", code, key: code === "Space" ? " " : code,
    windowsVirtualKeyCode: keys[code], nativeVirtualKeyCode: keys[code], autoRepeat: repeat });
}

const button = (label, selector = `${screen} button`) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(el=>(el.getAttribute('aria-label') ?? el.textContent.trim()) === ${JSON.stringify(label)})`;
async function click(label, selector, index) {
  const item = index === undefined ? button(label, selector) : `document.querySelectorAll(${JSON.stringify(selector)})[${index}]`;
  const point = await until(() => evaluate(`(() => {
    const el=${item};
    if(!el || el.disabled) return null;
    el.scrollIntoView({block:'nearest',behavior:'instant'});
    const {x,y,width,height}=el.getBoundingClientRect();
    const pt={x:Math.round(x+width/2),y:Math.round(y+height/2)};
    return el.contains(document.elementFromPoint(pt.x,pt.y)) ? pt : null;
  })()`), label);
  if (mobile) await sleep(36);
  await pointer(point, true);
  await pointer(point, false);
}

async function screenshot(name, top = false) {
  await evaluate(embedded && !top ? "document.querySelector('#play-hopscape').scrollIntoView({block:'start',behavior:'instant'})" :
    "scrollTo({top:0,behavior:'instant'})");
  await sleep(105);
  const { data } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await fs.writeFile(new URL(`${name}-${width}.png`, out), Buffer.from(data, "base64"));
}

async function page() {
  await cdp("Page.navigate", { url: url.href });
  await until(() => evaluate(`document.readyState !== 'loading' && document.querySelector('${screen}')?.dataset.screen === 'home' && document.querySelector('${screen} canvas')?.clientWidth > 0`), "HOPSCAPE",15000);
  await sleep(180);
  if(embedded) {
    assert.equal(await evaluate("document.querySelectorAll('h1').length"),1);
    assert.match(await evaluate("document.querySelector('#hopscape-how-to-play').innerText"),/Hold Space/);
    await click("Play HOPSCAPE",playLink);
    await until(() => evaluate("location.hash === '#play-hopscape'"),"public Play anchor");
    await evaluate("document.querySelector('#play-hopscape').scrollIntoView({block:'start',behavior:'instant'})");
  }
}

async function sizing() {
  const [viewport, client, content, smallButtons] = await evaluate(`[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,
    [...document.querySelectorAll('${screen} button')].filter(b=>b.offsetHeight && b.offsetHeight<44).map(b=>b.textContent)]`);
  assert.equal(viewport, width);
  assert.equal(content, client, "No horizontal overflow");
  assert.deepEqual(smallButtons, [], "Minimum button height");
}

async function frameSample() {
  const result=await evaluate(`new Promise(resolve=>{
    const times=[];
    const tick=t=>{times.push(t); if(times.length<121) requestAnimationFrame(tick);
    else {const gaps=times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b);
    resolve({fps:Math.round(120000/(times.at(-1)-times[0])),p95ms:Math.round(gaps[113]*10)/10});}};
    requestAnimationFrame(tick);
  })`);
  assert.ok(result.fps>=28,`Animation frame rate ${JSON.stringify(result)}`);
  return result;
}

async function jump({ offset = 0, duration, keyboard = false, rapid = false, picture, perfectPoints } = {}) {
  await until(async () => (await current()) === "result" || (await runStage()) === "ready", "ready");
  assert.equal(await current(), "play");
  if(duration === undefined) await until(() => evaluate(`document.querySelector('${meter}')?.dataset.window === 'true'`), "landing window");
  if(embedded) await evaluate(`document.querySelector('${stage}').scrollIntoView({block:'nearest',behavior:'instant'})`);
  const point = await evaluate(`(() => {
    const el=document.querySelector('${stage}');
    const {x,y,width,height}=el.getBoundingClientRect();
    return {x:Math.round(x+width*.5),y:Math.round(y+height*.36)};
  })()`);
  const press = down => keyboard ? keyEvent("Space", down) : pointer(point, down);
  const started = performance.now();
  await press(true);
  if(duration===undefined || duration>=50) await until(async () => (await runStage()) === "charging", "charging", 1350, 8);
  if(rapid && keyboard) {
    await keyEvent("Space",true,true);
    await keyEvent("Space",true,true);
  }
  if(duration !== undefined) await sleep(Math.max(0, duration - (performance.now()-started)));
  else {
    await until(() => evaluate(`(() => {
      const el=document.querySelector('${meter}');
      return el?.dataset.window === 'true' && parseFloat(el.style.getPropertyValue('--charge')) >= parseFloat(el.style.getPropertyValue('--center'))+${offset}-1.6;
    })()`), "charge within the visible landing band", 1200, 8).catch(async error => {
      console.error("Landing meter", await evaluate(`document.querySelector('${meter}')?.outerHTML`));
      await press(false);
      throw error;
    });
  }
  await press(false);
  await until(async () => ["flight","falling","landing"].includes(await runStage()), "release launches a jump", 900, 9);
  if(picture) await screenshot(picture);
  if(perfectPoints) {
    const callout=await until(()=>evaluate(`(() => {
      const node=document.querySelector('[data-tone="perfect"]:not([hidden])');
      if(node?.querySelector('span')?.textContent !== '+${perfectPoints}') return null;
      return {label: node.querySelector('strong')?.textContent, combo: node.dataset.combo};
    })()`),"visible Perfect points");
    assert.equal(callout.label,"Perfect!");
    assert.equal(callout.combo,perfectPoints===400?"×2":"");
    if(perfectPoints===400) await screenshot("perfect-combo");
  }
  await until(async () => (await current())==="result" || (await runStage())==="ready", "landing or results", 2400, 24);
}

async function playLevel(level, jumps, verifyCallout = true) {
  for(let index=0; index<jumps; index++) {
    try {
      await jump({ keyboard: !mobile && (index+level)%3===1,
        rapid: level===1 && index===0, picture: verifyCallout && [1,11,19].includes(level) && index===0 ? `world-${level}-jump` : undefined,
        perfectPoints: verifyCallout && level===1 && index<2 ? 200*(index+1) : undefined });
    } catch(error) { throw new Error(`Level ${level}, jump ${index+1}: ${error.message}`); }
  }
  await until(async () => (await current()) === "result", "level results");
  assert.equal(await heading(), level===0 ? "Ready to roam" : level===24 ? "Journey complete" : "Level complete",
    `Level ${level}: ${await evaluate(`document.querySelector('${screen} section')?.innerText`)}`);
  const save=await saved();
  if(level) {
    assert.ok(save.levels[level]?.medal > 0, `Saved level ${level}`);
    clears.push({ level, ...save.levels[level] });
  } else {
    assert.equal(save.tutorial,true);
    assert.ok(save.tutorialBest>0);
  }
  await sizing();
}

async function selectWorld(index) {
  const labels=["Moon Garden","Lantern Town","Celestial Shrine"];
  const selector=`${screen} section button`;
  await until(() => evaluate(`[...document.querySelectorAll('${selector}')].some(b=>b.textContent.startsWith('${labels[index]}') && !b.disabled)`), labels[index]);
  const n=await evaluate(`[...document.querySelectorAll('${selector}')].findIndex(b=>b.textContent.startsWith('${labels[index]}'))`);
  await click(labels[index],selector,n);
  assert.equal(await heading(),labels[index]);
}

try {
  const port = await until(async () => {
    if (chrome.exitCode !== null) throw new Error(`Chrome exited with ${chrome.exitCode}`);
    return (await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8").catch(() => "")).split(/\r?\n/)[0];
  }, "Chrome DevTools port");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(tab=>tab.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{
    socket.addEventListener("open",resolve,{ once:true });
    socket.addEventListener("error",reject,{ once:true });
  });
  socket.addEventListener("message",({data})=>{
    const m=JSON.parse(data);
    if(m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
    if(m.method==="Runtime.exceptionThrown" && !isSiteScript(m.params.exceptionDetails.url)) {
      problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    }
    if(m.method==="Runtime.consoleAPICalled" && m.params.type==="error" && !isSiteScript(m.params.stackTrace?.callFrames[0]?.url)) {
      problems.push(m.params.args.map(arg=>arg.value ?? arg.description).join(" "));
    }
    if(m.method==="Network.responseReceived") {
      const {response,type}=m.params;
      if(response.status>=400 && !isSiteScript(response.url) && ["Document","Image","Stylesheet","Script","Font"].includes(type)) {
        problems.push(`${response.status} ${response.url}`);
      }
      if(type==="Image") requests.push({url:response.url,status:response.status});
    }
    if(m.method==="WebAudio.audioNodeCreated" && m.params.node.nodeType==="Oscillator") audio.oscillators++;
  });
  await Promise.all(["Runtime.enable","Network.enable","Page.enable","WebAudio.enable"].map(method=>cdp(method)));
  await cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
  await cdp("Emulation.setTouchEmulationEnabled",{enabled:mobile,maxTouchPoints:1});
  await page();
  assert.equal(await evaluate("document.querySelector('meta[name=robots]').content"), embedded?"index, follow":"noindex, nofollow");
  if(embedded) {
    assert.equal(await evaluate("document.querySelector('link[rel=canonical]').href"),"https://oeeco.com/works/hopscape");
    await until(() => evaluate("document.querySelector('.detail-hero img')?.naturalWidth > 0"),"public cover");
    await screenshot("public-work",true);
  }
  assert.match(await evaluate("document.title"), /HOPSCAPE/);
  await sizing();
  await screenshot("home");
  const menuFrame=await frameSample();
  assert.equal(audio.oscillators,0,"Audio starts only after interaction");
  await click("Begin Journey");
  const gameFrame=await frameSample();
  if (kind==="smoke" || !mobile) {
    await screenshot("tutorial");
    if(mobile) {
      if(embedded) await evaluate(`document.querySelector('${stage}').scrollIntoView({block:'nearest',behavior:'instant'})`);
      const point=await evaluate(`(() => {
        const r=document.querySelector('${stage}').getBoundingClientRect();
        return {x:Math.round(r.x+r.width*.5),y:Math.round(r.y+r.height*.4)};
      })()`);
      const scroll=await evaluate("scrollY");
      await pointer(point,true);
      await until(async()=>await runStage()==="charging","touch hold");
      await cdp("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:point.x+17,y:point.y+36}]});
      assert.equal(await evaluate("scrollY"),scroll,"Touch drag does not scroll during a jump");
      if(kind==="smoke") {
        await until(()=>evaluate(`Number(document.querySelector('${meter}').getAttribute('aria-valuenow'))>=39`),"visible crouch");
        await screenshot("frog-charging");
      }
      await cdp("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
      await until(async()=>await runStage()==="ready","cancelled touch returns to ready");
    } else {
      if(embedded) {
        await evaluate("document.querySelector('#play-hopscape').focus({preventScroll:true})");
        await keyEvent("Escape",true);
        await keyEvent("Escape",false);
        assert.equal(await current(),"play","Escape outside the player leaves gameplay alone");
        await evaluate(`document.querySelector('${stage}').focus({preventScroll:true})`);
      }
      await keyEvent("Space",true);
      await until(async()=>await runStage()==="charging","held keyboard");
      await keyEvent("Escape",true);
      await keyEvent("Escape",false);
      await keyEvent("Space",false);
      assert.equal(await heading(),"Paused");
      await click("Resume");
      await until(async()=>await runStage()==="ready","resume with no stale charge");
    }
    await jump({duration:20,keyboard:!mobile});
    assert.match(await evaluate(`document.querySelector('${screen} section').innerText`),/Too short/);
    await click("Replay");
    await jump({duration:1000,keyboard:false});
    assert.match(await evaluate(`document.querySelector('${screen} section').innerText`),/Too far/);
    await click("Replay");
    await click("Pause");
    assert.equal(await heading(),"Paused");
    await click("Settings",`${screen} section button`);
    assert.equal(await heading(),"Settings");
    await screenshot("settings");
    for(const [i,[field,value]] of [["master",.65],["music",.42],["effects",.72]].entries()) {
      await click(field,`${screen} input[type=range]`,i);
      assert.notEqual((await saved()).settings[field],value);
    }
    await click("Mute all audio",`${screen} input[type=checkbox]`,0);
    assert.equal((await saved()).settings.muted,true);
    await click("Mute all audio",`${screen} input[type=checkbox]`,0);
    assert.equal((await saved()).settings.muted,false);
    await click("Reduced motion",`${screen} input[type=checkbox]`,1);
    assert.equal((await saved()).settings.reduced,true);
    await click("Reduced motion",`${screen} input[type=checkbox]`,1);
    await click("Back");
    if(mobile) await click("Resume");
    else { await keyEvent("Escape",true); await keyEvent("Escape",false); }
    assert.equal(await current(),"play");
    await jump({offset:11,keyboard:!mobile});
    const firstScore=await evaluate(`document.querySelector('${screen} dl dd')?.textContent`);
    assert.ok(["100","150"].includes(firstScore), `Off-center jump score ${firstScore}`);
    await jump({keyboard:!mobile});
    await jump();
    assert.equal(await heading(),"Ready to roam");
    assert.ok((await saved()).tutorialBest>0);
  } else await playLevel(0,3);

  await click("Play level 1");
  const jumpCounts=[3,4,4,4,5,5,5,5,4,4,5,5,5,5,6,6,4,4,5,5,5,6,6,6];
  const last = kind==="smoke" ? 1 : 24;
  for(let id=1;id<=last;id++) {
    await playLevel(id,jumpCounts[id-1]);
    console.log(`${width}px L${id} ${JSON.stringify(clears.at(-1))}`);
    if(id===24) break;
    if(id===8 || id===16) {
      await click("Level selection");
      await click("Worlds");
      if(id===16) await screenshot("world-selection");
      await selectWorld(id/8);
      await screenshot(`world-${id/8+1}-selection`);
      await click("Next world opening level",`${screen} section button[aria-label^='Level ']`,0);
    } else await click("Continue");
  }
  if (kind==="campaign") {
    await screenshot("journey-complete");
    const final=await saved();
    assert.equal(Object.keys(final.levels).length,24);
    assert.equal(final.unlocked.length,6);
    assert.ok(final.combo>=4 && final.fragments>=8);
    await page();
    assert.deepEqual((await saved()).levels,final.levels);
    assert.deepEqual((await saved()).settings,final.settings);
    await click("Journey");
    await selectWorld(0);
    await click("Level 1 · Quiet Water");
    await playLevel(1,3,false);
    await click("HOPSCAPE main menu");
    await click("Spirit Collection6 of 6 found");
    await screenshot("collection");
    await click("Little Fox");
    assert.equal((await saved()).selected,"fox");
    await page();
    assert.equal((await saved()).selected,"fox");
    await click("EndlessBeat your best");
    await click("Start Endless");
    const seedLabel=await evaluate(`document.querySelector('${screen} section p').textContent`);
    for(let n=0;n<8;n++) await jump({keyboard:!mobile && n%2===0});
    await jump({duration:900});
    assert.equal(await heading(),"Game over");
    const endless=await saved();
    assert.ok(endless.endless>=1300 && endless.endlessCombo>=4,JSON.stringify(endless));
    await screenshot("endless-over");
    await click("Restart same seed");
    assert.equal(await evaluate(`document.querySelector('${screen} section p').textContent`),seedLabel);
    await jump();
    await page();
    assert.equal((await saved()).endless,endless.endless);
  }
  assert.deepEqual(problems,[]);
  assert.ok(requests.some(item=>item.url.endsWith("/assets/hopscape/lantern-mark.svg") && item.status===200),JSON.stringify(requests));
  const plates=kind==="campaign"?["moon-garden","lantern-town","celestial-shrine"]:["moon-garden"];
  for(const plate of plates) assert.ok(requests.some(item=>item.url.endsWith(`/assets/hopscape/${plate}.webp`) && item.status===200),`Missing art request for ${plate}`);
  assert.ok(audio.oscillators>0);
  const evidence={ url:url.href, viewport:[width,height],kind,mobile,clears,frame:{menu:menuFrame,game:gameFrame},audio,assetRequests:requests,errors:problems,save:await saved() };
  await fs.writeFile(new URL(`${kind}-${width}.json`,out),JSON.stringify(evidence,null,2)+"\n");
  console.log(`PASS ${width} ${kind}: ${JSON.stringify({menuFrame,gameFrame,oscillators:audio.oscillators,clears:clears.length})}`);
} catch(error) {
  console.error(error);
  if(socket?.readyState===WebSocket.OPEN) {
    console.error(await evaluate(`document.querySelector('${screen}')?.innerText`).catch(()=>null));
    await screenshot(`failure-${kind}`).catch(()=>null);
  }
  process.exitCode=1;
} finally {
  socket?.close();
  chrome.kill();
  await sleep(260);
  await fs.rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
}
