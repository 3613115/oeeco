import { dist, point, nearest } from "./route.mjs";
import { physics } from "./design.mjs";
const eighth = Math.PI / 4;
export function heading(t, routes) {
  if (t.type === 5 && t.auto) {
    const r = routes.find((r) => nearest(r, t).d <= 29) || routes[0];
    return point(r, nearest(r, t).s).angle + Math.PI;
  }
  return (t.dir || 0) * eighth;
}
export function roll(t, routes, fields = {}) {
  const angle = heading(t, routes);
  return {
    x: t.x,
    y: t.y,
    a: angle,
    v: 508,
    roll: 0,
    left: physics.life,
    energy: 6,
    power: 57,
    size: 1,
    bounces: 0,
    limit: physics.bounceCap,
    depth: 0,
    hit: new Set(),
    contacts: new Set([t]),
    elements: [],
    mods: [],
    regen: 0,
    ...fields,
  };
}
function fork(b, angle) {
  return {
    ...b,
    a: angle,
    contacts: new Set(b.contacts),
    hit: new Set(b.hit),
    size: b.size * 0.72,
    depth: b.depth + 1,
    power: b.power * physics.splitScale,
    energy: Math.ceil(b.energy * 0.75),
    left: b.left * 0.87,
  };
}
// Same integrator for prediction and live simulation. Collisions with units
// consume hit capacity but never bend a shot off the forecast line.
export function advance(b, devices, h, emit, event, tech) {
  const ds = b.v * h;
  b.roll += ds / (46 * b.size);
  b.left -= h;
  b.x += Math.cos(b.a) * ds;
  b.y += Math.sin(b.a) * ds;
  b.v -= 66 * h;
  for (let t of devices) {
    if (t.destroyed) continue;
    const d = dist(t, b),
      r = t.prop ? 49 : 32;
    if (d > r + 5) b.contacts.delete(t);
    if (d > r || b.contacts.has(t)) continue;
    b.contacts.add(t);
    if (t.type === 10) {
      b.a = t.dir * eighth;
      b.x = t.x;
      b.y = t.y;
    } else if (t.type === 11 || t.kind === "rock") {
      if (++b.bounces > b.limit) return false;
      b.a = t.prop
        ? 2 * Math.atan2(b.y - t.y, b.x - t.x) + Math.PI - b.a
        : 2 * t.dir * eighth - b.a;
      if (!t.prop) {
        b.x = t.x;
        b.y = t.y;
      }
      b.v *= physics.bounceScale;
      b.power = Math.min(650, b.power * (tech.includes(5) ? 1.3 : 0.95));
    } else if (t.type === 12) {
      b.v = Math.min(physics.topSpeed, b.v * physics.boostScale);
      b.power = Math.min(b.power * 1.16, 500);
      b.energy = Math.min(18, b.energy + 3);
    } else if (t.type === 13 && b.depth < physics.splitDepth) {
      const delta = (((t.dir % 3) + 1) * Math.PI) / 8;
      emit(fork(b, b.a + delta));
      Object.assign(b, fork(b, b.a - delta));
    } else if (t.type === 14) b.elements = [["fire", "ice", "arc"][t.dir % 3]];
    else continue;
    event(t, b);
  }
  const outside = b.x < 150 || b.x > 1535 || b.y < 90 || b.y > 771;
  if (outside && b.bounces < b.limit && (b.mods.includes(2) || b.ricochet)) {
    b.a = b.x < 150 || b.x > 1535 ? Math.PI - b.a : -b.a;
    b.bounces++;
    b.x = Math.max(150, Math.min(1535, b.x));
    b.y = Math.max(90, Math.min(771, b.y));
    b.v *= 0.88;
    if (tech.includes(5)) b.power = Math.min(650, b.power * 1.3);
  } else if (outside || b.left < 0.04 || b.v < 105 || b.energy <= 0) {
    if (!b.returned && b.mods.includes(9)) {
      b.returned = true;
      b.a += Math.PI;
      b.left = 1.8;
      b.energy = 4;
      b.v = 495;
      b.power *= 0.65;
      b.hit.clear();
    } else return false;
  }
  return true;
}
export function predict(t, board, routes, tech = [], perks = {}) {
  const devices = board.filter(
    (d) => (d.type >= 10 && d.type <= 14) || d.kind === "rock",
  );
  const lines = [],
    pending = volleys(t, routes, tech, 57, perks);
  while (pending.length) {
    const b = pending.shift(),
      line = [];
    lines.push(line);
    for (let j = 0; j < 360; j++) {
      if (!(j % 3)) line.push({ x: b.x, y: b.y, element: b.elements[0] });
      if (
        !advance(
          b,
          devices,
          1 / 60,
          (c) => pending.push(c),
          () => line.push({ x: b.x, y: b.y }),
          tech,
        )
      )
        break;
    }
  }
  return lines;
}
export function volleys(t, routes, tech, power = 57, perks = {}) {
  const mods = t.mods || [],
    big = mods.includes(8),
    ram = t.branch === 0,
    split = mods.includes(1) || t.branch === 1;
  const b = roll(t, routes, {
    source: t,
    ricochet: !!perks.ricochet,
    power: power * (ram ? 1.14 : 1) * (perks.mass ? 1.12 : 1),
    size:
      (t.type === 5 ? 1 : 0.69) *
      (big ? 1.3 : 1) *
      (ram ? 1.22 : 1) *
      (perks.mass ? 1.14 : 1),
    energy:
      (t.type === 5 ? 10 : 5) +
      (mods.includes(0) ? 3 : 0) +
      (ram ? 3 : 0) +
      (perks.pierce || 0),
    limit:
      physics.bounceCap + (mods.includes(2) ? 2 : 0) + (perks.ricochet || 0),
    mods,
    elements: [
      ...(mods.includes(3) ? ["ice"] : []),
      ...(mods.includes(4) ? ["fire"] : []),
      ...(mods.includes(6) ? ["arc"] : []),
    ],
    v: Math.min(
      physics.topSpeed,
      (t.type === 5 ? 627 : 508) * (1 + 0.12 * (perks.speed || 0)),
    ),
    ultimate: t.level === 5 && ram,
  });
  if (!split) return [b];
  return [
    fork(b, b.a - 0.21),
    fork(b, b.a + 0.21),
    ...(t.level === 5 || (mods.includes(1) && t.branch === 1) ? [b] : []),
    ...(t.level === 5 && t.branch === 1 && mods.includes(1)
      ? [fork(b, b.a + 0.39)]
      : []),
  ];
}
