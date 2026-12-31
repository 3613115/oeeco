import {
  categoryLabels,
  creators,
  getPublicCreatorName,
  getWork,
  getWorkCuration,
  isCategoryId,
  type CategoryId,
  type Creator,
  type Work,
  type WorkCuration,
  works as seedWorks,
} from "@/lib/data";
import {
  getSupabaseAdminClient,
  getSupabasePublicServerClient,
} from "@/lib/supabase-server";

import { isGlowtailProduction } from "@/lib/glowtail/environment";
import { localReview } from "./local-review";
import previewCatalog from "./game-preview-catalog.json";

// Public catalog snapshot for owner review when this checkout has no Supabase client settings.
const snapshot: { data: Work[]; ids: string[] } | undefined =
  localReview && process.env.OEECO_REVIEW_CATALOG
    ? JSON.parse(Buffer.from(process.env.OEECO_REVIEW_CATALOG, "base64").toString("utf8"))
    : undefined;

function localPreviewWorks(): Work[] {
  if (snapshot) return snapshot.data;
  if (!localReview && process.env.NODE_ENV !== "development") return [];
  return previewCatalog.map((row) => ({
    ...row,
    type: "Game",
    category: "game",
    frame: "upload",
    comments: [],
    views: 0,
    likes: 0,
    collections: 0,
    tryClicks: 0,
    demoOpens: 0,
    shares: 0,
  }));
}

type WorkRow = {
  id: string;
  creator_id: string;
  title: string;
  summary: string;
  description: string | null;
  category: string;
  cover_url: string | null;
  demo_url: string | null;
  tool_stack: string | null;
  views_count: number | null;
  likes_count: number | null;
  collections_count: number | null;
  try_clicks_count?: number | null;
  demo_opens_count?: number | null;
  share_clicks_count?: number | null;
  published_at?: string | null;
  first_recorded_release_at?: string | null;
  created_at: string;
  updated_at?: string | null;
};

type ProfileRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
};

type TagRow = {
  work_id: string;
  tag: string;
};

export type WorkEngagementMetric = "view" | "try" | "demo_open" | "share";

const CURATION_FEATURED_TAG = "oeeco:featured";
const CURATION_RANK_PREFIX = "oeeco:rank:";
const CURATION_LABEL_PREFIX = "oeeco:label:";

export async function getHomeWorks() {
  const [published, native] = await Promise.all([
    getPublishedWorks(),
    visibleNativeGames(),
  ]);
  return sortHomeWorks([...published, ...native]);
}

export async function visibleNativeGames() {
  const db = getSupabasePublicServerClient();
  if (snapshot) return seedWorks.filter(work => snapshot.ids.includes(work.id));
  const preview = process.env.VERCEL_ENV === "preview";
  if (!db) return localReview || process.env.NODE_ENV === "development" ? seedWorks :
    preview ? seedWorks.filter((work) => work.id === "glowtail") : [];
  const { data, error } = await db
    .from("native_game_visibility")
    .select("game_id")
    .eq("visible", true);
  if (error) throw new Error("Game visibility is unavailable.");
  const ids = new Set(data.map((row) => row.game_id));
  return seedWorks.filter((work) => ids.has(work.id));
}

