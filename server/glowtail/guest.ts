import { createHash } from "node:crypto";
import { blank } from "../../lib/glowtail/progress";
import type { Identity } from "./store";

export function guestIdentity(guest: string): Identity {
  const key = createHash("sha256").update(guest).digest("hex").slice(0, 20);
  return {
    uid: "",
    key,
    name: "Wisp " + key.slice(0, 4).toUpperCase(),
    progress: blank(),
  };
}
