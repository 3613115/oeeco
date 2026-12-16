// Check before constructing a service-role client. The Vercel site never
// settles matches, even when its environment contains privileged credentials.
export function assertRoomDatabase(env: NodeJS.ProcessEnv) {
  if (env.VERCEL || env.VERCEL_ENV || env.VERCEL_TARGET_ENV)
    throw Error("GLOWTAIL settlement is disabled on Vercel");
  const endpoint = new URL(env.NEXT_PUBLIC_SUPABASE_URL!);
  const origin = new URL(env.GLOW_ORIGIN!);
  if (origin.hostname === "127.0.0.1" && endpoint.hostname === "127.0.0.1" &&
      !env.RAILWAY_ENVIRONMENT_ID) return;
  if (
    env.GLOW_ENABLE_PRODUCTION_WRITES !== "true" ||
    !env.RAILWAY_ENVIRONMENT_ID ||
    env.RAILWAY_ENVIRONMENT_NAME !== "production" ||
    origin.protocol !== "https:" ||
    origin.hostname.endsWith(".vercel.app") ||
    endpoint.protocol !== "https:"
  ) throw Error("GLOWTAIL requires explicit Railway production authorization");
}
