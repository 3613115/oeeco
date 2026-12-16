import assert from "node:assert/strict";

// Bootstrap only. Never infer a previous release from a random deployment in the list.
export const baseline = "ff0dd9e3e1bd4de7c77ed25eb528d910f35a885f";
const serverBaseline = "e32632f3-b8f7-4cd8-9983-90c0a1e079e1";

export function previousFor(target, live, history) {
  if (target === "web") return live;
  const known = history.find(r => r.next.id === live.id && r.status === "healthy");
  if (known) return known.next;
  assert.equal(live.id, serverBaseline, "Unknown live build. Restore the matching release receipts first");
  return { id: live.id, sha: baseline, env: {} };
}

export function rollbackTo(opts, live, history) {
  assert.equal(opts.rollback, live.id, "Stale rollback request");
  const last = history.find(r => r.next.id === live.id && r.previous?.id &&
    (r.status === "healthy" || r.status === "checking" || r.failedAt === "checking"));
  assert(last && last.game === opts.game && last.target === opts.target, "No matching rollback receipt");
  assert(!last.fromUnhealthy, "Refusing to restore a previously failed deployment");
  assert.notEqual(last.previous.id, live.id);
  if (live.sha) assert.equal(last.next.sha, live.sha, "Live source mismatch");
  return last;
}
