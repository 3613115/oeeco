import "server-only";

// Explicit opt-in for a production-mode build on a developer machine.
export const localReview = process.env.OEECO_LOCAL_REVIEW === "1"
  && !process.env.VERCEL && !process.env.VERCEL_ENV
  && !process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.SUPABASE_SERVICE_ROLE_KEY;
