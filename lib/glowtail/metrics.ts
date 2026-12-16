// Bounded sample windows. Sorting is only done on a diagnostics request.
export class Metrics {
  private windows = new Map<string, { values: number[]; cursor: number }>();
  constructor(private capacity = 1200) {}
  record(name: string, value: number) {
    if (!Number.isFinite(value)) return;
    let m = this.windows.get(name);
    if (!m) this.windows.set(name, (m = { values: [], cursor: 0 }));
    m.values[m.cursor] = value;
    m.cursor = (m.cursor + 1) % this.capacity;
  }
  clear() {
    this.windows.clear();
  }
  report() {
    return Object.fromEntries(
      [...this.windows].map(([name, w]) => {
        const a = w.values.slice().sort((x, y) => x - y);
        const q = (n: number) =>
          Math.round(a[Math.ceil(n * a.length) - 1] * 1000) / 1000;
        return [
          name,
          { n: a.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) },
        ] as const;
      }),
    );
  }
}
