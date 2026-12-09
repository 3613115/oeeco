"use client";

import { gameStarted } from "@/lib/game-history";

import { ArrowDown, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Clock3, Flag, Pause, Volume2, VolumeX, Wind } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { follow, frame } from "@/lib/updraft/camera";
import { GameInput, type Action } from "@/lib/updraft/input";
import { chapters, levels } from "@/lib/updraft/levels";
import { advanceClock, createGame, hasPerfectLanding, simulate, stepSeconds, type Cue } from "@/lib/updraft/physics";
import { chapterProgress, emptyProgress, formatTime, isUnlocked, loadProgress, recordResult, saveProgress, type Progress } from "@/lib/updraft/progress";
import { renderCover, renderGame, type Feedback } from "@/lib/updraft/render";
import { FlightSound } from "@/lib/updraft/sound";
import { CampaignPicker, MedalRow } from "./CampaignPicker";
import styles from "./updraft.module.css";

type Mode = "menu" | "routes" | "playing" | "paused" | "complete";
type Hud = { time: number; tokens: number; hint: number; notice: string };
const emptyHud: Hud = { time: 0, tokens: 0, hint: -1, notice: "" };

function TokenMark({ size = 16 }: { size?: number }) {
  return <span className={styles.tokenMark} style={{ width: size, height: size }} aria-hidden="true"><Wind size={size - 4} strokeWidth={2.5} /></span>;
}

function SoundButton({ enabled, onClick }: { enabled: boolean; onClick: () => void }) {
  const Icon = enabled ? Volume2 : VolumeX;
  return <button type="button" className={styles.sound} onClick={onClick} aria-pressed={enabled} aria-label="Sound"><Icon size={17} aria-hidden="true" /> <span>Sound {enabled ? "on" : "off"}</span></button>;
}

function TouchControls({ input }: { input: GameInput }) {
  function bind(action: Action) {
    const release = (e: PointerEvent<HTMLButtonElement>) => input.release(`pointer-${e.pointerId}`);
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        input.press(`pointer-${event.pointerId}`, action);
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    };
  }

  return (
    <div className={styles.touchRow} aria-label="Touch flight controls">
      <div className={styles.directions}>
        <button type="button" tabIndex={-1} aria-label="Move left" {...bind("left")}><ChevronLeft size={26} aria-hidden="true" /></button>
        <button type="button" tabIndex={-1} aria-label="Move right" {...bind("right")}><ChevronRight size={26} aria-hidden="true" /></button>
      </div>
      <button type="button" tabIndex={-1} aria-label="Jump / Glide" {...bind("jump")}><Wind size={21} aria-hidden="true" /> <span>Jump / Glide</span></button>
    </div>
  );
}

