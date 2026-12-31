import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { resolve } from "node:path";

const creator = {
  id: "b4930000-0000-4000-8000-000000000001",
  username: "fixture_creator",
  display_name: "Fixture Creator",
  avatar_url: null,
  bio: "Synthetic creator used for the local catalog and public page tests.",
};
const rows = [
  fixture("11000000-0000-4000-8000-000000000001", "Historic Reviewed Game", "2026-06-22T09:15:00Z"),
  fixture("407db0b3-2fcb-44ce-a237-50831aa69ebe", "Historic Snapshot Game", null, "2026-12-05T09:15:00Z"),
  fixture("11000000-0000-4000-8000-000000000003", "New Game Z", "2026-12-03T09:15:00Z"),
  fixture("11000000-0000-4000-8000-000000000004", "First Recorded Revision", null, "2026-08-18T09:15:00Z"),
  fixture("11000000-0000-4000-8000-000000000005", "Undated Game", null),
  fixture("11000000-0000-4000-8000-000000000006", "New Game A", "2026-12-03T09:15:00Z"),
];
const [reviewed, snapshot, newZ, revision, undated, newA] = rows;
const latest = [newA, newZ, revision, reviewed, snapshot].map(({ id }) => id);

const api = createServer((request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const equal = (column, value) => {
    const filter = url.searchParams.get(column);
    return !filter?.startsWith("eq.") || filter === "eq." + value;
  };
  const resources = {
    // No native games. An omitted historical game must fail on its own.
    "/rest/v1/native_game_visibility": [],
    "/rest/v1/published_catalog": rows.filter(
      (row) => equal("id", row.id) && equal("creator_id", row.creator_id),
    ),
    "/rest/v1/public_creator_handles": equal("handle", creator.username)
      ? [{ username: creator.username }]
      : [],
    "/rest/v1/public_creators": equal("id", creator.id) && equal("username", creator.username)
      ? [creator]
      : [],
    "/rest/v1/work_tags": [],
  };
  const data = resources[url.pathname];
  response.writeHead(request.method === "GET" && data ? 200 : 404, {
    "content-type": "application/json",
  });
  response.end(JSON.stringify(data ?? { message: "Unknown fixture resource" }));
});

const apiOrigin = await listen(api);
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SUPABASE_URL: apiOrigin,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-historical-latest-fixture",
  SUPABASE_SERVICE_ROLE_KEY: "",
};
const next = resolve("node_modules/next/dist/bin/next");
let app;

try {
  await run([next, "build"], env);
  // Load Next after installing the local fixture environment used by the build.
  process.env.NEXT_PUBLIC_SUPABASE_URL = apiOrigin;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  process.env.NEXT_TELEMETRY_DISABLED = "1";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "";
  const { default: createNextApp } = await import("next");
  app = createNextApp({ dev: false, hostname: "127.0.0.1" });
  await app.prepare();
  const site = createServer(app.getRequestHandler());
  const origin = await listen(site);
  try {
    const [catalog, home, latestPage] = await Promise.all([
      read(origin, "/api/games/catalog", "json"),
      read(origin, "/"),
      read(origin, "/latest"),
    ]);
    const dates = new Map(catalog.map((game) => [game.id, game.publishedAt]));
    assert.equal(dates.size, catalog.length);
    assert.deepEqual([...dates.keys()].sort(), rows.map(({ id }) => id).sort());
    assert.equal(dates.get(reviewed.id), reviewed.published_at);
    assert.equal(dates.get(snapshot.id), "2026-06-11", "snapshot predates the recorded revision");
    assert.equal(dates.get(newZ.id), newZ.published_at);
    assert.equal(dates.get(revision.id), revision.first_recorded_release_at);
    assert.equal(dates.get(undated.id), undefined, "no invented publication date");
    assert.deepEqual(workLinks(latestPage), latest, "Latest includes each dated fixture in order");
    assert.deepEqual(workLinks(home).sort(), [...latest, undated.id].sort(), "Discover includes all dated and undated games once across play styles");
    assert.match(await read(origin, "/creators/fixture_creator"), /Historic Reviewed Game/);
    console.log("Historical Latest regression checks passed.");

    await run(["scripts/check-site-readiness.mjs", origin], env);
    await run(["scripts/check-public-quality.mjs", origin], env);
  } finally {
    await new Promise((done) => site.close(done));
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  try {
    await app?.close();
  } finally {
    await new Promise((done) => api.close(done));
  }
}

function fixture(id, title, published_at, first_recorded_release_at = null) {
  return {
    id,
    creator_id: creator.id,
    title,
    summary: "An isolated synthetic game used to check publication date compatibility.",
    description: "Use arrow keys to test this synthetic catalog entry. ".repeat(18),
    category: "game",
    cover_url: "/assets/cover-upload.png",
    demo_url: "https://example.org/local-fixture",
    created_at: "2026-01-01T12:00:00Z",
    published_at,
    first_recorded_release_at,
  };
}

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}

async function run(args, env) {
  const child = spawn(process.execPath, args, { env, stdio: "inherit" });
  const [code] = await once(child, "exit");
  assert.equal(code, 0, args.join(" "));
}

async function read(origin, path, mode = "text") {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(15_000) });
  assert.equal(response.status, 200, path);
  return response[mode]();
}

function workLinks(html) {
  return [...new Set([...html.matchAll(/<a\b[^>]*\bhref="\/works\/([a-f0-9-]+)"/g)].map((match) => match[1]))];
}
