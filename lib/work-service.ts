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
import { getSupabaseAdminClient, getSupabasePublicServerClient } from "@/lib/supabase-server";

import previewCatalog from "./game-preview-catalog.json";

// Public catalog snapshot for owner review when this checkout has no Supabase client settings.
function localPreviewGames(): Work[] {
  if (process.env.NODE_ENV !== "development") return [];
  return previewCatalog.map(row => ({
    ...row, type: "Game", category: "game", frame: "upload", comments: [],
    views: 0, likes: 0, collections: 0, tryClicks: 0, demoOpens: 0, shares: 0,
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
  status: string;
  review_note: string | null;
  views_count: number | null;
  likes_count: number | null;
  collections_count: number | null;
  try_clicks_count?: number | null;
  demo_opens_count?: number | null;
  share_clicks_count?: number | null;
  review_cycle?: number | null;
  resubmitted_at?: string | null;
  last_reviewed_at?: string | null;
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

export type AdminWorkStatus = "pending" | "published" | "rejected" | "hidden";

export type AdminWork = Work & {
  status: AdminWorkStatus;
  reviewNote: string;
  reviewCycle: number;
  resubmittedAt: string | null;
  lastReviewedAt: string | null;
  updatedAt: string;
};

export type AdminWorkUpdate = {
  title: string;
  summary: string;
  description: string;
  category: Exclude<CategoryId, "all">;
  coverUrl: string | null;
  demoUrl: string | null;
  toolStack: string;
  tags: string[];
};

export type AdminWorkCurationUpdate = {
  featured: boolean;
  rank: number | null;
  label: string | null;
};

export type WorkEngagementMetric = "view" | "try" | "demo_open" | "share";

const CURATION_FEATURED_TAG = "oeeco:featured";
const CURATION_RANK_PREFIX = "oeeco:rank:";
const CURATION_LABEL_PREFIX = "oeeco:label:";

export async function getHomeWorks() {
  const published = await getPublishedWorks();
  return sortHomeWorks([...published, ...seedWorks]);
}

export async function getAllPublicWorks() {
  const worksById = new Map((await getHomeWorks()).map((work) => [work.id, work]));
  return Array.from(worksById.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getPublicWorksByCategory(category: Exclude<CategoryId, "all">) {
  const publicWorks = await getAllPublicWorks();
  return publicWorks.filter((work) => work.category === category);
}

export async function getPublicWorksByCreator(creatorId: string) {
  const publicWorks = await getAllPublicWorks();
  return publicWorks.filter((work) => work.creatorId === creatorId);
}

export async function getPublicCreator(creatorId: string) {
  const builtInCreator = seedWorks.find((work) => work.creatorId === creatorId && work.creator)?.creator;
  if (builtInCreator) return builtInCreator;

  const supabase = getSupabasePublicServerClient();
  if (supabase) {
    const { data } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio")
      .eq("id", creatorId)
      .maybeSingle();

    const profile = data as ProfileRow | null;
    if (profile) {
      return profileToCreator(profile);
    }
  }

  const publicWorks = await getAllPublicWorks();
  return publicWorks.find((work) => work.creatorId === creatorId)?.creator || null;
}

export async function getPublishedWorks() {
  const supabase = getSupabasePublicServerClient();
  if (!supabase) return localPreviewGames();

  const { data, error } = await supabase
    .from("works")
    .select("*")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(48);

  if (error || !data?.length) return [];

  return hydrateWorks(data as WorkRow[]);
}

export async function getPublicWork(id: string) {
  const seed = getWork(id);
  if (seed) return seed;

  const supabase = getSupabasePublicServerClient();
  if (!supabase) return localPreviewGames().find(game => game.id === id) ?? null;

  const { data, error } = await supabase
    .from("works")
    .select("*")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();

  if (error || !data) return null;

  const [work] = await hydrateWorks([data as WorkRow]);
  return work || null;
}

export async function getAdminWorks(status: AdminWorkStatus = "pending") {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("works")
    .select("*")
    .eq("status", status)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error || !data?.length) return [];

  const rows = data as WorkRow[];
  const hydrated = await hydrateWorks(rows, true);
  return hydrated.map((work, index) => ({
    ...work,
    status: rows[index].status as AdminWorkStatus,
    reviewNote: rows[index].review_note || "",
    reviewCycle: rows[index].review_cycle || 0,
    resubmittedAt: rows[index].resubmitted_at || null,
    lastReviewedAt: rows[index].last_reviewed_at || null,
    updatedAt: rows[index].updated_at || rows[index].created_at,
  }));
}

export async function getAdminWorkCounts() {
  const supabase = getSupabaseAdminClient();
  const empty: Record<AdminWorkStatus, number> = {
    pending: 0,
    published: 0,
    rejected: 0,
    hidden: 0,
  };

  if (!supabase) return empty;

  const rows = await Promise.all(
    (Object.keys(empty) as AdminWorkStatus[]).map(async (status) => {
      const { count } = await supabase
        .from("works")
        .select("id", { count: "exact", head: true })
        .eq("status", status);

      return [status, count || 0] as const;
    }),
  );

  return Object.fromEntries(rows) as Record<AdminWorkStatus, number>;
}

export async function updateAdminWorkStatus(id: string, status: AdminWorkStatus, reviewNote = "") {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { ok: false, message: "Supabase admin key is not configured." };
  }

  const nextReviewNote = status === "rejected" || status === "hidden" ? cleanReviewNote(reviewNote) : "";
  const statusUpdate = {
    status,
    review_note: nextReviewNote,
    last_reviewed_at: status === "pending" ? null : new Date().toISOString(),
  };
  let { error } = await supabase.from("works").update(statusUpdate).eq("id", id);

  if (error && (error.message.toLowerCase().includes("review_note") || error.message.toLowerCase().includes("last_reviewed_at"))) {
    const fallback = await supabase.from("works").update({ status }).eq("id", id);
    error = fallback.error;
  }

  return {
    ok: !error,
    message: error?.message || "Status updated.",
  };
}

export async function updateAdminWorkDetails(id: string, input: AdminWorkUpdate) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { ok: false, message: "Supabase admin key is not configured." };
  }

  const { error } = await supabase
    .from("works")
    .update({
      title: input.title,
      summary: input.summary,
      description: input.description,
      category: input.category,
      cover_url: input.coverUrl,
      demo_url: input.demoUrl,
      tool_stack: input.toolStack,
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: error.message };
  }

  const { data: existingTags } = await supabase.from("work_tags").select("tag").eq("work_id", id);
  const curationTags = ((existingTags as Array<{ tag: string }> | null) || [])
    .map((row) => row.tag)
    .filter(isCurationTag);

  const { error: deleteError } = await supabase.from("work_tags").delete().eq("work_id", id);
  if (deleteError) {
    return { ok: false, message: deleteError.message };
  }

  const nextTags = dedupeTags([...input.tags, ...curationTags]);
  if (nextTags.length) {
    const { error: tagError } = await supabase.from("work_tags").insert(
      nextTags.map((tag) => ({
        work_id: id,
        tag,
      })),
    );

    if (tagError) {
      return { ok: false, message: tagError.message };
    }
  }

  return { ok: true, message: "Work details saved." };
}

export async function updateAdminWorkCuration(id: string, input: AdminWorkCurationUpdate) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return { ok: false, message: "Supabase admin key is not configured." };
  }

  const { data: existingTags, error: readError } = await supabase.from("work_tags").select("tag").eq("work_id", id);
  if (readError) {
    return { ok: false, message: readError.message };
  }

  const displayTags = ((existingTags as Array<{ tag: string }> | null) || [])
    .map((row) => row.tag)
    .filter((tag) => !isCurationTag(tag));
  const nextTags = dedupeTags([...displayTags, ...buildCurationTags(input)]);

  const { error: deleteError } = await supabase.from("work_tags").delete().eq("work_id", id);
  if (deleteError) {
    return { ok: false, message: deleteError.message };
  }

  if (nextTags.length) {
    const { error: insertError } = await supabase.from("work_tags").insert(
      nextTags.map((tag) => ({
        work_id: id,
        tag,
      })),
    );

    if (insertError) {
      return { ok: false, message: insertError.message };
    }
  }

  return { ok: true, message: "Curation saved." };
}

