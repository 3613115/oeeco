import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { check, settings, sha256 } from "./checks.mjs";
import { smoke } from "./smoke.mjs";

// No provider imports. Run real packages against a loopback lobby, then reuse the first image inputs.
const steps = [];
const original = settings({}, {});
const candidate = settings({}, { GLOW_TUNE_WAIT_SECONDS: "25" });
const before = await check("glowtail", "server", null, original, steps);
const digest = dir => ["Dockerfile", "server.cjs"].map(file => sha256(path.join(dir, file)));
const saved = digest(before);
const after = await check("glowtail", "server", null, candidate, steps);
assert.notEqual(before, after);
assert.match(fs.readFileSync(path.join(after,"Dockerfile"), "utf8"), /^ENV GLOW_TUNE_WAIT_SECONDS=25$/m);
assert.deepEqual(digest(before), saved);
assert.equal(digest(after)[1], saved[1]);
await smoke(before, original);
console.log("Local restore passed:", original.values.WAIT_SECONDS, "->", candidate.values.WAIT_SECONDS,
  "->", original.values.WAIT_SECONDS, "seconds. Original files unchanged.");
