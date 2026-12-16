// Server only. NODE_ENV is also "production" in a Next.js Preview build.
export function isGlowtailProduction() {
  return process.env.VERCEL_ENV === "production" &&
    (!process.env.VERCEL_TARGET_ENV || process.env.VERCEL_TARGET_ENV === "production");
}

export function isLocalGlowtail() {
  return !process.env.VERCEL && !process.env.VERCEL_ENV &&
    !process.env.VERCEL_TARGET_ENV && process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54811" &&
    process.env.GLOW_SERVER === "http://127.0.0.1:3178";
}
