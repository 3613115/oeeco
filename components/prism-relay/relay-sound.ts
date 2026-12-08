import type { RefObject } from "react";

export type Cue = "turn" | "restore";

const frequencies: Record<Cue, readonly number[]> = {
  turn: [392],
  restore: [392, 523.25, 659.25],
};

export async function playRelayCue(context: RefObject<AudioContext | null>, cue: Cue) {
  if (typeof AudioContext === "undefined") return;
  try {
    const audio = context.current ??= new AudioContext();
    if (audio.state !== "running") await audio.resume();
    frequencies[cue].forEach((frequency, index) => {
      const start = audio.currentTime + index * 0.075;
      const duration = cue === "turn" ? 0.09 : 0.24;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.001, start);
      volume.gain.exponentialRampToValueAtTime(0.045, start + 0.016);
      volume.gain.exponentialRampToValueAtTime(0.001, start + duration);
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(start + duration + 0.01);
    });
  } catch { /* Audio availability does not affect the puzzle. */ }
}
