"use client";
import { useState } from "react";
import type { GameCardData } from "@/lib/game-catalog";
import { stylesFor } from "@/lib/game-discovery";
import { GamePreviewCard } from "./GamePreviewCard";

export function GameDirectory({ games }: { games: GameCardData[] }) {
  const [filter, select] = useState("");
  const styles = [...new Set(games.flatMap(stylesFor))].sort();
  const visible = games.filter(game => !filter || stylesFor(game).includes(filter));
  return (
    <section className="arc-page">
      <div className="arc-title-row"><h1>Free browser games</h1></div>
      <p className="arc-note">Choose a play style or browse every game from OEECO and independent creators.</p>
      <div className="arc-tags style-filter" role="group" aria-label="Filter games by play style">
        {["", ...styles].map(style => <button key={style} aria-pressed={filter === style}
          onClick={() => select(style)}>{style || "All games"}</button>)}
      </div>
      <p role="status">{visible.length} {visible.length === 1 ? "game" : "games"}</p>
      <ul className="arc-directory">
        {visible.map(game => <li key={game.id}>
          <GamePreviewCard game={game} />
          <p className="arc-note">{game.summary}</p>
        </li>)}
      </ul>
    </section>
  );
}
