export type Point = { x: number; y: number };

export type Island = {
  x: number;
  y: number;
  width: number;
  depth: number;
  style: "meadow" | "ridge" | "falls";
};

export type WindZone = {
  kind: "lift" | "current" | "gust";
  x: number;
  y: number;
  width: number;
  height: number;
  force: Point;
  feather: number;
};

export type Hint = { x: number; end: number; lines: [string, string] };

export type Level = {
  id: string;
  name: string;
  width: number;
  bottom: number;
  sky: "sunrise" | "cloudbreak" | "stormline";
  spawn: Point;
  islands: Island[];
  winds: WindZone[];
  tokens: Point[];
  checkpoint?: Point;
  goal: Point;
  hints: Hint[];
  landing: { start: number; end: number };
};

const [sunrise, cloudbreak]: [Level, Level] = [
  {
    id: "sunrise-isles",
    name: "Sunrise Isles",
    width: 5420,
    bottom: 810,
    sky: "sunrise",
    spawn: { x: 128, y: 502 },
    islands: [
      { x: 36, y: 502, width: 604, depth: 222, style: "falls" },
      { x: 773, y: 490, width: 443, depth: 210, style: "meadow" },
      { x: 1416, y: 458, width: 412, depth: 201, style: "ridge" },
      { x: 2210, y: 504, width: 441, depth: 250, style: "falls" },
      { x: 3030, y: 377, width: 480, depth: 267, style: "ridge" },
      { x: 3765, y: 435, width: 526, depth: 235, style: "meadow" },
      { x: 4604, y: 455, width: 745, depth: 283, style: "falls" },
    ],
    winds: [
      { kind: "lift", x: 2690, y: 160, width: 305, height: 525, force: { x: 0, y: -870 }, feather: 56 },
      { kind: "current", x: 4290, y: 312, width: 314, height: 285, force: { x: 150, y: -48 }, feather: 51 },
    ],
    tokens: [{ x: 690, y: 432 }, { x: 2045, y: 445 }, { x: 2954, y: 285 }],
    goal: { x: 5190, y: 455 },
    landing: { start: 4660, end: 4895 },
    hints: [
      { x: 0, end: 385, lines: ["Get a running start", "Move with A / D or ← / →"] },
      { x: 385, end: 815, lines: ["Clear the first gap", "Press Space to jump"] },
      { x: 1510, end: 2230, lines: ["Open your glider", "Jump and hold Space through the crossing"] },
      { x: 2320, end: 3060, lines: ["Catch the rising air", "Hold your glider open in the updraft"] },
      { x: 4790, end: 5210, lines: ["Make your delivery", "Land and walk to the beacon"] },
    ],
  },
  {
    id: "cloudbreak",
    name: "Cloudbreak",
    width: 9120,
    bottom: 875,
    sky: "cloudbreak",
    spawn: { x: 146, y: 466 },
    islands: [
      { x: 30, y: 466, width: 704, depth: 321, style: "ridge" },
      { x: 1060, y: 500, width: 484, depth: 275, style: "falls" },
      { x: 1912, y: 605, width: 468, depth: 242, style: "meadow" },
      { x: 2390, y: 420, width: 400, depth: 134, style: "ridge" },
      { x: 2915, y: 469, width: 490, depth: 300, style: "falls" },
      { x: 3865, y: 321, width: 550, depth: 287, style: "ridge" },
      { x: 4790, y: 380, width: 174, depth: 226, style: "ridge" },
      { x: 4670, y: 550, width: 392, depth: 207, style: "meadow" },
      { x: 5275, y: 482, width: 579, depth: 245, style: "falls" },
      { x: 6225, y: 535, width: 545, depth: 293, style: "falls" },
      { x: 7210, y: 355, width: 380, depth: 257, style: "ridge" },
      { x: 7840, y: 423, width: 262, depth: 225, style: "meadow" },
      { x: 8432, y: 444, width: 624, depth: 284, style: "falls" },
    ],
    winds: [
      { kind: "current", x: 740, y: 210, width: 318, height: 465, force: { x: -255, y: 0 }, feather: 55 },
      { kind: "lift", x: 2010, y: 245, width: 350, height: 455, force: { x: 46, y: -800 }, feather: 53 },
      { kind: "lift", x: 3450, y: 130, width: 372, height: 580, force: { x: 60, y: -940 }, feather: 63 },
      { kind: "gust", x: 4425, y: 160, width: 527, height: 555, force: { x: 368, y: -55 }, feather: 75 },
      { kind: "current", x: 5858, y: 224, width: 370, height: 459, force: { x: -274, y: -40 }, feather: 56 },
      { kind: "lift", x: 6815, y: 128, width: 352, height: 608, force: { x: 36, y: -980 }, feather: 60 },
      { kind: "gust", x: 7600, y: 135, width: 337, height: 478, force: { x: 380, y: 18 }, feather: 56 },
    ],
    tokens: [{ x: 1746, y: 468 }, { x: 4870, y: 345 }, { x: 7121, y: 260 }],
    checkpoint: { x: 4120, y: 321 },
    goal: { x: 8900, y: 444 },
    landing: { start: 8490, end: 8695 },
    hints: [
      { x: 460, end: 1040, lines: ["Fly into the headwind", "Keep holding right and glide to the far bank"] },
      { x: 1940, end: 2390, lines: ["Climb to the high shelf", "Jump early and hold your glider in the lift"] },
      { x: 3070, end: 3850, lines: ["Climb the cloud column", "Stay open in the updraft to reach the ridge"] },
      { x: 4200, end: 4925, lines: ["Watch your drift", "Release your glider to drop onto the ledge"] },
      { x: 6530, end: 7190, lines: ["One more climb", "Let the rising air carry you above the rim"] },
    ],
  },
];

