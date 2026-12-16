// Standalone public playtest. Do not import the account launcher or its store.
import { Server, ServerError, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { createReadStream, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { pipeline } from "node:stream";
import { limited } from "./arena";
import { CollisionArena as Arena } from "./collision-room";

const port = Number(process.env.PORT || 8080);
const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
if (domain && !/^[a-z0-9-]+\.up\.railway\.app$/.test(domain))
  throw Error("Expected a Railway public domain");
const rooms = new Set<string>();
// Read container counters locally, never poll a URL. Only emit a usage summary
// after a room closes. No player identifiers, commands or session tokens.
function counter(name: string) {
  try {
    return readFileSync("/sys/fs/cgroup/" + name, "utf8").trim();
  } catch {
    return null;
  }
}
function cpuMicros() {
  const usage = counter("cpu.stat")?.match(/^usage_usec (\d+)/m);
  if (usage) return Number(usage[1]);
  const { user, system } = process.cpuUsage();
  return user + system;
}
console.log(
  "Guest container",
  JSON.stringify({
    cpuMax: counter("cpu.max"),
    memoryMax: counter("memory.max"),
  }),
);
matchMaker.controller.getCorsHeaders = (headers) => ({
  "Access-Control-Allow-Origin": domain
    ? "https://" + domain
    : (process.env.RAILWAY_ENVIRONMENT_ID ? "https://" : "http://") +
      headers.get("host"),
});
class GuestArena extends Arena {
  private reserved = false;
  private samples = 0;
  private full = 0;
  private peakCpu = 0;
  private totalCpu = 0;
  private maxBytes = 0;
  private maxPlayers = 0;
  private maxWorlds = 0;
  async onCreate(options: { mode?: string }) {
    // Bound simultaneous worlds, including private rooms and pending seats.
    if (rooms.has(this.roomName)) throw new ServerError(409, "Test room busy");
    rooms.add(this.roomName);
    this.reserved = true;
    try {
      await super.onCreate(options);
      let at = performance.now(),
        previous = cpuMicros();
      this.clock.setInterval(() => {
        const now = performance.now(),
          current = cpuMicros();
        const cores = (current - previous) / (1000 * (now - at));
        at = now;
        previous = current;
        this.maxPlayers = Math.max(this.maxPlayers, this.clients.length);
        this.maxWorlds = Math.max(this.maxWorlds, rooms.size);
        this.samples++;
        if (this.clients.length === 24) this.full++;
        this.totalCpu += cores;
        this.peakCpu = Math.max(this.peakCpu, cores);
        this.maxBytes = Math.max(
          this.maxBytes,
          Number(counter("memory.current")),
        );
      }, 1000);
    } catch (error) {
      rooms.delete(this.roomName);
      this.reserved = false;
      throw error;
    }
  }
  onDispose() {
    if (this.samples)
      console.log(
        "Guest resources",
        JSON.stringify({
          mode: this.roomName,
          worlds: this.maxWorlds,
          players: this.maxPlayers,
          samples: this.samples,
          fullSamples: this.full,
          meanCores: this.totalCpu / this.samples,
          peakCores1s: this.peakCpu,
          maxSampleBytes: this.maxBytes,
          containerPeakBytes: counter("memory.peak"),
          processPeakKiB: process.resourceUsage().maxRSS,
        }),
      );
    if (this.reserved) rooms.delete(this.roomName);
    super.onDispose();
  }
}
const types: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  webp: "image/webp",
  wav: "audio/wav",
  txt: "text/plain; charset=utf-8",
};
function serve(req: IncomingMessage, res: ServerResponse) {
  const path = req.url!.split("?")[0];
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  if (path === "/ready") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end('{"guest":true,"ranked":false}');
  }
  if (path === "/") {
    res.writeHead(302, { location: "/glowtail/index.html" });
    return res.end();
  }
  if (
    !/^\/glowtail\/(index\.html|game\.js|style\.css|moonlit\.webp|grove\.webp|habitat[0-4]\.wav|notices\.txt)$/.test(
      path,
    )
  )
    return res.writeHead(404).end();
  const ext = path.split(".").pop()!;
  const gzip =
    ext === "js" && /\bgzip\b/.test(req.headers["accept-encoding"] || "");
  const file = "." + path + (gzip ? ".gz" : "");
  res.setHeader("Content-Type", types[ext]);
  res.setHeader("Content-Length", statSync(file).size);
  if (ext === "js") res.setHeader("Vary", "Accept-Encoding");
  if (gzip) res.setHeader("Content-Encoding", "gzip");
  if (ext === "wav" || ext === "webp")
    res.setHeader("Cache-Control", "public, max-age=86400");
  if (req.method === "HEAD") return res.end();
  pipeline(createReadStream(file), res, () => {});
}
const server = new Server({
  greet: false,
  express(app) {
    app.disable("x-powered-by");
    app.get("/", serve);
    app.get("/ready", serve);
    app.get("/glowtail/:file", serve);
  },
  transport: new WebSocketTransport({
    maxPayload: 16384,
    perMessageDeflate: {
      clientNoContextTakeover: true,
      concurrencyLimit: 4,
      zlibDeflateOptions: { level: 2, memLevel: 6 },
    },
    beforeUpgrade(req, ctx) {
      const src = req.headers.get("origin");
      const host = req.headers.get("host");
      const expected = domain
        ? "https://" + domain
        : process.env.RAILWAY_ENVIRONMENT_ID
          ? "https://" + host
          : "http://" + host;
      if ((src && src !== expected) || limited("ws:" + ctx.ip, 100))
        return new Response(null, { status: 403 });
    },
  }),
});
for (const mode of ["endless", "timed", "friends"])
  server.define(mode, GuestArena);
void server
  .listen(port, process.env.GLOW_LOCAL_ONLY === "1" ? "127.0.0.1" : "0.0.0.0")
  .then(() => console.log("GLOWTAIL guest playtest ready", port));
