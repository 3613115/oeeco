import type { Board, Cell, Direction, Light, Orientation, Point } from "./optics";

export type Level = Board & {
  title: string;
  objective: string;
  hint: string;
  par: number;
  initial: readonly Orientation[];
  solution: readonly Orientation[];
};

export const levelsPerChapter = 6;
export const chapters = [
  { title: "First Light", description: "Reflection, blockers, and shared mirrors." },
  { title: "Split Spectrum", description: "Prisms and color-matched receivers." },
  { title: "Refraction", description: "Crossing beams and constrained routes." },
  { title: "The Observatory", description: "Interleaved circuits across several sources." },
] as const;

export function chapterOf(level: number): number {
  return Math.floor(level / levelsPerChapter);
}

const sources: Readonly<Partial<Record<string, Direction>>> = {
  "^": "north", ">": "east", v: "south", "<": "west",
};
const receivers: Readonly<Partial<Record<string, Light>>> = {
  w: "white", c: "cyan", a: "amber",
};

function level(title: string, objective: string, hint: string, grid: readonly string[]): Level {
  const columns = grid[0].length;
  const cells: Cell[] = [];
  const initial: Orientation[] = [];
  const solution: Orientation[] = [];
  let par = 0;

  grid.forEach((row, y) => {
    if (row.length !== columns) throw new Error(`Uneven row in ${title}`);
    Array.from(row).forEach((symbol, x) => {
      if (symbol === ".") return;
      const at: Point = [x, y];
      const direction = sources[symbol];
      const color = receivers[symbol];
      if (direction) cells.push({ at, kind: "source", direction, color: "white" });
      else if (color) cells.push({ at, kind: "receiver", color });
      else if (symbol === "#") cells.push({ at, kind: "blocker" });
      else if (symbol === "P") cells.push({ at, kind: "prism" });
      else if (/^[sSbB]$/.test(symbol)) {
        const slash = symbol.toLowerCase() === "s";
        const turned = symbol === symbol.toUpperCase();
        cells.push({ at, kind: "mirror", index: initial.length });
        solution.push(slash ? "/" : "\\");
        initial.push(slash !== turned ? "/" : "\\");
        if (turned) par++;
      } else {
        throw new Error(`Unknown tile "${symbol}" in ${title}`);
      }
    });
  });
  return { title, objective, hint, columns, rows: grid.length, cells, initial, solution, par };
}

