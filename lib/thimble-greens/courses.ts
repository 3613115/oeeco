import type { Course, Point, Lane, Patch, Post } from "./physics";
export const worlds = [
  "The Greenhouse",
  "Clockwork Garden",
  "Moonlit Grove",
  "Greenhouse Master",
  "Clockwork Master",
  "Moonlit Master",
];
export const pars = [16, 18, 20, 24, 24, 24];
export const ADVENTURE = 18;
const lane = (r: number, ...path: Point[]): Lane => ({ r, path });
const patch = (
  kind: Patch["kind"],
  x: number,
  y: number,
  w: number,
  h: number,
  ax = 0,
  ay = 0,
): Patch => ({ kind, x, y, w, h, ax, ay });
const post = (
  kind: Post["kind"],
  x: number,
  y: number,
  r: number,
  rate = 0,
): Post => ({ kind, x, y, r, rate });
const hole = (
  name: string,
  par: number,
  hint: string,
  first: Lane,
  extra: Partial<Course> = {},
): Course => ({
  name,
  par,
  hint,
  tee: first.path[0],
  cup: first.path[first.path.length - 1],
  lanes: [first],
  posts: [],
  patches: [],
  bridges: [],
  gates: [],
  ...extra,
});
const adventure: Course[] = [
  hole(
    "Dewdrop Lane",
    2,
    "Pull back from the ball. Release to putt.",
    lane(62, [143, 350], [171, 272], [263, 179], [293, 89]),
  ),
  hole(
    "Sandbar Bend",
    2,
    "Sand slows the ball. Aim for the outside of the bend.",
    lane(56, [101, 352], [92, 212], [104, 116], [267, 97], [338, 100]),
    { patches: [patch("sand", 99, 124, 121, 88)] },
  ),
  hole(
    "Mushroom Bounce",
    3,
    "Clip the red cap to spring around the corner.",
    lane(63, [98, 347], [139, 245], [138, 160], [335, 122]),
    {
      posts: [post("cap", 118, 132, 28), post("stone", 227, 179, 18)],
      patches: [patch("sand", 205, 78, 81, 59)],
    },
  ),
  hole(
    "Sunlit Slope",
    3,
    "Arrows show the downhill pull. Aim a little uphill.",
    lane(60, [101, 333], [270, 311], [318, 199], [145, 83]),
    {
      patches: [
        patch("slope", 160, 230, 240, 142, 0, -146),
        patch("slope", 195, 40, 164, 180, -108, 0),
      ],
    },
  ),
  hole(
    "Lily Pad Crossing",
    3,
    "Catch the moving lily bridge. Water costs one extra stroke.",
    lane(69, [215, 347], [215, 156], [302, 97]),
    {
      patches: [patch("water", 85, 200, 248, 71)],
      bridges: [{ x: 215, y: 235.5, travel: 40, r: 31, rate: 1.4 }],
    },
  ),
  hole(
    "Fern Spiral",
    3,
    "Follow the curl. A soft bank can save a stroke.",
    lane(
      44,
      [78, 338],
      [78, 83],
      [352, 83],
      [352, 339],
      [213, 339],
      [213, 217],
    ),
    {
      posts: [post("cap", 378, 74, 17)],
      patches: [
        patch("sand", 40, 190, 52, 62),
        patch("slope", 180, 35, 122, 97, 124, 0),
      ],
    },
  ),
  hole(
    "Clockwork Gate",
    2,
    "Grab the ball to freeze time. Lead the sliding gate.",
    lane(75, [191, 340], [191, 229], [234, 103]),
    { gates: [{ x: 191, y: 230, span: 56, rate: 1.83 }] },
  ),
  hole(
    "Windmill Turn",
    3,
    "Let the sail pass, then putt across the turn.",
    lane(67, [103, 344], [113, 152], [254, 171], [338, 115]),
    {
      posts: [post("mill", 168, 169, 53, 1.75)],
      patches: [patch("sand", 263, 140, 75, 80)],
    },
  ),
  hole(
    "Brass Bridge",
    3,
    "Cross the moving brass deck and bank left.",
    lane(65, [324, 344], [324, 141], [115, 101]),
    {
      patches: [patch("water", 216, 200, 204, 62)],
      bridges: [{ x: 324, y: 231, travel: 37, r: 30, rate: 1.65 }],
      posts: [post("gear", 215, 86, 23, 1.3)],
    },
  ),
  hole(
    "Gearline",
    3,
    "The teeth kick sideways. Weave between the cogs.",
    lane(76, [118, 336], [222, 233], [322, 104]),
    {
      posts: [
        post("gear", 204, 288, 27, -1.9),
        post("gear", 198, 179, 25, 1.6),
        post("gear", 308, 190, 23, -1.45),
      ],
    },
  ),
  hole(
    "Pocket Portal",
    3,
    "The linked rings preserve your heading. Enter from below.",
    lane(57, [100, 353], [102, 120]),
    {
      lanes: [
        lane(57, [100, 353], [155, 228], [102, 120]),
        lane(57, [307, 315], [270, 200], [307, 86]),
      ],
      cup: [307, 86],
      portals: [
        [102, 123],
        [307, 316],
      ],
      posts: [post("gear", 274, 201, 21, -1.4)],
    },
  ),
  hole(
    "Grand Mechanism",
    4,
    "Thread the gate, then turn past the rotor and gear.",
    lane(53, [86, 343], [86, 111], [334, 111], [334, 345]),
    {
      gates: [{ x: 86, y: 224, span: 45, rate: 2.1 }],
      posts: [
        post("mill", 209, 123, 41, -2.1),
        post("gear", 355, 248, 21, 1.6),
      ],
    },
  ),
  hole(
    "Moon-Dust Drift",
    3,
    "Silver dust carries the ball farther. Ease off the power.",
    lane(58, [85, 318], [310, 318], [333, 113], [193, 91]),
    {
      patches: [
        patch("dust", 120, 257, 226, 123),
        patch("dust", 267, 124, 142, 120),
      ],
    },
  ),
  hole(
    "Whispering Wind",
    3,
    "Read the wind ribbons and compensate for the crosswind.",
    lane(67, [147, 339], [236, 244], [145, 110], [309, 100]),
    {
      patches: [
        patch("wind", 35, 177, 308, 129, 141, 0),
        patch("wind", 190, 31, 164, 134, 0, 105),
      ],
    },
  ),
  hole(
    "Glowcap Lift",
    3,
    "Use the glowing cap to spring up the dusty chute.",
    lane(60, [340, 338], [231, 273], [125, 288], [125, 103], [262, 92]),
    {
      posts: [post("cap", 96, 302, 24), post("stone", 171, 209, 19)],
      patches: [
        patch("dust", 53, 131, 149, 105),
        patch("slope", 172, 44, 120, 118, 93, 0),
      ],
    },
  ),
  hole(
    "Floating Causeway",
    3,
    "Two drifting bridges. Stop on the middle island.",
    lane(71, [210, 345], [210, 227], [253, 98]),
    {
      patches: [
        patch("water", 110, 260, 220, 45),
        patch("water", 114, 149, 230, 53),
      ],
      bridges: [
        { x: 210, y: 282.5, travel: 36, r: 31, rate: 1.6 },
        { x: 226, y: 175.5, travel: 41, r: 29, rate: -1.9 },
      ],
    },
  ),
  hole(
    "Eclipse Garden",
    4,
    "Roll over the golden sun to lift the eclipse barrier.",
    lane(53, [92, 342], [189, 230], [95, 106], [332, 106], [331, 341]),
    {
      lanes: [
        lane(53, [92, 342], [189, 230], [95, 106], [332, 106], [331, 341]),
      ],
      eclipse: { rune: [191, 228], a: [265, 218], b: [395, 218] },
      posts: [post("cap", 70, 103, 19)],
      patches: [patch("wind", 155, 52, 132, 111, 0, 94)],
    },
  ),
  hole(
    "Moonlit Crown",
    4,
    "Wake the sun, find the ring, then cross the moon bridge.",
    lane(54, [94, 346], [94, 104]),
    {
      lanes: [
        lane(54, [94, 346], [94, 104]),
        lane(63, [301, 342], [301, 183], [341, 89]),
      ],
      cup: [341, 89],
      portals: [
        [94, 95],
        [301, 348],
      ],
      eclipse: { rune: [70, 239], a: [230, 159], b: [392, 159] },
      patches: [
        patch("water", 223, 224, 167, 62),
        patch("dust", 42, 115, 110, 93),
      ],
      bridges: [{ x: 301, y: 255, travel: 34, r: 30, rate: 1.75 }],
      posts: [post("gear", 130, 272, 19, 1.4), post("cap", 284, 109, 18)],
    },
  ),
];

