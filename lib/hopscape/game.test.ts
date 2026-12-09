import assert from "node:assert/strict";
import { test } from "node:test";
import { accuracyPercent, beginCharge, cancelCharge, CHARGE_MS, chargeFraction, chargeGuide, createRun, currentPlatform,
  medal, nextPlatform, reachable, release, stepRun, type Event, type Run } from "./game";
import { levels, tutorial } from "./levels";
import { claim, freshSave, nextLevel, readSave, recordRun } from "./save";

function tick(run: Run, n: number, events: Event[] = []) {
  for (let i=0;i<n;i++) stepRun(run,events);
  return events;
}

function headToCenter(run: Run, bias=0) {
  assert.equal(beginCharge(run),true);
  tick(run,29);
  for (let i=0;i<250 && !chargeGuide(run)?.solid;i++) stepRun(run,[]);
  const guide=chargeGuide(run)!;
  assert.equal(guide.solid,true);
  assert.ok(release(run, (guide.center+bias)*CHARGE_MS));
  const events=tickUntilSettled(run);
  assert.ok(events.some(event=>event.type==="perfect" || event.type==="land"), JSON.stringify({level:run.level,current:run.current,events}));
  return events;
}

function tickUntilSettled(run: Run) {
  const events: Event[]=[];
  for(let i=0;i<200;i++) {
    stepRun(run,events);
    if(!["flight","falling","landing"].includes(run.stage)) return events;
  }
  assert.fail("Jump did not settle");
}

test("tutorial and 24 authored courses have reachable sequences and finish by center jumps",()=>{
  assert.deepEqual(levels.map(level=>level.id),Array.from({length:24},(_,i)=>i+1));
  for(const level of [tutorial,...levels]) {
    const run=createRun(level);
    for(const [i,p] of run.platforms.entries()) if(i) assert.ok(reachable(run.platforms[i-1],p),`Level ${level.id} step ${i}`);
    for (const _ of level.steps) headToCenter(run);
    assert.equal(run.stage,"complete");
    assert.equal(run.stats.perfect,level.steps.length);
    assert.equal(medal(run.stats),3);
    assert.equal(accuracyPercent(run.stats),100);
  }
});

test("fixed-step trajectories, scoring, combo reset, and geometry-based fragments",()=>{
  const fixed=createRun(levels[2]), batch=createRun(levels[2]);
  for(const run of [fixed,batch]) {
    beginCharge(run); tick(run,18); release(run,chargeGuide(run)!.center*CHARGE_MS);
  }
  const first=tick(fixed,120), second: Event[]=[];
  for(const n of [1,16,1,38,9,13,42]) tick(batch,n,second);
  assert.deepEqual(batch,fixed);
  assert.deepEqual(first,second);
  assert.equal(fixed.stats.score,250);
  assert.deepEqual(first.map(event=>event.type),["light","perfect"]);
  headToCenter(fixed);
  assert.equal(fixed.stats.score,650);
  headToCenter(fixed,.115);
  assert.equal(fixed.stats.streak,0);
  assert.equal(fixed.stats.combo,2);
  assert.equal(fixed.stats.jumps,3);
  assert.equal(fixed.stats.perfect,2);
  assert.ok(accuracyPercent(fixed.stats)<100);
  const miss=createRun(levels[2]);
  beginCharge(miss); release(miss,0); tickUntilSettled(miss);
  assert.equal(miss.stats.lights,0);
  assert.equal(miss.miss,"short");
  const missLong=createRun(tutorial);
  beginCharge(missLong); release(missLong,2000); tickUntilSettled(missLong);
  assert.equal(missLong.miss,"long");
  assert.equal(chargeFraction(-10),0);
  assert.equal(chargeFraction(2000),1);
  beginCharge(batch); cancelCharge(batch);
  assert.equal(batch.stage,"ready");
  assert.equal(release(batch,430),null);
});

