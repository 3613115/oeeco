import { pad, levels } from "./design.mjs";
export const xs = [
  184, 225, 260, 295, 332, 369, 406, 443, 480, 517, 554, 591, 628, 665, 702,
  739, 776, 813, 850, 887, 924, 961, 998, 1035, 1072, 1109, 1146, 1183, 1220,
  1257, 1294, 1331, 1370, 1410, 1445, 1480, 1510,
];
export const ys = [
  113, 149, 185, 222, 257, 292, 326, 360, 396, 432, 470, 508, 546, 582, 620,
  653, 682, 716, 752,
];
export const start = { x: 184, y: 185 },
  end = { x: 1510, y: 716 };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, l, h) => Math.min(h, Math.max(l, v));
export const snap = (x, y) => ({
  x: xs.reduce((a, b) => (Math.abs(x - a) <= Math.abs(x - b) ? a : b)),
  y: ys.reduce((a, b) => (Math.abs(y - a) <= Math.abs(y - b) ? a : b)),
});
function footprint(a) {
  if (a.type !== 0) return [0, 0];
  return [Math.abs(a.dx / 2), Math.abs(a.dy / 2)];
}
export function gap(a, b) {
  if (a.type === 0 && b.type === undefined) return gap(b, a);
  if (a.type === undefined && b.type === 0) {
    const t = clamp(
      ((a.x - b.x) * b.dx + (a.y - b.y) * b.dy) / (b.dx ** 2 + b.dy ** 2),
      -0.5,
      0.5,
    );
    return Math.hypot(a.x - b.x - t * b.dx, a.y - b.y - t * b.dy);
  }
  let [x, y] = footprint(a),
    [u, v] = footprint(b);
  return Math.hypot(
    Math.max(0, Math.abs(a.x - b.x) - x - u),
    Math.max(0, Math.abs(a.y - b.y) - y - v),
  );
}
export function radius(a) {
  return a.type === 0 ? 10 : pad(a.type) ? 24 : a.prop ? 35 : 42;
}
const W = xs.length,
  N = W * ys.length;
const nodes = Array.from({ length: N }, (_, i) => ({
  x: xs[i % W],
  y: ys[Math.floor(i / W)],
}));
// Each entrance gets its own bias toward the original compacted soil.
// The surrounding verge keeps short detours cheap. Even deep grass is traversable.
const terrain = new WeakMap();
function network(lane) {
  if (terrain.has(lane)) return terrain.get(lane);
  function cost(b) {
    let d = Infinity;
    for (let i = 1; i < lane.length; i++) {
      const [x, y] = lane[i - 1],
        [u, v] = lane[i];
      d = Math.min(
        d,
        Math.hypot(
          b.x - clamp(b.x, Math.min(x, u), Math.max(x, u)),
          b.y - clamp(b.y, Math.min(y, v), Math.max(y, v)),
        ),
      );
    }
    return d === 0 ? 1 : d < 46 ? 2 : 56;
  }
  const edges = nodes.map((p, i) =>
    [i - 1, i + 1, i - W, i + W]
      .filter((j) => nodes[j] && dist(p, nodes[j]) < 50)
      .map((j) => {
        const q = nodes[j],
          b = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        return { j, c: dist(p, q) * cost(b), b };
      }),
  );
  terrain.set(lane, edges);
  return edges;
}
function clear(p, buildings) {
  return buildings.every(
    (t) => gap(p, t) >= (t.type === 0 ? 29 : t.prop ? 49 : 63),
  );
}
export function findPath(board, lane = levels[1].lanes[0]) {
  const origin = xs.indexOf(lane[0][0]) + ys.indexOf(lane[0][1]) * W,
    goal = W * 18 - 1,
    edges = network(lane);
  const buildings = board.filter((b) => !pad(b.type) && !b.destroyed);
  const allowed = nodes.map((n) => clear(n, buildings));
  if (!allowed[origin] || !allowed[goal]) return null;
  const cost = nodes.map(() => Infinity),
    parent = nodes.map(() => -1),
    queue = [origin];
  cost[origin] = 0;
  while (queue.length) {
    let k = 0;
    for (let i = 1; i < queue.length; i++)
      if (cost[queue[i]] < cost[queue[k]]) k = i;
    let n = queue.splice(k, 1)[0];
    if (n === goal) break;
    for (let { j, c, b } of edges[n]) {
      if (!allowed[j]) continue;
      const straight = parent[n] === -1 || n - parent[n] === j - n;
      let next = cost[n] + c + (straight ? 0 : 31);
      if (next >= cost[j] || !clear(b, buildings)) continue;
      if (cost[j] === Infinity) queue.push(j);
      cost[j] = next;
      parent[j] = n;
    }
  }
  if (!isFinite(cost[goal])) return null;
  const line = [];
  for (let i = goal, prev = -1; i !== -1; prev = i, i = parent[i])
    if (prev === -1 || i === origin || prev - i !== i - parent[i])
      line.unshift(nodes[i]);
  const points = [line[0]];
  for (let i = 1; i < line.length - 1; i++) {
    const a = line[i - 1],
      b = line[i],
      c = line[i + 1],
      r = Math.min(62, dist(a, b) * 0.49, dist(b, c) * 0.49);
    for (let radius = r; radius > 0; radius = Math.max(0, radius - 5)) {
      const turn = [];
      for (let j = 0; j <= 14; j++) {
        let t = j / 14,
          f = ((1 - t) ** 2 * radius) / dist(a, b),
          g = (t * t * radius) / dist(c, b);
        turn.push({
          x: b.x + (a.x - b.x) * f + (c.x - b.x) * g,
          y: b.y + (a.y - b.y) * f + (c.y - b.y) * g,
        });
      }
      if (turn.every((p) => clear(p, buildings)) || radius <= 5) {
        points.push(...turn);
        break;
      }
    }
  }
  points.push(line.at(-1));
  let length = 0;
  const path = points.map((p, i) => ({
    ...p,
    s: i ? (length += dist(p, points[i - 1])) : 0,
  }));
  return { path, length, line };
}
export function point(route, s) {
  const { path, length } = route;
  s = clamp(s, 0, length);
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    let mid = (hi + lo) >> 1;
    if (path[mid].s < s) lo = mid;
    else hi = mid;
  }
  const a = path[lo],
    b = path[hi],
    t = (s - a.s) / (b.s - a.s);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}
// Arc length of each resolved trail inside the actual acquisition circle.
export function coverage(route, center, radius) {
  let length = 0;
  for (let j = 1; j < route.path.length; j++) {
    const a = route.path[j - 1],
      b = route.path[j],
      size = b.s - a.s;
    if (!size) continue;
    const dx = (b.x - a.x) / size,
      dy = (b.y - a.y) / size;
    const x = center.x - a.x,
      y = center.y - a.y;
    const half = Math.sqrt(Math.max(0, radius ** 2 - (x * dy - y * dx) ** 2));
    const along = dx * x + dy * y;
    length += Math.max(
      0,
      Math.min(size, along + half) - Math.max(0, along - half),
    );
  }
  return length / route.length;
}
export function nearest(route, p) {
  let best = Infinity,
    s = 0;
  for (let i = 1; i < route.path.length; i++) {
    const a = route.path[i - 1],
      b = route.path[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    const t = clamp(
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy),
      0,
      1,
    );
    const d = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    if (d < best) {
      s = a.s + (b.s - a.s) * t;
      best = d;
    }
  }
  return { s, d: best };
}
