import { crossingPlatform, inRange, supports, withinWorld } from "./collision";
import type { Island, Level, Point } from "./levels";
import { clamp, windAt } from "./wind";

export const stepSeconds = 1 / 60;
const ceiling = -56;

export type Controls = { axis: -1 | 0 | 1; held: boolean; pressed: boolean };
export type Cue = "jump" | "glide" | "land" | "token" | "checkpoint" | "fall" | "complete";

export type Player = Point & {
  vx: number;
  vy: number;
  direction: -1 | 1;
  ground?: Island;
  airTime: number;
  coyote: number;
  buffer: number;
  gliding: boolean;
  folding: number;
  landing: number;
  stride: number;
  wind: Point;
};

export type Game = {
  player: Player;
  previous: Point;
  ticks: number;
  tokens: Set<number>;
  checkpoint: boolean;
  checkpointRecovered: boolean;
  landingQualified: boolean;
  complete: boolean;
  recovery: number;
};

function spawnPlayer(level: Level, point: Point): Player {
  return {
    ...point, vx: 0, vy: 0, direction: 1,
    ground: level.islands.find((island) => island.y === point.y && supports(island, point.x)),
    airTime: 0, coyote: 0, buffer: 0, gliding: false, folding: 0, landing: 0, stride: 0,
    wind: { x: 0, y: 0 },
  };
}

export function createGame(level: Level): Game {
  return {
    player: spawnPlayer(level, level.spawn), previous: { ...level.spawn }, ticks: 0,
    tokens: new Set(), checkpoint: false, checkpointRecovered: false, landingQualified: false, complete: false, recovery: 0,
  };
}

export function simulate(game: Game, level: Level, input: Controls, cue: (event: Cue) => void) {
  if (game.complete) return;
  const dt = stepSeconds;
  game.ticks++;
  const p = game.player;
  game.previous.x = p.x;
  game.previous.y = p.y;

  if (game.recovery > 0) {
    game.recovery = Math.max(0, game.recovery - dt);
    if (game.recovery === 0) {
      const spawn = (game.checkpoint && level.checkpoint) || level.spawn;
      game.player = spawnPlayer(level, spawn);
      game.previous = { ...spawn };
    }
    return;
  }

  p.landing = Math.max(0, p.landing - dt);
  p.buffer = input.pressed ? 0.115 : Math.max(0, p.buffer - dt);
  p.coyote = p.ground ? 0.09 : Math.max(0, p.coyote - dt);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -550;
    p.ground = undefined;
    p.airTime = 0;
    p.coyote = 0;
    p.buffer = 0;
    cue("jump");
  }

  p.airTime = p.ground ? 0 : p.airTime + dt;
  const wasGliding = p.gliding;
  p.gliding = !p.ground && input.held && (wasGliding || (p.airTime >= 0.16 && p.vy >= -34));
  if (p.gliding && !wasGliding) cue("glide");
  p.folding = clamp(p.folding + dt * (p.gliding ? 8 : -12), 0, 1);
  p.wind = p.ground ? { x: 0, y: 0 } : windAt(level.winds, p.x, p.y - 22, game.ticks * dt);

  const target = input.axis * (p.ground ? 306 : p.gliding ? 301 : 294);
  const response = p.ground ? (input.axis ? 12 : 15) : input.axis ? (p.gliding ? 4.1 : 5.6) : 0.85;
  const acceleration = clamp((target - p.vx) * response, p.ground ? -2200 : -1200, p.ground ? 2200 : 1200);
  const sail = p.gliding ? 1 : 0.38;
  p.vx = clamp(p.vx + (acceleration + p.wind.x * sail) * dt, -465, 465);
  if (input.axis) p.direction = input.axis;
  p.stride += Math.abs(p.vx) * dt * 0.092;
  const nextX = withinWorld(p.x + p.vx * dt, level.width);
  if (nextX !== p.x + p.vx * dt) p.vx = 0;

  if (p.ground && !supports(p.ground, nextX)) p.ground = undefined;
  if (!p.ground) {
    if (!input.held && p.airTime < 0.39 && p.vy < -175) p.vy = -175;
    const gravity = p.gliding ? 335 : 1460;
    p.vy += (gravity + p.wind.y * sail) * dt;
    if (p.gliding && p.vy > 92) p.vy = Math.max(92, p.vy - 2650 * dt);
    p.vy = clamp(p.vy, -520, 790);
    const nextY = Math.max(ceiling, p.y + p.vy * dt);
    if (nextY === ceiling && p.vy < 0) p.vy = 0;
    const landing = crossingPlatform(level.islands, p, { x: nextX, y: nextY });

    if (landing) {
      const contactX = p.x + (nextX - p.x) * (landing.y - p.y) / (nextY - p.y);
      game.landingQualified = landing.y === level.goal.y && supports(landing, level.goal.x) &&
        contactX >= level.landing.start && contactX <= level.landing.end && p.vy <= 390 && Math.abs(p.vx) <= 395;
      if (p.vy > 50) {
        p.landing = 0.18;
        cue("land");
      }
      p.y = landing.y;
      p.vy = 0;
      p.ground = landing;
      p.gliding = false;
      p.airTime = 0;
    } else {
      p.y = nextY;
    }
  }

  p.x = nextX;
  if (p.y > level.bottom) {
    game.recovery = 0.30;
    game.checkpointRecovered ||= game.checkpoint;
    game.landingQualified = false;
    cue("fall");
    return;
  }

  for (const [index, token] of level.tokens.entries()) {
    if (!game.tokens.has(index) && inRange(token, p.x, p.y - 23, 33)) {
      game.tokens.add(index);
      cue("token");
    }
  }

  if (p.ground && level.checkpoint && !game.checkpoint && inRange(level.checkpoint, p.x, p.y, 34)) {
    game.checkpoint = true;
    cue("checkpoint");
  }

  if (p.ground && inRange(level.goal, p.x, p.y, 28)) {
    game.complete = true;
    cue("complete");
  }
}

export function hasPerfectLanding(game: Game) {
  return game.complete && game.landingQualified && !game.checkpointRecovered;
}

export function advanceClock(remainder: number, elapsed: number, tick: () => boolean) {
  let time = remainder + clamp(elapsed, 0, 0.1);
  while (time >= stepSeconds - 1e-9) {
    time -= stepSeconds;
    if (!tick()) return 0;
  }
  return Math.max(0, time);
}
