import { isGlowtailProduction, isLocalGlowtail } from "@/lib/glowtail/environment";

export const dynamic = "force-dynamic";
export function GET() {
  if (!isGlowtailProduction() && !isLocalGlowtail())
    return Response.json({}, { headers: { "Cache-Control": "no-store" } });
  return Response.json(
    {
      supabase: process.env.NEXT_PUBLIC_SUPABASE_URL,
      anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      server: process.env.GLOW_SERVER,
      api:
        process.env.GLOW_API ||
        (process.env.GLOW_SERVER === "http://127.0.0.1:3178"
          ? "http://127.0.0.1:3179"
          : undefined),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
