import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

// The account image has no client or credentials. It uses the site's origin,
// and exposes HTTP and WSS on Railway's single public port.
export async function buildAccounts() {
  const output = await build({
    entryPoints: ["server/glowtail/main.ts"],
    bundle: true,
    platform: "node",
    target: "node24",
    format: "cjs",
    metafile: true,
    write: false,
    legalComments: "inline",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  for (const file of ["store", "collision-room", "rewind", "database-access"]) {
    if (!output.metafile.inputs["server/glowtail/" + file + ".ts"])
      throw Error("Missing account module " + file);
  }
  fs.mkdirSync(".tools/glowtail", { recursive: true });
  const dir = fs.mkdtempSync(".tools/glowtail/accounts-");
  fs.writeFileSync(dir + "/server.cjs", output.outputFiles[0].contents);
  fs.copyFileSync("server/glowtail/railway/Dockerfile.accounts", dir + "/Dockerfile");
  return fs.realpathSync(dir);
}
if (process.argv.includes("--accounts"))
  console.log("Account deployment directory", await buildAccounts());

// This directory is the entire upload. Never send the repository, credentials,
// local database, test evidence or development launcher to a remote builder.
export function stageGuestClient() {
  fs.mkdirSync(".tools/glowtail", { recursive: true });
  const dir = fs.mkdtempSync(".tools/glowtail/free-") + "/glowtail/";
  fs.mkdirSync(dir);
  for (const file of [
    "index.html",
    "style.css",
    "grove.webp",
    "moonlit.webp",
    ...Array.from({ length: 5 }, (_, i) => "habitat" + i + ".wav"),
  ]) {
    fs.copyFileSync("public/glowtail/" + file, dir + file);
  }
  return dir;
}

export async function finishGuestBuild(dir) {
  const root = dir + "../";
  const server = await build({
    // Preserve the approved guest artifact's entry mode and class-field emit.
    stdin: {
      contents: fs.readFileSync("server/glowtail/railway.ts", "utf8"),
      sourcefile: "server/glowtail/railway.ts",
      resolveDir: path.resolve("server/glowtail"),
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node24",
    metafile: true,
    write: false,
    legalComments: "inline",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const forbidden = Object.keys(server.metafile.inputs).filter(
    (path) =>
      path.includes("supabase") ||
      /server\/glowtail\/(store|main)\.ts$/.test(path),
  );
  if (!server.metafile.inputs["server/glowtail/collision-room.ts"] ||
      !server.metafile.inputs["server/glowtail/rewind.ts"])
    throw Error("Missing GLOWTAIL collision compensation");
  if (forbidden.length)
    throw Error("Account dependency in guest build: " + forbidden.join(", "));
  fs.writeFileSync(root + "server.cjs", server.outputFiles[0].contents);
  fs.writeFileSync(
    dir + "game.js.gz",
    gzipSync(fs.readFileSync(dir + "game.js"), { level: 9 }),
  );
  fs.copyFileSync("server/glowtail/railway/Dockerfile", root + "Dockerfile");
  console.log("Guest deployment directory", fs.realpathSync(root));
}
