import type { Round, Sound, Course } from "./physics";
import { passage, shutterState } from "./geometry";
// Adjacent 200 ms takes in putts.wav. The final 580 ms hold the cup.
export const impacts = ["light", "medium", "firm", "powerful"] as const;
export function impactGroup(power: number) {
  return power < 0.3 ? 0 : power < 0.56 ? 1 : power < 0.8 ? 2 : 3;
}
const textures: Record<Round["surface"], [number, number]> = {
  grass: [330, 0.09],
  rough: [840, 0.15],
  sand: [1770, 0.22],
  dust: [1330, 0.055],
  wind: [330, 0.09],
  slope: [330, 0.09],
  bridge: [590, 0.13],
  deck: [480, 0.14],
  water: [0, 0],
};
// Bamboo plucks, a clockwork ostinato and a slow pentatonic glass motif.
const themes = [
  [62, 69, 74, 76, 71, 69, 64, 69, 67, 71, 76, 79, 76, 74, 69, 64],
  [57, 64, 69, 72, 76, 72, 71, 64, 59, 66, 71, 74, 78, 74, 72, 66],
  [53, 60, 65, 69, 72, 74, 69, 65, 58, 65, 70, 77, 74, 72, 65, 60],
];
export class GardenAudio {
  private ctx?: AudioContext;
  private raw?: Promise<ArrayBuffer | undefined>;
  private bank?: Promise<AudioBuffer | undefined>;
  private noise?: AudioBuffer;
  private take = [-1, -1, -1, -1];
  private generation = 0;
  preload() {
    this.raw ??= fetch("/assets/thimble-greens/putts.wav")
      .then((r) => {
        if (!r.ok) throw Error("Missing putt samples");
        return r.arrayBuffer();
      })
      .catch(() => {
        this.raw = undefined;
        return undefined;
      });
  }
  private decode(ctx: AudioContext) {
    this.preload();
    return (this.bank ??= this.raw!.then((b) =>
      b ? ctx.decodeAudioData(b.slice(0)) : undefined,
    ).catch(() => undefined));
  }
  private sample(offset: number, length: number, gain: number, rate: number) {
    const ctx = this.ctx!,
      generation = this.generation;
    void this.decode(ctx).then((buffer) => {
      if (this.ctx !== ctx || generation !== this.generation || !this.enabled)
        return;
      if (!buffer) {
        this.bank = undefined;
        return;
      }
      const source = ctx.createBufferSource(),
        volume = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      volume.gain.value = gain;
      source.connect(volume).connect(ctx.destination);
      source.start(0, offset, length);
    });
  }
  private rustle(hz: number, duration: number, level: number) {
    const ctx = this.ctx!;
    if (!this.noise) return;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      volume = ctx.createGain(),
      now = ctx.currentTime;
    source.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 0.72;
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.linearRampToValueAtTime(level, now + 0.003);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(volume).connect(ctx.destination);
    source.start(now, Math.random() * 0.4, duration);
  }
  private gain?: GainNode;
  private filter?: BiquadFilterNode;
  private next = 0;
  private beat = 0;
  private world = 0;
  private music = true;
  private enabled = true;
  private last = 0;
  start(world: number, music: boolean, sound: boolean) {
    this.world = world;
    this.music = music;
    this.enabled = sound;
    if (!music && !sound) {
      this.pause();
      return;
    }
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext());
        const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = buf.getChannelData(0);
        for (let j = 0; j < samples.length; j++)
          samples[j] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        this.noise = buf;
        noise.buffer = buf;
        noise.loop = true;
        this.gain = ctx.createGain();
        this.gain.gain.value = 0;
        this.filter = ctx.createBiquadFilter();
        this.filter.type = "lowpass";
        noise.connect(this.filter).connect(this.gain).connect(ctx.destination);
        noise.start();
      }
      if (sound) void this.decode(this.ctx);
      this.next = this.ctx.currentTime + 0.08;
      this.beat = 0;
      void this.ctx.resume().catch(() => {});
    } catch {
      /* Sound is optional on restricted devices. */
    }
  }
  private tone(
    f: number,
    length: number,
    amp: number,
    type: OscillatorType = "sine",
    delay = 0,
    end = f,
  ) {
    const a = this.ctx;
    if (!a) return;
    const t = a.currentTime + delay,
      o = a.createOscillator(),
      v = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(end, t + length);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(amp, t + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(v).connect(a.destination);
    o.start(t);
    o.stop(t + length + 0.01);
  }
  private previousTime = 0;
  private previousHole?: Course;
  private mechanisms(h: Course, s: Round) {
    const now = s.time,
      last = this.previousTime;
    this.previousTime = now;
    if (h !== this.previousHole) {
      this.previousHole = h;
      return;
    }
    if (!this.enabled || !h.expert || now <= last) return;
    // Trigger quiet mechanical accents on phase crossings, including while
    // waiting on a deck. Holding the ball freezes the course clock and cues.
    const tick = (rate: number, offset = 0) =>
      Math.floor((last * rate + offset) / Math.PI) !==
      Math.floor((now * rate + offset) / Math.PI);
    for (const p of h.posts) {
      if (p.style === "pendulum" && tick(p.rate!, Math.PI / 2)) {
        this.tone(470, 0.16, 0.057, "triangle", 0, 249);
        this.rustle(1100, 0.12, 0.058);
      } else if (
        (p.kind === "gear" || p.style === "wall") &&
        tick(p.rate! * 2, 0.5)
      ) {
        this.rustle(2500, 0.045, 0.05);
        this.tone(1230 + p.r * 10, 0.068, 0.017, "triangle");
      }
    }
    const deck = h.decks?.[0];
    if (deck && tick(deck.rate)) {
      if (deck.kind === "lift") {
        this.tone(142, 0.34, 0.048, "triangle", 0, 246);
        this.rustle(660, 0.31, 0.071);
        this.tone(935, 0.22, 0.043, "sine", 0.15);
      } else {
        this.tone(732, 0.6, 0.036);
        this.tone(1098, 0.53, 0.023, "sine", 0.09);
      }
    }
    if (h.gates.length && tick(h.gates[0].rate, Math.PI / 2)) {
      this.rustle(950, 0.14, 0.09);
      this.tone(358, 0.15, 0.038, "triangle", 0.025, 257);
    }
    if (h.bridges.length && tick(h.bridges[0].rate, Math.PI / 2)) {
      this.rustle(450, 0.32, 0.053);
      this.tone(420, 0.19, 0.018, "sine", 0, 579);
    }
    const breeze = h.patches.find((p) => p.cycle);
    if (breeze && tick(breeze.cycle!)) this.rustle(880, 0.57, 0.052);
    const g = h.shutter;
    if (g && g.rate) {
      const open = passage(h, now, s.open);
      if (open !== passage(h, last, s.open))
        this.tone(open ? 470 : 735, 0.53, 0.043, "sine", 0, open ? 940 : 307);
      else if (open && shutterState(g, now).warn && !shutterState(g, last).warn)
        this.tone(1140, 0.19, 0.033);
    }
  }
  frame(s: Round, h: Course) {
    const c = this.ctx;
    if (!c || !this.gain || !this.filter || c.state !== "running") return;
    const t = c.currentTime,
      k = Math.min(1, Math.hypot(s.vx, s.vy) / 425);
    if (t - this.last > 0.025) {
      this.last = t;
      const [hz, level] = textures[s.surface];
      this.gain.gain.setTargetAtTime(this.enabled ? k * level : 0, t, 0.028);
      this.filter.frequency.setTargetAtTime(hz + k * 440, t, 0.02);
    }
    this.mechanisms(h, s);
    if (!this.music || t < this.next) return;
    const w = this.world,
      i = this.beat++ % 16;
    this.next = t + [0.47, 0.31, 0.69][w];
    const f = 440 * 2 ** ((themes[w][i] - 69) / 12);
    this.tone(f, [0.77, 0.34, 1.46][w], 0.014, w === 1 ? "triangle" : "sine");
    if (i % 4 === 0) this.tone(f / 4, 1.42, 0.019);
    if (w === 2) this.tone(f * 2, 1.14, 0.006, "sine", 0.14);
  }
  fx(id: Sound, intensity = 0.5) {
    if (!this.enabled || !this.ctx) return;
    const pitch = 0.971 + 0.058 * Math.random(),
      level = 0.42 + 0.58 * intensity;
    const play = (a: number, b: number, d = 0.16, v = 0.12) =>
      this.tone(a * pitch, d, v, "sine", 0, b * pitch);
    switch (id) {
      case "putt": {
        const group = impactGroup(intensity);
        const take = (this.take[group] =
          this.take[group] === -1
            ? Math.floor(Math.random() * 2)
            : 1 - this.take[group]);
        this.sample(
          (group * 2 + take) * 0.2,
          0.198,
          (0.37 + 0.55 * intensity) * (0.96 + 0.06 * Math.random()),
          pitch * (0.96 + group * 0.026),
        );
        break;
      }
      case "rail":
        this.rustle(780 * pitch, 0.067, 0.2 * level);
        play(490, 198, 0.104, 0.15 * level);
        this.tone(970 * pitch, 0.066, 0.05 * level, "triangle", 0.005);
        break;
      case "stone":
        this.rustle(2230 * pitch, 0.083, 0.24 * level);
        play(285, 134, 0.15, 0.14 * level);
        this.tone(1590 * pitch, 0.059, 0.069 * level);
        break;
      case "gear":
        this.rustle(3900 * pitch, 0.051, 0.19 * level);
        this.tone(849 * pitch, 0.21, 0.09 * level, "triangle");
        this.tone(1560 * pitch, 0.31, 0.062 * level, "sine", 0.009);
        this.tone(2380 * pitch, 0.15, 0.034 * level);
        break;
      case "cap":
        play(211, 953, 0.26, 0.15);
        this.tone(422 * pitch, 0.18, 0.055, "triangle", 0.012, 1290 * pitch);
        break;
      case "splash":
        this.rustle(1140 * pitch, 0.44, 0.44);
        this.rustle(3410 * pitch, 0.22, 0.19);
        for (let i = 0; i < 6; i++)
          this.tone(
            (205 + i * 55) * pitch,
            0.17,
            0.059,
            "sine",
            i * 0.038,
            125 + i * 117,
          );
        break;
      case "warp":
        play(327, 1700, 0.4);
        this.tone(1350, 0.38, 0.08, "sine", 0.14, 340);
        break;
      case "switch":
        this.tone(659, 0.72, 0.12);
        this.tone(988, 0.76, 0.09, "sine", 0.09);
        break;
      case "sand":
        play(156, 60, 0.26);
        break;
      case "dust":
        play(972, 1257, 0.46, 0.05);
        break;
      case "bridge":
        play(245, 140, 0.14);
        break;
      case "cup":
        this.sample(1.6, 0.58, 0.78, pitch);
        [659, 830, 988, 1318].forEach((f, i) =>
          this.tone(f, 0.34, 0.068, "sine", 0.15 + i * 0.062),
        );
    }
  }
  pause() {
    this.generation++;
    if (this.gain) this.gain.gain.cancelScheduledValues(0);
    if (this.gain) this.gain.gain.value = 0;
    void this.ctx?.suspend().catch(() => {});
  }
  close() {
    this.generation++;
    this.bank = undefined;
    this.noise = undefined;
    void this.ctx?.close().catch(() => {});
    this.ctx = undefined;
  }
}
