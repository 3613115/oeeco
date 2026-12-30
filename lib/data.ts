import { hopscapeTitle } from "./hopscape/identity";

export type CategoryId = "all" | "game" | "tool" | "story" | "visual" | "ai";

export type Creator = {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  bio: string;
  followers: string;
};

export type Work = {
  id: string;
  title: string;
  type: string;
  category: Exclude<CategoryId, "all">;
  creatorId: string;
  creator?: Creator;
  cover: string;
  tags: string[];
  views: number;
  likes: number;
  collections: number;
  tryClicks: number;
  demoOpens: number;
  shares: number;
  tool: string;
  createdAt: string;
  publishedAt?: string;
  summary: string;
  detail: string;
  demoUrl?: string | null;
  nativeGame?: "reactor-td" | "prism-relay" | "updraft" | "little-harbor" | "hopscape" | "thimble-greens" | "glowtail";
  curation?: WorkCuration;
  comments: Array<[string, string, string]>;
  frame: "fishing" | "crm" | "story" | "garden" | "kitchen" | "clock" | "upload";
};

export type WorkCuration = {
  featured: boolean;
  rank: number | null;
  label: string | null;
};

export const categories: Array<[CategoryId, string]> = [
  ["all", "All Works"],
  ["game", "Games"],
  ["tool", "Tools"],
  ["story", "Interactive"],
  ["visual", "Visual"],
  ["ai", "AI Experiments"],
];

export const categoryLabels: Record<Exclude<CategoryId, "all">, string> = {
  game: "Game",
  tool: "Tool",
  story: "Interactive",
  visual: "Visual",
  ai: "AI Experiment",
};

export const creators: Record<string, Creator> = {
  mika: {
    id: "mika",
    name: "Mika",
    handle: "@mika",
    avatar: "/assets/avatar-mika.png",
    bio: "Turns tiny ideas into web experiments people can play with right away.",
    followers: "12.8k",
  },
  neo: {
    id: "neo",
    name: "Neo",
    handle: "@neo",
    avatar: "/assets/avatar-neo.png",
    bio: "Builds useful tools, small games, and playful systems with Codex.",
    followers: "8.4k",
  },
  yan: {
    id: "yan",
    name: "Yan",
    handle: "@yan",
    avatar: "/assets/avatar-yan.png",
    bio: "Collects interactive stories, visual pages, and AI-assisted workflows.",
    followers: "6.1k",
  },
  sol: {
    id: "sol",
    name: "Sol",
    handle: "@sol",
    avatar: "/assets/avatar-sol.png",
    bio: "Makes data visualization feel as direct and playful as a game.",
    followers: "4.9k",
  },
};

const oeecoStudio: Creator = {
  id: "oeeco-studio",
  name: "OEECO Studio",
  handle: "",
  avatar: "/icon.png",
  bio: "OEECO Studio designs original browser games. Its first release, Prism Relay, is a handcrafted optical puzzle about routing light through mirrors and prisms.",
  followers: "",
};

