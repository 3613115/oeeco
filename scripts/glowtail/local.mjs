// Local-only gateway and launcher. Explicitly override every production Supabase setting.
import fs from "node:fs";
import http from "node:http";
import { spawn } from "node:child_process";
const file = ".tools/glowtail/local.json";
if (!fs.existsSync(file))
  throw Error("Run npm run glowtail:db before starting");
const config = JSON.parse(fs.readFileSync(file, "utf8"));
const site = "http://127.0.0.1:3177";
const env = {
  ...process.env,
  NEXT_PUBLIC_SITE_URL: site,
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54811",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: config.anon,
  SUPABASE_SERVICE_ROLE_KEY: config.service,
  GLOW_ORIGIN: site,
  GLOW_SERVER: "http://127.0.0.1:3178",
  GLOW_API: "http://127.0.0.1:3179",
  GLOW_PORT: "3178",
  GLOW_BIND: "127.0.0.1",
  NEXT_TELEMETRY_DISABLED: "1",
};
const gateway = http.createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin && origin !== site) {
    res.writeHead(403).end();
    return;
  }
  const headers = {
    "access-control-allow-origin": site,
    "access-control-allow-headers":
      "authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer, accept-profile, content-profile, range, x-upsert",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,PUT,HEAD,OPTIONS",
    "access-control-expose-headers": "content-range",
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, headers).end();
    return;
  }
  const match = /^\/(auth|rest)\/v1(\/.*)$/.exec(req.url);
  if (!match) {
    res.writeHead(404).end();
    return;
  }
  const outgoing = http.request(
    {
      hostname: "127.0.0.1",
      port: match[1] === "auth" ? 54812 : 54813,
      method: req.method,
      path: match[2],
      headers: { ...req.headers, host: "127.0.0.1:54811" },
    },
    (reply) => {
      res.writeHead(reply.statusCode, { ...reply.headers, ...headers });
      reply.pipe(res);
    },
  );
  outgoing.on("error", () => res.writeHead(503, headers).end());
  req.pipe(outgoing);
});
gateway.listen(54811, "127.0.0.1", () => {
  const children = [
    ["--watch", "--import", "tsx", "server/glowtail/main.ts"],
    ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3177"],
  ].map((args) =>
    spawn(process.execPath, args, { env, stdio: "inherit", windowsHide: true }),
  );
  function stop() {
    for (const child of children) child.kill();
    gateway.close();
    process.exit();
  }
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  for (const child of children) child.on("exit", stop);
});