export async function getAllPublicWorks() {
  const worksById = new Map(
    (await getHomeWorks()).map((work) => [work.id, work]),
  );
  return Array.from(worksById.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getPublicWorksByCategory(
  category: Exclude<CategoryId, "all">,
) {
  const publicWorks = await getAllPublicWorks();
  return publicWorks.filter((work) => work.category === category);
}

export async function getPublicWorksByCreator(creatorId: string) {
  if (creatorId === "oeeco-studio") return visibleNativeGames();
  return (await getPublishedWorks(creatorId)).filter(
    (work) => work.category === "game",
  );
}

export async function getPublicCreator(key: string) {
  if (key === "oeeco-studio")
    return (await visibleNativeGames())[0]?.creator ?? null;
  const db = getSupabasePublicServerClient();
  if (!db) return localPreviewWorks().find(w => w.creatorId === key || w.creator?.handle === "@" + key)?.creator ?? null;
  const byId = /^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(key);
  if (!byId) {
    const { data } = await db
      .from("public_creator_handles")
      .select("username")
      .eq("handle", key.toLowerCase())
      .maybeSingle();
    if (!data) return null;
    key = data.username;
  }
  const { data } = await db
    .from("public_creators")
    .select("id,username,display_name,avatar_url,bio")
    .eq(byId ? "id" : "username", key)
    .maybeSingle();
  return data ? profileToCreator(data) : null;
}

export async function getPublishedWorks(creatorId?: string) {
  const db = getSupabasePublicServerClient();
  if (!db)
    return localPreviewWorks().filter(
      (w) => !creatorId || w.creatorId === creatorId,
    );
  const result: Work[] = [];
  for (let offset = 0; ; offset += 100) {
    let query = db
      .from("published_catalog")
      .select("*")
      .order("id")
      .range(offset, offset + 99);
    if (creatorId)
      query = query.eq("creator_id", creatorId).eq("category", "game");
    const { data, error } = await query;
    if (error) throw new Error("Public catalog is unavailable.");
    result.push(...(await hydrateWorks(data as WorkRow[])));
    if (data.length < 100) return result;
  }
}

export async function getPublicWork(id: string) {
  const seed = getWork(id);
  if (seed)
    return (await visibleNativeGames()).find((w) => w.id === id) ?? null;

  const supabase = getSupabasePublicServerClient();
  if (!supabase)
    return localPreviewWorks().find((game) => game.id === id) ?? null;

  const { data, error } = await supabase
    .from("published_catalog")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;

  const [work] = await hydrateWorks([data as WorkRow]);
  return work || null;
}

export async function recordWorkEngagement(
  id: string,
  metric: WorkEngagementMetric,
) {
  if (id === "glowtail" && !isGlowtailProduction()) return { ok: false };
  const supabase = getSupabaseAdminClient();
  const column = getWorkEngagementColumn(metric);
  if (!supabase || !column || !id) return { ok: false };

  const { data, error } = await supabase
    .from("works")
    .select(column)
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();

  if (error || !data) return { ok: false };

  const current = Number((data as Record<string, number | null>)[column] || 0);
  const { error: updateError } = await supabase
    .from("works")
    .update({ [column]: current + 1 })
    .eq("id", id)
    .eq("status", "published");

  return { ok: !updateError };
}

function getWorkEngagementColumn(metric: WorkEngagementMetric) {
  if (metric === "view") return "views_count";
  if (metric === "try") return "try_clicks_count";
  if (metric === "demo_open") return "demo_opens_count";
  if (metric === "share") return "share_clicks_count";
  return null;
}

async function hydrateWorks(rows: WorkRow[]): Promise<Work[]> {
  if (!rows.length) return [];

  const supabase = getSupabasePublicServerClient();
  if (!supabase) return [];

  const workIds = rows.map((row) => row.id);
  const creatorIds = Array.from(new Set(rows.map((row) => row.creator_id)));

  const [{ data: profiles }, { data: tags }] = await Promise.all([
    supabase
      .from("public_creators")
      .select("id, username, display_name, avatar_url, bio")
      .in("id", creatorIds),
    supabase.from("work_tags").select("work_id, tag").in("work_id", workIds),
  ]);

  const profilesById = new Map(
    (profiles as ProfileRow[] | null)?.map((profile) => [profile.id, profile]),
  );
  const tagsByWorkId = new Map<string, string[]>();

  for (const tag of (tags as TagRow[] | null) || []) {
    const current = tagsByWorkId.get(tag.work_id) || [];
    current.push(tag.tag);
    tagsByWorkId.set(tag.work_id, current);
  }

  return rows.map((row) => {
    const category = isCategoryId(row.category) ? row.category : "ai";
    const profile = profilesById.get(row.creator_id);
    const rawTags = tagsByWorkId.get(row.id) || ["oeeco"];
    const curation = parseCurationTags(rawTags);
    const displayTags = rawTags.filter((tag) => !isCurationTag(tag));
    const creator = profile
      ? profileToCreator(profile)
      : fallbackCreator(row.creator_id);

    return {
      id: row.id,
      title: row.title,
      type: categoryLabels[category],
      category,
      creatorId: row.creator_id,
      creator,
      cover: row.cover_url || "/assets/cover-upload.png",
      tags: displayTags.length ? displayTags : ["oeeco"],
      views: row.views_count || 0,
      likes: row.likes_count || 0,
      collections: row.collections_count || 0,
      tryClicks: row.try_clicks_count || 0,
      demoOpens: row.demo_opens_count || 0,
      shares: row.share_clicks_count || 0,
      tool: row.tool_stack || "Codex",
      createdAt: row.created_at.slice(0, 10),
      publishedAt:
        row.published_at ??
        previewCatalog.find((game) => game.id === row.id)?.publishedAt ??
        row.first_recorded_release_at ??
        undefined,
      summary: row.summary,
      detail: row.description || row.summary,
      demoUrl: row.demo_url,
      curation,
      comments: [],
      frame: "upload",
    };
  });
}

function profileToCreator(profile: ProfileRow): Creator {
  return {
    id: profile.id,
    name: getPublicCreatorName(profile.display_name, profile.username),
    handle: profile.username ? `@${profile.username}` : "",
    avatar: profile.avatar_url || creators.neo.avatar,
    bio: profile.bio || "oeeco creator",
    followers: "new creator",
  };
}

function fallbackCreator(id: string): Creator {
  return {
    id,
    name: "Creator",
    handle: "",
    avatar: creators.neo.avatar,
    bio: "oeeco creator",
    followers: "new creator",
  };
}

function sortHomeWorks(works: Work[]) {
  return [...works].sort((a, b) => {
    const aCuration = getWorkCuration(a);
    const bCuration = getWorkCuration(b);

    if (aCuration.featured !== bCuration.featured) {
      return bCuration.featured ? 1 : -1;
    }

    const aRank = aCuration.rank ?? Number.POSITIVE_INFINITY;
    const bRank = bCuration.rank ?? Number.POSITIVE_INFINITY;
    if (aRank !== bRank) return aRank - bRank;

    const aScore = a.likes + a.views * 0.08;
    const bScore = b.likes + b.views * 0.08;
    if (aScore !== bScore) return bScore - aScore;

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function parseCurationTags(tags: string[]): WorkCuration {
  const rankTag = tags.find((tag) => tag.startsWith(CURATION_RANK_PREFIX));
  const labelTag = tags.find((tag) => tag.startsWith(CURATION_LABEL_PREFIX));
  const rank = rankTag
    ? Number.parseInt(rankTag.slice(CURATION_RANK_PREFIX.length), 10)
    : Number.NaN;

  return {
    featured: tags.includes(CURATION_FEATURED_TAG),
    rank: Number.isFinite(rank) && rank > 0 ? rank : null,
    label: labelTag
      ? labelTag.slice(CURATION_LABEL_PREFIX.length).trim() || null
      : null,
  };
}

function isCurationTag(tag: string) {
  return (
    tag === CURATION_FEATURED_TAG ||
    tag.startsWith(CURATION_RANK_PREFIX) ||
    tag.startsWith(CURATION_LABEL_PREFIX)
  );
}