// Layouts show the intended routes. Uppercase S/B mirrors start a quarter-turn away.
export const levels: readonly Level[] = [
  level("First Light",
    "Guide the beam into the receiver.",
    "The receiver is directly above the mirror. Turn the mirror so the beam leaves upward.", [
      "......",
      "...w..",
      "......",
      ">..S..",
      "......",
    ]),
  level("The Turning Point",
    "Light the receiver around two corners.",
    "Start with the lower mirror. It should send light up to the upper mirror, which can send it east.", [
      "......",
      "#.S..w",
      "......",
      ">.S...",
      "..#...",
    ]),
  level("Downshift",
    "Carry a downward beam to the receiver on the left.",
    "Work backward from the receiver. Its neighboring mirror on the same row must send the beam west.", [
      ".v..#..",
      ".......",
      ".B..B..",
      ".......",
      "..w.S..",
      ".......",
    ]),
  level("Blind Corner",
    "Route the beam around the blockers.",
    "At the first mirror, the lower route is blocked. Send light up, then follow the top edge.", [
      ".s..B.#",
      ".......",
      "....B.<",
      ".......",
      ".w..#..",
      ".......",
    ]),
  level("Crossing Lines",
    "Find a continuous path through the crossing.",
    "A beam can cross its own path at an empty cell. Follow the upper route back down toward the receiver.", [
      ".....#.",
      "..S..B.",
      ".......",
      ">....S.",
      ".......",
      "..w..#.",
    ]),
  level("Twin Windows",
    "Light both white receivers.",
    "Both sources meet at the center mirror. One orientation lets the left beam turn up and the lower beam turn right.", [
      "...#...",
      "...S..w",
      ".......",
      ">..S..B",
      ".......",
      "...^..w",
    ]),
  level("Split Spectrum",
    "Use the prism to light both color-matched receivers.",
    "Cyan already has a straight path. Turn the upper mirror so the amber branch goes east.", [
      "......",
      "..S..a",
      "......",
      ">.P..c",
      "......",
    ]),
  level("Right Angle",
    "Light two receivers from a downward-facing source.",
    "The prism turns amber to its left. For this downward beam, that sends amber toward the right side of the board.", [
      "...v.S.a",
      "........",
      "...P.S..",
      "........",
      ".....#..",
      "...c....",
    ]),
  level("Afterimage",
    "Send each color to a receiver below the source.",
    "Follow the amber path down from the prism. It needs to turn right and then back up near the source.", [
      ".....#..",
      "........",
      "........",
      "..S..P.<",
      ".......a",
      "..c..B.S",
    ]),
  level("Color Crossing",
    "Light both colors where the routes cross.",
    "Use the upper lane for amber. Its horizontal beam can cross the rising cyan beam without changing either color.", [
      "..#....a",
      "....c.b.",
      "..S....S",
      "........",
      ">.P...S.",
      "......#.",
    ]),
  level("Reverse Spectrum",
    "Send the two colors to opposite ends of the left edge.",
    "The cyan receiver is high and the amber receiver is low. Begin by following the prism's westbound amber branch.", [
      ".c.....",
      ".B..B..",
      ".......",
      ".......",
      ".S..P.#",
      ".......",
      "aS..^..",
    ]),
  level("Long Exposure",
    "Aim the source into the prism, then route both colors.",
    "Until the first mirror sends white light right, neither receiver can light. Establish that path first.", [
      ".a..#...",
      ".B..B..#",
      "........",
      "#S..P..B",
      "........",
      "....c..s",
      ".^......",
    ]),
  level("Switchback",
    "Route a single beam through five reflections.",
    "Trace backward from the receiver to the upper-left mirror. The beam must enter that mirror from the right.", [
      "........",
      ".s....B#",
      "........",
      "#.S...S.",
      ".w....#.",
      ">.S.....",
      "..#.....",
    ]),
  level("Borrowed Light",
    "Light both colors and the extra white receiver.",
    "The right source and the cyan branch meet at the same mirror from opposite sides. That mirror can serve both.", [
      "..#.....",
      "........",
      "..S.ac..",
      "........",
      ">.P..S.<",
      "........",
      ".w...S.#",
    ]),
  level("Through Glass",
    "Light four receivers with two prisms.",
    "A prism splits white light. An already-colored beam passes straight through, even when it crosses the other prism.", [
      "..S..a..",
      "........",
      "S.P....<",
      "......c.",
      ".>P...S.",
      "B..c....",
      "..a.....",
    ]),
  level("Return Channel",
    "Send cyan around the right side and return it inward.",
    "Start at the cyan receiver and follow its row to the far-right mirror. The route arrives from above.", [
      ".......#",
      "aB.#S..B",
      "........",
      ".B..P...",
      "........",
      ".#..^c.S",
    ]),
  level("Shared Axis",
    "Use one mirror to turn both colored branches.",
    "The central-right mirror receives amber from the left and cyan from below. It can send them north and east at once.", [
      ".a...B..",
      "........",
      "..#S.S.B",
      "........",
      ">..P.S..",
      ".....#.c",
    ]),
  level("Relay Station",
    "Keep two color routes and a white route active together.",
    "The right-hand source only needs the two mirrors near it. Leave that route active while you adjust the amber branch.", [
      "..#..##.",
      "....c.B.",
      "..S..B..",
      "........",
      ">.P...S<",
      ".....aBw",
    ]),
  level("Narrow Aperture",
    "Thread three beams through the narrow openings.",
    "Look at the two lower receivers first. The center-right mirror serves cyan arriving from above and white arriving from the right.", [
      ".....#..",
      "..S..B#.",
      "........",
      "S.P#....",
      "Ba.c.S.<",
      ">.S.....",
      "..#w.S..",
    ]),
  level("False Dawn",
    "Find the prism that can light both receivers.",
    "The lower prism can light amber by itself. Look for the prism with a route to the cyan receiver as well.", [
      ".S..B...",
      "..S.P..B",
      ".a...b..",
      ">.S.....",
      ".......c",
      "..P..s..",
      "..#.....",
    ]),
  level("Counterweight",
    "Balance four receivers across two opposing beams.",
    "At the lower-right shared mirror, the cyan beam arrives from above. Amber needs to approach the same mirror from below.", [
      "s.B.....",
      "a.......",
      ">.P..B..",
      "........",
      "....S.P<",
      "...c.S.a",
      ".c..SBS.",
    ]),
  level("Parallax",
    "Link the two prisms through a mirror used in both directions.",
    "The lower prism's cyan branch must travel left. Use the same mirror that lifts the left source's white beam.", [
      "saS...B.",
      "........",
      "B.P...c.",
      "........",
      ".....S.<",
      ">.SP.S.a",
      "c.SB...s",
    ]),
  level("Meridian",
    "Coordinate four paths through the center lanes.",
    "Solve the lower source first. Its cyan branch needs to turn left one row above the prism, while amber leaves the prism heading west.", [
      "..#.a#.#",
      "..S.Sc.B",
      "c....B..",
      "#S...P..",
      ">.P....S",
      "........",
      "aS...B.<",
    ]),
  level("Event Horizon",
    "Restore all five receivers across three sources and two prisms.",
    "Begin with the white receiver on the right. Its last mirror also redirects the cyan beam that comes down from the top.", [
      "s..a.S.B",
      "..S...B.",
      "...S.P..",
      "B.P.#..c",
      ".a..c.Sw",
      ">.S.#...",
      ".b.S.B.<",
      "..#>..S.",
    ]),
];
