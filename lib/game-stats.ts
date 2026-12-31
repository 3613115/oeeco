import "server-only";
import { localReview } from "./local-review";
import { isGlowtailProduction } from "@/lib/glowtail/environment";
import { createHash } from "node:crypto";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getSupabaseAdminClient } from "@/lib/supabase-server";

// Atomic exclusive creation keeps local review counts across reloads and concurrent requests.
// Deployed instances share the database and never write counters to their filesystem.
const localDirectory = path.join(
  process.cwd(),
  ".next",
  "cache",
  "oeeco-game-starts-v1",
);

export async function saveStart(gameId: string, visitor: string) {
  const day = new Date().toISOString().slice(0, 10);
  const digest = createHash("sha256")
    .update([day, gameId, visitor].join("/"))
    .digest("hex");
  if (localReview || process.env.NODE_ENV === "development") {
    await mkdir(localDirectory, { recursive: true });
    try {
      await writeFile(path.join(localDirectory, gameId + "." + digest), "", {
        flag: "wx",
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    return true;
  }
  // A Preview may inherit a service key. Acknowledge starts without writing.
  if (gameId === "glowtail" && !isGlowtailProduction()) return true;
  const db = getSupabaseAdminClient();
  if (!db) return false;
  const { error } = await db
    .from("game_starts")
    .upsert(
      { game_id: gameId, daily_key: digest },
      { onConflict: "game_id,daily_key", ignoreDuplicates: true },
    );
  return !error;
}

export async function gameCounts() {
  const counts = new Map<string, number>();
  if (localReview || process.env.NODE_ENV === "development") {
    let files: string[] = [];
    try {
      files = await readdir(localDirectory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    for (const file of files) {
      const [id] = file.split(".");
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  } else {
    const db = getSupabaseAdminClient();
    if (db) {
      const { data } = await db
        .from("game_play_totals")
        .select("game_id,plays");
      for (const row of data ?? []) counts.set(row.game_id, Number(row.plays));
    }
  }
  return counts;
}
