"use client";
import { useRef, useEffect } from "react";
import { gameStarted } from "@/lib/game-history";
// Optional host slot at the menu only. No ad provider is connected in 1.0.
export function Glowtail({
  embedded,
  advertising,
}: {
  embedded?: boolean;
  advertising?: { onMenu: () => void };
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (
        e.source !== frame.current?.contentWindow ||
        e.origin !== location.origin
      )
        return;
      if (e.data?.type === "glowtail:start") gameStarted("glowtail");
      if (e.data?.type === "glowtail:menu") advertising?.onMenu();
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [advertising]);
  return (
    <iframe
      src="/glowtail/index.html"
      ref={frame}
      title="GLOWTAIL"
      allowFullScreen
      style={{
        width: "100%",
        height: embedded ? "100%" : "100dvh",
        border: 0,
        display: "block",
        background: "#08162a",
      }}
    />
  );
}