type Terrain = [x: number, y: number, width: number, depth: number, style: Island["style"]];
type Flow = [kind: WindZone["kind"], x: number, top: number, width: number, height: number, fx: number, fy: number, feather: number];
type Pair = [x: number, y: number];

function course(
  id: string, name: string, sky: Level["sky"], ground: Terrain[], flows: Flow[],
  tokens: Pair[], landing: [number, number], hints: Hint[], checkpoint?: Pair,
): Level {
  const [end, y, width] = ground[ground.length - 1];
  return {
    id, name, sky, width: end + width + 66, bottom: Math.max(...ground.map((item) => item[1])) + 300,
    spawn: { x: ground[0][0] + 115, y: ground[0][1] },
    islands: ground.map(([x, y, width, depth, style]) => ({ x, y, width, depth, style })),
    winds: flows.map(([kind, x, y, width, height, fx, fy, feather]) => ({ kind, x, y, width, height, force: { x: fx, y: fy }, feather })),
    tokens: tokens.map(([x, y]) => ({ x, y })),
    goal: { x: end + width - 104, y }, landing: { start: end + landing[0], end: end + landing[1] }, hints,
    checkpoint: checkpoint && { x: checkpoint[0], y: checkpoint[1] },
  };
}

export const levels: Level[] = [
  sunrise,
  course("meadow-run", "Meadow Run", "sunrise", [
    [38,442,505,212,"meadow"], [673,416,339,180,"ridge"], [1190,483,510,190,"meadow"],
    [1845,390,211,149,"ridge"], [1960,519,420,182,"falls"], [2610,450,406,235,"meadow"],
    [3225,396,280,174,"ridge"], [3690,471,548,230,"falls"], [4575,455,642,263,"meadow"],
  ], [
    ["current",1655,246,626,357,136,-30,77], ["lift",2300,226,233,392,12,-625,44],
    ["current",4210,287,430,393,162,-36,68],
  ], [[897,382],[1990,350],[4410,355]], [46,279], [
    { x: 1120, end: 1830, lines: ["Pick a meadow path", "Glide high to the overlook or land on the lower bank"] },
    { x: 4210, end: 4630, lines: ["Ride the tailwind", "Line up with the marked strip on the far island"] },
  ]),
  course("lift-off", "Lift Off", "sunrise", [
    [42,559,473,208,"falls"], [817,401,308,193,"ridge"], [1379,487,495,242,"meadow"],
    [2127,349,220,139,"ridge"], [2550,249,328,206,"ridge"], [3202,423,465,269,"falls"],
    [3950,278,356,196,"ridge"], [4620,337,668,253,"meadow"],
  ], [
    ["lift",530,157,285,530,21,-925,49], ["lift",1830,151,295,467,12,-840,55],
    ["lift",2280,76,283,450,27,-805,53], ["lift",3700,79,250,507,-8,-915,49],
  ], [[719,324],[2095,297],[3890,228]], [45,270], [
    { x: 325, end: 805, lines: ["Take the elevator", "Keep the canopy open until you clear the ledge"] },
    { x: 2000, end: 2560, lines: ["Climb in stages", "Aim for the next bank of rising air"] },
  ], [1595,487]),
  course("beacon-ridge", "Beacon Ridge", "sunrise", [
    [32,403,573,284,"ridge"], [913,477,426,196,"falls"], [1550,399,290,214,"ridge"],
    [2180,432,410,240,"meadow"], [2860,303,360,234,"ridge"], [3460,368,217,152,"falls"],
    [3930,423,455,199,"meadow"], [4735,390,644,275,"ridge"],
  ], [
    ["current",607,241,321,379,-145,-15,51], ["current",1838,228,343,356,130,-33,53],
    ["lift",2582,126,278,466,9,-875,52], ["current",3430,185,500,400,-117,-32,61],
    ["current",4379,181,370,414,174,-30,56],
  ], [[817,356],[2390,385],[4570,314]], [48,285], [
    { x: 3290, end: 3710, lines: ["Find the ridge", "Shorten the glide to land on the little shelf"] },
    { x: 4320, end: 4725, lines: ["Beacon ahead", "Follow the wind to the marked landing strip"] },
  ], [2385,432]),
  cloudbreak,
  course("crosswind-passage", "Crosswind Passage", "cloudbreak", [
    [37,410,594,288,"ridge"], [948,519,379,244,"falls"], [1610,470,266,176,"ridge"],
    [2217,488,447,280,"falls"], [3050,550,412,230,"meadow"], [3773,395,341,269,"ridge"],
    [4488,492,442,254,"falls"], [5238,435,634,288,"ridge"],
  ], [
    ["current",622,198,344,512,-283,-26,53], ["current",1302,241,343,474,245,-28,67],
    ["current",1865,200,352,447,-295,-36,54], ["current",2640,218,410,483,276,3,65],
    ["lift",3465,143,315,567,47,-905,55], ["current",4118,208,356,497,-270,-26,53],
    ["current",4901,205,351,491,208,-53,63],
  ], [[825,342],[2050,363],[3680,367]], [23,270], [
    { x: 455, end: 979, lines: ["Work into the wind", "Carry speed off the edge before opening the canopy"] },
    { x: 1800, end: 2100, lines: ["Read the arrows", "The next current pushes the other way"] },
  ], [2390,488]),
  course("cloud-ladder", "Cloud Ladder", "cloudbreak", [
    [43,635,558,219,"falls"], [865,495,225,158,"ridge"], [1342,379,183,175,"ridge"],
    [1740,254,219,166,"ridge"], [2248,418,449,253,"falls"], [2995,295,210,188,"ridge"],
    [3448,226,188,176,"ridge"], [3935,367,388,204,"meadow"], [4640,313,630,283,"falls"],
  ], [
    ["lift",592,199,280,553,20,-900,48], ["lift",1069,111,271,529,23,-855,48],
    ["lift",1509,57,245,474,30,-905,44], ["lift",2660,75,340,519,18,-887,50],
    ["lift",3187,49,275,438,34,-813,41], ["current",4310,131,350,443,146,-42,52],
  ], [[782,405],[1628,224],[3260,190]], [12,267], [
    { x: 760, end: 1130, lines: ["A ladder made of air", "Release above each shelf, then jump into the next column"] },
    { x: 2990, end: 3440, lines: ["Sight the next shelf", "Hold the canopy until the rock is below you"] },
  ], [2430,418]),
  course("split-current", "The Split Current", "cloudbreak", [
    [33,513,586,250,"falls"], [958,429,426,243,"ridge"], [1880,322,387,203,"ridge"],
    [1700,551,585,246,"meadow"], [2535,490,475,269,"falls"], [3308,397,312,205,"ridge"],
    [3980,543,534,233,"meadow"], [4780,404,242,169,"ridge"], [5290,451,690,279,"falls"],
  ], [
    ["lift",659,164,308,478,11,-795,62], ["lift",1445,124,377,480,62,-840,64],
    ["current",1755,410,612,310,155,-12,57], ["gust",2260,138,347,442,328,-22,61],
    ["lift",3002,157,291,445,-3,-795,46], ["current",3622,143,371,558,-258,-17,56],
    ["lift",4480,126,305,544,16,-875,53], ["current",5000,194,292,393,124,-31,49],
  ], [[1490,325],[2050,284],[5150,316]], [45,294], [
    { x: 1120, end: 1710, lines: ["Two ways through", "Fly high for the ridge token or let the lower flow carry you"] },
  ], [2690,490]),
  course("storm-gate", "Storm Gate", "stormline", [
    [38,483,569,284,"ridge"], [920,531,371,221,"falls"], [1553,440,300,227,"ridge"],
    [2200,501,464,267,"meadow"], [3020,364,330,255,"ridge"], [3721,439,210,187,"ridge"],
    [4230,476,447,255,"falls"], [5000,429,658,311,"ridge"],
  ], [
    ["gust",610,215,325,472,-394,-24,54], ["lift",1290,145,265,518,23,-770,52],
    ["gust",1830,188,390,478,382,-21,60], ["lift",2660,133,354,520,19,-870,61],
    ["gust",3355,167,413,443,-366,-11,62], ["gust",3910,203,333,442,408,20,63],
    ["current",4660,179,358,431,154,-35,53],
  ], [[812,392],[2020,345],[3578,260]], [7,290], [
    { x: 350, end: 970, lines: ["Watch the gust rhythm", "Leave the ledge as the opposing gust eases"] },
    { x: 3310, end: 3770, lines: ["Hold your line", "Stay open through the gust, then release for the ledge"] },
  ], [2380,501]),
  course("turbulence", "Turbulence", "stormline", [
    [45,482,525,276,"falls"], [892,397,215,188,"ridge"], [1408,484,273,241,"falls"],
    [1992,341,212,174,"ridge"], [2534,438,427,280,"meadow"], [3330,513,245,248,"falls"],
    [3877,370,256,205,"ridge"], [4460,449,317,265,"falls"], [5078,321,689,300,"ridge"],
  ], [
    ["lift",585,122,318,528,55,-817,51], ["gust",1095,142,342,536,391,55,62],
    ["lift",1668,99,332,515,-16,-930,59], ["gust",2189,164,360,447,-382,-13,61],
    ["current",2930,163,420,519,282,-17,66], ["lift",3553,120,338,566,27,-918,61],
    ["gust",4117,139,370,488,410,15,59], ["lift",4754,101,326,539,16,-862,60],
  ], [[1050,357],[1900,252],[4240,254]], [43,490], [
    { x: 1900, end: 2230, lines: ["An uneven ride", "Use each shelf to reset before the next gust"] },
  ], [2705,438]),
  course("eye-of-the-storm", "Eye of the Storm", "stormline", [
    [40,442,562,295,"ridge"], [930,500,352,248,"falls"], [1600,405,292,211,"ridge"],
    [2229,493,683,259,"meadow"], [3137,454,256,177,"ridge"], [3690,347,318,220,"ridge"],
    [4371,438,450,270,"falls"], [5140,443,679,313,"ridge"],
  ], [
    ["gust",570,197,365,463,395,-67,57], ["lift",1272,175,332,469,6,-815,56],
    ["gust",1875,163,373,498,-397,-19,63], ["lift",3388,122,306,484,31,-804,52],
    ["gust",4007,165,378,452,411,19,57], ["gust",4794,174,369,449,-372,-52,57],
  ], [[752,326],[2660,462],[4870,316]], [45,280], [
    { x: 2300, end: 2850, lines: ["Inside the eye", "The air is calm here. Set up your next takeoff"] },
    { x: 4790, end: 5160, lines: ["Into the final front", "Glide across and let the headwind settle your landing"] },
  ], [2490,493]),
  course("lighthouse-run", "Lighthouse Run", "stormline", [
    [36,508,646,287,"falls"], [1012,468,475,250,"ridge"], [1775,533,347,233,"falls"],
    [2450,380,275,212,"ridge"], [3070,458,420,259,"meadow"], [3812,346,435,247,"falls"],
    [4570,420,214,188,"ridge"], [5090,521,494,289,"falls"], [5940,364,394,269,"ridge"],
    [6640,293,267,195,"ridge"], [7265,393,802,322,"falls"],
  ], [
    ["current",649,234,362,442,218,-48,58], ["gust",1473,216,321,477,-338,-19,58],
    ["lift",2088,152,377,550,16,-926,66], ["gust",2707,145,374,472,417,2,60],
    ["lift",3470,79,349,507,28,-829,60], ["gust",4242,132,345,453,-345,-42,59],
    ["current",4771,191,337,485,236,-21,53], ["lift",5574,110,373,588,38,-937,63],
    ["lift",6314,50,338,496,-3,-782,59], ["gust",6883,132,407,450,341,-35,67],
  ], [[1280,429],[2295,311],[6990,222]], [55,455], [
    { x: 3650, end: 4340, lines: ["The last relay", "Set down at the checkpoint before the storm wall"] },
    { x: 6690, end: 7330, lines: ["Bring the light home", "Follow the golden gust down to the lighthouse"] },
  ], [4005,346]),
];

export const chapters = [
  { name: "Sunrise Isles", theme: "sunrise", start: 0, end: 4, description: "Take to the morning sky and find your wings." },
  { name: "Cloudbreak", theme: "cloudbreak", start: 4, end: 8, description: "Thread waterfalls and the winds of the cloud canyons." },
  { name: "Stormline", theme: "stormline", start: 8, end: 12, description: "Cross the storm front and deliver the light." },
] as const;
