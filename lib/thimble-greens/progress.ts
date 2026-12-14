import { ADVENTURE, courses, pars } from "./courses";
import {
  deckCenter,
  distance,
  fresh,
  limit,
  stable,
  surface,
  type Round,
} from "./physics";
export const key = "oeeco.thimble-greens.v1";
export const awards = [
  "First bloom",
  "Ace in the hole",
  "Off the rail",
  "Through the looking glass",
  "Dry shoes",
  "Solar return",
  "Under the stars",
  "Gilded garden",
  "Expert Course Complete",
  "No Guide",
  "Expert Gold",
  "Grand Champion",
];
export const criteria = [
  "Finish a hole",
  "Sink a first putt",
  "Finish after a bank",
  "Complete a portal hole",
  "Clear Floating Causeway without a splash",
  "Wake the sun and finish",
  "Complete Adventure",
  "Earn three Adventure gold medals",
  "Finish all 18 Expert holes",
  "Finish Expert without a guide",
  "Earn three Expert gold medals",
  "Finish all 36 holes",
];
export type Save = {
  version: 1;
  best: number[];
  expertUnlocked: boolean;
  // Per-hole completion records are written only on a legal unassisted sink.
  expertRounds: ({ id: number; score: number; assisted: false } | null)[];
  earned: boolean[];
  music: boolean;
  sound: boolean;
  next: number;
  active?: { i: number; lie: Round };
};
export const empty = (): Save => ({
  version: 1,
  best: Array(courses.length).fill(0),
  expertUnlocked: false,
  expertRounds: Array(18).fill(null),
  earned: awards.map(() => false),
  music: true,
  sound: true,
  next: 0,
});
export function medal(save: Save, w: number) {
  const scores = save.best.slice(w * 6, w * 6 + 6);
  const total = scores.reduce((a, b) => a + b, 0);
  return scores.length !== 6 || !scores.every(Boolean)
    ? ""
    : total <= pars[w]
      ? "Gold"
      : total <= pars[w] + 3
        ? "Silver"
        : "Bronze";
}
export function result(strokes: number, par: number) {
  return strokes === 1
    ? "Hole-in-One"
    : strokes <= par - 2
      ? "Eagle"
      : strokes === par - 1
        ? "Birdie"
        : strokes === par
          ? "Par"
          : strokes === par + 1
            ? "Bogey"
            : "+" + (strokes - par);
}
const adventureDone = (best: number[]) =>
  best.slice(0, ADVENTURE).filter(Boolean).length === ADVENTURE;
