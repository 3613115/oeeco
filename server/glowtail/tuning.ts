import { createHash } from "node:crypto";
import { RULES } from "../../lib/glowtail/core";

// Only settings the server can change without invalidating Solo, prediction,
// fixed-rate history, the wire format or the published ranking criteria.
export const bounds = {
  WAIT_SECONDS: [RULES.wait, 10, 90],
  COUNTDOWN_SECONDS: [RULES.countdown, 3, 30],
  RECONNECT_SECONDS: [RULES.grace, 15, 45],
  MESSAGES_PER_SECOND: [72, 60, 120],
  REACTION_MS: [1000, 500, 5000],
  REPORT_MS: [5000, 3000, 30000],
  ACTION_MS: [150, 100, 500],
} as const;

type Setting = keyof typeof bounds;
export function readTuning(env: Record<string, string | undefined>) {
  const result = {} as Record<Setting, number>;
  for (const name of Object.keys(env)) {
    if (name.startsWith("GLOW_TUNE_") && !Object.hasOwn(bounds, name.slice(10)))
      throw Error("Unknown GLOW_TUNE_ setting");
  }
  for (const key of Object.keys(bounds) as Setting[]) {
    const [base, min, max] = bounds[key];
    const name = "GLOW_TUNE_" + key;
    const value = env[name] ?? String(base);
    if (!/^[1-9][0-9]*$/.test(value) || Number(value) < min || Number(value) > max)
      throw Error(`${name} requires an integer in [${min}, ${max}]`);
    result[key] = Number(value);
  }
  if (result.COUNTDOWN_SECONDS > result.WAIT_SECONDS)
    throw Error("Countdown exceeds the public lobby wait");
  return Object.freeze(result);
}

export const fingerprint = (values: ReturnType<typeof readTuning>) =>
  createHash("sha256").update(JSON.stringify(values)).digest("hex").slice(0, 16);
