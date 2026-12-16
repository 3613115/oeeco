export type Settings = {
  music: number;
  effects: number;
  ambient: number;
  quality: number;
  mute: boolean;
  skin: number;
};
export const defaults: Settings = {
  music: 20,
  effects: 30,
  ambient: 15,
  quality: 2,
  mute: false,
  skin: 0,
};
export class Sound {
  ctx?: AudioContext;
  channels?: Record<"music" | "ambient" | "effects", GainNode>;
  current?: { node: AudioBufferSourceNode; gain: GainNode };
  zone = -1;
  running = false;
  last = 0;
  constructor(public settings: Settings) {}
  adjust() {
    const active = this.running && !this.settings.mute && !document.hidden;
    if (!this.ctx || !this.channels) return;
    for (const key of ["music", "ambient", "effects"] as const) {
      this.channels[key].gain.setTargetAtTime(
        active ? this.settings[key] / 100 : 0,
        this.ctx.currentTime,
        active ? 0.1 : 0.015,
      );
    }
  }
  start() {
    this.running = true;
    if (!this.ctx && window.AudioContext) {
      this.ctx = new AudioContext();
      const channel = () => {
        const node = this.ctx!.createGain();
        node.gain.value = 0;
        node.connect(this.ctx!.destination);
        return node;
      };
      this.channels = {
        music: channel(),
        ambient: channel(),
        effects: channel(),
      };
      let note = 0;
      setInterval(() => {
        if (!this.running || document.hidden) return;
        const f = [
          220, 329.63, 392, 293.66, 246.94, 329.63, 440, 392, 293.66, 220, 196,
          246.94,
        ][note++ % 12];
        this.tone(f, 3.5, 0.15, true);
        this.tone(f / 2, 4, 0.11, true);
      }, 2700);
    }
    void this.ctx?.resume();
    this.adjust();
  }
  async change(zone: number) {
    if (zone === this.zone || !this.ctx) return;
    this.zone = zone;
    const c = this.ctx;
    try {
      const data = await (await fetch("habitat" + zone + ".wav")).arrayBuffer();
      const buffer = await c.decodeAudioData(data);
      if (zone !== this.zone) return;
      if (this.current) {
        this.current.gain.gain.setTargetAtTime(0, c.currentTime, 0.4);
        this.current.node.stop(c.currentTime + 2);
      }
      const node = c.createBufferSource(),
        gain = c.createGain();
      node.buffer = buffer;
      node.loop = true;
      gain.gain.value = 0;
      node.connect(gain).connect(this.channels!.ambient);
      gain.gain.setTargetAtTime(1, c.currentTime, 0.35);
      node.start();
      this.current = { node, gain };
      this.adjust();
    } catch {
      /* A missing track must never prevent steering. */
    }
  }
  tone(hz: number, duration = 0.22, volume = 0.13, music = false) {
    const ctx = this.ctx;
    if (!ctx || this.settings.mute || document.hidden) return;
    const t = ctx.currentTime;
    if (!music && duration < 0.3) {
      if (t - this.last < 0.095) return;
      this.last = t;
    }
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = hz;
    osc.frequency.exponentialRampToValueAtTime(
      hz * (music ? 1.002 : 1.12),
      t + duration,
    );
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + duration * 0.19);
    gain.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    osc.connect(gain).connect(this.channels![music ? "music" : "effects"]);
    osc.start();
    osc.stop(t + duration);
  }
}
