import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { limited, tuning } from "./arena";
import { CollisionArena } from "./collision-room";
import * as store from "./store";
import { fingerprint } from "./tuning";

const health = JSON.stringify({
  ready: true,
  tuning: fingerprint(tuning),
  build: /^[a-f0-9]{24}$/.test(process.env.GLOW_BUILD_ID ?? "") ? process.env.GLOW_BUILD_ID : undefined,
});
class AccountArena extends CollisionArena {
  protected store = store;
}
const origin = process.env.GLOW_ORIGIN!;
if (!origin) throw Error("Define GLOW_ORIGIN");
const railway = !!process.env.RAILWAY_ENVIRONMENT_ID;
const address = process.env.GLOW_BIND || (railway ? "0.0.0.0" : "127.0.0.1");
const port = Number(process.env.GLOW_PORT || (railway && process.env.PORT) || 3178);
const server = new Server({
  greet: false,
  express(app) {
    app.get("/ready", (_req: IncomingMessage, res: ServerResponse) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(health);
    });
    // One public endpoint on Railway. The existing local API stays on 3179.
    if (railway) app.all(["/scores", "/profile"], api);
  },
  transport: new WebSocketTransport({
    maxPayload: 16384,
    beforeUpgrade(req, ctx) {
      const src = req.headers.get("origin");
      if ((src && src !== origin) || limited("ws:" + ctx.ip))
        return new Response(null, { status: 403 });
    },
  }),
});
for (const mode of ["endless", "timed", "friends"])
  server.define(mode, AccountArena);
server.listen(port, address).then(() => console.log("GLOWTAIL rooms on", port));
async function api(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("access-control-allow-origin", origin);
  res.setHeader("access-control-allow-headers", "authorization,content-type");
  res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  if (req.headers.origin && req.headers.origin !== origin)
    return res.writeHead(403).end();
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (limited("api:" + req.socket.remoteAddress, 180))
    return res.writeHead(429).end();
  try {
    if (req.url === "/scores" && req.method === "GET")
      return res.end(JSON.stringify(await store.boards()));
    if (req.url === "/profile" && req.method === "POST") {
      let body = "";
      for await (const b of req) {
        body += b;
        if (body.length > 4096) return res.writeHead(413).end();
      }
      const user = await store.sync(
        req.headers.authorization?.replace(/^Bearer /, "") || "",
        JSON.parse(body || "{}").progress,
      );
      res.end(JSON.stringify({ name: user.name, progress: user.progress }));
      return;
    }
    res.writeHead(404).end();
  } catch {
    res.writeHead(503).end('{"error":"Service unavailable"}');
  }
}
if (!railway) createServer(api).listen(port + 1, address);
