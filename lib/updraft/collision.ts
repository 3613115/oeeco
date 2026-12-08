import type { Island, Point } from "./levels";
import { clamp } from "./wind";

export const playerRadius = 13;

export function withinWorld(x: number, width: number) {
  return clamp(x, playerRadius, width - playerRadius);
}

export function supports(island: Island, x: number) {
  return x + playerRadius > island.x && x - playerRadius < island.x + island.width;
}

export function crossingPlatform(islands: Island[], from: Point, to: Point) {
  if (to.y <= from.y) return undefined;
  let first: Island | undefined;

  // Floating islands are one-way platforms. Test the horizontal footprint at the time of impact.
  for (const island of islands) {
    if (island.y < from.y || island.y > to.y || (first && island.y >= first.y)) continue;
    const atImpact = from.x + (to.x - from.x) * (island.y - from.y) / (to.y - from.y);
    if (supports(island, atImpact)) first = island;
  }

  return first;
}

export function inRange(point: Point, x: number, y: number, radius: number) {
  return (point.x - x) ** 2 + (point.y - y) ** 2 <= radius ** 2;
}
