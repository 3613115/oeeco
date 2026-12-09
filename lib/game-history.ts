export const lastGameKey = "oeeco.last-game.v1";
const sent = new Map<string, string>();

// Called by game start/resume handlers. Opening a page or loading a frame never calls this.
export function gameStarted(id: string) {
  try {
    localStorage.setItem(lastGameKey, id);
  } catch {
    /* Storage is optional. */
  }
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
