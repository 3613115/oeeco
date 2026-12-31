// Local integration point only. No identifiers, search text, storage or requests.
type ArcadeEvent =
  | { kind: "card"; id: string; source: string }
  | { kind: "detail" | "start" | "return" | "recent"; id: string }
  | { kind: "search"; count: number };

export function arcadeEvent(detail: ArcadeEvent) {
  window.dispatchEvent(new CustomEvent("oeeco:arcade", { detail }));
}
