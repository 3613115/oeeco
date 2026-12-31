import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";

const site = "http://127.0.0.1:" + Number(process.argv[2] || 3193);
const out = ".tools/qa/";
fs.mkdirSync(out, {recursive:true});
const targets = {
  home: "", "reactor-td": "Start game", glowtail: "Solo Arena", "thimble-greens": "Tee off",
  hopscape: "Begin Journey", "little-harbor": "New Game", updraft: "Start Game", "prism-relay": "Start Game"
};
const report = {};
for (const [id,label] of Object.entries(targets)) {
  if (process.argv[3] && !process.argv.slice(3).includes(id)) continue;
  const browser = await chromium.launch({channel:"chrome",headless:true});
  const page = await browser.newPage({ viewport: {width:1440,height:960} });
  page.setDefaultTimeout(8500);
  const log = report[id] = {errors:[], network:[]};
  page.on("pageerror", err => log.errors.push(err.message));
  page.on("response", r => {if(r.status()>=400) log.errors.push([r.status(),r.url()])});
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  const names = new Map();
  cdp.on("Network.responseReceived", r => names.set(r.requestId,r.response.url.startsWith("data:") ? "(inline)" : r.response.url.replace(site,"")));
  cdp.on("Network.loadingFinished", r => {
    if(names.has(r.requestId)) log.network.push([names.get(r.requestId),r.encodedDataLength]);
  });
  const total = () => log.network.reduce((n,[,bytes])=>n+bytes,0);
  const key = "oeeco.last-game.v1";
  const last = () => page.evaluate(k => localStorage.getItem(k),key);
  try {
    await page.goto(site+(id==="home"?"/":"/works/"+id));
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    log.initial=total();
    assert.equal(await last(),null);
    if(id==="home"){
      assert(!log.network.some(([url])=>/\.mp4|\/game[.-].*js|\/glowtail\/|\/reactor-td\//.test(url)));
      log.pass=true;
    } else {
      if(["glowtail","reactor-td","thimble-greens"].includes(id)) await page.screenshot({path:out+id+"-detail.png",fullPage:true});
      await page.locator(".arc-launch").click();
      const game = ["glowtail","reactor-td"].includes(id) ? page.frameLocator(".arc-player iframe") : page.locator(".arc-player-content");
      const start = game.getByRole("button",{name:new RegExp(label,"i")}).first();
      await start.waitFor({state:"visible"});
      await page.waitForTimeout(800);
      log.menu=total();
      assert.equal(await last(),null);
      await start.click();
      await page.waitForFunction(k=>!!localStorage.getItem(k),key);
      await page.waitForTimeout(2600);
      assert.equal(await last(),id);
      log.total=total();
      log.startBytes=log.total-log.initial;
      log.localKeys=await page.evaluate(()=>Object.keys(localStorage));
      await page.screenshot({path:out+id+"-playing.png"});
      if(id==="reactor-td"||id==="little-harbor"){
        if(id==="reactor-td"){
          await game.locator('[data-act="start"]:visible').click();
          await page.waitForFunction(()=>!!localStorage.getItem("oeeco.reactor-td.campaign.v2"));
          await page.goto(site);
          await page.goto(site+"/works/reactor-td");
        } else await page.reload();
        await page.locator(".arc-launch").click();
        const resume=game.getByRole("button",{name:/Continue/i}).first();
        log.resume=await resume.innerText();
        await resume.click();
        await resume.waitFor({state:"hidden"});
      }
      if(id==="updraft"){
        await page.locator('.arc-player-bar button[aria-label="Fullscreen"]').click();
        await page.waitForFunction(()=>!!document.fullscreenElement);
        await page.locator('.arc-player-bar button[aria-label="Exit fullscreen"]').click();
        await page.waitForFunction(()=>!document.fullscreenElement);
        log.fullscreen=true;
      }
      await page.goto(site);
      await page.locator('.last-played[href="/works/'+id+'"]').waitFor();
      await page.screenshot({path:out+"return-"+id+".png"});
      assert.equal(log.errors.length,0);
      log.pass=true;
    }
  } catch(e) {
    log.failure=e.message.slice(0,400);
    await page.screenshot({path:out+id+"-failure.png"}).catch(()=>{});
    process.exitCode=1;
  } finally {
    await browser.close();
    fs.writeFileSync(out+"launch"+(process.argv[3]||"")+".json",JSON.stringify(report,null,2));
    const {network,...main}=log;console.log(id,main);
  }
}
