"use client";

import { useEffect, useRef } from "react";
import { drawHarbor } from "@/lib/little-harbor/world";
import type { Harbor } from "@/lib/little-harbor/model";
import type { RefObject } from "react";
import styles from "./harbor.module.css";

export function HarborScene({ harbor, clock, postcard = false }: {
  harbor: RefObject<Harbor>;
  clock: RefObject<number>;
  postcard?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface?.getContext("2d");
    if (!surface || !ctx) return;
    let frame = 0;
    let last = -1000;
    let dirty = true;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const resize = new ResizeObserver(([{ contentRect }]) => {
      const density = Math.min(window.devicePixelRatio || 1, 1.8);
      surface.width = Math.max(1, Math.round(contentRect.width * density));
      surface.height = Math.max(1, Math.round(contentRect.height * density));
      dirty = true;
    });
    resize.observe(surface);
    let painted: Harbor | undefined;
    function paint(now: number) {
      if (!surface || !ctx) return;
      const motion = !reduced.matches;
      if (dirty || (now - last >= 30 && motion) || (!motion && painted !== harbor.current)) {
        const snapshot = harbor.current;
        drawHarbor(ctx, surface.width, surface.height, snapshot, motion ? now / 1000 : 0,
          motion ? clock.current : Math.max(snapshot.tick, clock.current - (clock.current % 1)), postcard);
        painted = snapshot;
        dirty = false;
        last = now;
      }
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    return () => { resize.disconnect(); cancelAnimationFrame(frame); };
  }, [harbor, clock, postcard]);

  return <canvas className={styles.canvas} ref={canvas} role="img"
    aria-label="An isometric harbor with terracotta rooftops, a lighthouse, and wooden piers in turquoise water. Ship traffic and facility upgrades appear on the map." />;
}
