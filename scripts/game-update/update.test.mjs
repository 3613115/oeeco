import { test } from "node:test";
import assert from "node:assert/strict";
import { bounds, readTuning } from "../../server/glowtail/tuning.ts";
import { RULES } from "../../lib/glowtail/core.ts";
import { candidateWindowMs } from "../../server/glowtail/collision-room.ts";
import { parse, settings, webScope, games, idFor } from "./checks.mjs";
import { previousFor, rollbackTo } from "./history.mjs";
import { validateGitHub, verify } from "./providers.mjs";

test("recording a native build cannot deploy, reset settings or adopt a different revision", () => {
  const previous = crypto.randomUUID(), live = { id: crypto.randomUUID() };
  const args = ["glowtail","server","--record-github=" + previous];
  assert.equal(parse(args).github, previous);
  for (const extra of ["--deploy","--rollback=x","--set=WAIT_SECONDS=25",args[2]])
    assert.throws(() => parse([...args, extra]));
  assert.throws(() => parse(["glowtail","web",args[2]]));
  const meta = { repo:"3613115/oeeco", branch:"codex/railway-glowtail", commitHash:"sha" };
  const rows = [{ ...live, status:"SLEEPING", meta }, { id:previous, status:"REMOVED" }];
  validateGitHub(rows, live, "sha", previous);
  for (const change of [{branch:"main"},{repo:"other/oeeco"},{commitHash:"other"}])
    assert.throws(() => validateGitHub([{...rows[0],meta:{...meta,...change}},rows[1]], live, "sha", previous));
  assert.throws(() => validateGitHub(rows, live, "sha", crypto.randomUUID()));
  assert.throws(() => validateGitHub(rows, {id:previous}, "sha", previous));
});

test("production defaults, unchanged shared simulation and 100ms contract", () => {
  const copy = { ...RULES };
  assert.deepEqual(readTuning({}), { WAIT_SECONDS:30, COUNTDOWN_SECONDS:10,
    RECONNECT_SECONDS:15, MESSAGES_PER_SECOND:72, REACTION_MS:1000, REPORT_MS:5000, ACTION_MS:150 });
  const changed = readTuning({ GLOW_TUNE_WAIT_SECONDS:"23", GLOW_TUNE_COUNTDOWN_SECONDS:"6" });
  assert.equal(changed.WAIT_SECONDS,23);
  assert(Object.isFrozen(changed));
  assert.deepEqual(RULES, copy);
  assert.deepEqual([RULES.hz,RULES.sync,RULES.pace,RULES.boost,RULES.max,candidateWindowMs],[30,20,256.7,1.7,24,100]);
});

test("server refuses malformed or inconsistent settings, including accidental physics overrides", () => {
  for (const [name,[,lo,hi]] of Object.entries(bounds)) {
    for (const val of ["", " 15","1.5","1e1","NaN","Infinity","10ms","12\n",String(lo-1),String(hi+1)])
      assert.throws(() => readTuning({["GLOW_TUNE_"+name]:val}));
  }
  for (const key of ["PACE","BOOST","REWIND_MS","PICKUP","UNKNOWN"])
    assert.throws(() => readTuning({["GLOW_TUNE_"+key]:"50"}));
  assert.throws(() => readTuning({GLOW_TUNE_WAIT_SECONDS:"12",GLOW_TUNE_COUNTDOWN_SECONDS:"13"}));
});

test("manual numeric override is reproducible and can be reset", () => {
  const opts = parse(["glowtail","server","--set=WAIT_SECONDS=25"]);
  assert(!opts.deploy);
  const original = settings({},{});
  const next = settings({}, opts.set);
  assert.equal(next.values.WAIT_SECONDS,25);
  assert.notEqual(original.hash,next.hash);
  assert.deepEqual(settings(next.env,{}),next);
  assert.deepEqual(settings(next.env,{GLOW_TUNE_WAIT_SECONDS:"default"}),original);
  assert.throws(() => settings({},{GLOW_TUNE_TYPO:"default"}));
});

test("separate games, shared scope and explicit deployment switches", () => {
  assert.equal(new Set(Object.keys(games).map(idFor)).size,10);
  webScope("updraft",["lib/updraft/core.ts","public/assets/arcade/updraft.webp"]);
  assert.throws(() => webScope("updraft",["lib/game-catalog.ts"]));
  assert.throws(() => webScope("glowtail",["components/hopscape/Hopscape.tsx"]));
  webScope("platform",["lib/game-catalog.ts","components/hopscape/Hopscape.tsx"]);
  assert.equal(parse(["updraft","web","--deploy=dpl_123"]).deploy,"dpl_123");
  assert.equal(parse(["glowtail","server","--rollback=xyz"]).rollback,"xyz");
  for(const args of [["constructor"],["glowtail","web","--deploy"],["hopscape","server"],
    ["glowtail","server","--deploy","--rollback=xyz"],["glowtail","server","--set=WAIT_SECONDS=3;bad"]])
    assert.throws(()=>parse(args));
});

test("a rollback requires matching live target and last known good version", async () => {
  const opts={game:"glowtail",target:"server",rollback:"B"};
  const a={id:"A",sha:"sha1"}, b={id:"B",sha:"sha2"};
  const record={game:"glowtail",target:"server",previous:a,next:b,status:"healthy"};
  assert.deepEqual(rollbackTo(opts,b,[record]).previous,a);
  assert.throws(()=>rollbackTo(opts,a,[record]));
  assert.throws(()=>rollbackTo(opts,b,[{...record,fromUnhealthy:true}]));
  assert.throws(()=>rollbackTo({...opts,game:"updraft"},b,[record]));
  assert.throws(()=>previousFor("server",b,[]));
  assert.equal(previousFor("server",b,[record]),b);
  const failure={...record,status:"failed",failedAt:"checking"};
  assert.throws(()=>previousFor("server",b,[failure]));
  assert.equal(rollbackTo(opts,b,[failure]).previous,a);
  let attempts=0;
  await assert.rejects(verify(async()=>{ attempts++; throw Error("down"); },1));
  assert.equal(attempts,3);
});
