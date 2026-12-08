import assert from "node:assert/strict";
import { test } from "node:test";
import { chapters, levels, levelsPerChapter } from "./levels";
import { isComplete, pointKey, reflect, split, trace, type Board, type Direction, type Orientation } from "./optics";
import { decodeProgress, encodeProgress, hasProgress, isUnlocked, moves, openLevel, reset, rotate, stars, undo } from "./session";

const progressWith = (...scores: (number | null)[]) => ({
  best: levels.map((_, index) => scores[index] ?? null), legacySplitAccess: false,
});

test("all four chapters contain six distinct authored boards and hints", () => {
  assert.equal(chapters.length, 4);
  assert.equal(levelsPerChapter, 6);
  assert.equal(levels.length, 24);
  for (const item of [levels.map((level) => level.title), levels.map((level) => level.hint), levels.map((level) => JSON.stringify(level.cells))]) {
    assert.equal(new Set(item).size, 24);
  }
});

for (const [index, level] of levels.entries()) {
  test(`${index + 1}. ${level.title} starts unsolved and solves at minimum par through player turns`, () => {
    const initial = openLevel(index);
    const start = trace(level, initial.orientations);
    assert.equal(isComplete(level, start.lit), false);
    assert.equal(start.loopDetected, false);
    const turns = level.solution.flatMap((orientation, mirror) => orientation === initial.orientations[mirror] ? [] : [mirror]);
    const solved = turns.reduce(rotate, initial);
    const result = trace(level, solved.orientations);
    assert.equal(isComplete(level, result.lit), true);
    for (const cell of level.cells) {
      if (cell.kind === "receiver") {
        assert.ok(result.lit.has(pointKey(cell.at)));
        assert.ok(result.beams.some((beam) => pointKey(beam.to) === pointKey(cell.at) && beam.color === cell.color));
      }
    }
    assert.equal(result.loopDetected, false);
    assert.equal(moves(solved), level.par);
    assert.equal(stars(moves(solved), level.par), 3);
    assert.equal(solved.best[index], level.par);
    assert.deepEqual(solved.orientations, level.solution);
    if (index + 1 < levels.length) assert.equal(isUnlocked(index + 1, solved), true);

    // Any shorter solution would need fewer final mirror differences.
    // Check the whole board state space, regardless of turn order.
    let optimalSolutions = 0;
    for (let mask = 0; mask < 2 ** initial.orientations.length; mask++) {
      let cost = 0;
      const orientation = initial.orientations.map((value, mirror): Orientation => {
        if ((mask & (1 << mirror)) === 0) return value;
        cost++;
        return value === "/" ? "\\" : "/";
      });
      const configuration = trace(level, orientation);
      assert.equal(configuration.loopDetected, false, `Optical loop in configuration ${mask}`);
      if (isComplete(level, configuration.lit)) {
        assert.ok(cost >= level.par, `Cheaper solution at ${cost} moves`);
        if (cost === level.par) optimalSolutions++;
      }
    }
    assert.equal(optimalSolutions, 1);
  });
}

test("a mirror reflects all four incoming directions in both orientations", () => {
  const directions: Direction[] = ["north", "east", "south", "west"];
  assert.deepEqual(directions.map((direction) => reflect(direction, "/")), ["east", "north", "west", "south"]);
  assert.deepEqual(directions.map((direction) => reflect(direction, "\\")), ["west", "south", "east", "north"]);
});

test("the prism sends cyan straight and amber left relative to the incoming beam", () => {
  assert.deepEqual(split("east", "white"), [{ direction: "east", color: "cyan" }, { direction: "north", color: "amber" }]);
  assert.deepEqual(split("south", "white"), [{ direction: "south", color: "cyan" }, { direction: "east", color: "amber" }]);
  assert.deepEqual(split("west", "amber"), [{ direction: "west", color: "amber" }]);
  assert.deepEqual(split("north", "cyan"), [{ direction: "north", color: "cyan" }]);
});

test("one prism branch can loop while the other reaches its receiver", () => {
  const board: Board = {
    columns: 4, rows: 4,
    cells: [
      { at: [2, 0], kind: "source", direction: "south", color: "white" },
      { at: [2, 1], kind: "prism" },
      { at: [1, 1], kind: "mirror", index: 0 },
      { at: [3, 1], kind: "mirror", index: 1 },
      { at: [3, 3], kind: "mirror", index: 2 },
      { at: [1, 3], kind: "mirror", index: 3 },
      { at: [2, 2], kind: "receiver", color: "cyan" },
    ],
  };
  const result = trace(board, ["/", "\\", "/", "\\"]);
  assert.equal(result.loopDetected, true);
  assert.equal(result.beams.filter((beam) => beam.color === "amber").length, 8);
  assert.deepEqual([...result.lit], ["2,2"]);
});

