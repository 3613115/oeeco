// In-process local test link. No system proxy, DNS or Windows settings.
// Delay ordered traffic in both directions, including native WS ping/pong.
import { createServer, createConnection } from "node:net";
import { once } from "node:events";
const host = "127.0.0.1";
export async function delayedLoopback(upstream, listenPort, oneWay) {
  const sockets = new Set();
  const listener = createServer((front) => {
    const back = createConnection(upstream, host);
    for (const [src, dst] of [
      [front, back],
      [back, front],
    ]) {
      sockets.add(src);
      src.setNoDelay(true);
      const pending = [];
      let bytes = 0;
      function flush() {
        while (pending.length) {
          const next = pending[0],
            dt = next.at - performance.now();
          if (dt > 0) {
            setTimeout(flush, Math.ceil(dt));
            return;
          }
          pending.shift();
          bytes -= next.data?.length || 0;
          if (!dst.destroyed) {
            if (next.data) dst.write(next.data);
            else dst.end();
          }
        }
      }
      function schedule(data) {
        bytes += data?.length || 0;
        if (bytes > 12 * 1024 * 1024) {
          src.destroy();
          dst.destroy();
          return;
        }
        pending.push({ data, at: performance.now() + oneWay() });
        if (pending.length === 1) flush();
      }
      src.on("data", schedule);
      src.on("error", () => dst.destroy());
      src.on("end", () => schedule(null));
      src.on("close", () => sockets.delete(src));
    }
  });
  listener.listen(listenPort, host);
  await once(listener, "listening");
  return {
    origin: "http://" + host + ":" + listener.address().port,
    close() {
      for (const socket of sockets) socket.destroy();
      listener.close();
    },
  };
}
