import { isGlowtailProduction } from "@/lib/glowtail/environment";
import { gameCounts } from "@/lib/game-stats";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

async function ownerClient(req: NextRequest) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return null;
  const db = createClient(url, key, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const owner = await db.rpc("platform_owner");
  return owner.data === true && !owner.error ? db : null;
}
const deny = () =>
  NextResponse.json({ error: "Owner access required." }, { status: 403 });
export async function GET(req: NextRequest) {
  const db = await ownerClient(req);
  if (!db) return deny();
  const [works, users, members, native, events, counts] = await Promise.all([
    db
      .from("studio_submissions")
      .select("*")
      .order("created_at", { ascending: false }),
    db.from("profiles").select("id,username,display_name").order("created_at"),
    db.from("creator_members").select("user_id,submissions_enabled"),
    db
      .from("native_game_visibility")
      .select("game_id,visible")
      .order("game_id"),
    db
      .from("work_review_events")
      .select(
        "id,work_id,version_id,native_game_id,actor_id,action,note,happened_at",
      )
      .order("id", { ascending: false })
      .limit(100),
    gameCounts(),
  ]);
  if ([works, users, members, native, events].some((r) => r.error))
    return NextResponse.json(
      { error: "Dashboard data is unavailable." },
      { status: 503 },
    );
  return NextResponse.json(
    {
      works: works.data,
      users: users.data,
      members: members.data,
      native: native.data,
      events: events.data,
      starts: [...counts.values()].reduce((a, b) => a + b, 0),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: NextRequest) {
  const db = await ownerClient(req);
  if (!db) return deny();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object")
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (body.kind === "native" && body.id === "glowtail" && !isGlowtailProduction())
    return deny();
  let result;
  if (body.kind === "native" && typeof body.visible === "boolean")
    result = await db.rpc("set_native_visibility", {
      p_game: body.id,
      p_visible: body.visible,
    });
  else if (body.kind === "creator" && typeof body.enabled === "boolean")
    result = await db.rpc("set_creator_access", {
      p_user: body.id,
      p_enabled: body.enabled,
    });
  else if (body.kind === "edit")
    result = await db.rpc("prepare_owner_revision", {
      p_work: body.id,
      p_version: body.version,
      p_payload: body.payload,
    });
  else if (body.kind === "review")
    result = await db.rpc("review_game", {
      p_work: body.id,
      p_version: body.version,
      p_action: body.action,
      p_expected: body.expected,
      p_note: String(body.note || "").slice(0, 600),
    });
  else return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  return result.error
    ? NextResponse.json({ error: result.error.message }, { status: 409 })
    : NextResponse.json({ ok: true });
}
