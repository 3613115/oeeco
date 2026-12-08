import type { Controls } from "./physics";

export type Action = "left" | "right" | "jump";

const actions: Partial<Record<string, Action>> = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "jump",
};

export class GameInput {
  private sources = new Map<string, Action>();
  private jumpQueued = false;

  private held(action: Action) {
    return Array.from(this.sources.values()).includes(action);
  }

  press(source: string, action: Action) {
    if (action === "jump" && !this.held(action)) this.jumpQueued = true;
    this.sources.set(source, action);
  }

  release(source: string) {
    this.sources.delete(source);
  }

  clear() {
    this.sources.clear();
    this.jumpQueued = false;
  }

  sample(): Controls {
    let direction: Controls["axis"] = 0;
    for (const action of this.sources.values()) {
      if (action === "left") direction = -1;
      if (action === "right") direction = 1;
    }
    const state = { axis: direction, held: this.held("jump"), pressed: this.jumpQueued };
    this.jumpQueued = false;
    return state;
  }

  connect(isPlaying: () => boolean, togglePause: () => boolean, onBlur: () => void) {
    const down = (event: KeyboardEvent) => {
      if (event.code === "Escape" && !event.repeat && togglePause()) event.preventDefault();
      const action = actions[event.code];
      if (!action || !isPlaying() || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "Space" && event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      if (!event.repeat) this.press(`key-${event.code}`, action);
    };
    const up = (event: KeyboardEvent) => this.release(`key-${event.code}`);
    const blur = () => {
      this.clear();
      onBlur();
    };
    const visibility = () => { if (document.hidden) blur(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      this.clear();
    };
  }
}
