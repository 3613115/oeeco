import { arcadeEvent } from "./arcade-events";

export const lastGameKey = "oeeco.last-game.v1";
export const recentGameKey = "oeeco.recent-games.v1";
const sent = new Map<string, string>();

// Called by game start/resume handlers. Opening a page or loading a frame never calls this.
export function gameStarted(id: string) {
  try {
    const previous = localStorage.getItem(lastGameKey);
    localStorage.setItem(lastGameKey, id);
    const history = JSON.parse(localStorage.getItem(recentGameKey) || "[]");
    const ids = [id,previous,...(Array.isArray(history) ? history : [])].filter(value => typeof value === "string");
    localStorage.setItem(recentGameKey, JSON.stringify([...new Set(ids)].slice(0,20)));
  } catch {
    /* Storage is optional. */
  }
  arcadeEvent({ kind: "start", id });
  window.dispatchEvent(new Event("oeeco-game-start"));
  const day = new Date().toISOString().slice(0, 10);
  if (sent.get(id) === day) return;
  sent.set(id, day);
  void fetch(`/api/games/${encodeURIComponent(id)}/start`, {
    method: "POST",
    keepalive: true,
  })
    .then((response) => {
      if (!response.ok) sent.delete(id);
    })
    .catch(() => sent.delete(id));
}