export async function recordWorkEngagement(id: string, metric: WorkEngagementMetric) {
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

async function hydrateWorks(rows: WorkRow[], useAdmin = false): Promise<Work[]> {
  if (!rows.length) return [];

  const supabase = useAdmin ? getSupabaseAdminClient() : getSupabasePublicServerClient();
  if (!supabase) return [];

  const workIds = rows.map((row) => row.id);
  const creatorIds = Array.from(new Set(rows.map((row) => row.creator_id)));

  const [{ data: profiles }, { data: tags }] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, avatar_url, bio").in("id", creatorIds),
    supabase.from("work_tags").select("work_id, tag").in("work_id", workIds),
  ]);

  const profilesById = new Map((profiles as ProfileRow[] | null)?.map((profile) => [profile.id, profile]));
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
    const creator = profile ? profileToCreator(profile) : fallbackCreator(row.creator_id);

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
      publishedAt: row.last_reviewed_at ?? previewCatalog.find(game => game.id === row.id)?.publishedAt,
      summary: row.summary,
      detail: row.description || row.summary,
      demoUrl: row.demo_url,
      reviewNote: row.review_note || "",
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
    handle: profile.username?.trim() && !/^user_[a-f0-9]+$/i.test(profile.username.trim()) ? `@${profile.username.trim()}` : "",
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
  const rank = rankTag ? Number.parseInt(rankTag.slice(CURATION_RANK_PREFIX.length), 10) : Number.NaN;

  return {
    featured: tags.includes(CURATION_FEATURED_TAG),
    rank: Number.isFinite(rank) && rank > 0 ? rank : null,
    label: labelTag ? labelTag.slice(CURATION_LABEL_PREFIX.length).trim() || null : null,
  };
}

function buildCurationTags(input: AdminWorkCurationUpdate) {
  const tags: string[] = [];
  if (input.featured) tags.push(CURATION_FEATURED_TAG);
  if (input.rank) tags.push(`${CURATION_RANK_PREFIX}${String(input.rank).padStart(3, "0")}`);
  if (input.label) tags.push(`${CURATION_LABEL_PREFIX}${cleanCurationLabel(input.label)}`);
  return tags;
}

function cleanCurationLabel(label: string) {
  return label.trim().replace(/\s+/g, " ").slice(0, 19);
}

function cleanReviewNote(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 600);
}

function isCurationTag(tag: string) {
  return (
    tag === CURATION_FEATURED_TAG ||
    tag.startsWith(CURATION_RANK_PREFIX) ||
    tag.startsWith(CURATION_LABEL_PREFIX)
  );
}

function dedupeTags(tags: string[]) {
  const seen = new Set<string>();
  return tags
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => tag.slice(0, 32))
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
