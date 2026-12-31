import type { GameCardData } from "./game-catalog";

export const dodgeId = "2945fae1-c5c1-4943-80a0-6534bbca3bcd";
type Slot = "feature" | "scene" | "action" | "more";
interface Pick {
  slot: Slot;
  label: string;
  caption: string;
  styles: string[];
  aliases: string;
  pitch?: string;
}

// Insertion order determines priority within each slot. Art is resolved by asGame.
export const picks: Record<string, Pick> = {
  glowtail: { slot: "feature", label: "Play with friends", caption: "Snake arena", styles: ["Multiplayer", "Action"], aliases: "friends private room snake io battle solo", pitch: "Create a private snake arena. Invite your friends and race." },
  "reactor-td": { slot: "scene", label: "Plan a defense", caption: "Tower defense", styles: ["Strategy"], aliases: "td defence maze path towers garden bugs", pitch: "Drag fences to reroute the swarm and protect the golden seed." },
  "thimble-greens": { slot: "scene", label: "Play a round", caption: "Mini golf", styles: ["Sports", "Physics"], aliases: "miniature putt putting minigolf 36 holes", pitch: "Pull back and putt through 36 holes in three gardens." },
  "little-harbor": { slot: "scene", label: "Build at your pace", caption: "Port management", styles: ["Management", "Strategy"], aliases: "harbour port ships trade tycoon simulator", pitch: "Schedule ships and grow a fishing village into a busy port." },
  hopscape: { slot: "action", label: "Jump by moonlight", caption: "Precision jumping", styles: ["Action", "Platformer"], aliases: "frog jump hopping charge one button" },
  updraft: { slot: "action", label: "Ride the wind", caption: "Glide & explore", styles: ["Action", "Platformer"], aliases: "glide glider wind jumping side scrolling" },
  [dodgeId]: { slot: "action", label: "Test your reflexes", caption: "30-second reflex", styles: ["Action", "Arcade"], aliases: "one tap single button switch quick reflex" },
  "7add86fa-5c55-463b-91d7-c0af374f0eb3": { slot: "action", label: "Dodge the hazards", caption: "Arcade survival", styles: ["Action", "Arcade"], aliases: "dash survive avoid reflex" },
  "prism-relay": { slot: "more", label: "Bend the light", caption: "Light puzzles", styles: ["Puzzle"], aliases: "light reflection laser beam colour mirror prism" },
  "8fcc2f29-d387-4a17-9ca9-872b4476a3b3": { slot: "more", label: "Bring cargo home", caption: "Space physics", styles: ["Physics", "Arcade"], aliases: "space ship gravity orbit tow" },
  "407db0b3-2fcb-44ce-a237-50831aa69ebe": { slot: "more", label: "Collect energy", caption: "Idle clicker", styles: ["Idle", "Management"], aliases: "click tap incremental upgrades" },
};

export function stylesFor(game: GameCardData) {
  return picks[game.id]?.styles ?? game.tags;
}

export function arrangeGames(games: GameCardData[]) {
  const pool = new Map(games.map(game => [game.id, game]));
  function take(slot: Slot, limit = Infinity) {
    const result: GameCardData[] = [];
    for (const [id, pick] of Object.entries(picks)) {
      const game = pool.get(id);
      if (!game || pick.slot !== slot) continue;
      result.push(game);
      pool.delete(id);
      if (result.length === limit) break;
    }
    return result;
  }
  const hero = take("feature", 1)[0] ?? take("scene", 1)[0] ?? games[0];
  if (hero) pool.delete(hero.id);
  const scenes = take("scene", 3);
  const action = take("action");
  const more = take("more");
  for (const game of pool.values()) {
    if (game.tags.some(tag => /^(action|platformer|arcade)$/i.test(tag))) action.push(game);
    else more.push(game);
  }
  return { hero, scenes, action, more };
}

const tokens = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
export function searchGames(games: GameCardData[], query: string) {
  const terms = tokens(query).filter(word => !/^(play|games?|free|browser|online|a|the|to|with|and|no|download|sign|up)$/.test(word));
  const matches = games.map(game => {
    const pick = picks[game.id];
    const text = tokens([game.title, pick?.label, ...game.tags, ...stylesFor(game), pick?.aliases, pick?.caption, game.summary].join(" "));
    const score = terms.filter(term => text.some(word => word.startsWith(term) || word === term.replace(/s$/, ""))).length;
    return { game, score };
  });
  return {
    results: matches.filter(row => row.score === terms.length).map(row => row.game),
    suggestions: matches.sort((a,b) => b.score - a.score).slice(0, 3).map(row => row.game),
  };
}
