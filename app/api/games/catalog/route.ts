import { gameCatalog } from "@/lib/game-catalog";

export async function GET() {
  return Response.json(await gameCatalog());
}
