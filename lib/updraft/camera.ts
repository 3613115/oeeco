import type { Level, Point } from "./levels";
import { clamp } from "./wind";

export type View = { x: number; y: number; width: number; height: number; scale: number };

export function frame(width: number, height: number): View {
  const scale = clamp(Math.min(width / 1100, height / 650), 0.67, 1.65);
  return { x: 0, y: 0, width: width / scale, height: height / scale, scale };
}

export function follow(view: View, level: Level, p: Point, vx: number, elapsed: number, reset: boolean) {
  const lead = clamp(vx * 0.26, -view.width * 0.14, view.width * 0.14);
  const x = clamp(p.x - view.width * 0.43 + lead, 0, Math.max(0, level.width - view.width));
  const floor = level.bottom + 28 - view.height;
  const y = clamp(p.y - view.height * 0.56, Math.min(-240, floor), floor);
  const blend = reset ? 1 : 1 - Math.exp(-Math.min(elapsed, 0.07) * 7);
  view.x += (x - view.x) * blend;
  view.y += (y - view.y) * blend;
}
