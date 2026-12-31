"use client";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameCardData } from "@/lib/game-catalog";
import { picks } from "@/lib/game-discovery";
import { arcadeEvent } from "@/lib/arcade-events";

let stopCurrent: (() => void) | undefined;
const previewMedia = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function GamePreviewCard({ game, variant = "tile", onNavigate }: {
  game: GameCardData;
  variant?: "hero" | "scene" | "action" | "compact" | "tile";
  onNavigate?: () => void;
}) {
  const card = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const video = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const hero = variant === "hero";
  const scene = variant === "scene";
  const pick = picks[game.id];
  const stop = useCallback(() => {
    clearTimeout(timer.current);
    video.current?.pause();
    setPlaying(false);
    setMounted(false);
  }, []);
  useEffect(() => {
    const media = matchMedia(previewMedia);
    const leave = () => {
      if (!media.matches || document.hidden) stop();
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    });
    observer.observe(card.current!);
    media.addEventListener("change", leave);
    document.addEventListener("visibilitychange", leave);
    return () => {
      observer.disconnect();
      clearTimeout(timer.current);
      if (stopCurrent === stop) stopCurrent = undefined;
      media.removeEventListener("change", leave);
      document.removeEventListener("visibilitychange", leave);
    };
  }, [game.id, stop]);

  function preview() {
    if (!game.preview || document.hidden || !matchMedia(previewMedia).matches) return;
    stopCurrent?.();
    stopCurrent = stop;
    timer.current = setTimeout(() => setMounted(true), 280);
  }

  return (
    <Link ref={card} href={`/works/${game.id}`} prefetch={false} onNavigate={onNavigate}
      className={`arc-card card-${variant}`} data-game={game.id}
      onClick={() => arcadeEvent({ kind: "card", id: game.id, source: onNavigate ? "search" : variant })}
      onPointerEnter={event => { if (event.pointerType === "mouse") preview(); }}
      onFocus={event => { if (event.target.matches(":focus-visible")) preview(); }}
      onPointerLeave={stop} onBlur={stop}>
      <span className="card-art">
        <Image className="arc-cover" src={game.cover} alt="" fill
          unoptimized={!game.cover.startsWith("/assets/arcade/")}
          sizes={hero ? "(max-width: 600px) 60vw, 480px" : scene ? "110px" : variant === "compact" ? "(max-width: 680px) 44vw, 66px" : "(max-width: 700px) 46vw, 315px"}
          loading={hero || scene ? "eager" : "lazy"} fetchPriority={hero ? "high" : "auto"} />
        {mounted && <video ref={video} className={playing ? "arc-video is-playing" : "arc-video"}
          src={game.preview} muted loop playsInline autoPlay disablePictureInPicture
          aria-hidden="true" onPlaying={() => setPlaying(true)} onError={stop} />}
      </span>
      {hero ? (
        <span className="hero-copy">
          <small>{game.title} <i>/</i> {pick?.styles[0] ?? game.tags[0] ?? "Game"}</small>
          <strong>{pick?.label ?? game.title}</strong>
          <span>{pick?.pitch ?? game.summary}</span>
          <b><Play fill="currentColor" size={16} /> Play {game.title}</b>
        </span>
      ) : variant === "tile" ? <span className="arc-card-title">{game.title}</span> : (
        <span className="card-copy">
          <strong>{scene ? pick?.label : game.title}</strong>
          <span>{scene ? game.title : pick?.caption ?? game.tags[0]}</span>
        </span>
      )}
      {scene && <ChevronRight className="scene-arrow" size={18} strokeWidth={4} />}
    </Link>
  );
}