test("moving targets land at the marked lead and a closed fading stone fails distinctly",()=>{
  const run=createRun(levels[16]);
  headToCenter(run);
  assert.equal(nextPlatform(run)?.surface,"phase");
  for(let i=0;i<250 && chargeGuide(run)?.solid;i++) tick(run,1);
  assert.equal(chargeGuide(run)?.solid,false);
  beginCharge(run); release(run,chargeGuide(run)!.center*CHARGE_MS);
  tickUntilSettled(run);
  assert.equal(run.miss,"faded");
  const lift=createRun(levels[8]);
  headToCenter(lift);
  assert.ok(nextPlatform(lift)?.move);
  headToCenter(lift);
  assert.equal(lift.stats.perfect,2);
  const spring=createRun(levels[17]);
  headToCenter(spring);
  beginCharge(spring); release(spring,chargeGuide(spring)!.center*CHARGE_MS);
  assert.equal(currentPlatform(spring).surface,"bounce");
  assert.ok(spring.flight!.landing > .75);
});

const seeds=[0,1,2,7,42,99,2026,65535,874501,2147483647,4000000000,4294967295];
function trace(seed: number) {
  const run=createRun(null,seed), lengths: number[]=[], radii: number[]=[];
  const sequence=[];
  for(let i=0;i<256;i++) {
    const source=currentPlatform(run), target=nextPlatform(run)!;
    assert.ok(reachable(source,target),`seed ${seed} step ${i+1}`);
    assert.ok(run.platforms.length<=9);
    lengths.push(Math.hypot(target.x-source.x,target.y-source.y));
    radii.push(target.radius);
    sequence.push([target.x,target.y,target.radius,target.z,target.move,target.surface,!!target.light]);
    headToCenter(run);
  }
  const average=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
  assert.ok(average(lengths.slice(-40))>average(lengths.slice(0,12))+35);
  assert.ok(average(radii.slice(-40))<average(radii.slice(0,12))-11);
  assert.ok(sequence.slice(8).filter(p=>Number(p[4])>0).length>3);
  assert.equal(run.stats.perfect,256);
  assert.equal(run.stats.combo,256);
  assert.equal(run.stats.score,200+400+600+800+252*1000+50*run.stats.lights);
  return sequence;
}

test("12 Endless seeds are reproducible and reachable for 256 jumps each",()=>{
  for(const seed of seeds) assert.deepEqual(trace(seed),trace(seed));
  assert.notDeepEqual(trace(1),trace(2));
});

test("versioned saves round-trip, normalize malformed fields, and keep genuine achievements",()=>{
  assert.deepEqual(readSave("{bad"),freshSave());
  assert.deepEqual(readSave('{"version":0,"fragments":500}'),freshSave());
  const malformed=readSave('{"version":1,"selected":"missing","settings":{"master":200},"claimed":["bad", "1:2", "1:2"]}');
  assert.equal(malformed.settings.master,1);
  assert.equal(malformed.selected,"lantern");
  assert.deepEqual(malformed.claimed,["1:2"]);
  let save=freshSave();
  for(const level of [tutorial,...levels]) {
    const run=createRun(level);
    for(const _ of level.steps) for(const event of headToCenter(run)) {
      if(event.type==="light") {
        save=claim(save,run,event.id!);
        assert.equal(claim(save,run,event.id!),save);
      }
    }
    save=recordRun(save,run);
    assert.equal(nextLevel(save),level.id+1);
  }
  assert.equal(save.unlocked.length,6);
  assert.ok(save.tutorial && save.fragments>=8);
  assert.ok(save.tutorialBest>0);
  save.selected="celestial";
  assert.deepEqual(readSave(JSON.stringify(save)),save);
  const early=createRun(levels[0]);
  headToCenter(early);
  headToCenter(early);
  beginCharge(early);
  release(early,chargeGuide(early)!.center*CHARGE_MS);
  while(early.stage==="flight") stepRun(early,[]);
  assert.equal(early.stage,"landing");
  assert.equal(nextLevel(recordRun(freshSave(),early)),2);
});
