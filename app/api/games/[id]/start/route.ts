import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPublicWork } from "@/lib/work-service";
import { saveStart } from "@/lib/game-stats";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const origin = request.headers.get("origin");
  const publicOrigin = `${request.nextUrl.protocol}//${request.headers.get("host")}`;
  if (origin !== publicOrigin || !/^[a-z0-9-]{1,64}$/.test(id)) {
    return new NextResponse(null, { status: 403 });
  }
  const work = await getPublicWork(id);
  if (work?.category !== "game") return new NextResponse(null, { status: 404 });
  const existing = request.cookies.get("oeeco-player")?.value;
  const visitor =
    existing && /^[0-9a-f-]{36}$/.test(existing) ? existing : randomUUID();
  const saved = await saveStart(id, visitor);
  const response = new NextResponse(null, { status: saved ? 204 : 503 });
  if (visitor !== existing)
    response.cookies.set("oeeco-player", visitor, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      maxAge: 31536000,
      path: "/",
    });
  return response;
}
