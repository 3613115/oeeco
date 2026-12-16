import { monitorEventLoopDelay, PerformanceObserver } from "node:perf_hooks";
import { Metrics } from "../../lib/glowtail/metrics";

// Aggregate locally; never send player data, identifiers or timing probes
// outside the process. Each room owns its monitor until disposal.
export class RoomPerformance {
  readonly samples = new Metrics(3600);
  private loop = monitorEventLoopDelay({ resolution: 10 });
  private gc = new PerformanceObserver((events) => {
    for (const e of events.getEntries())
      this.samples.record("gcMs", e.duration);
  });
  start() {
    this.loop.enable();
    this.gc.observe({ entryTypes: ["gc"] });
  }
  finish() {
    this.gc.disconnect();
    this.loop.disable();
    const late = (n: number) => Math.max(0, Math.round(n / 1e3 - 10000) / 1000);
    const latency = {
      n: this.loop.count,
      p50: late(this.loop.percentile(50)),
      p95: late(this.loop.percentile(95)),
      p99: late(this.loop.percentile(99)),
      max: late(this.loop.max),
    };
    const summary = { ...this.samples.report(), eventLoopDelayMs: latency };
    console.info("GLOWTAIL timing", JSON.stringify(summary));
    return summary;
  }
}