export const works: Work[] = [
  {
    id: "reactor-td",
    title: "REACTOR TD",
    type: "Game",
    category: "game",
    creatorId: oeecoStudio.id,
    creator: oeecoStudio,
    cover: "/assets/arcade/reactor-td.webp",
    tags: ["tower defense", "strategy", "single-player", "insects"],
    views: 0, likes: 0, collections: 0, tryClicks: 0, demoOpens: 0, shares: 0,
    tool: "Canvas 2D, JavaScript, Web Audio",
    createdAt: "2026-12-30",
    summary: "Micro Invasion pits your tiny towers against an army of ants and armored beetles. Bend their paths, split rolling shells and chain lightning across three gardens.",
    detail: "Pick a battlefield, then click or tap a tower and a patch of grass to build. Drag fences to lengthen the trail. Select a tower to upgrade it, then start the wave. Protect the golden seed on both routes in Swarm Assault. Press Space or tap Pause to plan. Choose Continue to resume a saved wave on this device.",
    nativeGame: "reactor-td",
    comments: [],
    frame: "garden",
  },
  {
    id: "glowtail", title: "GLOWTAIL", type: "Game", category: "game",
    creatorId: oeecoStudio.id, creator: oeecoStudio,
    cover: "/assets/arcade/glowtail.webp",
    tags: ["snake", "survival", "multiplayer", "arcade"],
    views: 0, likes: 0, collections: 0, tryClicks: 0, demoOpens: 0, shares: 0,
    tool: "Phaser 4, TypeScript, Colyseus, Dexie", createdAt: "2026-12-15",
    summary: "Guide a luminous serpent through five connected habitats. Grow in Solo, race the clock online or invite friends to a private arena.",
    detail: "Turn freely with the pointer, arrow keys or a drag. You can cross your own trail. Avoid rivals and the outer edge. Hold Space, the mouse button or Boost for 70% extra speed for up to 3 seconds. Energy recharges 10% per second off Boost. Timed gives you one life in five minutes.",
    nativeGame: "glowtail", comments: [], frame: "garden",
  },
  {
    id: "thimble-greens",
    title: "Thimble Greens",
    type: "Game",
    category: "game",
    creatorId: oeecoStudio.id,
    creator: oeecoStudio,
    cover: "/assets/arcade/thimble-greens.webp",
    tags: ["mini golf", "precision", "physics", "single-player"],
    views: 0,
    likes: 0,
    collections: 0,
    tryClicks: 0,
    demoOpens: 0,
    shares: 0,
    tool: "Next.js, React, TypeScript, Rapier 2D, Canvas 2D, Web Audio",
    createdAt: "2026-12-14",
    summary: "Play 36 miniature golf holes across three gardens. Finish Adventure to unlock Expert, ride a brass lift and time the final eclipse without a trajectory guide.",
    detail: "Press the white ball, pull back away from the target and release to putt. Pull farther for more power. Adventure shows your predicted path. Expert shows only the launch direction.",
    nativeGame: "thimble-greens",
    comments: [],
    frame: "garden",
  },
  {
    id: "hopscape",
    title: hopscapeTitle,
    type: "Game",
    category: "game",
    creatorId: oeecoStudio.id,
    creator: oeecoStudio,
    cover: "/assets/hopscape/cover.webp",
    tags: ["precision jumping", "arcade", "endless", "single-player"],
    views: 0,
    likes: 0,
    collections: 0,
    tryClicks: 0,
    demoOpens: 0,
    shares: 0,
    tool: "Next.js, React, TypeScript, Canvas 2D",
    createdAt: "2026-12-09",
    summary: "One More Jump. Guide Lantern Frog across 24 handcrafted levels in three moonlit worlds, or chase a high score in Endless. Play free in your browser.",
    detail: "Hold Space, click and hold, or press and hold inside the game. Release to jump. The next platform sets the direction, and how long you hold sets the distance. Aim for the gold band to land a Perfect.",
    nativeGame: "hopscape",
    comments: [],
    frame: "upload",
  },
  {
    id: "little-harbor",
    title: "Little Harbor",
    type: "Game",
    category: "game",
    creatorId: oeecoStudio.id,
    creator: oeecoStudio,
    cover: "/assets/cover-little-harbor.png",
    tags: ["management", "trading", "simulation", "single-player"],
    views: 0,
    likes: 0,
    collections: 0,
    tryClicks: 0,
    demoOpens: 0,
    shares: 0,
    tool: "Next.js, React, TypeScript, Canvas 2D",
    createdAt: "2026-12-08",
    summary: "Grow Cedar Bay from a fishing village into a commercial port. Schedule ships, trade cargo, build four berths, and keep operating in Free Play.",
    detail: "Choose a contract on the trade board, then schedule its ship in the Fleet tab and assign a compatible berth. Watch the cargo move, check the ledger after settlement, and reinvest in the facilities listed under Works.",
    nativeGame: "little-harbor",
    comments: [],
    frame: "upload",
  },
  {
    id: "updraft",
    title: "UPDRAFT",
    type: "Game",
    category: "game",
    creatorId: oeecoStudio.id,
    creator: oeecoStudio,
    cover: "/assets/cover-updraft.png",
    tags: ["platformer", "gliding", "wind", "single-player"],
    views: 0,
    likes: 0,
    collections: 0,
    tryClicks: 0,
    demoOpens: 0,
    shares: 0,
    tool: "Next.js, React, TypeScript, Canvas 2D",
    createdAt: "2026-12-08",
    summary: "Run, jump, and glide across 12 handcrafted sky routes. Ride updrafts, read crosswinds, and bring the light back to Stormline in this free browser game.",
    detail: "Run to the edge of an island before jumping. Keep the jump control held to open the glider near the top of the jump. Follow rising wind to gain height, or release the glider to descend onto a ledge. Land on the destination island and walk up to its beacon.",
    nativeGame: "updraft",
    comments: [],
    frame: "upload",
  },
  {
    id: "prism-relay",
    title: "Prism Relay",
    type: "Game",
    category: "game",
    creatorId: oeecoStudio.id,
    creator: oeecoStudio,
    cover: "/assets/cover-prism-relay.svg",
    tags: ["optical puzzles", "logic", "mirrors", "prisms"],
    views: 0,
    likes: 0,
    collections: 0,
    tryClicks: 0,
    demoOpens: 0,
    shares: 0,
    tool: "Next.js, React, TypeScript, SVG",
    createdAt: "2026-12-08",
    summary: "Rotate mirrors, split white light into cyan and amber, and restore every receiver in 24 handcrafted optical puzzles. Play free in your browser.",
    detail: "Follow the beam from its source to the first mirror. Turn the mirror 90° to redirect the beam, then trace the new path to the next piece. A blocker stops light. A prism sends cyan straight ahead and turns amber left relative to the incoming beam. Light every matching receiver to finish the level.",
    nativeGame: "prism-relay",
    comments: [],
    frame: "upload",
  },
];

export function getPublicCreatorName(displayName?: string | null, username?: string | null) {
  return [displayName, username]
    .map((value) => value?.trim())
    .find((value) => value && !/^@?user_[a-f0-9]+$/i.test(value) && value.toLowerCase() !== "oeeco creator") || "Creator";
}

export function getCreator(id: string) {
  return creators[id] || { id, name: "Creator", handle: "", avatar: creators.neo.avatar, bio: "", followers: "" };
}

export function creatorPath(creator: Creator) {
  const slug = creator.handle.replace(/^@/, "") || (creator.id === "oeeco-studio" ? creator.id : "");
  return slug ? "/creators/" + encodeURIComponent(slug) : null;
}

export function getWorkCreator(work: Work) {
  return work.creator || getCreator(work.creatorId);
}

export function getWorkCuration(work: Work): WorkCuration {
  return work.curation || { featured: false, rank: null, label: null };
}

export function getWork(id: string) {
  return works.find((work) => work.id === id);
}

export function isCategoryId(value: string): value is Exclude<CategoryId, "all"> {
  return ["game", "tool", "story", "visual", "ai"].includes(value);
}

export function formatNumber(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}m`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}
