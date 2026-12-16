import { randomBytes } from "node:crypto";
import type { Client } from "@colyseus/core";
import type { WebSocket } from "ws";
import { Arena } from "./arena";
import { CollisionHistory, LinkBudget, type SteeringReceipt } from "./rewind";
import type { World } from "../../lib/glowtail/core";

// Only instantiated by the loopback guest launcher. No normal launcher imports
// this module. Limits are never read from matchmaking options or room messages.
export const candidateWindowMs = 100;
class Probe {
  readonly budget = new LinkBudget();
  private token?: Buffer;
  private sent = 0;
  private timer: ReturnType<typeof setInterval>;
  private pong = (data: Buffer) => {
    if (!this.token || !this.token.equals(data)) return;
    this.token = undefined;
    const now = performance.now();
    this.budget.observe(now - this.sent, now);
  };
  constructor(private socket: WebSocket) {
    socket.on("pong", this.pong);
    const measure = () => {
      if (socket.readyState !== 1) return;
      const now = performance.now();
      if (this.token) {
        if (now - this.sent < 1100) return;
        this.budget.observe(now - this.sent, now);
      }
      this.token = randomBytes(12);
      this.sent = now;
      socket.ping(this.token);
    };
    this.timer = setInterval(measure, 550);
    measure();
  }
  close() {
    clearInterval(this.timer);
    this.socket.off("pong", this.pong);
  }
}
export class CollisionArena extends Arena {
  protected history = new CollisionHistory(candidateWindowMs);
  private probes = new Map<string, Probe>();
  private controls = new Map<string, SteeringReceipt>();
  private discard(id: string) {
    this.controls.delete(id);
    this.probes.get(id)?.close();
    this.probes.delete(id);
    this.history.reset();
  }
  private connectProbe(c: Client) {
    this.discard(c.sessionId);
    this.probes.set(c.sessionId, new Probe(c.ref as WebSocket));
  }
  override onJoin(...args: Parameters<Arena["onJoin"]>) {
    super.onJoin(...args);
    this.connectProbe(args[0]);
  }
  override onReconnect(c: Client) {
    super.onReconnect(c);
    if (this.members.has(c.sessionId)) this.connectProbe(c);
  }
  override onDrop(c: Client) {
    this.discard(c.sessionId);
    super.onDrop(c);
  }
  override onLeave(c: Client) {
    this.discard(c.sessionId);
    super.onLeave(c);
  }
  override onDispose() {
    for (const p of this.probes.values()) p.close();
    console.info("Collision history", JSON.stringify(this.history.stats));
    super.onDispose();
  }
  protected override acceptedMove(id: string) {
    const probe = this.probes.get(id);
    if (probe) this.controls.set(id, probe.budget.receive(performance.now()));
  }
  protected override simulate(w: World) {
    this.history.step(w, performance.now(), this.controls);
    this.controls.clear();
  }
}
