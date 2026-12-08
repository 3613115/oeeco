import type { Point, WindZone } from "./levels";

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function windAt(zones: WindZone[], x: number, y: number, seconds: number): Point {
  let horizontal = 0;
  let vertical = 0;

  for (const zone of zones) {
    const inset = Math.min(x - zone.x, zone.x + zone.width - x, y - zone.y, zone.y + zone.height - y);
    if (inset <= 0) continue;
    const edge = clamp(inset / zone.feather, 0, 1);
    const pulse = zone.kind === "gust" ? 0.9 + 0.1 * Math.sin(seconds * Math.PI) : 1;
    const weight = edge * edge * (3 - 2 * edge) * pulse;
    horizontal += zone.force.x * weight;
    vertical += zone.force.y * weight;
  }

  return { x: horizontal, y: vertical };
}
