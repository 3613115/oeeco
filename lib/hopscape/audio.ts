import type { World } from "./levels";
import type { Settings } from "./save";

const scales: Record<World, number[]> = {
  garden: [55, 62, 64, 69, 71, 76, 69, 64],
  town: [53, 60, 64, 67, 72, 76, 67, 64],
  shrine: [57, 64, 68, 71, 76, 80, 76, 71],
};
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class HopAudio {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private music: GainNode | undefined;
  private effects: GainNode | undefined;
  private charge: { oscillator: OscillatorNode; gain: GainNode } | undefined;
  private timer: number | undefined;
  private note = 0;
  private world: World = "garden";
  private quiet = false;

  activate(settings: Settings) {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.music = this.context.createGain();
        this.effects = this.context.createGain();
        this.master.connect(this.context.destination);
        this.music.connect(this.master);
        this.effects.connect(this.master);
        this.timer = window.setInterval(() => this.ambient(), 1040);
      }
      this.update(settings);
      void this.context.resume().catch(() => {});
    } catch { /* Audio is optional on browsers without Web Audio. */ }
  }

  update(settings: Settings) {
    if (!this.context) return;
    const time = this.context.currentTime;
    this.master?.gain.setTargetAtTime(settings.muted ? 0 : settings.master, time, 0.03);
    this.music?.gain.setTargetAtTime(settings.music, time, 0.03);
    this.effects?.gain.setTargetAtTime(settings.effects, time, 0.03);
  }

  scene(world: World, quiet: boolean) {
    if (world !== this.world) this.note = 0;
    this.world = world;
    this.quiet = quiet;
    if (quiet) this.stopCharge();
  }

  private tone(from: number, to: number, length: number, peak: number, bus: GainNode | undefined,
    delay = 0, wave: OscillatorType = "sine", attack = 0.025) {
    if (!this.context || this.context.state !== "running" || !bus) return;
    const time = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, time);
    oscillator.frequency.exponentialRampToValueAtTime(to, time + length);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    oscillator.connect(gain).connect(bus);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(time);
    oscillator.stop(time + length);
  }

  private ambient() {
    if (this.quiet) return;
    const melody = scales[this.world];
    const step = this.note++ % melody.length;
    this.tone(hz(melody[step]), hz(melody[step]), 2.3, 0.09, this.music, 0, "sine", 0.17);
    if (step % 4 === 0) this.tone(hz(melody[0] - 12), hz(melody[0] - 12), 3.8, 0.095, this.music, 0, "sine", 0.44);
    if (step % 2 === 1) this.tone(hz(melody[step] + 12), hz(melody[step] + 12), 1.25, 0.028, this.music, 0.29, "triangle", 0.035);
  }

  startCharge() {
    if (!this.context || !this.effects || this.charge) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.frequency.value = 135;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.04, this.context.currentTime, 0.055);
    oscillator.connect(gain).connect(this.effects);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start();
    this.charge = { oscillator, gain };
  }

  charging(amount: number) {
    if (this.context && this.charge) this.charge.oscillator.frequency.setTargetAtTime(135 + amount * 360, this.context.currentTime, 0.035);
  }

  stopCharge() {
    if (!this.charge || !this.context) return;
    const time = this.context.currentTime;
    this.charge.gain.gain.setTargetAtTime(0, time, 0.02);
    this.charge.oscillator.stop(time + 0.09);
    this.charge = undefined;
  }

  play(event: string, streak = 0) {
    const tone = (a: number, b: number, duration: number, volume: number, delay = 0, wave?: OscillatorType) =>
      this.tone(a, b, duration, volume, this.effects, delay, wave);
    switch (event) {
      case "launch":
        tone(155,88,.12,.19); tone(230,660,.22,.12,0,"triangle"); tone(650,315,.32,.048,.10);
        break;
      case "land":
        tone(146,66,.17,.20); tone(530,220,.13,.048,.038,"triangle");
        break;
      case "perfect": {
        const step=Math.min(Math.max(0,streak-1),4);
        const root=hz([72,74,76,79,81][step]);
        tone(166,76,.17,.145);
        tone(root,root,.38,.125,.025,"triangle");
        tone(root*1.5,root*1.5,.44,.10,.079);
        if(step>0) tone(root*2,root*2,.47,.077,.147);
        if(step===4) tone(root*2.5,root*2.5,.52,.045,.211);
        break;
      }
      case "light":
        tone(1047,1318,.20,.093); tone(1568,1568,.32,.083,.069); tone(2093,2020,.39,.038,.115);
        break;
      case "complete": [523, 659, 784, 1047].forEach((n, i) => tone(n, n, .49, .13, i * .11)); break;
      case "fall": tone(275, 66, .49, .19, 0, "triangle"); break;
      case "failed": tone(175, 122, .32, .10); break;
    }
  }

  dispose() {
    this.stopCharge();
    if (this.timer !== undefined) window.clearInterval(this.timer);
    if (this.context) void this.context.close().catch(() => {});
  }
}
