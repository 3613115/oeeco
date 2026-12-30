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
    window.addEventListener("message", receive);
    if (embedded && !document.fullscreenElement) {
      frame.current?.scrollIntoView({ block: "center", behavior: "instant" });
    }
    return () => window.removeEventListener("message", receive);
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
