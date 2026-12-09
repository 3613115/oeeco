import { GamePreviewCard } from "./GamePreviewCard";
import { RankingEmpty } from "./Discovery";
import type { GameCardData } from "@/lib/game-catalog";

export function Directory({
  title,
  games,
  ranking = false,
}: {
  title: string;
  games: GameCardData[];
  ranking?: boolean;
}) {
  return (
    <div className="arc-page">
      <div className="arc-title-row">
        <h1>
          {title}
          <span>.</span>
        </h1>
      </div>
      {ranking && (
        <p className="arc-note">
          Ranked by recorded game starts. Each browser counts once per game per
          UTC day.
        </p>
      )}
      {games.length ? (
        <ol className="arc-directory">
          {games.map((game, index) => (
            <li key={game.id}>
              <GamePreviewCard game={game} />
              <div className="arc-caption">
                {ranking && <b>#{index + 1}</b>}
                {!ranking && game.publishedAt && (
                  <time dateTime={game.publishedAt}>
                    {new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                      timeZone: "America/Los_Angeles",
                    }).format(
                      new Date(
                        game.publishedAt.length === 10
                          ? game.publishedAt + "T12:00:00Z"
                          : game.publishedAt,
                      ),
                    )}
                  </time>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : ranking ? (
        <RankingEmpty />
      ) : (
        <p className="arc-note">
          No games available yet.
        </p>
      )}
    </div>
  );
}
