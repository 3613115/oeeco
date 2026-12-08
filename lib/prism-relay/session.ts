import { levels, levelsPerChapter } from "./levels";
import { isComplete, trace, type Orientation } from "./optics";

export type Session = {
  level: number;
  orientations: readonly Orientation[];
  history: readonly number[];
  best: readonly (number | null)[];
  legacySplitAccess: boolean;
};

type Progress = Pick<Session, "best" | "legacySplitAccess">;

export function openLevel(level: number, progress?: Progress): Session {
  return {
    level, orientations: levels[level].initial, history: [],
    best: progress?.best ?? levels.map(() => null),
    legacySplitAccess: progress?.legacySplitAccess ?? false,
  };
}

function turn(orientations: Session["orientations"], index: number): Session["orientations"] {
  return orientations.map((value, mirror) => mirror === index ? (value === "/" ? "\\" : "/") : value);
}

export function moves(session: Session): number {
  return session.history.length;
}

export function rotate(session: Session, index: number): Session {
  const level = levels[session.level];
  if (session.orientations[index] === undefined || isComplete(level, trace(level, session.orientations).lit)) {
    return session;
  }

  const orientations = turn(session.orientations, index);
  const history = [...session.history, index];
  const best = [...session.best];
  if (isComplete(level, trace(level, orientations).lit)) {
    best[session.level] = Math.min(best[session.level] ?? Infinity, history.length);
  }
  return { ...session, orientations, history, best };
}

export function undo(session: Session): Session {
  const last = session.history.at(-1);
  return last === undefined ? session : {
    ...session,
    orientations: turn(session.orientations, last),
    history: session.history.slice(0, -1),
  };
}

export function reset(session: Session): Session {
  return openLevel(session.level, session);
}

export function isUnlocked(level: number, progress?: Progress | null): boolean {
  return Boolean(levels[level]) && (level === 0 || progress?.best[level] != null ||
    progress?.best[level - 1] != null || (level === levelsPerChapter && progress?.legacySplitAccess === true));
}

export function hasProgress(session: Session | null): session is Session {
  return session !== null && (session.history.length > 0 || session.best.some((score) => score !== null));
}

export function stars(moves: number, par: number): number {
  if (moves <= par) return 3;
  return moves <= par + 2 ? 2 : 1;
}

export function encodeProgress(session: Session): string {
  const { level, history, best, legacySplitAccess } = session;
  return JSON.stringify({ version: 2, level, history, best, legacySplitAccess });
}

function isScore(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value > 0);
}

function restore(level: number, history: unknown[], progress: Progress): Session | null {
  if (!isUnlocked(level, progress) || !history.every((index): index is number =>
    typeof index === "number" && Number.isInteger(index) && levels[level].initial[index] !== undefined)) {
    return null;
  }
  const initial = openLevel(level, progress);
  return { ...initial, history, orientations: history.reduce(turn, initial.orientations) };
}

export function decodeProgress(raw: string | null): Session | null {
  if (raw === null) return null;
  try {
    const data = JSON.parse(raw);
    if (!Number.isInteger(data?.level) || !Array.isArray(data.history) ||
      !Array.isArray(data.best) || !data.best.every(isScore)) return null;

    if (data.version === 2 && data.best.length === levels.length && typeof data.legacySplitAccess === "boolean") {
      return restore(data.level, data.history, { best: data.best, legacySplitAccess: data.legacySplitAccess });
    }

    if (data.version === 1 && data.best.length === 3 && data.level >= 0 && data.level <= 2) {
      const legacyLevels = [0, 1, levelsPerChapter];
      const best = levels.map((): number | null => null);
      legacyLevels.forEach((level, index) => { best[level] = data.best[index]; });
      // The prototype indexed the lower mirror before the upper one on The Turning Point.
      const history = data.level === 1 ? data.history.map((index: unknown) => index === 0 ? 1 : index === 1 ? 0 : index) : data.history;
      return restore(legacyLevels[data.level], history, { best, legacySplitAccess: data.best[1] !== null });
    }
  } catch { /* Ignore invalid or incompatible saved data. */ }
  return null;
}
