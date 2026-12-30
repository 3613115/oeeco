// Original Web Audio score and foley. The noise bed is generated once per mixer.
const tones = {
  build: [266, 0.17, "triangle"],
  upgrade: [392, 0.26],
  wood: [185, 0.17, "triangle"],
  stone: [128, 0.14, "triangle"],
  metal: [787, 0.17],
  blast: [97, 0.38],
  coin: [1046.5, 0.16],
  entry: [82, 0.7],
  crack: [310, 0.21, "triangle"],
  queen: [98, 0.69, "triangle"],
  collision: [164, 0.18, "triangle"],
  trail: [282, 0.16],
  prism: [812, 0.32],
  crit: [1046, 0.15],
  fragment: [736, 0.12],
  gun1: [875, 0.08, "triangle"],
  gun2: [138, 0.35, "triangle"],
  gun3: [1130, 0.46, "sine"],
  gun4: [492, 0.14, "triangle"],
  gun6: [194, 0.21, "triangle"],
  gun7: [644, 0.28, "sine"],
  gun8: [232, 0.47, "sine"],
  gun9: [104, 0.32, "triangle"],
  strip: [677, 0.22],
  shell: [178, 0.15, "triangle"],
  clear: [1210, 0.34],
  charge: [745, 0.35],
  shatter: [1580, 0.22],
  freeze: [925, 0.28],
  conduct: [590, 0.14],
  leak: [114, 0.41],
};
export class Mixer {
  constructor(pref) {
    this.pref = pref;
    this.note = 0;
    this.until = new Map();
    this.notes = new Set();
    this.mood = "";
    this.sting = 0;
    this.beat = 0;
  }
  open() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const a = (this.ctx = new AudioContext());
      this.out = a.createDynamicsCompressor();
      this.out.threshold.value = -18;
      this.out.ratio.value = 6;
      this.out.attack.value = 0.005;
      this.out.release.value = 0.24;
      this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let n = 0; n < samples.length; n++)
        samples[n] = Math.random() * 2 - 1;
      this.out.connect(a.destination);
      for (const key of ["music", "sfx"]) {
        this[key] = a.createGain();
        this[key].connect(this.out);
        this[key].gain.value = this.pref[key] / 100;
      }
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }
  volume(key, value) {
    this.pref[key] = value;
    if (this.ctx)
      this[key].gain.setTargetAtTime(value / 100, this.ctx.currentTime, 0.02);
  }
  voice(source, tail, now, len, amp, bus = "sfx") {
    if (this.notes.size >= 52) {
      source.disconnect();
      return;
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.00001, now);
    g.gain.linearRampToValueAtTime(
      amp,
      now + Math.min(bus === "music" ? 0.05 : 0.008, len * 0.19),
    );
    g.gain.exponentialRampToValueAtTime(0.00005, now + len);
    tail.connect(g);
    g.connect(this[bus]);
    this.notes.add(source);
    source.onended = () => {
      this.notes.delete(source);
      source.disconnect();
      tail.disconnect();
      g.disconnect();
    };
    source.start(now);
    source.stop(now + len + 0.005);
  }
  tone(
    freq,
    len,
    amp = 0.042,
    wave = "sine",
    slide = 0.55,
    bus = "sfx",
    delay = 0,
  ) {
    const o = this.ctx.createOscillator(),
      now = this.ctx.currentTime + delay;
    o.type = wave;
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * slide, now + len);
    this.voice(o, o, now, len, amp, bus);
  }
  texture(freq, len, level, delay = 0) {
    const a = this.ctx,
      noise = a.createBufferSource(),
      filter = a.createBiquadFilter();
    noise.buffer = this.noise;
    noise.playbackRate.value = 0.92 + Math.random() * 0.16;
    filter.type = "bandpass";
    filter.Q.value = 0.76;
    filter.frequency.value = freq;
    noise.connect(filter);
    this.voice(noise, filter, a.currentTime + delay, len, level);
  }
  play(key = "tap", chain = 0) {
    if (!this.ctx || !this.pref.sfx) return;
    const name = key.replace(/^(gun\d)[ue]$/, "$1");
    const now = this.ctx.currentTime;
    const gate = this.until.get(name) || [];
    // At most two overlapping cues of one family, with a minimum attack gap.
    while (gate.length && gate[0] <= now) gate.shift();
    if (gate.length >= 2 || (gate.next || 0) > now) return;
    const [freq, len, wave] = tones[name] || [490, 0.13, "sine"];
    gate.next =
      now +
      ({ coin: 0.24, gun1: 0.085, blast: 0.14, conduct: 0.14, shell: 0.12 }[
        name
      ] || 0.07);
    gate.push(now + Math.max(0.25, len * 1.45));
    this.until.set(name, gate);
    const f = freq * (0.968 + 0.064 * Math.random());
    if (name.startsWith("pick") || name === "combo") {
      const grade =
        name === "combo"
          ? Math.min(3, Math.floor(chain / 10))
          : Number(name.at(-1));
      const root =
        (name === "combo" ? 294 : 392) * [1, 1.125, 1.25, 1.5][grade];
      [1, 1.25, 1.5, 2, 2.5]
        .slice(0, 2 + grade)
        .forEach((v, i) =>
          this.tone(
            root * v,
            0.42,
            0.031 - i * 0.004,
            "sine",
            1.001,
            "sfx",
            i * 0.057,
          ),
        );
      return;
    }
    switch (name) {
      case "gun1":
        this.texture(2150, 0.084, 0.085);
        this.tone(f * 0.56, 0.155, 0.044, "triangle", 0.35);
        this.tone(247, 0.08, 0.027, "triangle", 1.19, "sfx", 0.169);
        this.texture(1220, 0.06, 0.07, 0.19);
        return;
      case "gun2":
      case "blast":
      case "gun9":
      case "entry":
      case "queen":
        this.texture(name === "blast" ? 370 : 585, len, 0.19);
        this.tone(f * 1.35, len * 1.25, 0.102, "sine", 0.29);
        if (name === "entry" || name === "queen")
          this.tone(
            73.4,
            0.84,
            0.064,
            "triangle",
            name === "entry" ? 1.5 : 0.68,
            "sfx",
            0.13,
          );
        return;
      case "build":
      case "upgrade":
      case "metal":
        this.texture(820, 0.12, 0.063);
        this.texture(1980, 0.072, 0.064, 0.092);
        this.tone(f * 1.5, 0.26, 0.024, "sine", 1.01, "sfx", 0.09);
        if (name === "upgrade")
          this.tone(f * 2, 0.43, 0.035, "sine", 1, "sfx", 0.165);
        break;
      case "wood":
      case "stone":
      case "collision":
      case "strip":
      case "shell":
        this.texture(name === "wood" ? 578 : 1140, 0.14, 0.104);
        break;
      case "crack":
      case "shatter":
      case "freeze":
      case "gun3":
        for (let j = 0; j < 3; j++) {
          this.texture(name === "crack" ? 1110 : 2810, 0.078, 0.083, j * 0.033);
          this.tone(
            f * (1.12 + j * 0.27),
            0.2,
            0.013,
            "sine",
            0.97,
            "sfx",
            j * 0.046,
          );
        }
        return;
      case "gun4":
      case "conduct":
      case "prism":
        this.texture(2360, 0.095, 0.069);
        this.tone(f, 0.12, 0.025, "triangle", 1.87);
        return;
      case "gun6":
      case "trail":
        this.texture(830, 0.32, 0.11);
        this.texture(1230, 0.07, 0.05, 0.07);
        break;
      case "coin":
        this.tone(f, 0.18, 0.023, "sine", 1.001);
        this.tone(f * 1.5, 0.16, 0.012, "sine", 1, "sfx", 0.051);
        return;
    }
    this.tone(f, len, 0.04, wave);
    this.tone(f * 1.49, len * 0.85, 0.014, "sine", 0.76);
    if (/^gun.*[ue]$/.test(key))
      this.tone(f * 1.25, len * 1.2, 0.017, "triangle", 1.02);
  }
  update(events, g, danger, menu) {
    if (!this.ctx) {
      events.length = 0;
      return;
    }
    const now = this.ctx.currentTime;
    const mood = ["lost", "won"].includes(g.phase)
      ? g.phase
      : g.enemies.some((e) => e.kind === "queen")
        ? "queen"
        : danger
          ? "danger"
          : g.phase === "fight"
            ? "battle"
            : "garden";
    if (mood !== this.mood) {
      this.mood = mood;
      this.sting = 0;
      if (mood === "queen") this.play("entry");
      if (mood === "won" || mood === "lost") {
        const notes =
          mood === "won"
            ? [294, 370, 440, 587, 740, 880]
            : [330, 294, 247, 220, 147];
        this.sting = now + 2.85;
        notes.forEach((n, i) => {
          this.tone(n, 1.25, 0.047, "sine", 1, "music", i * 0.19);
          if (i % 2 === 0)
            this.tone(n * 0.5, 1.52, 0.032, "triangle", 1, "music", i * 0.19);
        });
      }
    }
    if (events.length) {
      const priority = [
        "queen",
        "crack",
        "combo",
        "shatter",
        "strip",
        "leak",
        "blast",
        "coin",
      ];
      const queue = new Set(events);
      let count = 0;
      for (const key of new Set([...priority, ...queue]))
        if (queue.has(key)) {
          this.play(key, g.streak);
          if (++count === 4) break;
        }
      events.length = 0;
    }
    if (
      !this.pref.music ||
      now < this.beat ||
      now < this.sting ||
      menu === "result"
    )
      return;
    const tense = mood === "danger" || mood === "queen",
      quiet = mood === "garden";
    this.beat = now + (tense ? 0.315 : quiet ? 0.5 : 0.411);
    const i = this.note++ % 64;
    const bass = [146.83, 110, 130.81, 98, 146.83, 130.81, 98, 110][i >> 3];
    if (i % 4 === 0) this.tone(bass, 1.96, 0.044, "sine", 1, "music");
    if (tense && i % 2 === 0)
      this.tone(bass * 0.62, 0.26, 0.048, "triangle", 0.64, "music");
    if (mood === "queen" && i % 4 === 2)
      this.tone(bass * 1.5, 0.7, 0.028, "triangle", 1, "music");
    const m = [2, 3, 4, 5, 3, 4, 3, 0, 2, 4, 3, 0, 5, 4, 2, 0][i % 16];
    if (m && (!quiet || i % 2 === 0))
      this.tone(bass * m, 1.31, tense ? 0.016 : 0.024, "sine", 0.998, "music");
  }
}
