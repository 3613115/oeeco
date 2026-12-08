import { chapters, levels } from "./levels";

export type Result = { ticks: number; tokens: number; perfect: boolean };
export type LevelRecord = { latest: Result; best: number; mostTokens: number; speed: boolean; perfect: boolean };
export type Progress = {
  version: 2;
  active: number | null;
  sound: boolean;
  legacyCloudbreakAccess: boolean;
  records: { [id: string]: LevelRecord };
};

export const storageKey = "oeeco.updraft.v2";
export const legacyKey = "oeeco.updraft.v1";
export const emptyProgress: Progress = { version: 2, active: null, sound: true, legacyCloudbreakAccess: false, records: {} };

const cloudbreak = levels.findIndex(({ id }) => id === "cloudbreak");
const targetSeconds: { [id: string]: number } = {
  "sunrise-isles": 23, "meadow-run": 22, "lift-off": 23, "beacon-ridge": 23,
  cloudbreak: 38, "crosswind-passage": 26, "cloud-ladder": 24, "split-current": 27,
  "storm-gate": 27, turbulence: 27, "eye-of-the-storm": 28, "lighthouse-run": 35,
};

export function speedTarget(index: number) {
  return targetSeconds[levels[index].id] * 60;
}

export function isUnlocked(progress: Progress, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= levels.length) return false;
  return index === 0 || (index === cloudbreak && progress.legacyCloudbreakAccess) ||
    !!progress.records[levels[index].id] || !!progress.records[levels[index - 1].id];
}

export function chapterProgress(progress: Progress, chapter: number) {
  const { start, end } = chapters[chapter];
  const routes = levels.slice(start, end);
  return {
    unlocked: routes.some((_, offset) => isUnlocked(progress, start + offset)),
    completed: routes.filter(({ id }) => !!progress.records[id]).length,
    tokens: routes.reduce((sum, { id }) => sum + (progress.records[id]?.mostTokens ?? 0), 0),
  };
}

export function medals(record?: LevelRecord) {
  return { speed: !!record?.speed, tokens: record?.mostTokens === 3, perfect: !!record?.perfect };
}

function valid(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function decode(text: string | null) {
  try { return object(JSON.parse(text ?? "null")); } catch { return undefined; }
}

function readRecords(saved: unknown, legacy: boolean): Progress["records"] {
  const records: Progress["records"] = {};
  const source = object(saved);
  for (const { id } of levels) {
    if (legacy && id !== "sunrise-isles" && id !== "cloudbreak") continue;
    const record = object(source?.[id]);
    const latest = object(record?.latest);
    if (!valid(latest?.ticks, 1, Number.MAX_SAFE_INTEGER) || !valid(latest?.tokens, 0, 3)) continue;
    if (!valid(record?.best, 1, latest.ticks) || !valid(record.mostTokens, latest.tokens, 3)) continue;

    records[id] = {
      latest: { ticks: latest.ticks, tokens: latest.tokens, perfect: !legacy && latest.perfect === true && record.perfect === true },
      best: record.best, mostTokens: record.mostTokens,
      speed: !legacy && record.speed === true,
      perfect: !legacy && record.perfect === true,
    };
  }
  return records;
}

export function decodeProgress(current: string | null, previous: string | null): { progress: Progress; migrated: boolean } {
  const saved = decode(current);
  if (saved?.version === 2 && object(saved.records)) {
    const progress: Progress = {
      ...emptyProgress,
      sound: typeof saved.sound === "boolean" ? saved.sound : true,
      legacyCloudbreakAccess: saved.legacyCloudbreakAccess === true,
      records: readRecords(saved.records, false),
    };
    if (typeof saved.active === "number" && isUnlocked(progress, saved.active)) progress.active = saved.active;
    return { progress, migrated: false };
  }

  const old = decode(previous);
  if (!old) return { progress: emptyProgress, migrated: false };
  const records = readRecords(old.records, true);
  const progress: Progress = {
    ...emptyProgress,
    active: old.active === 1 ? cloudbreak : old.active === 0 ? 0 : null,
    sound: typeof old.sound === "boolean" ? old.sound : true,
    legacyCloudbreakAccess: old.active === 1 || !!records.cloudbreak,
    records,
  };
  return { progress, migrated: true };
}

export function loadProgress(): Progress {
  try {
    const { progress, migrated } = decodeProgress(window.localStorage.getItem(storageKey), window.localStorage.getItem(legacyKey));
    if (migrated) saveProgress(progress);
    return progress;
  } catch {
    return emptyProgress;
  }
}

export function saveProgress(progress: Progress) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch {
    // The current session remains playable if persistent storage is unavailable.
  }
}

export function recordResult(progress: Progress, index: number, latest: Result): Progress {
  const id = levels[index].id;
  const previous = progress.records[id];
  const record: LevelRecord = {
    latest,
    best: Math.min(previous?.best ?? latest.ticks, latest.ticks),
    mostTokens: Math.max(previous?.mostTokens ?? 0, latest.tokens),
    speed: !!previous?.speed || latest.ticks <= speedTarget(index),
    perfect: !!previous?.perfect || latest.perfect,
  };
  return { ...progress, active: Math.min(index + 1, levels.length - 1), records: { ...progress.records, [id]: record } };
}

export function formatTime(ticks: number, precise = false) {
  const seconds = Math.floor(ticks / 60);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return precise ? `${clock}.${String(Math.floor(ticks % 60 * 100 / 60)).padStart(2, "0")}` : clock;
}
