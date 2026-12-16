import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../../app/api/glowtail/config/route";
import { assertRoomDatabase } from "./database-access";
import { candidateWindowMs } from "./collision-room";
import { HZ } from "../../lib/glowtail/core";

test("approved public window stays at three 30Hz ticks", () => {
  assert.equal(candidateWindowMs, 100);
  assert.equal((candidateWindowMs * HZ) / 1000, 3);
});

test("Preview cannot discover account or matchmaking endpoints with production settings", async (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {
    ...env, VERCEL: "1", VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "preview",
    GLOW_SERVER: "https://rooms.invalid", GLOW_API: "https://api.invalid",
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon",
    SUPABASE_SERVICE_ROLE_KEY: "test-only",
  };
  assert.deepEqual(await GET().json(), {});
  process.env.VERCEL_ENV = "production";
  assert.deepEqual(await GET().json(), {});
  process.env.VERCEL_TARGET_ENV = "production";
  assert.deepEqual(await GET().json(), {
    supabase: "https://db.invalid", anon: "test-anon",
    server: "https://rooms.invalid", api: "https://api.invalid",
  });
});

test("remote settlement requires an explicit Railway production opt-in", () => {
  const live: NodeJS.ProcessEnv = {
    NODE_ENV: "production", RAILWAY_ENVIRONMENT_ID: "test",
    RAILWAY_ENVIRONMENT_NAME: "production", GLOW_ENABLE_PRODUCTION_WRITES: "true",
    GLOW_ORIGIN: "https://site.invalid", NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "test-only",
  };
  assert.doesNotThrow(() => assertRoomDatabase(live));
  for (const override of [
    { VERCEL_ENV: "preview" }, { VERCEL: "1" }, { VERCEL_TARGET_ENV: "preview" },
    { RAILWAY_ENVIRONMENT_NAME: "staging" }, { GLOW_ORIGIN: "https://test.vercel.app" },
    { GLOW_ENABLE_PRODUCTION_WRITES: undefined }, { RAILWAY_ENVIRONMENT_ID: undefined },
    { GLOW_ORIGIN: "http://127.0.0.1:3177" },
  ]) assert.throws(() => assertRoomDatabase({ ...live, ...override }));
  assert.doesNotThrow(() => assertRoomDatabase({
    NODE_ENV: "development",
    GLOW_ORIGIN: "http://127.0.0.1:3177",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54811",
  }));
});