test("converging beams do not signal a loop", () => {
  const board: Board = {
    columns: 4, rows: 3,
    cells: [
      { at: [0, 1], kind: "source", direction: "east", color: "amber" },
      { at: [1, 0], kind: "source", direction: "south", color: "white" },
      { at: [1, 1], kind: "prism" },
      { at: [1, 2], kind: "receiver", color: "cyan" },
      { at: [3, 1], kind: "receiver", color: "amber" },
    ],
  };
  const result = trace(board, []);
  assert.equal(result.loopDetected, false);
  assert.deepEqual([...result.lit].sort(), ["1,2", "3,1"]);
  assert.equal(result.beams.filter((beam) => beam.color === "amber").length, 3);
});

test("receivers require the right color and a blocker stops the ray", () => {
  const board: Board = {
    columns: 4, rows: 2,
    cells: [
      { at: [0, 0], kind: "source", direction: "east", color: "cyan" },
      { at: [2, 0], kind: "receiver", color: "amber" },
      { at: [3, 0], kind: "receiver", color: "cyan" },
      { at: [0, 1], kind: "source", direction: "east", color: "white" },
      { at: [2, 1], kind: "blocker" },
      { at: [3, 1], kind: "receiver", color: "white" },
    ],
  };
  const result = trace(board, []);
  assert.equal(result.lit.size, 0);
  assert.equal(result.beams.length, 4);
  assert.equal(isComplete(board, result.lit), false);
});

test("undo restores exact orientations and move count while reset restores the initial attempt", () => {
  const initial = openLevel(1);
  const first = rotate(initial, 0);
  assert.equal(moves(first), 1);
  assert.deepEqual(undo(first), initial);
  assert.deepEqual(reset(first), initial);
  const solved = rotate(first, 1);
  assert.deepEqual(undo(solved), { ...first, best: solved.best });
  assert.deepEqual(reset(solved), { ...initial, best: solved.best });
  assert.deepEqual(rotate(solved, 0), solved);
  assert.deepEqual(rotate(initial, -1), initial);
});

test("only undo removes a move and stars track par without losing a better result", () => {
  const initial = openLevel(1, progressWith(1, 2));
  const solved = [0, 0, 0, 1].reduce(rotate, initial);
  assert.equal(moves(solved), 4);
  assert.equal(stars(4, 2), 2);
  assert.equal(stars(6, 2), 1);
  assert.equal(solved.best[1], 2);
});

test("storage restores the active level, orientations, undo history, and scores", () => {
  const session = rotate(openLevel(1, progressWith(1)), 1);
  assert.deepEqual(decodeProgress(encodeProgress(session)), session);
  assert.deepEqual(undo(decodeProgress(encodeProgress(session))!), undo(session));
  assert.equal(decodeProgress("invalid json"), null);
  assert.equal(decodeProgress(encodeProgress(openLevel(2))), null);
});

test("fresh and reset attempts yield no Continue until genuine progress exists", () => {
  assert.equal(hasProgress(null), false);
  assert.equal(hasProgress(openLevel(0)), false);
  assert.equal(hasProgress(rotate(openLevel(0), 0)), true);
  assert.equal(hasProgress(reset(rotate(openLevel(1), 0))), false);
  assert.equal(hasProgress(reset(openLevel(0, progressWith(1)))), true);
  assert.equal(isUnlocked(6, progressWith(1, 2)), false);
  assert.equal(isUnlocked(6, progressWith(1, 2, 3, 2, 3, 3)), true);
});

test("version 1 scores and attempts migrate without losing unlocks or reassigning stars", () => {
  const migrate = (level: number, history: number[], best: (number | null)[]) =>
    decodeProgress(JSON.stringify({ version: 1, level, history, best }))!;
  const turningPoint = migrate(1, [0], [1, null, null]);
  assert.deepEqual(turningPoint.history, [1]);
  assert.deepEqual(turningPoint.orientations, ["\\", "/"]);
  assert.deepEqual(undo(turningPoint).orientations, levels[1].initial);
  const legacy = migrate(2, [0], [1, 2, 1]);
  assert.equal(legacy.level, 6);
  assert.equal(legacy.best[2], null);
  assert.equal(legacy.best[6], 1);
  assert.equal(isUnlocked(7, legacy), true);
  const unfinished = migrate(2, [], [1, 2, null]);
  assert.equal(isUnlocked(6, unfinished), true);
  assert.equal(isUnlocked(7, unfinished), false);
  assert.deepEqual(decodeProgress(encodeProgress(unfinished)), unfinished);
});
