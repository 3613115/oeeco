import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

// Keep this directory in sync with ReactorTD.tsx. Bump it for new art sets.
const outdir = "public/reactor-td/1.0.0";
const result = await build({
  entryPoints: ["components/reactor-td/main.mjs"],
  entryNames: "game-[hash]",
  bundle: true,
  minify: true,
  legalComments: "inline",
  format: "iife",
  target: "es2022",
  outdir,
  write: false,
});
const script = result.outputFiles[0];
const html = fs.readFileSync("components/reactor-td/index.html", "utf8")
  .replace('src="game.js"', 'src="' + path.basename(script.path) + '"')
  .replace("url(meadow.webp)", "url(data:image/webp;base64," +
    fs.readFileSync("components/reactor-td/meadow.webp", "base64") + ")");
const assets = fs.readdirSync(outdir).filter(name => /\.(webp|json)$/.test(name));
const bytes = Buffer.byteLength(html) + script.contents.length +
  assets.reduce((n, name) => n + fs.statSync(path.join(outdir, name)).size, 0);
if (bytes >= 10_000_000) throw Error("REACTOR TD exceeds 10 MB");
fs.writeFileSync(script.path, script.contents);
fs.writeFileSync(path.join(outdir, "index.html"), html);
console.log("REACTOR TD 1.0", bytes, "bytes");
