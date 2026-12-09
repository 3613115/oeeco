type Sound = "arrive" | "cargo" | "contract" | "build" | "milestone";

export class HarborSound {
  private context?: AudioContext;
  private output?: GainNode;
  private air?: GainNode;

  enable(volume: number) {
    try {
      if (!this.context) {
        const context = new AudioContext();
        const output = context.createGain();
        output.connect(context.destination);
        const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
        const data = buffer.getChannelData(0);
        let sample = 0;
        let seed = 8319;
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          sample = sample * 0.975 + (seed / 2147483648 - 1) * 0.025;
          data[i] = sample;
        }
        const water = context.createBufferSource();
        water.buffer = buffer;
        water.loop = true;
        const filter = context.createBiquadFilter();
        filter.frequency.value = 670;
        const air = context.createGain();
        air.gain.value = 0.18;
        const swell = context.createOscillator();
        swell.frequency.value = 0.16;
        const depth = context.createGain();
        depth.gain.value = 0.07;
        swell.connect(depth).connect(air.gain);
        water.connect(filter).connect(air).connect(output);
        water.start();
        swell.start();
        this.context = context;
        this.output = output;
        this.air = air;
      }
      this.volume(volume);
      void this.context.resume().catch(() => {});
    } catch {
      // Simulation and visual feedback remain available if Web Audio is unavailable.
    }
  }

  volume(volume: number) {
    if (this.context && this.output) this.output.gain.setTargetAtTime(volume * 0.68, this.context.currentTime, 0.08);
  }

  quiet(paused: boolean) {
    if (this.context && this.air) this.air.gain.setTargetAtTime(paused ? 0 : 0.18, this.context.currentTime, 0.16);
  }

  play(sound: Sound) {
    const context = this.context;
    if (!context || !this.output || context.state !== "running") return;
    const notes = {
      arrive: [196, 146.83],
      cargo: [135],
      contract: [392, 493.88, 587.33],
      build: [261.63, 349.23, 523.25],
      milestone: [293.66, 369.99, 440, 587.33],
    }[sound];
    const length = sound === "cargo" ? 0.07 : sound === "arrive" ? 0.32 : 0.25;
    notes.forEach((frequency, index) => {
      const time = context.currentTime + 0.10 * index;
      const tone = context.createOscillator();
      tone.type = sound === "cargo" || sound === "arrive" ? "triangle" : "sine";
      tone.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.exponentialRampToValueAtTime(sound === "cargo" ? 0.07 : 0.18, time + 0.028);
      gain.gain.exponentialRampToValueAtTime(0.001, time + length);
      tone.connect(gain).connect(this.output!);
      tone.start(time);
      tone.stop(time + length + 0.005);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    });
  }

  close() {
    void this.context?.close().catch(() => {});
  }
}
