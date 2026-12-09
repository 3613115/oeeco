"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { History, Play } from "lucide-react";
import type { GameCardData } from "@/lib/game-catalog";

let stopCurrent: (() => void) | undefined;
const previewMedia =
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function GamePreviewCard({
  game,
  feature,
}: {
  game: GameCardData;
  feature?: "last" | "first";
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const video = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);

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
    media.addEventListener("change", leave);
    document.addEventListener("visibilitychange", leave);
    return () => {
      clearTimeout(timer.current);
      if (stopCurrent === stop) stopCurrent = undefined;
      media.removeEventListener("change", leave);
      document.removeEventListener("visibilitychange", leave);
    };
  }, [game.id, stop]);

  return (
    <Link
      href={`/works/${game.id}`}
      prefetch={false}
      aria-label={`${feature === "last" ? "Last played: " : ""}${game.title}`}
      className={feature ? "arc-card arc-feature" : "arc-card"}
      onPointerEnter={(event) => {
        if (
          event.pointerType !== "mouse" ||
          !game.preview ||
          !matchMedia(previewMedia).matches
        )
          return;
        stopCurrent?.();
        stopCurrent = stop;
        timer.current = setTimeout(() => setMounted(true), 280);
      }}
      onPointerLeave={stop}
      onBlur={stop}
    >
      <img
        className="arc-cover"
        src={game.cover}
        alt=""
        loading={feature ? "eager" : "lazy"}
      />
      {mounted && (
        <video
          ref={video}
          className={playing ? "arc-video is-playing" : "arc-video"}
          src={game.preview}
          muted
          loop
          playsInline
          autoPlay
          disablePictureInPicture
          onPlaying={() => setPlaying(true)}
          onError={stop}
        />
      )}
      {feature ? (
        <>
          <span className="arc-feature-tag">
            {feature === "last" ? (
              <>
                <History size={14} /> Last played
              </>
            ) : (
              <>
                <Play size={12} fill="currentColor" /> Start here
              </>
            )}
          </span>
          <span className="arc-feature-copy">
            <strong>{game.title}</strong>
            <span className="arc-feature-action">
              <Play size={14} fill="currentColor" />
              {feature === "last" ? "Play again" : "Play game"}
            </span>
          </span>
        </>
      ) : (
        <span className="arc-card-title">{game.title}</span>
      )}
    </Link>
  );
}
