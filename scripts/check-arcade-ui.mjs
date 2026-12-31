import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";

const site = "http://127.0.0.1:" + Number(process.argv[2] || 3193);
const out = ".tools/qa/";
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
const results={viewports:[],errors:[],previews:[],routes:[]};
const capture=(p,file,fullPage=false)=>p.screenshot({path:out+file+".png",fullPage});
const load=async(p,url)=>{
  const response=await p.goto(site+url);
  assert.equal(response.status(),200,url);
  await p.waitForLoadState("networkidle");
  await p.evaluate(()=>document.fonts.ready);
};
async function check(p, name){
  const metrics=await p.evaluate(()=>{
    const cards=[...document.querySelectorAll(".discover .arc-card")];
    const bounds=cards.map(c=>c.getBoundingClientRect());
    const overlaps=bounds.some((a,i)=>bounds.some((b,j)=>i<j&&a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y));
    return {
      screen:[innerWidth,innerHeight],
      overflow:document.documentElement.scrollWidth-innerWidth,
      overlaps,
      covers:cards.filter(c=>c.querySelector("img").naturalWidth>0).length,
      clipped:[...document.querySelectorAll(".hero-copy,.card-copy,.arc-header nav,.arc-info>div")].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.innerText.slice(0,25))
    };
  });
  console.log(name,metrics);
  results.viewports.push({name,...metrics});
  if(metrics.overflow||metrics.overlaps||metrics.clipped.length)results.errors.push(name);
}
try{
  for(const [width,height] of [[320,568],[360,800],[390,844],[430,932],[768,1024],[1280,800],[1440,1024],[1920,1080],[844,390],[568,320]]) {
    const mobile=width<=900;
    const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
    p.setDefaultTimeout(5500);
    p.on("pageerror",err=>results.errors.push(err.message.slice(0,200)));
    await load(p,"/");
    const cards=p.locator(".discover .arc-card");
    assert.equal(await cards.count(),11);
    assert.equal(await p.locator(".last-played").count(),0);
    assert.equal(await p.locator("video").count(),0);
    await capture(p,"home-"+width);
    await capture(p,"full-"+width,true);
    await check(p,"home-"+width);
    if(width===390||width===320) {
      await p.locator(".arc-menu-toggle").tap();
      await p.locator("#arc-links a[href='/account']").waitFor();
      await capture(p,"menu-"+width);
      await p.locator(".arc-menu-toggle").tap();
      await p.locator(".arc-nav-search").tap();
      await p.locator("dialog input").fill("mini putt");
      await p.locator("dialog [data-game='thimble-greens']").waitFor();
      await p.locator("dialog img.arc-cover").first().evaluate(img=>img.decode());
      await capture(p,"search-"+width);
      await p.locator(".arc-close").tap();
      await p.locator(".card-hero").tap();
      await p.locator(".arc-launch").waitFor();
      await p.waitForTimeout(500);
      await check(p,"detail-"+width);
      await capture(p,"detail-"+width,true);
      await p.goBack();
      await p.locator(".card-hero").waitFor();
      await p.goForward();
      await p.locator(".arc-launch").waitFor();
      assert.equal(await p.evaluate(()=>localStorage.getItem("oeeco.last-game.v1")),null);
      if(width===390) {
        await p.locator(".arc-launch").tap();
        const frame=p.frameLocator(".arc-player iframe");
        await frame.locator('[data-act="solo"]').tap();
        await p.waitForFunction(()=>localStorage.getItem("oeeco.last-game.v1")==="glowtail");
        await p.setViewportSize({width:844,height:390});
        await p.waitForTimeout(650);
        const box=await p.locator(".arc-player iframe").boundingBox();
        assert(box.y>=-1 && box.y+box.height<=391,JSON.stringify(box));
        await capture(p,"rotated");
        await check(p,"rotated");
        await p.setViewportSize({width:390,height:844});
        await load(p,"/");
        await p.locator(".last-played").waitFor();
        await capture(p,"mobile-recent");
      }
    }
    await p.close();
  }
  const p=await browser.newPage({viewport:{width:1440,height:960}});
  p.setDefaultTimeout(5500);
  p.on("pageerror",err=>results.errors.push(err.message));
  await load(p,"/");
  const cards=p.locator(".discover .arc-card");
  const ids=await cards.evaluateAll(items=>items.map(item=>item.dataset.game));
  assert.equal(new Set(ids).size,11);
  for(const id of ids){
    const card=p.locator('.discover [data-game="'+id+'"]');
    await card.hover();
    await card.locator(".is-playing").waitFor();
    assert.equal(await p.locator("video").count(),1);
    assert(await card.locator("video").evaluate(v=>v.muted&&!v.paused));
    results.previews.push(id);
    await p.mouse.move(5,5);
    await p.locator("video").waitFor({state:"detached"});
  }
  await p.emulateMedia({reducedMotion:"reduce"});
  await cards.first().hover();
  await p.waitForTimeout(550);
  assert.equal(await p.locator("video").count(),0);
  await p.locator(".arc-nav-search").click();
  const query=p.locator("dialog input");
  for(const [term,id] of [["tower defence","reactor-td"],["mini putt","thimble-greens"],["friends","glowtail"],["light reflection","prism-relay"],["frog jumping","hopscape"],["port tycoon","little-harbor"],["glider","updraft"]]){
    await query.fill(term);
    await p.locator('dialog [data-game="'+id+'"]').waitFor();
  }
  await query.fill("unknown putt");
  await p.getByText("Try these games").waitFor();
  assert.equal(await p.locator("dialog a").first().getAttribute("data-game"),"thimble-greens");
  await p.keyboard.press("Escape");
  assert(await p.locator(".arc-nav-search").evaluate(e=>e===document.activeElement));
  await load(p,"/categories/game");
  await p.getByRole("button",{name:"Strategy",exact:true}).click();
  assert.equal(await p.locator(".arc-directory a").count(),2);
  await p.getByRole("button",{name:"All games",exact:true}).click();
  assert.equal(await p.locator(".arc-directory a").count(),11);
  for(const id of ids){
    await load(p,"/");
    await p.locator('.discover [data-game="'+id+'"]').click();
    await p.locator(".arc-launch").waitFor();
    assert.equal(new URL(p.url()).pathname,"/works/"+id);
    await p.waitForFunction(id=>document.title && document.querySelector("link[rel=canonical]")?.href.endsWith("/works/"+id),id);
    const meta=await p.evaluate(()=>({
      title:document.title, h1:[...document.querySelectorAll("h1")].map(x=>x.innerText),
      canonical:document.querySelector("link[rel=canonical]")?.href,
      description:document.querySelector('meta[name=description]')?.content,
      og:document.querySelector('meta[property="og:image"]')?.content,
      twitter:document.querySelector('meta[name="twitter:image"]')?.content,
      schema:[...document.querySelectorAll('script[type="application/ld+json"]')].map(x=>JSON.parse(x.textContent)).find(x=>x["@type"]==="VideoGame")
    }));
    results.routes.push(meta);
    assert.equal(meta.h1.length,1);
    assert.equal(meta.title.match(/oeeco/ig)?.length,1);
    assert.equal(meta.h1[0],meta.schema.name);
    assert.equal(meta.canonical,"https://oeeco.com/works/"+id);
    assert.equal(meta.og,meta.schema.image);
    assert.equal(meta.twitter,meta.og);
    assert(meta.description);
    assert.equal(await p.evaluate(()=>localStorage.getItem("oeeco.last-game.v1")),null);
    if(id==="reactor-td"){
      await p.locator(".arc-tags button").first().click();
      await p.locator("dialog [data-game='reactor-td']").waitFor();
      await p.keyboard.press("Escape");
      await p.getByText("Report a problem",{exact:true}).click();
      await p.locator(".report-modal").waitFor();
      await p.locator('[aria-label="Close report dialog"]').click();
    }
  }
  for(const path of ["/account","/creator","/upload","/latest","/rank"]){
    await load(p,path);
    console.log(path,await p.locator("h1").first().innerText());
  }
  console.log("Completed", results.errors);
  assert.deepEqual(results.errors,[]);
}finally{
  fs.writeFileSync(out+"ui.json",JSON.stringify(results,null,2));
  await browser.close();
}
