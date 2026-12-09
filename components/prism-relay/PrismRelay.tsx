"use client";

import { Wordmark } from "@/components/Wordmark";

import { gameStarted } from "@/lib/game-history";

import { ArrowLeft, ArrowRight, Lightbulb, RotateCcw, Undo2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { chapterOf, chapters, levels } from "@/lib/prism-relay/levels";
import { isComplete, trace } from "@/lib/prism-relay/optics";
import { decodeProgress, encodeProgress, hasProgress, isUnlocked, moves, openLevel, reset, rotate, stars, undo, type Session } from "@/lib/prism-relay/session";
import { Board } from "./Board";
import { ChapterPicker, LevelList, levelNumber, Stars } from "./LevelPicker";
import { PrismEmblem } from "./PrismEmblem";
import { playRelayCue, type Cue } from "./relay-sound";
import styles from "./prism-relay.module.css";

const storageKey = "oeeco.prism-relay.v2";
const legacyKey = "oeeco.prism-relay.v1";
const soundKey = "oeeco.prism-relay.sound";

function Gameplay({ session, onChange, onOpen, onMenu, onChapters, onCue, embedded }: {
  session: Session;
  onChange: (change: (current: Session) => Session) => void;
  onOpen: (index: number) => void;
  onMenu: () => void;
  onChapters: () => void;
  onCue: (cue: Cue) => void;
  embedded: boolean;
}) {
  const level = levels[session.level];
  const chapter = chapterOf(session.level);
  const result = trace(level, session.orientations);
  const complete = isComplete(level, result.lit);
  const moveCount = moves(session);
  const receivers = level.cells.filter((cell) => cell.kind === "receiver").length;
  const sources = level.cells.filter((cell) => cell.kind === "source").length;
  const lastLevel = session.level + 1 === levels.length;
  const allRestored = lastLevel && session.best.every((score) => score != null);
  const levelTitle = useRef<HTMLHeadingElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const Heading = embedded ? "h2" : "h1";
  const Subheading = embedded ? "h3" : "h2";

  useEffect(() => {
    (complete ? resultTitle : levelTitle).current?.focus();
  }, [complete, session.level]);

  function handleTurn(index: number) {
    const next = rotate(session, index);
    if (next === session) return;
    onChange((current) => current === session ? next : rotate(current, index));
    onCue(isComplete(level, trace(level, next.orientations).lit) ? "restore" : "turn");
  }

  return (
      <div className={styles.playLayout}>
        <section className={styles.puzzle} aria-label="Puzzle">
          <div className={styles.levelHeader}>
            <div>
              <p className={styles.eyebrow}>Chapter {levelNumber(chapter)} <span aria-hidden="true">/</span> Level {levelNumber(session.level)}</p>
              <Heading ref={levelTitle} tabIndex={-1}>{level.title}</Heading>
            </div>
            <div className={styles.moves}>
              <span role="status" className={styles.moveNumber}>{moveCount} <span>{moveCount === 1 ? "Move" : "Moves"}</span></span>
              <span className={styles.par}>Par {level.par}</span>
            </div>
          </div>
          <Board level={level} orientations={session.orientations} result={result} complete={complete} onRotate={handleTurn} />
          <div className={styles.boardCaption}>
            <span><span className={styles.signal} aria-hidden="true" /> {sources === 1 ? "Source online" : `${sources} sources online`}</span>
            <span role="status"><span className={styles.receiverStatus} data-complete={complete} aria-hidden="true" /> Receivers {result.lit.size}/{receivers}</span>
          </div>
        </section>
        <aside className={styles.sidebar} aria-label="Game controls and levels">
          {complete ? (
            <section className={styles.result} aria-labelledby="prism-result">
              <Stars count={stars(moveCount, level.par)} />
              <Subheading ref={resultTitle} id="prism-result" tabIndex={-1}>Light restored</Subheading>
              <p>{moveCount} {moveCount === 1 ? "move" : "moves"} · Par {level.par}</p>
              {allRestored && <p className={styles.campaignResult}>All 24 levels complete.</p>}
              <div className={styles.resultActions}>
                <button type="button" className={styles.primary} onClick={lastLevel ? onMenu : () => onOpen(session.level + 1)}>
                  {lastLevel ? "Back to Menu" : "Next Level"}<ArrowRight size={17} aria-hidden="true" />
                </button>
                <button type="button" className={styles.secondary} onClick={() => onChange(reset)}><RotateCcw size={15} aria-hidden="true" /> Replay</button>
              </div>
            </section>
          ) : (
            <section className={styles.guide}>
              <Subheading className={styles.eyebrow}>Objective</Subheading>
              <p>{level.objective}</p>
              <small>Click or tap a mirror to turn it 90°. With a keyboard, use Tab and Enter or Space.</small>
              <button type="button" className={styles.hintToggle} aria-expanded={hintOpen} aria-controls="prism-hint" onClick={() => setHintOpen(!hintOpen)}>
                <Lightbulb size={15} aria-hidden="true" /> {hintOpen ? "Hide Hint" : "Show Hint"}
              </button>
              <div className={styles.hint} id="prism-hint" hidden={!hintOpen}><p>{level.hint}</p></div>
            </section>
          )}
          <div className={styles.tools}>
            <button type="button" className={styles.secondary} onClick={() => onChange(undo)} disabled={moveCount === 0}>
              <Undo2 size={17} aria-hidden="true" /> Undo
            </button>
            <button type="button" className={styles.secondary} onClick={() => onChange(reset)} disabled={moveCount === 0}>
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
          </div>
          <LevelList chapter={chapter} session={session} onOpen={onOpen} onChapters={onChapters} embedded={embedded} />
        </aside>
      </div>
  );
}

export function PrismRelay({ embedded = false }: { embedded?: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  const [view, setView] = useState<"menu" | "chapters" | "playing">("menu");
  const [pickedChapter, setPickedChapter] = useState(0);
  const [returnToPuzzle, setReturnToPuzzle] = useState(false);
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(false);
  const menuTitle = useRef<HTMLHeadingElement>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    try {
      setSession(decodeProgress(localStorage.getItem(storageKey) ?? localStorage.getItem(legacyKey)));
      setSound(localStorage.getItem(soundKey) === "on");
    }
    catch { /* The game remains playable when storage is unavailable. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || !session) return;
    try { localStorage.setItem(storageKey, encodeProgress(session)); }
    catch { /* The current attempt remains available in memory. */ }
  }, [ready, session]);

  useEffect(() => () => { void audio.current?.close().catch(() => {}); }, []);

  function enterPuzzle() {
    setView("playing");
    gameStarted("prism-relay");
  }

  function open(index: number, restart = false) {
    if (!isUnlocked(index, session)) return;
    setSession((current) => !restart && current?.level === index ? current : openLevel(index, current ?? undefined));
    enterPuzzle();
  }

  function showMenu() {
    setView("menu");
    requestAnimationFrame(() => menuTitle.current?.focus());
  }

  function showChapters() {
    setPickedChapter(chapterOf(session?.level ?? 0));
    setReturnToPuzzle(view === "playing");
    setView("chapters");
  }

  function toggleSound() {
    const enabled = !sound;
    setSound(enabled);
    try { localStorage.setItem(soundKey, enabled ? "on" : "off"); }
    catch { /* The setting stays in effect for this session. */ }
    if (enabled) void playRelayCue(audio, "turn");
    else void audio.current?.suspend().catch(() => {});
  }

  const continueGame = hasProgress(session);
  const backToPuzzle = view === "chapters" && returnToPuzzle;
  const Stage = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";

  return (
    <Stage className={embedded ? `${styles.stage} ${styles.embedded}` : styles.stage}>
      <div className={styles.frame}>
        <header className={styles.masthead}>
          {view !== "menu" && (
            <button type="button" className={styles.menuButton} onClick={backToPuzzle ? () => setView("playing") : showMenu}>
              <ArrowLeft size={16} aria-hidden="true" /> {backToPuzzle ? "Puzzle" : "Menu"}
            </button>
          )}
          <span className={styles.wordmark}>{view === "menu" ? <Wordmark reverse /> : <><PrismEmblem small /> Prism Relay</>}</span>
          <button type="button" className={styles.sound} aria-label="Sound" aria-pressed={sound} disabled={!ready} onClick={toggleSound}>
            {sound ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
            <span>Sound <span>{sound ? "on" : "off"}</span></span>
          </button>
        </header>
        {view === "playing" && session ? (
          <Gameplay
            key={session.level}
            session={session}
            onChange={(change) => setSession((current) => current ? change(current) : current)}
            onOpen={open}
            onMenu={showMenu}
            onChapters={showChapters}
            onCue={(cue) => { if (sound) void playRelayCue(audio, cue); }}
            embedded={embedded}
          />
        ) : view === "chapters" ? (
          <ChapterPicker selected={pickedChapter} onSelect={setPickedChapter} onOpen={open} session={session} embedded={embedded} />
        ) : (
          <>
            <div className={styles.menu}>
              <div className={styles.intro}>
                <p className={styles.eyebrow}>Optical puzzle</p>
                <Heading ref={menuTitle} tabIndex={-1}>Prism<br />Relay<span>.</span></Heading>
                <p className={styles.tagline}>Restore the Light. Solve the Path.</p>
                <div className={styles.menuActions}>
                  {continueGame && <button type="button" className={styles.primary} onClick={enterPuzzle}>Continue Game <ArrowRight size={18} aria-hidden="true" /></button>}
                  <button type="button" className={continueGame ? styles.secondary : styles.primary} disabled={!ready} onClick={() => open(0, true)}>
                    Start Game {!continueGame && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                  <button type="button" className={styles.secondary} disabled={!ready} onClick={showChapters}>Chapters</button>
                </div>
              </div>
              <div className={styles.emblem}><PrismEmblem /></div>
            </div>
            <footer className={styles.menuFooter}>{levels.length} handcrafted levels across {chapters.length} chapters</footer>
          </>
        )}
      </div>
    </Stage>
  );
}
