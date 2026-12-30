export const weapons = [
  // name, cost, range, cooldown, power, play hint, evolution A, evolution B
  [
    "Barricade",
    5,
    0,
    0,
    0,
    "Drag to divert the trail. Dirt 1 · verge 2 · grass 56.",
  ],
  [
    "Repeater",
    70,
    202,
    0.43,
    18,
    "Rapid bolts · weak against armor",
    "Barrage|Faster shots, then paired bolts",
    "Lance|Skewer a line, then fan out",
  ],
  [
    "Mortar",
    130,
    266,
    1.95,
    68,
    "Heavy splash · shatters ice",
    "Siege|Wide blast, then shockwave",
    "Cluster|Satellite blasts, then carpet bomb",
  ],
  [
    "Frost",
    110,
    179,
    1.8,
    14,
    "Slows groups · freeze wet targets",
    "Glacier|Lock one target, then shatter",
    "Blizzard|Wide slow, then lingering snow",
  ],
  [
    "Tesla",
    150,
    208,
    1.24,
    36,
    "Jumps farther through wet bugs",
    "Storm|Extra hops, then forked arcs",
    "Surge|Focused bolt, then stun",
  ],
  [
    "Spring",
    35,
    0,
    0,
    0,
    "Place on a trail to strip armor. Auto fires upstream.",
  ],
  [
    "Ember",
    105,
    186,
    0.8,
    27,
    "Burns bugs and dry wood",
    "Torch|Hotter burn, then armor melt",
    "Wildfire|Leaves flame pools, then spreads",
  ],
  [
    "Tide",
    85,
    202,
    1,
    23,
    "Soaks bugs for frost and lightning",
    "Torrent|Push back, then water hammer",
    "Rain|Soak groups, then leave pools",
  ],
  [
    "Vortex",
    120,
    210,
    2.2,
    26,
    "Gather a pack for heavy hits",
    "Gravity|Pull farther, then crush",
    "Stasis|Trap groups, then freeze",
  ],
  [
    "Roller",
    120,
    0,
    2.75,
    46,
    "Shoots along the gold line. Rotate to aim.",
    "Ram|More mass, then shockwaves",
    "Twins|Fork shot, then three lanes",
  ],
  ["Turn", 15, 0, 0, 0, "Redirect a rolling shell along the arrow."],
  ["Mirror", 20, 0, 0, 0, "Reflect a shell across the brass rail."],
  ["Boost", 20, 0, 0, 0, "More speed, impact and penetration."],
  ["Fork", 30, 0, 0, 0, "Split into two elemental shards."],
  ["Infuser", 25, 0, 0, 0, "Imbue shells with fire, frost or lightning."],
];
export const names = weapons.map((w) => w[0]),
  prices = weapons.map((w) => w[1]);
export const towerType = (t) => !!weapons[t]?.[6],
  pad = (t) => t === 5 || (t >= 10 && t <= 14);
