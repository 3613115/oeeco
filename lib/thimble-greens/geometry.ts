// Positions are in course units. A lane is the union of round-ended segments.
// The visible rails, terrain, aiming simulation and live game use the same shapes.
export type Point = [number, number];
export type Lane = { r: number; path: Point[] };
export type Post = {
  kind: "cap" | "gear" | "mill" | "stone";
  x: number;
  y: number;
  r: number;
  rate?: number;
  impulse?: number;
  bias?: Point;
  style?: "planter" | "root" | "pendulum" | "wall";
};
export type Patch = {
  kind: "sand" | "dust" | "wind" | "slope" | "water";
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
  cycle?: number;
};
export type Bridge = {
  x: number;
  y: number;
  travel: number;
  r: number;
  rate: number;
};
export type Gate = {
  x: number;
  y: number;
  span: number;
  rate: number;
  phase?: number;
};
export type Deck = {
  kind: "lift" | "orbit";
  x: number;
  y: number;
  r: number;
  travel: number;
  rate: number;
  phase: number;
};
export type Shutter = {
  x: number;
  y: number;
  half: number;
  rate: number;
  phase: number;
};
export type Eclipse = { rune: Point; a: Point; b: Point };
export type Course = {
  expert?: boolean;
  decks?: Deck[];
  shutter?: Shutter;
  banks?: {
    x: number;
    half: number;
    top: number;
    bottom: number;
    required: number;
  };
  name: string;
  par: number;
  hint: string;
  tee: Point;
  cup: Point;
  lanes: Lane[];
  patches: Patch[];
  posts: Post[];
  gates: Gate[];
  bridges: Bridge[];
  portals?: [Point, Point];
  eclipse?: Eclipse;
};
export const R = 8;
export const distance = (x: number, y: number, p: Point) =>
  Math.hypot(x - p[0], y - p[1]);
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export const atBridge = (b: Bridge, t: number) =>
  b.x + b.travel * Math.sin(t * b.rate);
export const atGate = (g: Gate, t: number) =>
  g.x + g.span * Math.sin(t * g.rate + (g.phase ?? 0));
export function bladeAngle(p: Post, t: number) {
  const a = (p.rate || 1) * t;
  return p.style === "pendulum" ? Math.PI / 2 + 1.05 * Math.sin(a) : a;
}
export function deckCenter(d: Deck, t: number): Point {
  const a = t * d.rate + d.phase;
  return [
    d.x + (d.kind === "orbit" ? d.travel * Math.sin(a) : 0),
    d.y + d.travel * Math.cos(a),
  ];
}
export function onDeck(h: Course, x: number, y: number, t: number) {
  return (
    h.decks?.findIndex(
      (d) => distance(x, y, deckCenter(d, t)) <= d.r - R - 3,
    ) ?? -1
  );
}
export const windFactor = (p: Patch, t: number) =>
  p.cycle ? Math.cos(t * p.cycle) : 1;