const root = (x: number, y: number, r: number): Post => ({
  ...post("stone", x, y, r),
  style: "root",
});
const planter = (x: number, y: number, r: number): Post => ({
  ...post("stone", x, y, r),
  style: "planter",
});
const spring = (
  x: number,
  y: number,
  r: number,
  impulse: number,
  bias?: Point,
): Post => ({ ...post("cap", x, y, r), impulse, bias });
const wind = (
  x: number,
  y: number,
  w: number,
  h: number,
  ax: number,
  ay: number,
  cycle: number,
): Patch => ({ ...patch("wind", x, y, w, h, ax, ay), cycle });
const masters: Course[] = [
  hole(
    "Rootbound Switchback",
    4,
    "Bank past the roots or squeeze through the centre.",
    lane(39, [78, 361], [79, 243], [325, 238], [340, 89], [156, 78]),
    {
      lanes: [
        lane(39, [78, 361], [79, 243], [325, 238], [340, 89], [156, 78]),
        lane(19, [162, 241], [224, 82]),
      ],
      posts: [
        root(138, 269, 16),
        root(284, 213, 18),
        root(311, 130, 14),
        root(183, 111, 11),
      ],
    },
  ),
  hole(
    "Glasshouse Runoff",
    4,
    "Read the drainage arrows. The dark fringe slows your roll.",
    lane(47, [74, 341], [330, 341], [277, 212], [96, 133], [278, 75]),
    {
      patches: [
        patch("slope", 121, 275, 160, 120, 103, 0),
        patch("sand", 283, 265, 94, 61),
        patch("slope", 149, 105, 132, 145, -86, -64),
        patch("sand", 93, 78, 58, 68),
      ],
      posts: [
        planter(201, 313, 17),
        planter(288, 240, 17),
        planter(181, 191, 16),
        planter(205, 76, 15),
      ],
    },
  ),
  hole(
    "Sporeline Pinball",
    4,
    "The gold cap kicks harder. Choose your side of the log.",
    lane(49, [83, 349], [122, 209], [335, 233], [350, 93], [164, 77]),
    {
      lanes: [
        lane(49, [83, 349], [122, 209], [335, 233], [350, 93], [164, 77]),
        lane(29, [122, 209], [164, 77]),
      ],
      posts: [
        spring(88, 192, 25, 221),
        spring(368, 236, 25, 346),
        root(121, 142, 21),
        root(237, 183, 15),
      ],
      patches: [patch("sand", 180, 210, 83, 61)],
    },
  ),
  hole(
    "Fern Needle",
    3,
    "Thread the curve. The outside elbow offers a bank.",
    lane(
      27,
      [75, 355],
      [77, 242],
      [115, 178],
      [208, 153],
      [313, 160],
      [350, 89],
    ),
    {
      lanes: [
        lane(
          27,
          [75, 355],
          [77, 242],
          [115, 178],
          [208, 153],
          [313, 160],
          [350, 89],
        ),
        lane(32, [106, 191], [114, 174]),
      ],
      posts: [root(243, 130, 10)],
    },
  ),
  hole(
    "Lily Crown",
    4,
    "Two drifting pads. The left shore stays dry.",
    lane(51, [246, 359], [246, 105], [345, 82]),
    {
      lanes: [
        lane(51, [246, 359], [246, 105], [345, 82]),
        lane(35, [246, 359], [74, 329], [75, 105], [246, 105]),
      ],
      patches: [
        patch("water", 143, 265, 193, 51),
        patch("water", 143, 143, 193, 68),
        patch("sand", 39, 170, 46, 85),
      ],
      bridges: [
        { x: 246, y: 290.5, r: 24, travel: 29, rate: 1.65 },
        { x: 246, y: 177, r: 24, travel: 30, rate: -1.22 },
      ],
      posts: [planter(190, 127, 16)],
    },
  ),
  hole(
    "Conservatory Heart",
    5,
    "Follow the spiral or cut across the lily bridge.",
    lane(
      39,
      [77, 355],
      [77, 76],
      [359, 76],
      [359, 353],
      [206, 353],
      [206, 211],
    ),
    {
      lanes: [
        lane(
          39,
          [77, 355],
          [77, 76],
          [359, 76],
          [359, 353],
          [206, 353],
          [206, 211],
        ),
        lane(24, [77, 118], [206, 211]),
      ],
      posts: [
        spring(53, 57, 20, 240),
        spring(380, 93, 19, 310),
        root(149, 147, 19),
      ],
      patches: [
        patch("water", 23, 224, 106, 60),
        patch("slope", 109, 27, 212, 89, 104, 0),
        patch("sand", 331, 151, 81, 79),
        patch("slope", 169, 236, 81, 85, 0, -81),
      ],
      bridges: [{ x: 77, y: 254, r: 23, travel: 21, rate: 1.38 }],
    },
  ),
  hole(
    "Pendulum Passage",
    4,
    "Wait below the arc. Pass when the arm swings left.",
    lane(53, [90, 353], [224, 353], [224, 111], [349, 87]),
    {
      posts: [
        { ...post("mill", 179, 173, 98, 1.66), style: "pendulum" },
        post("gear", 297, 126, 19, -1.24),
      ],
      patches: [patch("sand", 94, 298, 86, 49)],
    },
  ),
  hole(
    "Counterweight Lift",
    4,
    "Stop on the brass lift. Ride up and putt at the top.",
    lane(49, [76, 355], [240, 355], [240, 95], [351, 91]),
    {
      patches: [patch("water", 171, 150, 141, 135)],
      decks: [
        {
          kind: "lift",
          x: 240,
          y: 217.5,
          r: 34,
          travel: 58,
          rate: 1.19,
          phase: 0,
        },
      ],
      posts: [post("gear", 300, 66, 17, 1.28)],
    },
  ),
  hole(
    "Gearbox Switchyard",
    4,
    "Pick a gear train. The teeth steer glancing hits.",
    lane(49, [92, 356], [100, 190], [210, 99], [344, 85]),
    {
      lanes: [
        lane(49, [92, 356], [100, 190], [210, 99], [344, 85]),
        lane(45, [92, 356], [324, 319], [344, 85]),
        lane(48, [118, 298], [290, 135]),
      ],
      posts: [
        post("gear", 126, 258, 31, 1.37),
        post("gear", 207, 192, 28, -1.82),
        post("gear", 302, 254, 31, 1.58),
      ],
      patches: [patch("sand", 176, 301, 102, 73)],
    },
  ),
  hole(
    "Brass Pinchpoint",
    3,
    "Hit both lit walls in one shot to open the lock.",
    lane(42, [213, 360], [213, 86], [335, 80]),
    {
      banks: { x: 213, half: 42, top: 157, bottom: 340, required: 2 },
      shutter: { x: 213, y: 132, half: 45, rate: 0, phase: 0 },
    },
  ),
  hole(
    "Escapement Run",
    4,
    "Opposite gates take turns. Wait on the dry islands.",
    lane(43, [198, 366], [198, 87], [340, 90]),
    {
      gates: [
        { x: 198, y: 313, span: 64, rate: 1.48 },
        { x: 198, y: 154, span: 64, rate: 1.48, phase: Math.PI },
      ],
      bridges: [{ x: 198, y: 231, travel: 24, r: 26, rate: -1.31 }],
      patches: [patch("water", 123, 204, 157, 54)],
    },
  ),
  hole(
    "Clockmaker's Maze",
    5,
    "Take the outer track or thread the rotating centre.",
    lane(40, [75, 354], [75, 79], [352, 79], [352, 354], [221, 354]),
    {
      lanes: [
        lane(40, [75, 354], [75, 79], [352, 79], [352, 354], [221, 354]),
        lane(36, [75, 164], [217, 182], [221, 354]),
        lane(29, [217, 182], [352, 196]),
      ],
      posts: [
        { ...post("mill", 210, 78, 46, 1.3), style: "wall" },
        { ...post("mill", 215, 195, 51, -1.76), style: "wall" },
      ],
      gates: [
        { x: 75, y: 269, span: 59, rate: 1.49 },
        { x: 352, y: 246, span: 56, rate: 1.75 },
      ],
    },
  ),
  hole(
    "Silver Drift",
    4,
    "Feather the long silver lanes. Stop on the green corners.",
    lane(
      34,
      [65, 349],
      [357, 349],
      [335, 221],
      [101, 206],
      [106, 73],
      [303, 73],
    ),
    {
      patches: [
        patch("dust", 88, 309, 238, 84),
        patch("dust", 138, 161, 167, 114),
        patch("dust", 132, 30, 142, 82),
      ],
      posts: [post("stone", 194, 184, 14)],
    },
  ),
  hole(
    "Crosswind Needle",
    4,
    "Watch the ribbons reverse. Wait for a lull.",
    lane(41, [77, 364], [127, 221], [318, 229], [323, 85], [157, 72]),
    {
      patches: [
        wind(26, 251, 164, 87, 162, 0, 1.74),
        wind(157, 157, 122, 135, 0, 134, 1.31),
        wind(267, 113, 112, 78, -157, 0, 2.21),
      ],
      posts: [post("stone", 218, 45, 12)],
    },
  ),
  hole(
    "Lantern Orbit",
    4,
    "Ride a lantern around the void or stay on the west bank.",
    lane(102, [239, 313], [239, 132]),
    {
      tee: [239, 361],
      cup: [239, 76],
      lanes: [
        lane(106, [239, 306], [239, 134]),
        lane(31, [229, 350], [74, 344], [74, 88], [239, 76]),
      ],
      patches: [
        patch("water", 117, 134, 248, 172),
        patch("sand", 53, 239, 58, 68),
        patch("sand", 33, 105, 58, 63),
      ],
      decks: [0, Math.PI].map((phase) => ({
        kind: "orbit" as const,
        x: 239,
        y: 220,
        r: 35,
        travel: 74,
        rate: 1.11,
        phase,
      })),
      posts: [post("stone", 239, 220, 32)],
    },
  ),
  hole(
    "Glasscap Ascent",
    4,
    "Climb the terraces. Cap chevrons show the spring bias.",
    lane(
      42,
      [359, 353],
      [99, 353],
      [99, 214],
      [339, 214],
      [339, 77],
      [179, 77],
    ),
    {
      posts: [
        spring(73, 365, 22, 242, [0.28, -1]),
        spring(75, 198, 23, 313, [1, 0.1]),
        spring(367, 229, 24, 272, [-0.22, -1]),
      ],
      patches: [
        patch("slope", 46, 247, 106, 70, 0, 93),
        patch("slope", 283, 109, 112, 79, 0, 86),
        patch("dust", 147, 162, 143, 95),
      ],
    },
  ),
  hole(
    "Eclipse Gate",
    3,
    "Cross on cyan. Amber warns that the eclipse is near.",
    lane(43, [83, 343], [235, 321], [235, 110], [349, 77]),
    {
      shutter: { x: 235, y: 210, half: 47, rate: 1.58, phase: Math.PI * 0.95 },
      posts: [post("stone", 207, 284, 17), post("stone", 267, 130, 14)],
    },
  ),
  hole(
    "Last Light",
    5,
    "Ride the tide. Bank on a gold rail, then cross on cyan.",
    lane(36, [69, 363], [354, 363], [354, 201], [125, 201], [125, 60]),
    {
      lanes: [
        lane(36, [69, 363], [354, 363], [354, 201], [125, 201], [125, 60]),
        lane(24, [248, 363], [231, 201]),
      ],
      patches: [
        patch("dust", 87, 319, 232, 95),
        patch("water", 176, 249, 231, 69),
        wind(271, 156, 56, 88, 0, -88, 1.37),
        wind(190, 208, 72, 41, 63, 0, 1.23),
      ],
      bridges: [
        { x: 354, y: 283.5, r: 26, travel: 17, rate: 1.42 },
        { x: 240, y: 283.5, r: 18, travel: 23, rate: -1.88 },
      ],
      banks: { x: 125, half: 36, top: 125, bottom: 192, required: 1 },
      shutter: { x: 125, y: 107, half: 40, rate: 1.38, phase: 1.5 },
    },
  ),
];
export const courses = [
  ...adventure,
  ...masters.map((h) => ({ ...h, expert: true })),
];
