"use client";
import { arcadeEvent } from "@/lib/arcade-events";
import dynamic from "next/dynamic";
import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
} from "lucide-react";
import type { Work } from "@/lib/data";
import { externalRunnerSandbox, runnerAllowPolicy } from "@/lib/play-runner";
import { gameStarted } from "@/lib/game-history";

function loading({
  error,
  retry,
}: {
  error?: Error | null;
  retry?: () => void;
}) {
  if (error)
    return (
      <div className="arc-player-message" role="alert">
        Game download failed.{" "}
        <button onClick={retry ?? (() => location.reload())}>
          Retry download
        </button>
      </div>
    );
  return (
    <p className="arc-player-message" role="status">
      Loading game…
    </p>
  );
}
const engines = {
  "reactor-td": dynamic(
    () => import("@/components/reactor-td/ReactorTD").then((m) => m.ReactorTD),
    { loading },
  ),
  glowtail: dynamic(() => import("@/components/glowtail/Glowtail").then(m => m.Glowtail), { loading }),
  "thimble-greens": dynamic(
    () => import("@/components/thimble-greens/ThimbleGreens").then((m) => m.ThimbleGreens),
    { loading },
  ),
  hopscape: dynamic(
    () => import("@/components/hopscape/Hopscape").then((m) => m.Hopscape),
    { loading },
  ),
  updraft: dynamic(
    () => import("@/components/updraft/Updraft").then((m) => m.Updraft),
    { loading },
  ),
  "little-harbor": dynamic(
    () =>
      import("@/components/little-harbor/LittleHarbor").then(
        (m) => m.LittleHarbor,
      ),
    { loading },
  ),
  "prism-relay": dynamic(
    () =>
      import("@/components/prism-relay/PrismRelay").then((m) => m.PrismRelay),
    { loading },
  ),
};
const Orbital = dynamic(
  () => import("@/components/OrbitalSalvage").then((m) => m.OrbitalSalvage),
  { loading },
);
const Dodge = dynamic(
  () =>
    import("@/components/OneButtonDodgeGame").then((m) => m.OneButtonDodgeGame),
  { loading },
);

class PlayerBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <p role="alert" className="arc-player-message">
          Game could not load. <button onClick={() => location.reload()}>Reload page</button>
        </p>
      );
    return this.props.children;
  }
}

function ExternalGame({
  url,
  title,
  id,
}: {
  url: string;
  title: string;
  id: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "slow">(
    "loading",
  );
  useEffect(() => {
    const timeout = window.setTimeout(
      () => setStatus((current) => (current === "loading" ? "slow" : current)),
      10000,
    );
    function receive(event: MessageEvent) {
      if (
        event.source === frame.current?.contentWindow &&
        event.origin === new URL(url).origin &&
        event.data?.type === "oeeco:game-started"
      )
        gameStarted(id);
    }
    window.addEventListener("message", receive);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
    };
  }, [url, id]);
  return (
    <div className="arc-external">
      {status !== "loaded" && (
        <p role="status">
          {status === "slow"
            ? "Still loading. You can reload the game or open it in a new tab."
            : "Loading game…"}
        </p>
      )}
      <iframe
        ref={frame}
        src={url}
        title={title}
        allowFullScreen
        allow={runnerAllowPolicy}
        sandbox={externalRunnerSandbox}
        referrerPolicy="no-referrer"
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("slow")}
      />
    </div>
  );
}

export function GamePlayer({
  id,
  title,
  cover,
  native,
  url,
}: {
  id: string;
  title: string;
  cover: string;
  native?: Work["nativeGame"];
  url: string | null;
}) {
  const [launchReady, setLaunchReady] = useState(native !== "reactor-td");
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [full, setFull] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const shell = useRef<HTMLElement>(null);
  const Native = native ? engines[native] : undefined;
  const orbital = url === "https://oeeco.com/demos/orbital-salvage";
  const dodge = url === "https://oeeco.com/demos/one-button-dodge";
  useEffect(() => {
    arcadeEvent({ kind: "detail", id });
    setLaunchReady(true);
    const change = () => setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [id]);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  useEffect(() => {
    if (!open || native !== "glowtail" || expanded || full) return;
    const orientation = matchMedia("(orientation: landscape)");
    const fit = () => {
      const player = shell.current;
      if (!player || window.innerHeight > 510) return;
      const bounds = player.getBoundingClientRect();
      if (bounds.top < innerHeight && bounds.bottom > 0) {
        player.scrollIntoView({ block: "center", behavior: "instant" });
      }
    };
    const observer = new ResizeObserver(fit);
    observer.observe(shell.current!);
    orientation.addEventListener("change", fit);
    return () => {
      observer.disconnect();
      orientation.removeEventListener("change", fit);
    };
  }, [open, native, expanded, full]);
  async function fullscreen() {
    if (expanded) return setExpanded(false);
    if (document.fullscreenElement) return document.exitFullscreen();
    try {
      await shell.current!.requestFullscreen();
    } catch {
      setExpanded(true);
    }
  }
  return (
    <section
      ref={shell}
      data-game-player
      id={`play-${id}`}
      aria-label={`${title} player`}
      className={`arc-player ${expanded ? "arc-expanded" : ""}`}
    >
      <div className="arc-player-content">
        {!open && (
          <div className="arc-poster">
            <img className="poster-blur" src={cover} alt="" />
            <img className="poster-art" src={cover} alt={`${title} cover`} fetchPriority="high" />
            {Native || url ? (
              <button className="arc-launch" disabled={!launchReady} onClick={() => setOpen(true)}>
                <Play size={20} fill="currentColor" />
                Play {title}
              </button>
            ) : (
              <p className="arc-player-message">
                A playable game is currently unavailable.
              </p>
            )}
          </div>
        )}
        {open && (
          <PlayerBoundary key={version}>
            {Native ? (
              <Native embedded />
            ) : orbital ? (
              <Orbital />
            ) : dodge ? (
              <Dodge />
            ) : url ? (
              <ExternalGame url={url} title={title} id={id} />
            ) : null}
          </PlayerBoundary>
        )}
      </div>
      <div className="arc-player-bar">
        <span>{title}</span>
        <div>
          {url && !Native && !orbital && !dodge && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open game in new tab"
            >
              <ExternalLink size={18} />
            </a>
          )}
          {open && (
            <button
              aria-label="Reload game"
              title="Reload game"
              onClick={() => setVersion((v) => v + 1)}
            >
              <RotateCcw size={17} />
            </button>
          )}
          <button
            onClick={fullscreen}
            aria-label={full || expanded ? "Exit fullscreen" : "Fullscreen"}
            title="Fullscreen"
          >
            {full || expanded ? (
              <Minimize2 size={18} />
            ) : (
              <><Maximize2 size={18} /> Fullscreen</>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