export const priorities = [
  "Smart",
  "First",
  "Last",
  "Strong",
  "Fast",
  "Armored",
];
export const modules = [
  ["Pierce", "Hits three more targets", [1, 9]],
  ["Split", "Two side shots or submunitions", [1, 2, 9]],
  ["Rebound", "Ricochet or two extra wall bounces", [1, 2, 9]],
  ["Frost", "Chill for 1.6s · freeze wet bugs", [1, 2, 4, 7, 8, 9]],
  ["Burn", "Ignite for 3s", [1, 2, 4, 6, 9]],
  ["Blast", "Splash damage on impact", [1, 2, 3, 6, 8, 9]],
  ["Chain", "Two extra conductors", [1, 4, 7, 9]],
  ["Overclock", "25% faster firing", [1, 2, 3, 4, 6, 7, 8, 9]],
  ["Giant", "+32% power · wider area or shells", [1, 2, 3, 4, 6, 7, 8, 9]],
  ["Return", "A second pass at reduced force", [1, 9]],
];
export const research = [
  ["Salvage", "Shell kills restore one hit, up to three.", 9, 0],
  ["Ice bloom", "Frozen kills burst into shrapnel.", 3, 3],
  ["Relay", "Tesla jumps via metal pads within 175.", 4, 6],
  ["Firebreak", "Burn fields grow by 45%.", 6, 4],
  ["Bombard", "Mortars fire two extra clusters.", 2, 5],
  ["Bank shot", "Bounces add 30% impact.", 11, 2],
  ["Capacitor", "Overload lasts 9s instead of 5s.", 4, 7],
  ["Tinker", "All floor devices cost 40% less.", 10, 1],
  ["Forager", "Clear objects for 30 extra gold.", 5, 8],
  ["Quake", "Heavy hits knock back 28 units.", 9, 9],
  ["Estuary", "Wet arcs and ponds reach 45% farther.", 7, 6],
  ["Echo", "Repeaters and rollers double every fourth shot.", 1, 7],
];
export const nature = {
  stump: ["Tree stump", 104, "Clear for 35 gold and space."],
  rock: ["Granite", 208, "Reflects rollers. Break to open a site."],
  cap: ["Spore cap", 63, "Burst to slow bugs for 9s."],
  log: ["Dry wood", 94, "Ignite to leave a wall of fire."],
  pond: ["Spring pool", 150, "Soaks bugs. Shock or freeze to charge the pool."],
  hive: ["Bee hive", 89, "Release a swarm for 14s."],
  bud: ["Moon bud", 126, "Reveal a weapon module."],
  scrap: ["Lost engine", 165, "Repair for 55 gold or salvage a module."],
  thorn: ["Briar", 125, "Cut to open a shortcut. Burns on contact."],
};
export const reactions = {
  wetSeconds: 3,
  wetArcScale: 1.32,
  dryReach: 103,
  wetReach: 185,
  maxArcs: 9,
  arcFalloff: 0.81,
  chillSeconds: 1.65,
  freezeSeconds: 1.38,
  shatterScale: 1.72,
  burnSeconds: 3,
  burnDps: 0.16,
  burnStacks: 3,
  ignitionReach: 121,
  fieldStep: 0.36,
  fieldCap: 32,
  hitStunCooldown: 0.75,
};
export const physics = {
  springCooldown: 3,
  shellLimit: 48,
  splitDepth: 2,
  life: 3.3,
  bounceCap: 4,
  bounceScale: 0.89,
  splitScale: 0.66,
  boostScale: 1.47,
  topSpeed: 840,
};
// Regiment recipes control the composition, density and pacing of each wave.
// A map can override individual waves with an ordered cue list of {at,kind,lane}.
const meadow = {
  count: (w) => 9 + 4 * w,
  kind: (w, i) =>
    w >= 2 && (i + 3) % Math.max(4, 10 - w) === 0 ? "beetle" : "ant",
  gap: (w, k) => (k === "beetle" ? 1.2 : 0.78 - w * 0.031),
  health: (w, heavy) => (heavy ? 115 + w * 51 : 14 + w * 6),
  speed: (w, heavy) => (heavy ? 70 + w * 4 : 96 + w * 5),
};
const pass = {
  count: (w) => 10 + 3 * w,
  kind: (w, i) =>
    w >= 6 && i % (w < 10 ? 18 : 14) === 2
      ? "guard"
      : w >= 5 && i % 13 === 3
        ? "nurse"
        : i % 7 === 2
          ? "beetle"
          : w >= 3 && i % 4 === 0
            ? "runner"
            : "ant",
  gap: (w, k) => (k === "guard" ? 0.27 : 0.55 - w * 0.015),
};
const swarm = {
  count: (w) => 17 + 4 * w + (w % 4 === 0 ? 10 : 0),
  kind: (w, i, n, final) => {
    if (final && i === Math.floor(n * 0.45)) return "queen";
    if (w >= 8 && i % 17 === 5) return "guard";
    if (w >= 10 && i % 23 === 11) return "nurse";
    if (i % 6 === 2) return w >= 5 && i % 12 === 2 ? "guard" : "beetle";
    if (w >= 2 && i % 13 === 6) return "nurse";
    return i % 4 === 1 ? "runner" : "ant";
  },
  gap: (w) => 0.32 - w * 0.007,
};
export const levels = [
  null,
  {
    name: "Dew Meadow",
    theme: "Learn the trail",
    regiment: meadow,
    bounty: [2, 9],
    budReward: 1,
    coreOnly: true,
    fences: true,
    waves: 10,
    gold: 350,
    bonus: 45,
    scale: 1,
    lanes: [
      [
        [184, 185],
        [1410, 185],
        [1410, 432],
        [225, 432],
        [225, 716],
        [1510, 716],
      ],
    ],
    props: [
      ["stump", 702, 326],
      ["bud", 961, 582],
      ["cap", 1146, 326],
      ["log", 591, 546],
      ["hive", 1294, 546],
    ],
    stock: [0, 3],
    rewards: [5, 1, 7, 4],
    deck: [],
    tips: [
      "Choose a tower, then a site. Defend the seed.",
      "Tap a stump to focus fire during the wave.",
      "Use a spring against blue beetles.",
      "Evolve a Lv 2 tower to fit a module.",
    ],
  },
  {
    name: "Thorn Pass",
    theme: "Shape the ricochet",
    regiment: pass,
    bounty: [1, 5],
    budReward: 9,
    tab: 1,
    hintSite: [295, 185],
    tint: "#e77d1422",
    flora: 8,
    waves: 11,
    gold: 415,
    bonus: 48,
    scale: 1.085,
    lanes: [
      [
        [184, 185],
        [776, 185],
        [776, 508],
        [295, 508],
        [295, 716],
        [1035, 716],
        [1035, 257],
        [1410, 257],
        [1410, 716],
        [1510, 716],
      ],
    ],
    props: [
      ["thorn", 258, 339],
      ["thorn", 316, 345],
      ["thorn", 1371, 122],
      ["thorn", 1304, 122],
      ["stump", 1183, 396],
      ["log", 886, 360],
      ["rock", 1146, 582],
      ["rock", 406, 616],
      ["cap", 665, 396],
      ["cap", 1294, 550],
      ["bud", 517, 292],
      ["pond", 921, 603],
      ["hive", 622, 615],
      ["scrap", 1249, 687],
    ],
    fixtures: [
      [12, 443, 185],
      [11, 776, 185, 1],
      [14, 776, 326],
      [13, 776, 508],
      [5, 517, 508],
    ],
    stock: [4, 2, 7, 6],
    rewards: [0, 5, 3, 1, 8],
    deck: [
      [5, 3, 7],
      [0, 4, 10],
      [6, 8, 1],
    ],
    tips: [
      "Try a Roller at the gold marker. Follow the sparks.",
      "Rotate the brass rail or change the Infuser.",
      "Burn dry wood or repair the lost engine.",
    ],
  },
  {
    name: "Swarm Assault",
    theme: "Hold two fronts",
    regiment: swarm,
    bounty: [1, 5],
    budReward: 9,
    finalTip: "Final wave · The Brood Queen protects nearby bugs.",
    tint: "#009f7933",
    flora: 2,
    waves: 13,
    gold: 495,
    bonus: 55,
    scale: 0.51,
    lanes: [
      [
        [184, 185],
        [591, 185],
        [591, 396],
        [295, 396],
        [295, 582],
        [813, 582],
        [813, 716],
        [1510, 716],
      ],
      [
        [1480, 185],
        [1109, 185],
        [1109, 396],
        [1370, 396],
        [1370, 582],
        [813, 582],
        [813, 716],
        [1510, 716],
      ],
    ],
    props: [
      ["thorn", 739, 192],
      ["thorn", 962, 197],
      ["thorn", 192, 514],
      ["thorn", 1500, 466],
      ["stump", 813, 326],
      ["rock", 449, 291],
      ["rock", 1260, 291],
      ["cap", 707, 508],
      ["cap", 1213, 645],
      ["pond", 961, 470],
      ["log", 960, 642],
      ["bud", 1109, 491],
      ["scrap", 517, 684],
      ["hive", 365, 694],
    ],
    fixtures: [
      [5, 443, 185],
      [5, 1257, 185],
      [12, 1146, 582],
      [14, 961, 582, 2],
      [10, 813, 582, 2],
      [13, 813, 716, 0],
    ],
    stock: [0, 3, 5, 7, 8, 9],
    rewards: [1, 4, 6, 2, 8, 5],
    deck: [
      [10, 9, 11],
      [2, 5, 6],
      [1, 0, 4],
    ],
    tips: [
      "Two gates. Cover the shared bend near the seed.",
      "Green nurses heal nearby bugs. Tap to focus fire.",
      "Use Tide with Tesla or Frost at the crossing.",
    ],
  },
];
export const insects = {
  ant: [1, 1, 1, 0],
  runner: [0.72, 1.56, 1, 0.04],
  beetle: [4.1, 0.73, 3, 0.18],
  nurse: [1.7, 0.87, 2, 0.12],
  guard: [6, 0.69, 4, 0.28],
  queen: [15, 0.59, 10, 0.52],
};
export function waveFor(id, w, random) {
  const info = levels[id],
    r = info.regiment;
  if (info.cues?.[w]) return structuredClone(info.cues[w]);
  const n = r.count(w),
    q = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    const kind = r.kind(w, i, n, w === info.waves);
    q.push({ kind, at, lane: i % info.lanes.length });
    at += r.gap(w, kind) * (0.78 + 0.44 * random());
  }
  return q;
}
