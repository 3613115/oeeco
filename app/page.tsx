import { redirect } from "next/navigation";
import { GameWall, GameShelf } from "@/components/arcade/Discovery";
import { gameCatalog, latestGames, rankedGames } from "@/lib/game-catalog";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  if (typeof q === "string" && q.trim())
    redirect("/search?q=" + encodeURIComponent(q.trim()));
  const games = await gameCatalog();
  const latest = latestGames(games);
  const ordered = [
    ...new Map([...latest, ...games].map((game) => [game.id, game])).values(),
  ];
  return (
    <div className="arc-page">
      <GameWall games={ordered} />
      <GameShelf title="Latest" href="/latest" games={latest} />
      <GameShelf
        title="Most Played"
        href="/rank"
        games={await rankedGames(games)}
      />
    </div>
  );
}
