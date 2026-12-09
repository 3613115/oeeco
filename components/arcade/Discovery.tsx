"use client";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Trophy,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { lastGameKey } from "@/lib/game-history";
import type { GameCardData } from "@/lib/game-catalog";
import { GamePreviewCard } from "./GamePreviewCard";

export function GameWall({ games }: { games: GameCardData[] }) {
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => {
    function refresh() {
      try {
        setLast(localStorage.getItem(lastGameKey));
      } catch {
        setLast(null);
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("oeeco-game-start", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("oeeco-game-start", refresh);
    };
  }, []);
  const recent = games.find((game) => game.id === last);
  const hero = recent ?? games[0];
  return (
    <section aria-labelledby="arcade-title">
      <div className="arc-title-row">
        <h1 id="arcade-title">
          The arcade<span>.</span>
        </h1>
        <span className="arc-count">
          <Gamepad2 size={18} />
          {games.length} games
        </span>
      </div>
      {hero && (
        <div className="arc-wall">
          <GamePreviewCard
            key={hero.id}
            game={hero}
            feature={recent ? "last" : "first"}
          />
          <div className="arc-mosaic">
            {games
              .filter((game) => game.id !== hero.id)
              .slice(0, 6)
              .map((game) => (
                <GamePreviewCard key={game.id} game={game} />
              ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function RankingEmpty() {
  return (
    <p className="arc-empty">
      <Trophy size={20} /> Rankings appear when games record their first
      qualifying plays.
    </p>
  );
}

export function GameShelf({
  title,
  games,
  href,
}: {
  title: string;
  games: GameCardData[];
  href: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    function sync() {
      if (el)
        setEdges({
          start: el.scrollLeft < 2,
          end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
        });
    }
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    el.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", sync);
    };
  }, [games]);
  function shift(direction: number) {
    const el = track.current;
    if (el)
      el.scrollBy({
        left: direction * el.clientWidth * 0.85,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <section className="arc-shelf" aria-label={title}>
      <div className="arc-section-head">
        <h2>{title}</h2>
        <div className="arc-shelf-actions">
          <Link href={href} aria-label={`View all ${title} games`}>
            View all <ArrowRight size={14} />
          </Link>
          {!(edges.start && edges.end) && (
            <>
              <button
                aria-label={`Previous ${title} games`}
                disabled={edges.start}
                onClick={() => shift(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                aria-label={`Next ${title} games`}
                disabled={edges.end}
                onClick={() => shift(1)}
              >
                <ChevronRight size={17} />
              </button>
            </>
          )}
        </div>
      </div>
      {games.length ? (
        <div className="arc-track" ref={track}>
          {games.map((game) => (
            <GamePreviewCard key={game.id} game={game} />
          ))}
        </div>
      ) : (
        <RankingEmpty />
      )}
    </section>
  );
}
