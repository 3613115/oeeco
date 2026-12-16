import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parse, git, check, settings, serverFile, sha256, webScope } from "./checks.mjs";
import { current, githubPrevious, health, switchVersion, verify } from "./providers.mjs";
import { baseline, previousFor, rollbackTo } from "./history.mjs";

async function main() {
  if (process.argv.length === 2 || process.argv.includes("--help")) {
    console.log("game:update -- <game|platform> web [--deploy=dpl_...]\n" +
      "game:update -- glowtail server [--set=WAIT_SECONDS=25] [--deploy]\n" +
      "game:update -- glowtail server --record-github=<previous-deployment-id>\n" +
      "game:update -- <game> <web|server> --rollback=<current-deployment-id>");
    return;
  }
  const opts = parse(process.argv.slice(2));
  const { game, target, deploy, rollback, github } = opts;
  const root = path.resolve(".tools/game-updates");
  const version = new Date().toISOString().replace(/[:.]/g, "-") + "-" + crypto.randomUUID().slice(0,8);
  const folder = path.join(root, version);
  fs.mkdirSync(folder, { recursive: true });
  const receipt = path.join(folder, "update.json");
  const sha = git("rev-parse", "HEAD");
  const record = {
    version, game, target, action: rollback ? "rollback" : github ? "github" : deploy ? "deploy" : "local",
    started: new Date().toISOString(), status: "preparing", runner: sha, files: [], tests: [],
    previous: null, next: { sha, id: target === "web" && deploy || null },
  };
  function save() {
    fs.writeFileSync(receipt + ".tmp", JSON.stringify(record, null, 2) + "\n");
    fs.renameSync(receipt + ".tmp", receipt);
  }
  const lock = path.join(root, "deploy.lock");
  let locked = false;
  try {
    if (deploy || rollback || github) {
      fs.writeFileSync(lock, version, { flag: "wx" });
      locked = true;
      assert(!git("status","--porcelain","--untracked-files=all"), "Publish only from a clean checkout");
      assert(!Object.keys(process.env).some(k => k.startsWith("GLOW_TUNE_")), "Use --set for a recorded override");
      const live = await current(target);
      const history = fs.readdirSync(root).filter(name => /^\d{4}-/.test(name)).sort().reverse()
        .map(name => path.join(root, name, "update.json")).filter(file => fs.existsSync(file))
        .map(file => JSON.parse(fs.readFileSync(file, "utf8"))).filter(x => x.target === target && x.action !== "local");
      if (rollback) {
        const source = rollbackTo(opts, live, history);
        record.previous = source.next;
        record.next = source.previous;
        record.files = source.files;
        record.reverts = source.version;
        record.fromUnhealthy = source.status !== "healthy";
      } else if (github) {
        record.previous = previousFor(target, githubPrevious(live, sha, github), history);
        record.next.id = live.id;
      } else {
        record.previous = previousFor(target, live, history);
        await verify(() => health(target, game, record.previous));
      }
    }
    if (!rollback) {
      const base = record.previous?.sha ??
        (git("status","--porcelain") || sha === baseline ? sha : git("rev-parse","HEAD^"));
      if (deploy || github) git("merge-base", "--is-ancestor", base, sha);
      const changes = [git("diff","--no-renames","--name-only","-z",base,"--"),
        git("ls-files","--others","--exclude-standard","-z")].flatMap(s => s.split("\0")).filter(Boolean);
      record.files = [...new Set(changes)].sort();
      record.base = base;
      if (target === "server") {
        record.inputs = record.files.filter(serverFile);
      } else if (deploy) {
        webScope(game, record.files);
      }
      const local = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith("GLOW_TUNE_")));
      const policy = target === "server" ? settings(github ? {} : record.previous?.env ?? local, opts.set) : undefined;
      if (policy) Object.assign(record.next, policy);
      record.status = "testing";
      save();
      const dir = await check(game, target, path.join(folder,"build"), policy, record.tests);
      record.artifact = path.relative(root, dir);
      if (policy) {
        record.next.build = policy.build;
        record.hashes = Object.fromEntries(["Dockerfile","server.cjs"].map(f => [f, sha256(path.join(dir,f))]));
        if (deploy) assert(record.inputs.length || record.previous.hash !== policy.hash, "No server changes");
      }
      if (!deploy && !github) {
        record.status = "local-pass";
        console.log("Local checks passed. No deployment.");
        return;
      }
      assert(git("rev-parse","HEAD") === sha && !git("status","--porcelain"), "Checkout changed during build");
      if (github) {
        record.status = "checking";
        save();
        await verify(() => health(target, game, record.next));
        assert.equal((await current(target)).id, record.next.id);
      } else await switchVersion(opts, record, dir, save);
    } else {
      await switchVersion(opts, record, null, save);
    }
    record.status = "healthy";
    record.tests.push({ name: "live deployment ID + HTTP health", passed: true });
    console.log("Healthy",record.next.id, "previous",record.previous.id);
  } catch (error) {
    record.failedAt = record.status;
    record.status = "failed";
    record.failure = error.code ?? error.name;
    if (record.failedAt === "checking" && record.next.id)
      console.error("Verify live ID before rollback:", record.next.id, "previous:", record.previous?.id);
    if (record.failedAt === "checking")
      record.tests.push({name:"live deployment ID + HTTP health", passed:false});
    throw error;
  } finally {
    record.finished = new Date().toISOString();
    save();
    if (locked) fs.unlinkSync(lock);
    console.log("Receipt", receipt);
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
