// Real clock, normal matchmaking, loopback Supabase Auth and Colyseus. No server test hooks.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { Client } from "@colyseus/sdk";
import { setTimeout as delay } from "node:timers/promises";
const keys = JSON.parse(fs.readFileSync(".tools/glowtail/local.json", "utf8"));
const url = "http://127.0.0.1:54811",
  endpoint = "http://127.0.0.1:3178",
  api = "http://127.0.0.1:3179";
const client = (key) =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const admin = client(keys.service);
const test = crypto.randomUUID().slice(0, 6);
const users = [];
const out = { test, events: [], run: [] };
const log = (...args) => {
  console.log(...args);
  out.events.push(args);
  fs.writeFileSync(
    ".tools/glowtail/league-" + test + ".json",
    JSON.stringify(out, null, 2),
  );
};
async function until(fn, ms) {
  const t = Date.now();
  while (!fn()) {
    if (Date.now() - t > ms) throw Error("Timed out: " + fn);
    await delay(100);
  }
}
for (let i = 0; i < 4; i++) {
  const name = "Leaf " + test + i;
  const password = crypto.randomUUID(),
    email = "league-" + test + i + "@example.com";
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  assert.ifError(error);
  const player = client(keys.anon);
  const s = await player.auth.signInWithPassword({ email, password });
  assert.ifError(s.error);
  const uid = s.data.user.id;
  const invalid = await player.from("glowtail_runs").insert({
    run_id: crypto.randomUUID(),
    user_id: uid,
    mode: "timed",
    ranked: true,
    peak: 100,
    kills: 0,
    place: 1,
    points: 100,
  });
  assert.equal(invalid.error?.code, "42501");
  users.push({
    uid,
    player,
    name,
    options: {
      guest: crypto.randomUUID(),
      token: s.data.session.access_token,
      skin: 0,
    },
  });
}
log(
  "Four confirmed local Auth users; all four unauthorized score writes rejected",
);
const guests = Array.from({ length: 2 }, () => ({
  options: { guest: crypto.randomUUID(), skin: 0 },
}));
async function join(user, mode) {
  const r = await new Client(endpoint).joinOrCreate(mode, user.options);
  const state = { r, frames: 0 };
  r.onMessage("*", (k, d) => {
    if (k === "frame") {
      state.frames++;
      state.frame = d;
      return;
    }
    state[k] = d;
  });
  return state;
}
const group = [...users.slice(0, 3), ...guests];
const endless = await Promise.all(group.map((u) => join(u, "endless")));
await until(() => endless.every((s) => s.frame), 6000);
assert.equal(new Set(endless.map((s) => s.r.roomId)).size, 1);
assert.ok(endless.every((s) => !s.frame.ranked));
log(
  "Endless with three accounts and two guests unranked",
  endless[0].frame.entries.length,
);
const fourth = await join(users[3], "endless");
await until(() => fourth.frame, 4000);
assert.ok(fourth.frame.ranked);
await assert.rejects(new Client(endpoint).create("timed", users[3].options));
log("Duplicate public account seat denied");
log(
  "Fourth account enters ranked; previous lives stay unranked",
  endless.map((s) => s.frame.ranked),
);
fourth.r.send("move", {
  n: 1,
  a: 0,
  b: true,
  at: Date.now(),
  mass: 99999,
  points: 100,
});
await delay(350);
assert.ok(
  fourth.frame.entries.find((e) => e.id === fourth.r.sessionId).mass < 500,
);
fourth.r.send("move", { n: 1, a: 0, b: true, at: Date.now() });
await Promise.all(endless.map((s) => s.r.leave()));
await until(() => fourth.death, 52000);
log("Endless death", fourth.death);
await until(() => fourth.saved, 9000);
await fourth.r.leave();
const results = await fetch(api + "/scores").then((r) => r.json());
assert.ok(results[1].some((e) => e.name === users[3].name));
log(
  "Verified high mass persisted and visible",
  results[1].find((e) => e.name === users[3].name),
);
const started = Date.now(),
  seats = [];
for (const u of [...users, ...guests]) seats.push(await join(u, "timed"));
await until(() => seats.every((s) => s.frame), 34000);
assert.equal(new Set(seats.map((s) => s.r.roomId)).size, 1);
for (const [i, seat] of seats.entries()) {
  // Keep the last guest idle to exercise no-input settlement.
  if (i < 5)
    seat.r.send("move", { n: 1, a: i % 2 ? 0 : 3, b: true, at: Date.now() });
}
assert.deepEqual(
  seats.map((s) => s.frame.ranked),
  [true, true, true, true, false, false],
);
log(
  "Ranked start",
  Date.now() - started,
  "ms",
  seats[0].frame.entries.length,
  "entities",
  seats[0].r.roomId,
);
let denied = false;
try {
  const late = await new Client(endpoint).joinById(seats[0].r.roomId, {
    guest: crypto.randomUUID(),
    skin: 0,
  });
  await late.leave();
} catch {
  denied = true;
}
assert.ok(denied);
log("Late join denied");
await until(() => seats.every((s) => s.out || s.finish), 54000);
log(
  "All clients eliminated, spectating",
  seats.map((s) => s.out),
);
await until(() => seats.every((s) => s.finish), 310000);
assert.ok(seats.slice(0, 4).every((s) => s.finish.points > 0));
assert.ok(seats.slice(4).every((s) => s.finish.points === 0));
assert.ok(
  seats[5].finish.idle && seats.slice(0, 5).every((s) => !s.finish.idle),
);
log(
  "Timed results",
  seats.map((s) => [s.finish.rank, s.finish.points, s.frames]),
  "ticks",
  seats[0].frame.tick,
);
await until(() => seats[0].saved, 10000);
const { data, error } = await admin
  .from("glowtail_runs")
  .select("user_id,points,place,ranked")
  .eq("mode", "timed")
  .in(
    "user_id",
    users.map((u) => u.uid),
  );
assert.ifError(error);
assert.equal(data.length, 4);
const leaderboard = await fetch(api + "/scores").then((r) => r.json());
for (const [i, u] of users.entries())
  assert.ok(
    leaderboard[0].some(
      (e) => e.name === u.name && e.score === seats[i].finish.points,
    ),
  );
log(
  "Final rows",
  data.map((r) => [r.place, r.points, r.ranked]),
);
const other = await users[0].player
  .from("glowtail_players")
  .select()
  .eq("user_id", users[1].uid);
assert.deepEqual(other.data, []);
log("Independent account isolation PASS");
await Promise.all(seats.map((s) => s.r.leave()));
log("PASS");
process.exit();
