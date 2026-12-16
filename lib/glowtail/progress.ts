import { names, type Result, type Burst } from "./core";
export function blank() {
  return {
    xp: 0,
    runs: 0,
    eaten: 0,
    gold: 0,
    crystals: 0,
    boosts: 0,
    kills: 0,
    regions: 0,
    peak: 0,
    seconds: 0,
    podium: 0,
    wins: 0,
    timed: 0,
    solo: 0,
  };
}
export type Progress = ReturnType<typeof blank>;
export const threshold = (level: number) =>
  Math.round(42 * (level - 1) ** 1.63);
export function level(p: Progress) {
  let i = 1;
  while (i < 20 && p.xp >= threshold(i + 1)) i++;
  return i;
}
export const awards: [keyof Progress, number, string, string][] = [
  ["runs", 1, "First light", "Finish a life"],
  ["runs", 10, "Ten trails", "Finish 10 lives"],
  ["runs", 50, "Old soul", "Finish 50 lives"],
  ["eaten", 10, "Forager", "Eat 10 pickups"],
  ["eaten", 100, "Full bloom", "Eat 100 pickups"],
  ["eaten", 1000, "Feast", "Eat 1,000 pickups"],
  ["gold", 1, "Sunrise", "Find a Golden Fruit"],
  ["gold", 25, "Orchard", "Find 25 Golden Fruit"],
  ["crystals", 1, "Refraction", "Find Crystal Energy"],
  ["crystals", 25, "Geode", "Find 25 crystals"],
  ["boosts", 1, "Tailwind", "Boost once"],
  ["boosts", 50, "Comet", "Boost 50 times"],
  ["peak", 150, "Hatchling", "Reach 150 mass"],
  ["peak", 300, "Emerald", "Reach 300 mass"],
  ["peak", 600, "Titan", "Reach 600 mass"],
  ["seconds", 60, "Steady", "Survive 1 minute"],
  ["seconds", 180, "Unbroken", "Survive 3 minutes"],
  ["seconds", 300, "Moonrise", "Survive 5 minutes"],
  ["regions", 31, "Wayfinder", "Visit all five regions"],
  ["kills", 1, "Cutoff", "Eliminate a rival"],
  ["kills", 25, "Guardian", "Earn 25 eliminations"],
  ["solo", 5, "Lone star", "Finish 5 Solo lives"],
  ["timed", 1, "Against time", "Finish a Timed match"],
  ["wins", 1, "Crowned", "Win a ranked match"],
];
export const earned = (p: Progress) =>
  awards.filter(([key, n]) => p[key] >= n).length;
export const skinRules = [
  "Starting skin",
  "Level 3",
  "Level 6",
  "Level 10",
  "10 ranked podiums",
  "5 ranked wins",
  "Visit every region",
  "Level 20 · 50 lives",
];
export const unlocked = (p: Progress, i: number) =>
  !!names[i] &&
  [
    true,
    level(p) >= 3,
    level(p) >= 6,
    level(p) >= 10,
    p.podium >= 10,
    p.wins >= 5,
    p.regions === 31,
    level(p) >= 20 && p.runs >= 50,
  ][i];
export function credit(p: Progress, r: Result, solo = false) {
  if (r.idle) return p;
  const next = { ...p };
  const scored = r.ranked && r.timed && r.points > 0;
  next.runs++;
  if (solo) next.solo++;
  if (r.timed) next.timed++;
  if (scored && r.rank <= 3) next.podium++;
  if (scored && r.rank === 1) next.wins++;
  for (const k of ["eaten", "gold", "crystals", "boosts", "kills"] as const)
    next[k] += r[k];
  next.regions |= r.regions;
  next.peak = Math.max(next.peak, r.peak);
  next.seconds = Math.max(next.seconds, r.seconds);
  const xp =
    5 +
    Math.floor(r.seconds / 6) +
    Math.min(60, Math.floor(r.eaten / 3)) +
    r.kills * 4 +
    Math.floor(Math.max(0, r.peak - 100) / 25) +
    (r.peak > p.peak ? 8 : 0) +
    (earned(next) - earned(p)) * 15 +
    (scored && r.rank === 1 ? 50 : 0);
  next.xp += r.private ? Math.min(5, Math.floor(r.seconds / 12)) : xp;
  return next;
}
// Offline and guest history can raise only noncompetitive personal milestones.
export function merge(p: Progress, b: Partial<Progress>) {
  const next = { ...p };
  for (const k of Object.keys(next) as (keyof Progress)[]) {
    if (k === "wins" || k === "podium") continue;
    const value = Number(b[k]);
    if (Number.isSafeInteger(value) && value >= 0 && value <= 10000000)
      next[k] = k === "regions" ? p[k] | (value & 31) : Math.max(p[k], value);
  }
  return next;
}
export const boardTitles = [
  "Timed points",
  "All-time mass",
  "Weekly mass",
  "Endless eliminations",
];
export type Board = { name: string; score: number }[][];
export type Lobby = {
  phase: "waiting" | "playing" | "finished";
  mode: "timed" | "endless";
  code: string;
  host: string;
  members: { id: string; name: string; registered: boolean; away: boolean }[];
  remaining: number;
  ranked: boolean;
  qualified: number;
};
export type Entry = {
  id: string;
  name: string;
  mass: number;
  dead: boolean;
  skin: number;
  ai: boolean;
  points: number;
};
export type Frame = {
  // Revision 2 is opt-in. Legacy clients still receive complete frames.
  ack?: number;
  input?: [number, boolean];
  life?: number[];
  exact?: [number, number];
  phaseMs?: number;
  pickups?: { reset?: boolean; add: number[]; remove: number[] };
  energy: number;
  exhausted: boolean;
  bursts?: Burst[];
  tick: number;
  focus: string;
  time: number;
  ranked: boolean;
  entries?: Entry[];
  bodies: number[][];
  ids: string[];
  food?: number[];
  stats?: number[];
  serverTime: number;
};
