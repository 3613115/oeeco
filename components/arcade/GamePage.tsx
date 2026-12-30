import Link from "next/link";
import { SearchTrigger } from "./GameSearch";
import { ChevronRight } from "lucide-react";
import { creatorPath, getWorkCreator, type Work } from "@/lib/data";
import { asGame, gameCatalog } from "@/lib/game-catalog";
import { getRunnerPolicy } from "@/lib/play-runner";
import { absoluteUrl, toAbsoluteUrl } from "@/lib/site";
import { WorkReportButton } from "@/components/WorkReportButton";
import { WorkShareButton } from "@/components/WorkShareButton";
import { workGuides } from "@/lib/work-guides";
import { GamePlayer } from "./GamePlayer";
import { GameShelf } from "./Discovery";
import { HopscapeWork } from "@/components/hopscape/HopscapeWork";
import { ThimbleGreensWork } from "@/components/thimble-greens/ThimbleGreensWork";
import { UpdraftWork } from "@/components/updraft/UpdraftWork";
import { PrismRelayWork } from "@/components/prism-relay/PrismRelayWork";
import { LittleHarborWork } from "@/components/little-harbor/LittleHarborWork";

export async function GamePage({ work }: { work: Work }) {
  const game = asGame(work);
  const creator = getWorkCreator(work);
  const authorUrl = creatorPath(creator);
  const guide =
    work.nativeGame &&
    {
      "reactor-td": undefined,
      glowtail: undefined,
      "thimble-greens": ThimbleGreensWork,
      "prism-relay": PrismRelayWork,
      hopscape: HopscapeWork,
      updraft: UpdraftWork,
      "little-harbor": LittleHarborWork,
    }[work.nativeGame];
  const Guide = guide;
  const notes = workGuides[work.id];
  const related = (await gameCatalog()).filter((other) => other.id !== game.id);
  const overlap = (tags: string[]) =>
    tags.filter((tag) => game.tags.includes(tag)).length;
  related.sort((a, b) => overlap(b.tags) - overlap(a.tags));
  const schema = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: work.summary,
    url: absoluteUrl(`/works/${game.id}`),
    image: toAbsoluteUrl(game.cover),
    datePublished: game.publishedAt,
    author: {
      "@type": work.nativeGame ? "Organization" : "Person",
      name: creator.name,
    },
    gamePlatform: "Web browser",
    genre: game.tags,
    isAccessibleForFree: true,
  };
  return (
    <article className="arc-page arc-detail">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <nav className="arc-crumb" aria-label="Breadcrumb">
        <Link href="/">Arcade</Link>
        <ChevronRight size={14} />
        {game.title}
      </nav>
      <GamePlayer
        key={game.id}
        id={game.id}
        title={game.title}
        cover={game.cover}
        native={work.nativeGame}
        url={getRunnerPolicy(work.demoUrl).playableUrl}
      />
      <div className="arc-info">
        <div>
          <h1>{game.title}</h1>
          <p>{work.summary}</p>
          <div className="arc-tags">
            {game.tags.map((tag) => (
              <SearchTrigger key={tag} query={tag}>
                {tag}
              </SearchTrigger>
            ))}
          </div>
          <small>
            By {authorUrl ? <Link href={authorUrl}>{creator.name}</Link> : creator.name}
          </small>
        </div>
        <div>
          <h2>How to play</h2>
          <p>{work.detail || work.summary}</p>
          {work.nativeGame === "glowtail" && (
            <p>
              <a href="/glowtail/index.html" target="_blank" rel="noopener">Open standalone game</a>
              {" "}and bookmark it for offline Solo. Wait for “Solo ready offline” before disconnecting.
              {process.env.VERCEL_ENV === "preview" && (
                <>
                  {" "}This preview saves locally.{" "}
                  <a href="https://glowtail-100ms-production.up.railway.app/" target="_blank" rel="noopener noreferrer">
                    Play Online as a guest
                  </a>
                </>
              )}
            </p>
          )}
          {Guide && (
            <details className="arc-guide">
              <summary>Full player guide</summary>
              <Guide instructions={work.detail} />
            </details>
          )}
          {notes && (
            <details className="arc-guide arc-play-notes">
              <summary>Gameplay notes</summary>
              <p>{notes.outcome}</p>
              <p>{notes.limitation}</p>
            </details>
          )}
        </div>
      </div>
      {work.nativeGame !== "glowtail" && work.nativeGame !== "reactor-td" && <aside data-ad-slot="below-game" aria-label="Advertisement" hidden />}
      {related.length > 0 && (
        <GameShelf
          title="Related games"
          games={related.slice(0, 8)}
          href="/latest"
        />
      )}
      <div className="action-row">
        <WorkShareButton
          summary={work.summary}
          title={work.title}
          url={schema.url}
          workId={work.nativeGame ? undefined : work.id}
        />
        <WorkReportButton context="work" label="Report a problem" work={work} />
      </div>
    </article>
  );
}
