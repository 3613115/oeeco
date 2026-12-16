import { build } from "esbuild";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { stageGuestClient, finishGuestBuild } from "./railway.mjs";
const guest = process.argv.includes("--railway");
const base = guest ? stageGuestClient() : "public/glowtail/";
const bundle = await build({
  entryPoints: ["components/glowtail/client.ts"],
  bundle: true,
  minify: true,
  metafile: true,
  banner: { js: "/*! GLOWTAIL 1.0 · Third party licenses in notices.txt */" },
  sourcemap: false,
  format: "iife",
  target: "es2022",
  outfile: base + "game.js",
  define: {
    "process.env.NODE_ENV": '"production"',
    GLOWTAIL_PUBLIC_TEST: String(guest),
  },
  legalComments: "inline",
});
const packages = new Set(
  Object.keys(bundle.metafile.inputs)
    .map((path) => path.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
    .filter(Boolean),
);
const licenses = [];
for (const dir of [...packages].sort()) {
  const pkg = JSON.parse(fs.readFileSync(dir + "/package.json", "utf8"));
  const files = fs
    .readdirSync(dir)
    .filter((name) =>
      /^(?:license|notice|copyrightnotice)(?:\.txt|\.md)?$/i.test(name),
    )
    .sort();
  if (!files.length) throw Error("Check third-party notice for " + pkg.name);
  licenses.push(pkg.name + " " + pkg.version + " (" + pkg.license + ")");
  for (const file of files)
    licenses.push(fs.readFileSync(dir + "/" + file, "utf8").trim());
}
fs.writeFileSync(base + "notices.txt", licenses.join("\n\n") + "\n");
// Content-address the offline set. The active version remains intact on a failed upgrade.
const shell = [
  "index.html",
  "game.js",
  "style.css",
  "moonlit.webp",
  "grove.webp",
  "notices.txt",
];
const loops = Array.from({ length: 5 }, (_, i) => "habitat" + i + ".wav");
const all = [...shell, ...loops];
const hash = createHash("sha256");
hash.update(fs.readFileSync("scripts/glowtail/worker.js"));
for (const f of all) hash.update(fs.readFileSync(base + f));
const ver = hash.digest("hex").slice(0, 16);
if (guest) await finishGuestBuild(base);
else
  fs.writeFileSync(
    base + "sw.js",
    `const CACHE='oeeco-glowtail-${ver}', SHELL=${JSON.stringify(shell)}, LOOPS=${JSON.stringify(loops)};\n` +
      fs.readFileSync("scripts/glowtail/worker.js", "utf8"),
  );
const size = (files) =>
  files.reduce((a, f) => a + fs.statSync(base + f).size, 0);
console.log({ ver, initialBytes: size(shell), allBytes: size(all) });
if (size(shell) > 10000000 || size(all) > 30000000)
  throw Error("Resource budget exceeded");