export function Updraft({ embedded = false }: { embedded?: boolean }) {
  const [mode, setMode] = useState<Mode>("menu");
  const [index, setIndex] = useState(0);
  const [chapter, setChapter] = useState(0);
  const [progress, setProgress] = useState(emptyProgress);
  const [hud, setHud] = useState(emptyHud);
  const stage = useRef<HTMLElement>(null);
  const shell = useRef<HTMLElement | null>(null);
  const previousView = useRef<Mode | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const menuHeading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogHeading = useRef<HTMLHeadingElement>(null);
  const [input] = useState(() => new GameInput());
  const [audio] = useState(() => new FlightSound());
  const [flight] = useState(() => ({ mode: "menu" as Mode, index: 0, game: createGame(levels[0]), progress: emptyProgress }));

  const changeMode = useCallback((next: Mode) => {
    input.clear();
    flight.mode = next;
    setMode(next);
  }, [flight, input]);

  const updateProgress = useCallback((next: Progress) => {
    flight.progress = next;
    setProgress(next);
    saveProgress(next);
  }, [flight]);

  function start(next: number) {
    if (!isUnlocked(flight.progress, next)) return;
    if (flight.progress.sound) audio.unlock();
    flight.index = next;
    flight.game = createGame(levels[next]);
    setIndex(next);
    setHud(emptyHud);
    updateProgress({ ...flight.progress, active: next });
    changeMode("playing");
    gameStarted("updraft");
  }

  function toggleSound() {
    const sound = !flight.progress.sound;
    if (sound) audio.unlock();
    updateProgress({ ...flight.progress, sound });
  }

  useEffect(() => {
    flight.progress = loadProgress();
    setProgress(flight.progress);
    return () => audio.close();
  }, [audio, flight]);

  useEffect(() => input.connect(
    () => flight.mode === "playing" && (!embedded || !!shell.current?.contains(document.activeElement)),
    () => {
      if (flight.mode === "playing") changeMode("paused");
      else if (flight.mode === "paused") changeMode("playing");
      else return false;
      return true;
    },
    () => { if (flight.mode === "playing") changeMode("paused"); },
  ), [changeMode, embedded, flight, input]);

  useEffect(() => {
    const before = previousView.current;
    previousView.current = mode;
    const modal = dialog.current;
    if (mode === "paused" || mode === "complete") {
      modal?.showModal();
      dialogHeading.current?.focus();
    } else {
      modal?.close();
      if (embedded && before && before !== mode && before !== "paused") {
        shell.current?.scrollIntoView({ block: "start", behavior: "instant" });
      }
      if (mode === "playing") stage.current?.focus({ preventScroll: true });
      else if (!embedded || before) menuHeading.current?.focus({ preventScroll: true });
    }
  }, [embedded, mode]);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const context = surface.getContext("2d");
    if (!context) return;
    const ctx: CanvasRenderingContext2D = context;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let view = frame(1, 1);
    let pixelRatio = 1;
    let width = 1;
    let height = 1;
    let dirty = true;
    let previousMode: Mode | undefined;
    let previousGame = flight.game;
    let previousPlayer = flight.game.player;
    let remainder = 0;
    let lastFrame: number | undefined;
    let coverTime = 0;
    let raf = 0;
    let lastHud = emptyHud;
    let feedback: Feedback | undefined;
    let noticeUntil = 0;
    let notice = "";

    const resize = new ResizeObserver(([entry]) => {
      width = Math.max(1, entry.contentRect.width);
      height = Math.max(1, entry.contentRect.height);
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(width * pixelRatio);
      surface.height = Math.round(height * pixelRatio);
      const next = frame(width, height);
      view = { ...next, x: view.x, y: view.y };
      dirty = true;
    });
    resize.observe(surface);

    function onCue(cue: Cue) {
      const game = flight.game;
      if (flight.progress.sound) audio.play(cue);
      const seconds = game.ticks * stepSeconds;
      const priorityFeedback = feedback && feedback.type !== "land" && seconds - feedback.start < 0.65;
      if (cue === "token" || cue === "checkpoint" || (cue === "land" && !priorityFeedback)) {
        feedback = { type: cue, x: game.player.x, y: game.player.y, start: seconds };
      }
      if (cue === "checkpoint" || cue === "fall") {
        notice = cue === "checkpoint" ? "Checkpoint reached" : game.checkpoint ? "Returning to checkpoint" : "Back to the trailhead";
        noticeUntil = game.ticks + (cue === "checkpoint" ? 120 : 54);
      }
    }

    function draw(now: number) {
      const elapsed = lastFrame == null ? 0 : (now - lastFrame) / 1000;
      lastFrame = now;
      const activeMode = flight.mode;
      const changed = previousMode !== activeMode || previousGame !== flight.game;
      const redraw = changed || dirty;
      previousMode = activeMode;
      previousGame = flight.game;
      if (changed) remainder = 0;

      if (activeMode === "menu") {
        if (redraw || !preference.matches) {
          coverTime += Math.min(elapsed, 0.05);
          ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
          renderCover(ctx, width, height, preference.matches ? 0 : coverTime);
        }
      } else if (activeMode !== "routes") {
        const game = flight.game;
        const level = levels[flight.index];
        if (game.ticks === 0) {
          noticeUntil = 0;
          feedback = undefined;
          lastHud = emptyHud;
        }
        if (activeMode === "playing") {
          remainder = advanceClock(remainder, changed ? 0 : elapsed, () => {
            simulate(game, level, input.sample(), onCue);
            return !game.complete;
          });
          const nextHud = {
            time: Math.floor(game.ticks / 60), tokens: game.tokens.size,
            hint: level.hints.findIndex(({ x, end }) => game.player.x >= x && game.player.x < end),
            notice: game.ticks < noticeUntil ? notice : "",
          };
          if (nextHud.time !== lastHud.time || nextHud.tokens !== lastHud.tokens || nextHud.hint !== lastHud.hint || nextHud.notice !== lastHud.notice) {
            lastHud = nextHud;
            setHud(nextHud);
          }
          if (game.complete) {
            updateProgress(recordResult(flight.progress, flight.index, { ticks: game.ticks, tokens: game.tokens.size, perfect: hasPerfectLanding(game) }));
            changeMode("complete");
          }
        }
        if (redraw || activeMode === "playing") {
          const zoom = view.scale * pixelRatio;
          const blend = activeMode === "playing" && !game.complete ? remainder / stepSeconds : 1;
          const px = game.previous.x + (game.player.x - game.previous.x) * blend;
          const py = game.previous.y + (game.player.y - game.previous.y) * blend;
          follow(view, level, { x: px, y: py }, game.player.vx, elapsed, dirty || game.player !== previousPlayer);
          previousPlayer = game.player;
          ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
          renderGame(ctx, view, level, game, blend, game.ticks * stepSeconds, preference.matches, feedback);
        }
      }

      dirty = false;
      raf = requestAnimationFrame(draw);
    }
    const refreshPreference = () => { dirty = true; };
    preference.addEventListener("change", refreshPreference);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      preference.removeEventListener("change", refreshPreference);
    };
  }, [audio, changeMode, flight, input, updateProgress]);

  const level = levels[index];
  useEffect(() => {
    if (!embedded) return;
    const player = shell.current?.closest("[data-game-player]") ?? shell.current;
    if (!player) return;
    let pending = 0;
    function leave() {
      // Starting a flight replaces the focused menu button with the stage.
      // Check where focus settled, including the shared player's controls.
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        if (flight.mode === "playing" && !player?.contains(document.activeElement)) changeMode("paused");
      });
    }
    player.addEventListener("focusout", leave);
    return () => {
      cancelAnimationFrame(pending);
      player.removeEventListener("focusout", leave);
    };
  }, [embedded, flight, changeMode]);
  const hint = level.hints[hud.hint];
  const result = progress.records[level.id];
  const last = index === levels.length - 1;
  const menu = mode === "menu";
  const picking = mode === "routes";
  const Root = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";

  function showChapter(selected: number) {
    setChapter(selected);
    changeMode("routes");
  }

  return (
    <Root className={embedded ? `${styles.root} ${styles.embedded}` : styles.root} data-updraft="" data-view={mode}
      ref={(node) => { shell.current = node; }}>
      <header className={styles.bar}>
        {menu || picking ? <div className={styles.brand}><span><Wind size={21} aria-hidden="true" /></span> OEECO <small>ORIGINALS</small></div> :
          <div className={styles.flightTitle}><span className={styles.levelNumber}>{String(index + 1).padStart(2, "0")}</span><Heading>{level.name}</Heading></div>}
        {menu || picking ? <SoundButton enabled={progress.sound} onClick={toggleSound} /> :
          <div className={styles.hud}>
            <span aria-label={`${hud.tokens} of ${level.tokens.length} Wind Tokens`}><TokenMark />{hud.tokens}/{level.tokens.length}</span>
            <span aria-label={`Elapsed time ${formatTime(hud.time * 60)}`}><Clock3 size={16} aria-hidden="true" />{formatTime(hud.time * 60)}</span>
            <button type="button" className={styles.pause} aria-label="Pause" onClick={() => changeMode("paused")}><Pause size={19} aria-hidden="true" /></button>
          </div>}
      </header>

      <section className={styles.stage} ref={stage} tabIndex={-1} aria-label={menu ? "UPDRAFT main menu" : "Flight area"}>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        {menu ? <div className={styles.coverText}>
          <Heading ref={menuHeading} tabIndex={-1}>UPDRAFT</Heading>
          <p>Ride the Wind. Find Your Way.</p>
          <div className={styles.menuActions}>
            <button type="button" className={styles.primary} onClick={() => start(0)}>Start Game <ArrowRight size={19} aria-hidden="true" /></button>
            {progress.active != null && <button type="button" className={styles.secondary} onClick={() => start(progress.active ?? 0)}>Continue Game</button>}
          </div>
        </div> : <>
          {mode === "playing" && hint && !hud.notice && <div className={styles.hint}>
            <Wind size={19} aria-hidden="true" /><div><strong>{hint.lines[0]}</strong><span className={styles.keyboardHint}>{hint.lines[1]}</span>
              <span className={styles.touchHint}>{hint.lines[1].replace("A / D or ← / →", "the direction buttons").replace("Space", "Jump / Glide")}</span></div>
          </div>}
          <div className={styles.notices} role="status" aria-live="polite">{hud.notice && <span>{hud.notice}</span>}</div>
          {mode === "playing" && <TouchControls input={input} />}
        </>}
      </section>

      {picking && <CampaignPicker embedded={embedded} selected={chapter} progress={progress} onSelect={setChapter} onStart={start} onBack={() => changeMode("menu")} />}

      {menu && <section className={styles.itinerary} aria-label="Flight routes">
        <div className={styles.routeLabel}><ArrowDown size={15} aria-hidden="true" />Flight routes</div>
        {chapters.map((item, i) => {
          const status = chapterProgress(progress, i);
          return <button className={styles.route} key={item.theme} type="button" onClick={() => showChapter(i)}>
            <span className={styles.routeIndex}>0{i + 1}</span>
            <span className={styles.routeTitle}><strong>{item.name}</strong><span>{status.completed === 4 ? "Chapter complete" : status.unlocked ? `${status.completed}/4 routes complete` : "Locked"}</span></span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>;
        })}
      </section>}

      <dialog className={styles.dialog} ref={dialog} aria-labelledby="updraft-dialog-title" onCancel={(event) => event.preventDefault()}>
        {mode === "paused" ? <>
          <span className={styles.dialogIcon}><Pause size={23} aria-hidden="true" /></span>
          <h2 id="updraft-dialog-title" ref={dialogHeading} tabIndex={-1}>Flight paused</h2>
          <p>{level.name}</p>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.primary} onClick={() => changeMode("playing")}>Resume <ArrowRight size={18} aria-hidden="true" /></button>
            <button type="button" className={styles.secondary} onClick={() => start(index)}>Restart Level</button>
            <SoundButton enabled={progress.sound} onClick={toggleSound} />
            <button type="button" className={styles.textButton} onClick={() => changeMode("menu")}><ArrowLeft size={17} aria-hidden="true" /> Return to Menu</button>
          </div>
        </> : mode === "complete" && result ? <>
          <span className={styles.dialogIcon}><Flag size={23} aria-hidden="true" /></span>
          <h2 id="updraft-dialog-title" ref={dialogHeading} tabIndex={-1}>{last ? "The lighthouse is lit" : "Delivery complete"}</h2>
          <p>{last ? "Your delivery brought the light back to Stormline." : level.name}</p>
          <dl className={styles.results}>
            <div><dt>Time</dt><dd>{formatTime(result.latest.ticks, true)}</dd></div>
            <div><dt>Wind Tokens</dt><dd>{result.latest.tokens}/{level.tokens.length}</dd></div>
            <div><dt>Personal best</dt><dd>{formatTime(result.best, true)}</dd></div>
          </dl>
          <MedalRow index={index} record={result} />
          <div className={styles.dialogActions}>
            <button type="button" className={styles.primary} onClick={() => last ? showChapter(2) : start(index + 1)}>{last ? "Flight routes" : "Continue"} <ArrowRight size={18} aria-hidden="true" /></button>
            <button type="button" className={styles.secondary} onClick={() => start(index)}>Replay</button>
          </div>
        </> : null}
      </dialog>
    </Root>
  );
}
