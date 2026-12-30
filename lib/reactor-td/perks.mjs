// Independent draft stream. Combat timing and cosmetic details never advance it.
export const qualities = ["Common", "Rare", "Epic", "Legendary"];
// key, name, grade, cap, affinity, effect per rank, relevant weapons, icon
export const perks = [
  [
    "ricochet",
    "Skip Shot",
    1,
    1,
    "ROLLING SHELLS",
    "Shells gain 1 bounce and can rebound off the map edge.",
    [5, 9],
    11,
  ],
  [
    "fork",
    "Splinter Steel",
    2,
    1,
    "REPEATER",
    "The first pierce sends out 2 bolts at 36% power. Adds 1 pierce.",
    [1],
    13,
  ],
  [
    "pierce",
    "Bodkin Point",
    0,
    2,
    "BOLTS & SHELLS",
    "Bolts pierce 1 more target. Shells gain 1 hit.",
    [1, 5, 9],
    1,
  ],
  [
    "speed",
    "Flywheel",
    0,
    2,
    "ROLLING SHELLS",
    "Launch shells 12% faster for harder impacts.",
    [5, 9],
    12,
  ],
  [
    "mass",
    "Iron Core",
    1,
    1,
    "ROLLING SHELLS",
    "Shells grow 14% wider and hit 12% harder.",
    [5, 9],
    9,
  ],
  [
    "shards",
    "Blast Furnace",
    2,
    1,
    "MORTAR",
    "Each landing scatters 3 fragments for 24% damage each.",
    [2],
    2,
  ],
  [
    "arc",
    "Copper Vine",
    0,
    2,
    "LIGHTNING",
    "Lightning reaches 18% farther and gains 1 jump.",
    [4],
    4,
  ],
  [
    "ice",
    "Crystal Fault",
    1,
    2,
    "FROST",
    "Shatter radius grows by 28. Shards add 15% of the hit.",
    [3],
    3,
  ],
  [
    "spread",
    "Wildfire",
    2,
    1,
    "FIRE",
    "Burning enemies ignite up to 2 neighbors on death at 40% heat.",
    [6],
    6,
  ],
  [
    "burn",
    "Slow Fuse",
    0,
    2,
    "FIRE",
    "Burns last 1s longer and deal 12% more damage per second.",
    [6],
    14,
  ],
  [
    "charge",
    "Live Wire",
    1,
    1,
    "LIGHTNING",
    "Arcs charge targets for 1.5s. Other hits deal 16% more.",
    [4],
    12,
  ],
  [
    "prism",
    "Thunder Frost",
    3,
    1,
    "FROST & LIGHTNING",
    "Lightning on chilled enemies bursts for 45% damage within 82. Once per second per target.",
    [3, 4],
    8,
  ],
  [
    "haste",
    "Quick Gears",
    0,
    2,
    "ALL TOWERS",
    "Cut firing intervals by 8% of base.",
    [1, 2, 3, 4, 6, 7, 8, 9],
    12,
  ],
  [
    "range",
    "Long Sight",
    0,
    2,
    "AIMED TOWERS",
    "Extend targeting range by 18.",
    [1, 2, 3, 4, 6, 7, 8],
    1,
  ],
  [
    "crit",
    "Keen Eye",
    1,
    2,
    "ALL TOWERS",
    "Gain a 12% chance to fire a double-power volley.",
    [1, 2, 3, 4, 6, 7, 8, 9],
    4,
  ],
  [
    "mortar",
    "Deep Crater",
    0,
    2,
    "MORTAR",
    "Mortars gain 12 blast radius and 6% power.",
    [2],
    2,
  ],
  [
    "twin",
    "Twin Sights",
    2,
    1,
    "REPEATER",
    "Fire at a second nearby enemy for 60% damage.",
    [1],
    1,
  ],
  [
    "pulse",
    "Clockwork Sun",
    3,
    1,
    "ALL TOWERS",
    "Every 5th volley deals 75% more damage and releases a 35% shockwave within 135.",
    [1, 2, 3, 4, 6, 7, 8, 9],
    4,
  ],
  [
    "fence",
    "Thorn Wire",
    1,
    1,
    "BARRICADE",
    "Enemies within 52 of a fence take 12 damage and slow for 0.3s every 1.2s.",
    [0],
    0,
  ],
  [
    "spring",
    "Torsion Coil",
    0,
    2,
    "SPRING",
    "Springs reset 0.45s faster and fire shells with 15% more power.",
    [5],
    5,
  ],
  [
    "push",
    "Pile Driver",
    0,
    2,
    "HEAVY HITS",
    "Add 14 knockback. Collision damage gains 10% of the hit.",
    [2, 5, 9],
    9,
  ],
  [
    "mist",
    "Cold Front",
    2,
    1,
    "TIDE & VORTEX",
    "Every 3rd cast leaves a slowing mist for 2s within 110.",
    [7, 8],
    7,
  ],
  [
    "boost",
    "Second Wind",
    1,
    1,
    "OVERLOAD",
    "Overload lasts 2s longer and recharges 6s sooner.",
    [1, 2, 3, 4, 6, 7, 8, 9],
    10,
  ],
  [
    "echo",
    "Chain Bloom",
    3,
    1,
    "ELEMENTS",
    "Every 6th freeze, shatter or wet arc bursts for 58 damage within 105.",
    [3, 4, 7],
    3,
  ],
  [
    "guard",
    "Seed Ward",
    0,
    4,
    "SEED",
    "Deal 12% more damage to enemies in the last 400 of their trail.",
    [],
    7,
  ],
  [
    "slow",
    "Still Water",
    0,
    2,
    "CONTROL",
    "Deal 10% more damage to slowed or frozen enemies.",
    [3, 8],
    8,
  ],
  [
    "salvo",
    "Sunstone",
    0,
    2,
    "ALL TOWERS",
    "Increase base volley damage by 7%.",
    [1, 2, 3, 4, 6, 7, 8, 9],
    6,
  ],
].map(([id, name, quality, cap, tag, text, types, icon]) => ({
  id,
  name,
  quality,
  cap,
  tag,
  text,
  types,
  icon,
}));
export const byId = Object.fromEntries(perks.map((p) => [p.id, p]));
export function fits(p, t) {
  if (!p.types.length) return true;
  if (p.types.includes(t.type)) return true;
  return [
    [3, 3],
    [4, 6],
    [6, 4],
  ].some(
    ([type, mod]) =>
      p.types.includes(type) && p.types.length <= 2 && t.mods?.includes(mod),
  );
}
export function draft(g) {
  const random = () =>
    (g.draftSeed = (Math.imul(g.draftSeed, 1664525) + 1013904223) >>> 0) /
    4294967296;
  const pool = perks.filter(
    (p) =>
      (g.perks[p.id] || 0) < p.cap &&
      (!p.types.length || p.types.some((t) => g.allowed.includes(t))),
  );
  const live = (p) => !p.types.length || g.board.some((t) => fits(p, t));
  const pick = (options) => {
    const weight = (p) =>
      [10, 6, 3, 1.5][p.quality] *
      (g.lastDraft.includes(p.id) ? 0.32 : 1) *
      (live(p) ? 1.65 : 1);
    let r = random() * options.reduce((s, p) => s + weight(p), 0);
    return options.find((p) => (r -= weight(p)) <= 0) ?? options.at(-1);
  };
  const chosen = [];
  // Reserve a slot for a usable, unconditional upgrade (even without a tower).
  const ready = pool.filter(
    (p) =>
      live(p) &&
      !["prism", "echo", "ice", "slow", "spread", "twin", "fence"].includes(
        p.id,
      ),
  );
  chosen.push(pick(ready.length ? ready : pool.filter(live)));
  while (chosen.length < 3)
    chosen.push(
      pick(
        pool.filter(
          (p) =>
            !chosen.includes(p) &&
            !(
              chosen.length === 2 &&
              chosen.every((q) => g.lastDraft.includes(q.id)) &&
              g.lastDraft.includes(p.id)
            ),
        ),
      ),
    );
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  return chosen.map((p) => p.id);
}
