import assert from "node:assert/strict";
import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { cmd, idFor, sha256 } from "./checks.mjs";

const project = "0ade614a-7d88-46aa-b132-0366d3d77bb1";
const environment = "3a54d15d-328c-4c35-8df4-2f7fe6a1778a";
const service = "c95204c1-9262-4261-bfe7-8005a9f59292";
const host = "https://glowtail-accounts-production.up.railway.app";
const site = "https://oeeco.com";
const team = "team_VhXABIwl7OLPOMreXYCw2zBX";
const webProject = "prj_VDKf6m3uM4vumb2imtrG1ZxIrUDl";
const railTarget = ["--project", project, "--environment", environment, "--service", service];
const active = s => ["SUCCESS", "SLEEPING"].includes(s);
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const dpl = /^dpl_[A-Za-z0-9]+$/;
const exec = (args, cwd) => {
  const raw = cmd(process.env.RAILWAY_BIN || "railway", args, { cwd, timeout: 180000 });
  try { return JSON.parse(raw); } catch { throw Error("Cannot read Railway JSON"); }
};
const list = () => exec(["deployment","list",...railTarget,"--limit","30","--json"]);
function deployment(id) {
  assert(uuid.test(id));
  const row = exec(["api", "query Status($id:String!){deployment(id:$id){id projectId serviceId environmentId status canRollback}}", "--var","id="+id]).data?.deployment;
  assert(row?.id === id && row.projectId === project && row.environmentId === environment &&
    row.serviceId === service, "Railway project/environment/service mismatch");
  return row;
}

async function vercel(route, method = "GET") {
  const token = process.env.VERCEL_TOKEN;
  assert(token, "Set VERCEL_TOKEN for Vercel operations");
  const response = await fetch("https://api.vercel.com" + route + "?teamId=" + team, {
    method, redirect: "error", signal: AbortSignal.timeout(25000),
    headers: { Authorization: "Bearer " + token },
  });
  assert(response.ok, "Vercel HTTP " + response.status);
  if (method === "GET") return response.json();
}
async function webDeployment(id) {
  assert(id === "oeeco.com" || dpl.test(id));
  const item = await vercel("/v13/deployments/" + id);
  const sha = item.gitSource?.sha ?? item.meta?.githubCommitSha;
  assert(item.projectId === webProject && item.target === "production" &&
    item.readyState === "READY" && /^[a-f0-9]{40}$/.test(sha) &&
    (id === "oeeco.com" || item.id === id), "Expected a ready OEECO production build");
  return { id: item.id, sha };
}

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), cache: "no-store" });
  assert(response.ok, "Health check HTTP " + response.status);
  return response;
}
export async function health(target, game, version) {
  if (target === "server") {
    const data = await (await get(host + "/ready")).json();
    assert(data.ready && (!version.hash || (version.hash === data.tuning && data.build === version.build)),
      "Wrong Railway build or tuning");
    const boards = await (await get(host + "/scores")).json();
    assert(Array.isArray(boards) && boards.length === 4 && boards.every(Array.isArray), "Score read failed");
  } else {
    const catalog = await (await get(site + "/api/games/catalog")).json();
    assert(Array.isArray(catalog) && catalog.length);
    if (game !== "platform") {
      assert(catalog.some(g => g.id === idFor(game)), "Game missing from catalog");
      await get(site + "/works/" + idFor(game));
    }
    if (game === "glowtail" || game === "platform") {
      const cfg = await (await get(site + "/api/glowtail/config")).json();
      assert(cfg.api === host && cfg.server === host, "Wrong server");
      await get(site + "/glowtail/index.html");
    }
  }
}

export async function current(target) {
  if (target === "web") return webDeployment("oeeco.com");
  const rows = list();
  const row = rows.find(d => !["FAILED","REMOVED","SKIPPED","CANCELED"].includes(d.status));
  assert(row && active(row.status), "No stable Railway deployment or deployment pending");
  const live = deployment(row.id);
  assert(active(live.status) && live.canRollback, "Railway rollback unavailable");
  return { id: live.id };
}

// Read-only. A GitHub build has already gone live, so uploading again would restart rooms.
export function validateGitHub(rows, live, sha, previousId) {
  const [head, previous] = rows.filter(d => !["FAILED","SKIPPED","CANCELED"].includes(d.status));
  assert(head?.id === live.id && active(head.status) && head.meta?.commitHash === sha &&
    head.meta?.repo === "3613115/oeeco" && head.meta?.branch === "codex/railway-glowtail",
    "Expected the deployed GLOWTAIL GitHub revision");
  assert(uuid.test(previousId) && previous?.id === previousId && previous.status === "REMOVED" &&
    previousId !== live.id, "Previous deployment does not match");
}

export function githubPrevious(live, sha, previousId) {
  validateGitHub(list(), live, sha, previousId);
  assert(deployment(previousId).canRollback, "Previous deployment is no longer available");
  return { id: previousId };
}

export async function switchVersion(opts, record, dir, save) {
  const { target, game, rollback } = opts;
  const { previous, next } = record;
  if (target === "web") {
    assert.equal((await webDeployment(next.id)).sha, next.sha, "Web SHA mismatch");
    assert.notEqual(next.id, previous.id);
  } else if (rollback) {
    assert(deployment(next.id).canRollback, "Previous deployment is no longer available");
  } else {
    assert.deepEqual(fs.readdirSync(dir).sort(), ["Dockerfile", "server.cjs"]);
    for (const file of ["Dockerfile", "server.cjs"]) {
      assert(fs.lstatSync(dir + "/" + file).isFile());
      assert.equal(sha256(dir + "/" + file), record.hashes[file], "Changed artifact");
    }
  }
  assert.equal((await current(target)).id, previous.id, "Live version changed, refusing to overwrite");
  record.status = "switching";
  save();
  if (target === "web") {
    await vercel("/v10/projects/" + webProject + "/promote/" + next.id, "POST");
  } else if (rollback) {
    const ok = exec(["api", "mutation Restore($id:String!){deploymentRollback(id:$id)}", "--var","id="+next.id]);
    assert(ok.data?.deploymentRollback, "Rollback not accepted");
  } else {
    const result = exec(["up",".","--path-as-root","--no-gitignore",...railTarget,
      "--detach","--json","--message","GLOWTAIL " + next.sha + " " + record.version], dir);
    assert(uuid.test(result.deploymentId), "Missing deployment ID");
    next.id = result.deploymentId;
  }
  record.status = "checking";
  save();
  for (let n = 0; n < 80; n++) {
    await sleep(4000);
    if (target === "server") {
      const rows = list();
      const status = rows.find(d => d.id === next.id)?.status;
      if (["FAILED","CRASHED","CANCELED"].includes(status)) throw Error("Railway " + status);
      if (!active(status) || rows.find(d => active(d.status))?.id !== next.id) continue;
    } else if ((await webDeployment("oeeco.com")).id !== next.id) continue;
    await verify(() => health(target, game, next));
    assert.equal((await current(target)).id, next.id);
    return;
  }
  throw Error("Deployment timed out. Inspect recorded IDs before retrying");
}

export async function verify(check, delay = 2500) {
  for (let attempt = 1; ; attempt++) {
    try { return await check(); }
    catch (error) {
      if (attempt >= 3) throw error;
      await sleep(delay);
    }
  }
}
