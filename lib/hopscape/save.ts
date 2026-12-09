import { accuracyPercent, medal, type Run } from "./game";

export const SAVE_KEY = "oeeco.hopscape.v1";
export const spirits = [
  { id: "lantern", name: "Lantern Frog", color: "#b9ffdd", requirement: "Your first companion" },
  { id: "fox", name: "Little Fox", color: "#ffe0ae", requirement: "Complete Moon Garden" },
  { id: "rabbit", name: "Moon Rabbit", color: "#ebe9ff", requirement: "Collect 8 light fragments" },
  { id: "firefly", name: "Firefly Spirit", color: "#ecf29c", requirement: "Land 4 Perfects in a row" },
  { id: "star", name: "Star Spirit", color: "#ffc7b8", requirement: "Complete Lantern Town" },
  { id: "celestial", name: "Celestial Frog", color: "#d5c1ff", requirement: "Complete Celestial Shrine" },
] as const;
export type Spirit = typeof spirits[number]["id"];
export type Settings = { master: number; music: number; effects: number; muted: boolean; reduced: boolean };
export type Record = { score: number; medal: number; accuracy: number };
export type Save = {
  version: 1; tutorial: boolean; tutorialBest: number; levels: { [id: number]: Record }; fragments: number; claimed: string[];
  unlocked: Spirit[]; selected: Spirit; endless: number; endlessCombo: number; combo: number; settings: Settings;
};

export function freshSave(reduced = false): Save {
  return { version: 1, tutorial: false, tutorialBest: 0, levels: {}, fragments: 0, claimed: [], unlocked: ["lantern"], selected: "lantern",
    endless: 0, endlessCombo: 0, combo: 0, settings: { master: 0.65, music: 0.42, effects: 0.72, muted: false, reduced } };
}

export function nextLevel(save: Save) {
  let id = 1;
  while (id <= 24 && save.levels[id]) id++;
  return id;
}

function refreshUnlocks(save: Save): Save {
  const qualified = [true, !!save.levels[8], save.fragments >= 8, save.combo >= 4, !!save.levels[16], !!save.levels[24]];
  const unlocked = spirits.filter((spirit, index) => qualified[index] || save.unlocked.includes(spirit.id)).map(({ id }) => id);
  return { ...save, unlocked, selected: unlocked.includes(save.selected) ? save.selected : "lantern" };
}

type UnknownRecord = { [key: string]: unknown };
const object = (value: unknown): UnknownRecord => value && typeof value === "object" && !Array.isArray(value) ? value as UnknownRecord : {};
const number = (value: unknown, maximum = Number.MAX_SAFE_INTEGER) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(maximum, Math.floor(value))) : 0;
const volume = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

export function readSave(raw: string | null, reduced = false): Save {
  const base = freshSave(reduced);
  try {
    const source = object(raw === null ? null : JSON.parse(raw));
    if (source.version !== 1) return base;
    const stored = object(source.levels);
    for (let id = 1; id <= 24; id++) {
      const result = object(stored[id]);
      if (!number(result.medal, 3)) continue;
      base.levels[id] = { medal: number(result.medal, 3), score: number(result.score), accuracy: number(result.accuracy, 100) };
    }
    const settings = object(source.settings);
    base.settings = {
      master: volume(settings.master, base.settings.master), music: volume(settings.music, base.settings.music),
      effects: volume(settings.effects, base.settings.effects), muted: settings.muted === true,
      reduced: typeof settings.reduced === "boolean" ? settings.reduced : reduced,
    };
    base.tutorial = source.tutorial === true;
    base.tutorialBest = number(source.tutorialBest);
    base.endless = number(source.endless);
    base.endlessCombo = number(source.endlessCombo);
    base.combo = Math.max(base.endlessCombo, number(source.combo));
    base.fragments = number(source.fragments);
    if (Array.isArray(source.claimed)) {
      base.claimed = [...new Set(source.claimed.filter((key): key is string => typeof key === "string" && /^(?:[0-9]|1\d|2[0-4]):[1-6]$/.test(key)))];
    }
    base.unlocked = spirits.filter(({ id }) => Array.isArray(source.unlocked) && source.unlocked.includes(id)).map(({ id }) => id);
    const selected = spirits.find(({ id }) => id === source.selected);
    if (selected) base.selected = selected.id;
    return refreshUnlocks(base);
  } catch {
    return base;
  }
}

export function claim(save: Save, run: Run, platform: number): Save {
  const key = `${run.level}:${platform}`;
  if (run.mode !== "endless" && save.claimed.includes(key)) return save;
  return refreshUnlocks({ ...save, fragments: save.fragments + 1,
    claimed: run.mode === "endless" ? save.claimed : [...save.claimed, key] });
}

export function recordRun(save: Save, run: Run): Save {
  const combo = Math.max(save.combo, run.stats.combo);
  if (run.mode === "endless") {
    return refreshUnlocks({ ...save, combo, endless: Math.max(save.endless, run.stats.score),
      endlessCombo: Math.max(save.endlessCombo, run.stats.combo) });
  }
  if (!run.finish) return refreshUnlocks({ ...save, combo });
  if (run.mode === "tutorial") return refreshUnlocks({ ...save, tutorial: true, tutorialBest: Math.max(save.tutorialBest, run.stats.score), combo });
  const previous = save.levels[run.level];
  return refreshUnlocks({ ...save, combo, levels: { ...save.levels, [run.level]: {
    score: Math.max(previous?.score ?? 0, run.stats.score),
    medal: Math.max(previous?.medal ?? 0, medal(run.stats)),
    accuracy: Math.max(previous?.accuracy ?? 0, accuracyPercent(run.stats)),
  } } });
}
