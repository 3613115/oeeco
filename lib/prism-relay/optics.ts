export type Direction = "north" | "east" | "south" | "west";
export type Light = "white" | "cyan" | "amber";
export type Orientation = "/" | "\\";
export type Point = readonly [column: number, row: number];

export type Cell = { at: Point } & (
  | { kind: "source"; direction: Direction; color: Light }
  | { kind: "mirror"; index: number }
  | { kind: "prism" }
  | { kind: "receiver"; color: Light }
  | { kind: "blocker" }
);

export type Board = { columns: number; rows: number; cells: readonly Cell[] };
export type Beam = { from: Point; to: Point; color: Light };

const steps: Record<Direction, Point> = {
  north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0],
};
const left: Record<Direction, Direction> = {
  north: "west", east: "north", south: "east", west: "south",
};
const reflection: Record<Orientation, Record<Direction, Direction>> = {
  "/": { north: "east", east: "north", south: "west", west: "south" },
  "\\": { north: "west", east: "south", south: "east", west: "north" },
};

export function reflect(direction: Direction, mirror: Orientation): Direction {
  return reflection[mirror][direction];
}

export function split(direction: Direction, color: Light): { direction: Direction; color: Light }[] {
  return color === "white"
    ? [{ direction, color: "cyan" }, { direction: left[direction], color: "amber" }]
    : [{ direction, color }];
}

export function pointKey(at: Point): string {
  return at.join(",");
}

export function trace(board: Board, orientations: readonly Orientation[]) {
  const cells = new Map(board.cells.map((cell) => [pointKey(cell.at), cell]));
  const beams: Beam[] = [];
  const lit = new Set<string>();
  const visited = new Set<string>();
  const pending = board.cells.flatMap((cell) => cell.kind === "source"
    ? [{ at: cell.at, direction: cell.direction, color: cell.color }]
    : []);
  let loopDetected = false;

  // Track each branch's ancestry separately so converging rays are not counted as loops.
  const rays = pending.map((ray) => ({ ...ray, ancestry: new Set<string>() }));
  for (let rayIndex = 0; rayIndex < rays.length; rayIndex++) {
    let { at, direction } = rays[rayIndex];
    const { color, ancestry } = rays[rayIndex];

    for (;;) {
      const state = `${pointKey(at)}:${direction}:${color}`;
      if (ancestry.has(state)) {
        loopDetected = true;
        break;
      }
      if (visited.has(state)) break;
      visited.add(state);
      ancestry.add(state);

      const [dx, dy] = steps[direction];
      const to: Point = [at[0] + dx, at[1] + dy];
      if (to[0] < 0 || to[0] >= board.columns || to[1] < 0 || to[1] >= board.rows) {
        beams.push({ from: at, to: [at[0] + dx / 2, at[1] + dy / 2], color });
        break;
      }

      const cell = cells.get(pointKey(to));
      if (cell?.kind === "blocker" || cell?.kind === "source") {
        beams.push({ from: at, to: [to[0] - dx * 0.28, to[1] - dy * 0.28], color });
        break;
      }
      beams.push({ from: at, to, color });
      at = to;

      if (cell?.kind === "receiver") {
        if (cell.color === color) lit.add(pointKey(cell.at));
        break;
      }
      if (cell?.kind === "mirror") direction = reflect(direction, orientations[cell.index]);
      if (cell?.kind === "prism" && color === "white") {
        for (const output of split(direction, color)) {
          rays.push({ ...output, at, ancestry: new Set(ancestry) });
        }
        break;
      }
    }
  }

  return { beams, lit, loopDetected };
}

export function isComplete(board: Board, lit: ReadonlySet<string>): boolean {
  const receivers = board.cells.filter((cell) => cell.kind === "receiver");
  return receivers.length > 0 && receivers.every(({ at }) => lit.has(pointKey(at)));
}
