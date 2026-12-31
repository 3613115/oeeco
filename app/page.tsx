import { OpenSearchOnArrival } from "@/components/arcade/GameSearch";
import { LastPlayed } from "@/components/arcade/Discovery";
import { GamePreviewCard } from "@/components/arcade/GamePreviewCard";
import { gameCatalog, latestGames } from "@/lib/game-catalog";
import { arrangeGames } from "@/lib/game-discovery";
import "./discover.css";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string }> };
export async function generateMetadata({ searchParams }: Props) {
  return {
    alternates: { canonical: "/" },
    robots: (await searchParams).q !== undefined ? { index: false, follow: true } : undefined,
  };
}

export default async function HomePage({ searchParams }: Props) {
  const { q } = await searchParams;
  const games = await gameCatalog();
  const { hero, scenes, action, more } = arrangeGames([...latestGames(games), ...games.filter(game => !game.publishedAt)]);
  return (
    <div className="arc-page discover">
      {typeof q === "string" && <OpenSearchOnArrival query={q} />}
      <div className="discover-intro">
        <h1>What do you feel like playing?</h1>
        <p>Free browser games. No sign-up needed.</p>
        <LastPlayed games={games.map(({ id, title }) => ({ id, title }))} />
      </div>
      {hero ? (
        <section className="highlights" aria-label="Featured games">
          <GamePreviewCard game={hero} variant="hero" />
          {scenes.length > 0 && <div className="scenes">
            {scenes.map(game => <GamePreviewCard key={game.id} game={game} variant="scene" />)}
          </div>}
        </section>
      ) : <p>No games available yet.</p>}
      {action.length > 0 && <section className="action-games">
        <h2>Jump into the action</h2>
        <div>{action.map(game => <GamePreviewCard key={game.id} game={game} variant="action" />)}</div>
      </section>}
      {more.length > 0 && <section className="more-games">
        <h2>Puzzles, physics &amp; more</h2>
        <div>{more.map(game => <GamePreviewCard key={game.id} game={game} variant="compact" />)}</div>
      </section>}
    </div>
  );
}
