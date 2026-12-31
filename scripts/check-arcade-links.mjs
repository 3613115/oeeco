import assert from "node:assert/strict";
import fs from "node:fs";

const base="http://127.0.0.1:"+Number(process.argv[2]||3193);
const get=async path=>fetch(base+path,{redirect:"manual"});
const sitemap=async()=> (await get("/sitemap.xml")).text();
const xml=await sitemap();
const paths=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const issues=[],links=new Set(),checked=new Set();
assert.equal(paths.length,new Set(paths).size);
assert(paths.every(path=>!path.includes("?")));
for(const path of paths) {
  const r=await get(path);
  const s=(await r.text()).replace(/<script[\s\S]*?<\/script>/g,"");
  if(!r.ok || !s.includes('rel="canonical" href="https://oeeco.com'+(path==="/"?"":path)+'"')) issues.push([path,r.status,"canonical"]);
  if(path==="/" && (new Set([...s.matchAll(/href="\/works\/([a-z0-9-]+)"/g)].map(m=>m[1]))).size!==11)issues.push("SSR game count");
  if(path.includes("best-ai-made-browser-games-to-study")) for(const id of ["hopscape","thimble-greens"])assert(s.includes("/works/"+id));
  if(path.includes("one-button-dodge-first-minute-review")) assert(s.includes("/works/2945fae1-c5c1-4943-80a0-6534bbca3bcd"));
  for(const m of s.matchAll(/<a\b[^>]*?href="(\/[^"]*)"/g)) links.add(m[1].split("#")[0]);
  checked.add(path);
}
const redirects=[];
for(const path of links) {
  if(checked.has(path)) continue;
  const r=await get(path);await r.body?.cancel();
  if(r.status>=400)issues.push([path,r.status]);
  if(r.status>=300&&r.status<400) redirects.push([path,r.headers.get("location")]);
}
const games=await (await get("/api/games/catalog")).json();
for(const game of games) {
  const r=await get("/play/"+game.id);
  assert([307,308].includes(r.status));
  assert.equal(r.headers.get("location"),"/works/"+game.id+"#play-"+game.id);
  await r.body?.cancel();
}
assert.equal((await get("/works/no-such-game")).status,404);
assert.equal((await get("/not-a-page")).status,404);
assert((await (await get("/robots.txt")).text()).includes("https://oeeco.com/sitemap.xml"));
assert((await (await get("/?q=golf")).text()).includes("noindex"));
assert.equal(await sitemap(),xml);
const report={sitemap:paths.length,links:links.size,redirects,issues,games:games.length};
console.log(report);
fs.writeFileSync(".tools/qa/links.json",JSON.stringify(report,null,2));
assert.deepEqual(issues,[]);
