import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { Client } from "@colyseus/sdk";

// Guest-only smoke test. The isolated child never inherits production credentials.
export async function smoke(dir, policy) {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = String(socket.address().port);
  await new Promise(resolve => socket.close(resolve));
  const url = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["server.cjs"], {
    cwd: dir, windowsHide: true, stdio: ["ignore","ignore","inherit"],
    env: {
      ...policy.env, GLOW_BUILD_ID: policy.build, GLOW_BIND: "127.0.0.1", GLOW_PORT: port, GLOW_ORIGIN: url,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1", SUPABASE_SERVICE_ROLE_KEY: "local-no-database",
    },
  });
  let room;
  try {
    let ready;
    for (let n = 0; n < 70 && child.exitCode === null; n++) {
      await sleep(100);
      ready = await fetch(url + "/ready", { signal: AbortSignal.timeout(900) })
        .then(r => r.json()).catch(() => null);
      if (ready) break;
    }
    assert(ready?.ready && ready.tuning === policy.hash && ready.build === policy.build, "Packaged server did not load expected settings");
    room = await new Client(url).joinOrCreate("timed", { guest: crypto.randomUUID(), skin: 0, smooth: 2 });
    room.reconnection.enabled = false;
    let lobby;
    room.onMessage("*", (event, data) => { if (event === "lobby") lobby = data; });
    for (let n = 0; n < 60 && !lobby; n++) await sleep(50);
    assert(lobby?.mode === "timed" && lobby.phase === "waiting" && !lobby.ranked);
    assert(Math.abs(lobby.remaining - policy.values.WAIT_SECONDS) <= 1);
    console.log("Timed lobby remaining", lobby.remaining, "s");
  } finally {
    try {
      if (room) await Promise.race([room.leave(), sleep(1000, undefined, {ref:false})]);
    } finally { child.kill(); }
  }
}
