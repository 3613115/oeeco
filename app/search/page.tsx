import { Directory } from "@/components/arcade/Directory";
import { gameCatalog } from "@/lib/game-catalog";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Search games",
  description: "Find browser games by name, genre or gameplay keyword.",
  alternates: { canonical: "/search" },
  robots: { index: false, follow: true },
};
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const words = query.toLowerCase().split(/\s+/);
  const games = (await gameCatalog()).filter((game) => {
    const text = [game.title, ...game.tags, game.summary]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return <Directory title="Search games" games={games} query={query} />;
}
