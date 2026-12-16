import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { build } from "esbuild";
import { readTuning, fingerprint } from "../../server/glowtail/tuning.ts";
import { buildAccounts } from "../glowtail/railway.mjs";
import { smoke } from "./smoke.mjs";

export const games = {
  glowtail: "glowtail/Glowtail",
  updraft: "updraft/Updraft",
  "thimble-greens": "thimble-greens/ThimbleGreens",
  "little-harbor": "little-harbor/LittleHarbor",
  hopscape: "hopscape/Hopscape",
  "prism-relay": "prism-relay/PrismRelay",
  "orbital-salvage": "OrbitalSalvage",
  "one-button-dodge": "OneButtonDodgeGame",
  collector: null,
  "neon-drift-dodge": null,
};
const demos = JSON.parse(fs.readFileSync("lib/game-preview-catalog.json", "utf8"));
const demo = game => demos.find(x => x.title.toLowerCase().replaceAll(" ", "-") === game);
export const idFor = game => demo(game)?.id ?? game;

export function parse(args) {
  const [game, target = "web", ...flags] = args;
  assert(Object.hasOwn(games, game) || game === "platform", "Unknown game");
  assert(target === "web" || (target === "server" && game === "glowtail"), "Invalid target");
  const opts = { game, target, set: {} };
  for (const flag of flags) {
    const pair = /^--set=([A-Z_]+)=(default|[0-9]+)$/.exec(flag);
    if (pair && target === "server") {
      const key = "GLOW_TUNE_" + pair[1];
      assert(!Object.hasOwn(opts.set, key), "Repeated setting");
      opts.set[key] = pair[2];
    } else if (target === "server" && /^--record-github=[a-f0-9-]{36}$/.test(flag) && !opts.github)
      opts.github = flag.slice("--record-github=".length);
    else if (/^--rollback=[a-zA-Z0-9_-]+$/.test(flag) && !opts.rollback)
      opts.rollback = flag.slice(11);
    else if (!opts.deploy && (target === "server" ? flag === "--deploy" : /^--deploy=dpl_[A-Za-z0-9]+$/.test(flag)))
      opts.deploy = target === "server" ? true : flag.slice(9);
    else throw Error("Invalid argument. See GAME_UPDATE_STANDARD.md");
  }
  assert(!(opts.rollback && (opts.deploy || Object.keys(opts.set).length)), "Rollback must run alone");
  assert(!(opts.github && (opts.deploy || opts.rollback || Object.keys(opts.set).length)), "Record GitHub alone");
  return opts;
}

export function settings(previous, edits) {
  const env = { ...previous };
  for (const [key, value] of Object.entries(edits)) {
    readTuning({ [key]: undefined }); // also reject misspelled resets
    if (value === "default") delete env[key];
    else env[key] = value;
  }
  assert(Object.entries(env).every(([k,v]) => /^GLOW_TUNE_[A-Z_]+$/.test(k) && typeof v === "string"), "Invalid settings");
  const values = readTuning(env);
  return { env, hash: fingerprint(values), values };
}

