import { MIN_PULL, PULL, type Point } from "./physics";
type Rect = { left: number; top: number; width: number; height: number };

export function coursePoint(
  rect: Rect,
  clientX: number,
  clientY: number,
): Point {
  const factor = 440 / Math.min(rect.width, rect.height);
  return [
    (clientX - rect.left - rect.width / 2) * factor + 220,
    (clientY - rect.top - rect.height / 2) * factor + 220,
  ];
}

// Pointer capture allows a pull beyond the canvas. If the physical screen
// ends first, use its last reachable point for full power in that direction.
export function pullRoom(
  rect: Rect,
  viewport: Point,
  ball: Point,
  dx: number,
  dy: number,
) {
  const scale = Math.min(rect.width, rect.height) / 440;
  const x = rect.left + rect.width / 2 + (ball[0] - 220) * scale;
  const y = rect.top + rect.height / 2 + (ball[1] - 220) * scale;
  const d = Math.hypot(dx, dy);
  const available = (pos: number, limit: number, delta: number) =>
    delta === 0
      ? Infinity
      : (((delta > 0 ? limit - pos : pos) - 9) * d) / Math.abs(delta) / scale;
  return Math.max(
    12,
    Math.min(
      PULL,
      available(x, viewport[0], dx),
      available(y, viewport[1], dy),
    ),
  );
}
export function pointerPull(
  rect: Rect,
  viewport: Point,
  ball: Point,
  start: Point,
  pointer: Point,
): Point {
  const dx = pointer[0] - ball[0],
    dy = pointer[1] - ball[1];
  const k = Math.min(rect.width, rect.height) / 440;
  if (
    k * Math.hypot(pointer[0] - start[0], pointer[1] - start[1]) < 3 ||
    Math.hypot(dx, dy) < MIN_PULL
  )
    return [0, 0];
  const scale = PULL / pullRoom(rect, viewport, ball, dx, dy);
  return [dx * scale, dy * scale];
}