export function canPlay(save: Save, i: number) {
  return (
    Number.isInteger(i) &&
    !!courses[i] &&
    (i < ADVENTURE || adventureDone(save.best))
  );
}
function completion(save: Save) {
  const gold = (start: number) =>
    [0, 1, 2].every((j) => medal(save, j + start) === "Gold");
  const eligible =
    save.expertUnlocked &&
    save.expertRounds.length === 18 &&
    save.expertRounds.every(
      (r, j) =>
        r &&
        r.id === 19 + j &&
        r.score === save.best[18 + j] &&
        r.assisted === false &&
        r.score > 0,
    );
  return [
    save.expertUnlocked,
    save.expertUnlocked && gold(0),
    eligible,
    eligible,
    eligible && gold(3),
    eligible && adventureDone(save.best),
  ];
}
export function finish(prev: Save, i: number, s: Round): Save {
  if (
    !canPlay(prev, i) ||
    s.mode !== "sunk" ||
    !Number.isInteger(s.strokes) ||
    s.strokes < 1 ||
    s.strokes > limit(courses[i]) ||
    distance(s.x, s.y, courses[i].cup) !== 0
  )
    return prev;
  const best = prev.best.slice();
  best[i] = Math.min(best[i] || Infinity, s.strokes);
  const next = best.findIndex((n) => !n);
  const gardenStart = i - (i % 6);
  const remaining = best.findIndex(
    (n, j) => !n && j >= gardenStart && j < gardenStart + 6,
  );
  const expertRounds = prev.expertRounds.slice();
  if (i >= ADVENTURE && courses[i].expert)
    expertRounds[i - ADVENTURE] = {
      id: i + 1,
      score: best[i],
      assisted: false,
    };
  const data = {
    ...prev,
    expertRounds,
    expertUnlocked: adventureDone(best),
    best,
    active: undefined,
    next: remaining >= 0 ? remaining : Math.max(0, next),
  };
  const flags = [
    true,
    s.strokes === 1,
    s.banked,
    s.ported,
    i === 15 && !s.penalties,
    !!courses[i].eclipse && s.open,
    ...completion(data),
  ];
  return { ...data, earned: prev.earned.map((v, j) => v || flags[j]) };
}
export function decode(raw: string | null): Save | null {
  try {
    const v = JSON.parse(raw || "null");
    if (
      v?.version !== 1 ||
      !Array.isArray(v.best) ||
      ![ADVENTURE, courses.length].includes(v.best.length)
    )
      return null;
    const out = empty();
    out.best = courses.map((h, i) =>
      Number.isInteger(v.best[i]) && v.best[i] > 0 && v.best[i] <= limit(h)
        ? v.best[i]
        : 0,
    );
    out.expertUnlocked = adventureDone(out.best);
    for (let j = 0; j < 18; j++) {
      const r = v.expertRounds?.[j],
        i = ADVENTURE + j;
      if (
        out.expertUnlocked &&
        r?.id === i + 1 &&
        r.assisted === false &&
        r.score === out.best[i] &&
        r.score > 0
      )
        out.expertRounds[j] = { id: i + 1, score: r.score, assisted: false };
      else out.best[i] = 0;
    }
    const eligible = completion(out);
    out.earned = awards.map(
      (_, j) => v.earned?.[j] === true && (j < 6 || eligible[j - 6]),
    );
    out.next = canPlay(out, v.next)
      ? v.next
      : Math.max(
          0,
          out.best.findIndex((n) => !n),
        );
    if (out.expertUnlocked && v.best.length === ADVENTURE && !v.active)
      out.next = ADVENTURE;
    out.music = v.music !== false;
    out.sound = v.sound !== false;
    const i = v.active?.i,
      s = v.active?.lie;
    const ride = s?.ride,
      deck = courses[i]?.decks?.[ride?.index];
    const riding =
      deck &&
      Number.isInteger(ride.index) &&
      Array.isArray(ride.offset) &&
      ride.offset.length === 2 &&
      ride.offset.every(Number.isFinite) &&
      Math.hypot(...ride.offset) <= deck.r - 11 + 0.0001 &&
      Number.isFinite(s.time) &&
      distance(
        s.x - ride.offset[0],
        s.y - ride.offset[1],
        deckCenter(deck, s.time),
      ) < 0.001;
    if (
      canPlay(out, i) &&
      s?.mode === "ready" &&
      Number.isInteger(s.strokes) &&
      s.strokes >= 0 &&
      s.strokes < limit(courses[i]) &&
      Number.isInteger(s.penalties) &&
      s.penalties >= 0 &&
      s.penalties <= s.strokes &&
      Number.isFinite(s.time) &&
      s.time >= 0 &&
      s.time < 1e7 &&
      typeof s.x === "number" &&
      typeof s.y === "number" &&
      (riding || stable(courses[i], s.x, s.y, s.open === true))
    ) {
      out.active = {
        i,
        lie: {
          ...fresh(courses[i]),
          ride: riding ? { index: ride.index, offset: ride.offset } : undefined,
          x: s.x,
          y: s.y,
          surface: surface(courses[i], s.x, s.y, s.time).kind,
          origin: [s.x, s.y],
          rest: [s.x, s.y],
          // V1 saves from the first release store only a scalar angle.
          orientation:
            Array.isArray(s.orientation) &&
            s.orientation.length === 4 &&
            s.orientation.every(Number.isFinite) &&
            Math.abs(Math.hypot(...s.orientation) - 1) < 0.001
              ? s.orientation
              : [0, 0, 0, 1],
          strokes: s.strokes,
          time: s.time,
          penalties: s.penalties,
          open: s.open === true,
          ported: s.ported === true,
          banked: s.banked === true,
        },
      };
    }
    return out;
  } catch {
    return null;
  }
}
export function load() {
  try {
    return (
      decode(localStorage.getItem(key)) ??
      decode(localStorage.getItem(key + ".backup")) ??
      empty()
    );
  } catch {
    return empty();
  }
}
export function write(save: Save) {
  try {
    const text = JSON.stringify(save);
    localStorage.setItem(key, text);
    localStorage.setItem(key + ".backup", text);
    return true;
  } catch {
    return false;
  }
}
