import type { Cue } from "./physics";

const notes: Record<Cue, [frequency: number, duration: number, volume: number][]> = {
  jump: [[303, 0.08, 0.025]],
  glide: [[452, 0.12, 0.018]],
  land: [[137, 0.075, 0.028]],
  fall: [[222, 0.11, 0.024], [157, 0.18, 0.018]],
  token: [[660, 0.19, 0.066], [988, 0.3, 0.055]],
  checkpoint: [[392, 0.15, 0.035], [523, 0.19, 0.038], [660, 0.27, 0.04]],
  complete: [[392, 0.25, 0.04], [523, 0.25, 0.05], [660, 0.25, 0.058], [784, 0.48, 0.058]],
};

export class FlightSound {
  private context?: AudioContext;

  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state === "suspended") void this.context.resume().catch(() => {});
    } catch {
      // Audio can be unavailable in some browser contexts.
    }
  }

  play(cue: Cue) {
    const context = this.context;
    if (context?.state !== "running") return;
    notes[cue].forEach(([frequency, duration, volume], index) => {
      const start = context.currentTime + index * 0.105;
      const envelope = context.createGain();
      const oscillator = context.createOscillator();
      oscillator.type = cue === "token" ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.001, start);
      envelope.gain.exponentialRampToValueAtTime(volume, start + 0.018);
      envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(envelope).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.012);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    });
  }

  close() {
    if (this.context) void this.context.close().catch(() => {});
    this.context = undefined;
  }
}
