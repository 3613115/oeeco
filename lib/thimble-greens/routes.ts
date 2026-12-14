// Test-only landing targets. A route consists entirely of normal drags.
import { courses } from "./courses";
import {
  distance,
  PULL,
  MAX,
  hit,
  predict,
  step,
  type Point,
  type Round,
} from "./physics";
export const routes: Point[][] = [
  [],
  [[101, 98]],
  [[169, 141]],
  [
    [314, 281],
    [303, 171],
  ],
  [[214, 145]],
  [
    [78, 83],
    [294, 328],
  ],
  [],
  [
    [108, 117],
    [218, 112],
  ],
  [[328, 126]],
  [
    [139, 235],
    [261, 212],
  ],
  [[305, 265]],
  [
    [86, 111],
    [334, 111],
  ],
  [
    [307, 310],
    [330, 106],
  ],
  [
    [204, 228],
    [158, 107],
  ],
  [
    [117, 274],
    [125, 93],
  ],
  [[221, 227]],
  [
    [191, 228],
    [95, 106],
    [332, 106],
  ],
  [
    [70, 239],
    [301, 307],
    [316, 193],
  ],
];
// Start at the flat-green estimate and search progressively wider lines.
// Tests pass the chosen pull straight to real pointer input.
export function aim(i: number, s: Round, target: Point) {
  const h = courses[i],
    a = Math.atan2(target[1] - s.y, target[0] - s.x);
  const nominal =
    Math.round((Math.sqrt(365 * distance(s.x, s.y, target)) / MAX) * PULL) +
    (target === h.cup ? 4 : 1);
  let best = Infinity,
    drag: Point = [0, 0];
  // Fern Spiral's two banks are a useful regression for the narrow elbows.
  if (i === 5 && s.y < 130 && s.x < 160) {
    for (const delta of [0, 0.25, -0.25, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
      for (const d of [82, 80, 84, 78, 86, 88, 90, 92]) {
        const t = (Math.PI / 180) * (3 + delta + (81.6 - s.y) / 5);
        const candidate: Point = [-Math.cos(t) * d, -Math.sin(t) * d];
        const r = predict(h, s, ...candidate).end;
        const cost = distance(r.x, r.y, target);
        if (cost < best) {
          drag = candidate;
          best = cost;
        }
        if (cost < 11) return drag;
      }
    }
    if (best < 70) return drag;
  }
  if (i === 5 && s.y > 280 && s.x > 200) {
    for (let a = 141; a < 214; a += 2)
      for (let d = 92; d >= 42; d -= 2) {
        const candidate: Point = [
          -Math.cos((a * Math.PI) / 180) * d,
          -Math.sin((a * Math.PI) / 180) * d,
        ];
        if (predict(h, s, ...candidate).end.mode === "sunk") return candidate;
      }
  }
  const offsets = [
    0, 1, -1, 2, -2, 3, -3, 5, -5, 8, -8, 11, -11, 15, -15, 20, -20, 25, -25,
    30, -30, 38, -38, 45, -45, 55, -55, 70, -70, 90, -90, 125, -125, 175,
  ];
  const pulls = Array.from({ length: 43 }, (_, i) => 8 + i * 2).sort(
    (a, b) => Math.abs(a - nominal) - Math.abs(b - nominal),
  );
  for (const angle of offsets) {
    const theta = a + (angle * Math.PI) / 180;
    for (const d of pulls) {
      const x = -Math.cos(theta) * d,
        y = -Math.sin(theta) * d;
      const end = predict(h, s, x, y).end;
      if (end.mode === "sunk") return [x, y] as Point;
      if (end.penalties > s.penalties) continue;
      const cost =
        distance(end.x, end.y, target) +
        end.elapsed * 0.24 +
        (i >= 16 && !end.open ? 120 : 0);
      if (cost < best) {
        best = cost;
        drag = [x, y];
      }
      if (target !== h.cup && best < 6) return drag;
    }
    if (Math.abs(angle) >= 8 && target !== h.cup && best < 12) break;
    if (Math.abs(angle) > 25 && best < 25) break;
  }
  return drag;
}
export function play(
  i: number,
  s: Round,
  log: (fx: string) => void = () => {},
) {
  const h = courses[i],
    shots: Point[] = [];
  for (const target of [...routes[i], h.cup, h.cup, h.cup]) {
    const drag = aim(i, s, target);
    if (!hit(s, ...drag)) break;
    shots.push(drag);
    while (s.mode === "rolling") {
      const e = s.event;
      step(h, s);
      if (e !== s.event && s.effect) log(s.effect);
    }
    if (s.mode !== "ready") break;
  }
  return shots;
}
