import { createClient } from "@supabase/supabase-js";
import { guestIdentity } from "./guest";
import {
  blank,
  credit,
  merge,
  type Progress,
} from "../../lib/glowtail/progress";
import type { Mode, Result } from "../../lib/glowtail/core";
import { assertRoomDatabase } from "./database-access";
const endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertRoomDatabase(process.env);
const db = createClient(endpoint, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
export type Identity = {
  uid: string;
  key: string;
  name: string;
  progress: Progress;
};
export async function identify(
  token: string,
  guest: string,
): Promise<Identity> {
  if (!token) return guestIdentity(guest);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw Error("Session expired");
  const uid = data.user.id;
  const { data: profile } = await db
    .from("profiles")
    .select("display_name")
    .eq("id", uid)
    .maybeSingle();
  const value = String(profile?.display_name || "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 20);
  const safe =
    value &&
    !/(?:fuck|shit|bitch|nigg|cunt|porn|sex|傻逼|操你|管理员|^admin|^oeeco)/i.test(
      value.replace(/[^\p{L}\p{N}]/gu, ""),
    );
  const name = safe ? value : "Player " + uid.slice(0, 4);
  const { data: player, error: e } = await db
    .from("glowtail_players")
    .upsert({ user_id: uid, display_name: name }, { onConflict: "user_id" })
    .select("progress")
    .single();
  if (e) throw Error(e.message);
  return { uid, key: uid, name, progress: { ...blank(), ...player.progress } };
}
export async function sync(token: string, b?: Partial<Progress>) {
  const who = await identify(token, "");
  if (!who.uid) throw Error("Sign in required");
  if (!b) return who;
  for (let i = 0; i < 4; i++) {
    const { data } = await db
      .from("glowtail_players")
      .select("progress,revision")
      .eq("user_id", who.uid)
      .single();
    const progress = merge({ ...blank(), ...data!.progress }, b);
    const row = await db
      .from("glowtail_players")
      .update({ progress, revision: data!.revision + 1 })
      .eq("user_id", who.uid)
      .eq("revision", data!.revision)
      .select()
      .maybeSingle();
    if (row.data) return { ...who, progress };
  }
  throw Error("Sync interrupted");
}
export type Settlement = {
  run: string;
  uid: string;
  mode: Mode;
  r: Result;
  kills: number;
};
export async function settle(items: Settlement[]) {
  if (!items.length) return;
  for (let i = 0; i < 5; i++) {
    const { data } = await db
      .from("glowtail_players")
      .select("user_id,revision,progress")
      .in(
        "user_id",
        items.map((i) => i.uid),
      );
    if (data?.length === items.length) {
      const batch = items.map(({ run, uid, mode, r, kills }) => {
        const p = data.find((d) => d.user_id === uid)!;
        return {
          uid,
          run,
          mode,
          ranked: r.ranked,
          peak: r.peak,
          kills,
          place: r.rank,
          points: r.points,
          rev: p.revision,
          progress: credit({ ...blank(), ...p.progress }, r),
        };
      });
      const { error } = await db.rpc("glowtail_settle", { batch });
      if (!error) return;
      console.warn("Score write pending", error.code);
    }
    await new Promise((r) => setTimeout(r, 250 * 2 ** i));
  }
  throw Error("Result unavailable");
}
export async function boards() {
  return Promise.all(
    ["timed", "peak", "weekly", "kills"].map(async (k) => {
      const { data, error } = await db
        .from("glowtail_scores")
        .select("*")
        .gt(k, 0)
        .order(k, { ascending: false })
        .order("user_id")
        .limit(50);
      if (error) throw Error(error.message);
      return data.map((row) => ({ name: row.display_name, score: row[k] }));
    }),
  );
}
export async function report(
  match_id: string,
  reporter: string,
  subject: string,
  reason: string,
) {
  const { error } = await db
    .from("glowtail_reports")
    .insert({ reporter, subject, reason, match_id });
  if (error) throw Error(error.message);
}
