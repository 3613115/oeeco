import type { Work } from "@/lib/data";
import { getPublicWorksByCategory } from "@/lib/work-service";
import { gameCounts } from "@/lib/game-stats";

export interface GameCardData {
  id: string;
  title: string;
  cover: string;
  preview?: string;
  publishedAt?: string;
  tags: string[];
  summary: string;
}

const artwork: Record<string, string> = {
  "reactor-td": "reactor-td",
  glowtail: "glowtail",
  "thimble-greens": "thimble-greens",
  hopscape: "hopscape",
  "little-harbor": "little-harbor",
  updraft: "updraft",
  "prism-relay": "prism-relay",
  "8fcc2f29-d387-4a17-9ca9-872b4476a3b3": "orbital-salvage",
  "2945fae1-c5c1-4943-80a0-6534bbca3bcd": "one-button-dodge",
  "407db0b3-2fcb-44ce-a237-50831aa69ebe": "collector",
  "7add86fa-5c55-463b-91d7-c0af374f0eb3": "neon-drift-dodge",
};

// The native releases were published directly from these release commits.
const nativeReleases: Record<string, string> = {
  "reactor-td": "2026-12-30T04:58:02-08:00",
  glowtail: "2026-12-16T06:21:01-08:00",
  "thimble-greens": "2026-12-14T09:46:26-08:00",
  hopscape: "2026-12-09T05:32:23-08:00",
  "little-harbor": "2026-12-08T20:04:46-08:00",
  updraft: "2026-12-08T08:15:43-08:00",
  "prism-relay": "2026-12-08T05:58:50-08:00",
};

export function asGame(work: Work): GameCardData {
  const art = artwork[work.id];
  return {
    id: work.id,
    title: work.title,
    tags: work.tags,
    summary: work.summary,
    cover: art ? `/assets/arcade/${art}.webp` : work.cover,
    preview: art ? `/assets/arcade/${art}.mp4` : undefined,
    publishedAt: nativeReleases[work.id] ?? work.publishedAt,
  };
}

export async function gameCatalog() {
  const games = await getPublicWorksByCategory("game");
  return games.map(asGame);
}

export function latestGames(games: GameCardData[]) {
  return games
    .filter((game) => game.publishedAt)
    .sort(
      (a, b) =>
        Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!) ||
        a.title.localeCompare(b.title),
    );
}

export async function rankedGames(games: GameCardData[]) {
  const counts = await gameCounts();
  return games
    .filter((game) => (counts.get(game.id) ?? 0) > 0)
    .sort(
      (a, b) =>
        counts.get(b.id)! - counts.get(a.id)! || a.title.localeCompare(b.title),
    );
}
