"use client";

import { useEffect, useRef } from "react";
import { gameStarted } from "@/lib/game-history";

export function ReactorTD({ embedded = false }: { embedded?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === frame.current?.contentWindow &&
        event.data?.type === "reactor-td:start"
      ) gameStarted("reactor-td");
    }
    function centerGame() {
      const player = frame.current;
      if (!embedded || !player || document.fullscreenElement) return;
      const rect = player.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) {
        player.scrollIntoView({ block: "center", behavior: "instant" });
      }
    }
    const orientation = window.matchMedia("(orientation: portrait)");
    window.addEventListener("message", receive);
    orientation.addEventListener("change", centerGame);
    document.addEventListener("fullscreenchange", centerGame);
    centerGame();
    return () => {
      window.removeEventListener("message", receive);
      orientation.removeEventListener("change", centerGame);
      document.removeEventListener("fullscreenchange", centerGame);
    };
  }, [embedded]);

  return (
    <iframe
      ref={frame}
      className="reactor-td-player"
      title="REACTOR TD"
      src="/reactor-td/1.0.0/index.html"
      allowFullScreen
    />
  );
}