export function owns(game, file) {
  return ["components/", "lib/", "public/assets/", "app/demos/"].some(prefix =>
    file.startsWith(prefix + game + "/")) ||
    file === "components/" + games[game] + ".tsx" ||
    ["public/assets/arcade/", "public/assets/works/", "public/assets/cover-"].some(prefix =>
      [".webp",".mp4",".svg",".png"].some(ext => file === prefix + game + ext)) ||
    (game === "glowtail" && /^(public\/glowtail|app\/api\/glowtail|scripts\/glowtail)\//.test(file));
}
export const serverFile = f => /^(server\/glowtail\/|lib\/glowtail\/|scripts\/glowtail\/railway\.mjs$|package(-lock)?\.json$)/.test(f);
export function webScope(game, files) {
  for (const f of files) {
    if (/^(server\/glowtail\/|scripts\/game-update\/|docs\/)|\.md$/.test(f)) continue;
    const other = Object.keys(games).find(g => owns(g, f));
    if (other) assert(other === game || game === "platform", "Other game in web release: " + f);
    else assert(game === "platform", "Shared file needs platform web: " + f);
  }
}

export function cmd(bin, args, options = {}) {
  const r = spawnSync(bin, args, {
    windowsHide: true, encoding: "utf8", maxBuffer: 8 * 1024 ** 2, ...options,
  });
  if (r.status !== 0) throw Error(path.basename(bin) + " " + args[0] + " failed " + (r.error?.code || r.status));
  return r.stdout?.trim() ?? "";
}
export const git = (...args) => cmd("git", args);
const node = (...args) => cmd(process.execPath, args, { stdio: "inherit" });
export const sha256 = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

export async function check(game, target, out, policy, steps) {
  async function step(name, fn) {
    const item = { name, passed: false };
    steps.push(item);
    console.log(">", name);
    const result = await fn();
    item.passed = true;
    return result;
  }
  if (target === "server") {
    assert.deepEqual(settings(policy.env, {}), {
      env: policy.env, hash: policy.hash, values: policy.values,
    });
    const dir = await step("glowtail accounts build", buildAccounts);
    const docker = path.join(dir, "Dockerfile");
    policy.build = sha256(path.join(dir, "server.cjs")).slice(0, 24);
    fs.appendFileSync(docker, "\nENV GLOW_BUILD_ID=" + policy.build + "\n");
    // Store only explicitly validated numbers in this immutable image. No Railway variable mutation.
    for (const [key, value] of Object.entries(policy.env))
      fs.appendFileSync(docker, "\nENV " + key + "=" + value + "\n");
    assert.deepEqual(fs.readdirSync(dir).sort(), ["Dockerfile", "server.cjs"]);
    await step("server rules, network, release guards", () => node("--import", "tsx", "--test",
      "lib/glowtail/core.test.ts", "server/glowtail/rewind.test.ts", "server/glowtail/release.test.ts",
      "scripts/game-update/update.test.mjs"));
    await step("local /ready + Colyseus timed lobby", () => smoke(dir, policy));
    return dir;
  }
  for (const id of game === "platform" ? Object.keys(games) : [game]) {
    const entry = games[id];
    const folder = path.join(out, id);
    fs.mkdirSync(folder, { recursive: true });
    await step(id + " build", async () => {
      if (id === "glowtail") node("scripts/glowtail/build.mjs");
      if (entry) await build({
        entryPoints: ["components/" + entry + ".tsx"], bundle: true, minify: true,
        format: "esm", platform: "browser", packages: "external", outdir: folder,
        jsx: "automatic", loader: { ".wasm": "file", ".webp": "file" },
        plugins: [{
          name: "next-public-assets",
          setup(builder) {
            builder.onResolve({ filter: /^\/assets\// }, ({ path: url }) => {
              const asset = path.resolve("public", "." + url);
              assert(asset.startsWith(path.resolve("public","assets") + path.sep));
              return { path: asset };
            });
          },
        }],
      });
      for (const ext of ["webp","mp4"]) {
        const file = id + "." + ext;
        fs.copyFileSync("public/assets/arcade/" + file, path.join(folder, file));
      }
    });
    await step(id + " assets and entry", () => {
      const header = ext => fs.readFileSync(path.join(folder, id + "." + ext)).subarray(0,12).toString("ascii");
      assert.match(header("mp4"), /ftyp/);
      assert.match(header("webp"), /^RIFF....WEBP$/s);
      if (!entry) {
        assert.equal(new URL(demo(id).demoUrl).origin, "https://3613115.github.io");
        fs.writeFileSync(path.join(folder,"link.json"),JSON.stringify(demo(id)));
      } else assert(fs.statSync(path.join(folder, path.basename(entry) + ".js")).size > 0);
    });
    if (entry && !entry.includes("/")) await step(id + " render", async () => {
      const { createElement } = await import("react");
      const { renderToStaticMarkup } = await import("react-dom/server");
      const component = await import("../../components/" + entry + ".tsx");
      const html = renderToStaticMarkup(createElement(component[entry]));
      assert.match(html, /<canvas\b/);
      assert.match(html, /<button\b/);
    });
    const tests = id === "glowtail" ? ["lib/glowtail/core.test.ts","lib/glowtail/motion.test.ts","server/glowtail/release.test.ts"]
      : entry?.includes("/") ? ["lib/" + id + "/game.test.ts"] : [];
    if (tests.length) await step(id + " unit", () => node("--import", "tsx", "--test", ...tests));
  }
  if (game === "platform") await step("shared TypeScript", () =>
    node("node_modules/typescript/bin/tsc", "--noEmit", "--incremental", "false"));
  return out;
}