export function shutterState(g: Shutter, t: number) {
  const phase =
    (((t * g.rate + g.phase) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return {
    open: phase < Math.PI,
    warn: phase > Math.PI - 0.8 && phase < Math.PI,
    phase,
  };
}

export const limit = (h: Course) => h.par + 4;
function closest(x: number, y: number, a: Point, b: Point): Point {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const t = clamp(
    ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1),
    0,
    1,
  );
  return [a[0] + t * dx, a[1] + t * dy];
}

// This field describes the painted turf, not a collision solver. Trace its zero
// contour once per course. Internal seams between lanes never become walls.
function turf(h: Course, x: number, y: number) {
  let depth = -Infinity;
  for (const l of h.lanes)
    for (let i = 1; i < l.path.length; i++) {
      const [cx, cy] = closest(x, y, l.path[i - 1], l.path[i]);
      depth = Math.max(depth, l.r - Math.sqrt((cx - x) ** 2 + (cy - y) ** 2));
    }
  return depth;
}
const contours = new WeakMap<
  Course,
  { vertices: Float32Array; indices: Uint32Array }
>();
export function rails(h: Course) {
  const cached = contours.get(h);
  if (cached) return cached;
  const pitch = 2;
  const coords = h.lanes.flatMap((l) =>
    l.path.flatMap(([x, y]) => [x - l.r, x + l.r, y - l.r, y + l.r]),
  );
  const min = Math.floor(Math.min(...coords)) - pitch - 0.25;
  const size = Math.ceil((Math.max(...coords) - min) / pitch) + 2;
  const depth = new Float64Array(size * size);
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++)
      depth[row * size + col] = turf(h, min + col * pitch, min + row * pitch);
  const verts: number[] = [],
    edges: number[] = [],
    ids = new Map<number, number>();
  // Adjacent cells share the same edge crossing (and the same vertex index).
  function crossing(a: number, b: number) {
    if (a > b) [a, b] = [b, a];
    const key = 2 * a + Number(b - a > 1);
    const id = ids.get(key);
    if (id !== undefined) return id;
    const t = depth[a] / (depth[a] - depth[b]);
    const i = verts.length / 2;
    verts.push(
      min + ((a % size) + (b - a === 1 ? t : 0)) * pitch,
      min + (Math.floor(a / size) + (b - a > 1 ? t : 0)) * pitch,
    );
    ids.set(key, i);
    return i;
  }
  for (let row = 0; row < size - 1; row++)
    for (let col = 0; col < size - 1; col++) {
      const i = row * size + col;
      const corners = [i, i + 1, i + 1 + size, i + size];
      for (let j = 0; j < 4; j++) {
        const a = corners[j],
          b = corners[(j + 1) % 4];
        if (depth[a] > 0 !== depth[b] > 0) edges.push(crossing(a, b));
      }
    }
  const mesh = {
    vertices: Float32Array.from(verts),
    indices: Uint32Array.from(edges),
  };
  contours.set(h, mesh);
  return mesh;
}
// Conservative clearance inside each lane, refined at re-entrant corners.
// Used by saves, lie validation and tests only. Rapier resolves all contacts.
export function boundary(h: Course, x: number, y: number) {
  const d = turf(h, x, y);
  if (d >= R || d <= 0) return { depth: d };
  const { vertices: v, indices: e } = rails(h);
  let depth = Infinity;
  for (let j = 0; j < e.length; j += 2) {
    const i = e[j] * 2,
      k = e[j + 1] * 2;
    if (Math.abs(v[i] - x) > R + 4 || Math.abs(v[i + 1] - y) > R + 4) continue;
    const q = closest(x, y, [v[i], v[i + 1]], [v[k], v[k + 1]]);
    depth = Math.min(depth, distance(x, y, q));
  }
  return { depth: Math.min(R, depth) };
}
export function surface(h: Course, x: number, y: number, time: number) {
  for (const p of h.patches) {
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
      if (
        p.kind === "sand" &&
        ((x - p.x) / p.w - 0.5) ** 2 + ((y - p.y) / p.h - 0.5) ** 2 > 0.25
      )
        continue;
      if (
        p.kind === "water" &&
        h.bridges.some(
          (b) =>
            Math.abs(x - atBridge(b, time)) <= b.r - 2 &&
            Math.abs(y - b.y) <= p.h / 2 + 4,
        )
      )
        return { kind: "bridge" as const, ax: 0, ay: 0 };
      if (p.kind === "water" && onDeck(h, x, y, time) >= 0)
        return { kind: "deck" as const, ax: 0, ay: 0 };
      if (p.cycle) {
        const k = windFactor(p, time);
        return { ...p, ax: p.ax * k, ay: p.ay * k };
      }
      return p;
    }
  }
  return {
    kind: turf(h, x, y) < 17 ? ("rough" as const) : ("grass" as const),
    ax: 0,
    ay: 0,
  };
}
// Never park on a timed mechanism. Roll back to the most recent stable lie.
export function stable(h: Course, x: number, y: number, open: boolean) {
  if (!Number.isFinite(x + y) || boundary(h, x, y).depth < R - 0.001)
    return false;
  const ground = surface(h, x, y, 0).kind;
  if (ground === "water" || ground === "bridge" || ground === "deck")
    return false;
  if (
    h.shutter &&
    Math.abs(y - h.shutter.y) < 15 &&
    Math.abs(x - h.shutter.x) < h.shutter.half + 14
  )
    return false;
  if (
    h.posts.some((p) => {
      if (p.style === "pendulum") {
        const angle = clamp(
          Math.atan2(y - p.y, Math.abs(x - p.x)),
          Math.PI / 2 - 1.05,
          Math.PI / 2,
        );
        const end: Point = [
          p.x + Math.sign(x - p.x) * p.r * Math.cos(angle),
          p.y + p.r * Math.sin(angle),
        ];
        return distance(x, y, closest(x, y, [p.x, p.y], end)) < R + 14;
      }
      return (
        Math.hypot(x - p.x, y - p.y) <
        p.r + R + (p.kind === "mill" ? 7 : p.kind === "gear" ? 3 : 0) - 0.001
      );
    })
  )
    return false;
  if (
    h.gates.some(
      (g) =>
        Math.abs(y - g.y) < R + 7 && Math.abs(x - g.x) < g.span * 1.62 + R + 6,
    )
  )
    return false;
  if (
    h.eclipse &&
    !open &&
    distance(x, y, closest(x, y, h.eclipse.a, h.eclipse.b)) < R + 6 - 0.001
  )
    return false;
  return true;
}

export function passage(h: Course, time: number, unlocked: boolean) {
  if (!h.shutter) return true;
  if (h.banks && !unlocked) return false;
  return shutterState(h.shutter, time).open;
}
