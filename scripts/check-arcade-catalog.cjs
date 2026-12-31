// node --require tsx/cjs scripts/check-arcade-catalog.cjs [port]
const assert = require("node:assert/strict");
const {arrangeGames, searchGames} = require("../lib/game-discovery.ts");
async function check(){
  const games = await (await fetch("http://127.0.0.1:"+Number(process.argv[2]||3193)+"/api/games/catalog")).json();
  assert.equal(games.length,11);
  const {hero, scenes, action, more} = arrangeGames(games);
  assert.equal(hero.id,"glowtail");
  assert.deepEqual(scenes.map(g=>g.id),["reactor-td","thimble-greens","little-harbor"]);
  assert.deepEqual(action.map(g=>g.title),["HOPSCAPE","UPDRAFT","One Button Dodge","Neon Drift Dodge"]);
  assert.deepEqual(more.map(g=>g.title),["Prism Relay","Orbital Salvage","Collector"]);
  const reduced = games.filter(g=>g!==hero);
  assert.equal(arrangeGames(reduced).hero.id,"reactor-td");
  assert.equal(arrangeGames([]).hero,undefined);
  for (const size of [1,10,12,20,50]){
    const catalog = reduced.slice(0,size);
    while(catalog.length<size) {
      const id = "new-"+catalog.length;
      catalog.push({id,title:id,tags:[catalog.length%2?"action":"new style"],summary:id,cover:""});
    }
    const next = arrangeGames(catalog);
    const output = [next.hero,...next.scenes,...next.action,...next.more];
    assert.deepEqual(output.map(g=>g.id).sort(),catalog.map(g=>g.id).sort());
  }
  for (const g of games) {
    for (const term of [g.title,...g.tags]) assert(searchGames(games,term).results.includes(g),term);
  }
  console.log("Catalog order, visibility fallback, empty list, 1/10/12/20/50 entries and title/tag searches passed.");
}
check().catch(err=>{console.error(err);process.exitCode=1});
