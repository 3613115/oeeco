"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Leaf,
  Medal,
  Music2,
  RotateCcw,
  Settings2,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { gameStarted } from "@/lib/game-history";
import { courses, worlds, pars } from "@/lib/thimble-greens/courses";
import { fresh, initPhysics, type Round } from "@/lib/thimble-greens/physics";
import {
  awards,
  canPlay,
  criteria,
  empty,
  finish,
  load,
  medal,
  result,
  write,
  type Save,
} from "@/lib/thimble-greens/progress";
import { GardenAudio } from "@/lib/thimble-greens/audio";
import { CourseView } from "./CourseView";
import css from "./greens.module.css";

type Screen =
  | "home"
  | "worlds"
  | "courses"
  | "play"
  | "pause"
  | "won"
  | "failed"
  | "world"
  | "victory"
  | "settings"
  | "awards";
const total = (a: number[]) => a.reduce((x, y) => x + y, 0);
const number = (n: number) => String(n + 1).padStart(2, "0");
export function ThimbleGreens({ embedded = false }: { embedded?: boolean }) {
  const [engine, setEngine] = useState("loading");
  const [screen, show] = useState<Screen>("home"),
    [id, setId] = useState(0),
    [token, setToken] = useState(0);
  const [expertTab, chooseExpert] = useState(false);
  const [data, set] = useState(empty),
    [failed, warn] = useState(false),
    [newAward, unlock] = useState("");
  const save = useRef(data),
    round = useRef(fresh(courses[0])),
    [audio] = useState(() => new GardenAudio());
  const panel = useRef<HTMLDivElement>(null),
    root = useRef<HTMLElement>(null);
  const w = Math.floor(id / 6),
    h = courses[id],
    scores = data.best.slice(w * 6, w * 6 + 6),
    complete = data.best.every(Boolean);
  const done = data.best.filter(Boolean).length,
    best = total(data.best);
  const gardenDone = !!medal(data, w);
  const game = screen === "play" || screen === "pause";
  const Title = embedded ? "h2" : "h1";
  const current = round.current;
  const persist = useCallback((v: Save) => {
    save.current = v;
    set(v);
    warn(!write(v));
  }, []);
  useEffect(() => {
    save.current = load();
    set(save.current);
    chooseExpert(save.current.next >= 18);
    let active = true;
    audio.preload();
    void initPhysics().then(
      (v) => {
        if (active) setEngine(v);
      },
      () => {
        if (active) setEngine("error");
      },
    );
    return () => {
      active = false;
      audio.close();
    };
  }, [audio]);
  useEffect(() => {
    if (panel.current) {
      panel.current.scrollTop = 0;
      if (screen !== "home") panel.current.focus({ preventScroll: true });
    }
  }, [screen]);
  function start(i: number, resume = false) {
    const old = save.current,
      lie = old.active?.lie;
    if (!canPlay(old, i)) return;
    chooseExpert(i >= 18);
    const s = (round.current =
      resume && old.active?.i === i && lie ? { ...lie } : fresh(courses[i]));
    persist({ ...old, next: i, active: { i, lie: { ...s } } });
    setId(i);
    setToken((x) => x + 1);
    show("play");
    unlock("");
    audio.start(Math.floor(i / 6) % 3, old.music, old.sound);
    gameStarted("thimble-greens");
    if (embedded)
      root.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }
  const pause = useCallback(() => {
    if (round.current.mode === "sunk" || round.current.mode === "failed")
      return;
    audio.pause();
    show("pause");
  }, [audio]);
  const rest = useCallback(() => {
    const s = round.current,
      old = save.current;
    if (s.mode === "ready") {
      persist({ ...old, active: { i: id, lie: { ...s } } });
      return;
    }
    audio.pause();
    if (s.mode === "failed") {
      persist({ ...old, active: undefined, next: id });
      show("failed");
      return;
    }
    const updated = finish(old, id, s);
    unlock(
      awards.filter((_, j) => updated.earned[j] && !old.earned[j]).join(" · "),
    );
    persist(updated);
    show("won");
  }, [id, audio, persist]);
  function options(which: "music" | "sound") {
    const v = { ...data, [which]: !data[which] };
    persist(v);
    if (v[which] && which === "sound") {
      audio.start(w % 3, false, true);
      audio.fx("bridge");
    } else audio.pause();
  }
  function next() {
    if (screen === "won" && gardenDone) {
      show("world");
      return;
    }
    if (screen === "world" && complete) {
      show("victory");
      return;
    }
    start(data.next);
  }
  function go(s: Screen) {
    audio.pause();
    show(s);
  }
  const controls = (
    <div className={css.switches}>
      <button aria-pressed={data.sound} onClick={() => options("sound")}>
        {data.sound ? <Volume2 /> : <VolumeX />} Effects{" "}
        {data.sound ? "on" : "off"}
      </button>
      <button aria-pressed={data.music} onClick={() => options("music")}>
        <Music2 /> Music {data.music ? "on" : "off"}
      </button>
    </div>
  );
  function back(label: string, screen: Screen) {
    return (
      <button className={css.back} onClick={() => go(screen)}>
        <ArrowLeft /> {label}
      </button>
    );
  }
  function nextButton(text: string, fn: () => void) {
    return (
      <button className={css.primary} onClick={fn}>
        {text}
        <ArrowRight />
      </button>
    );
  }
  function menu(title: string, tag: string, body: ReactNode) {
    return (
      <div className={css.card}>
        <small>{tag}</small>
        <Title>{title}</Title>
        {body}
      </div>
    );
  }
  return (
    <section
      className={css.root}
      data-thimble=""
      ref={root}
      data-screen={engine === "loading" || engine === "error" ? engine : screen}
      data-rapier={engine}
      data-world={w % 3}
      data-embedded={embedded ? "true" : "false"}
      aria-label="Thimble Greens game"
    >
      {game && (
        <CourseView
          key={token}
          id={id}
          round={current}
          audio={audio}
          paused={screen === "pause"}
          onPause={pause}
          onRest={rest}
        />
      )}
      {screen !== "play" && (
        <div ref={panel} className={css.panel} tabIndex={-1}>
          {engine === "loading" ? (
            <p role="status">Preparing the greens…</p>
          ) : engine === "error" ? (
            <div className={css.card} role="alert">
              <p>
                Couldn’t load the putting engine. Check that WebAssembly is
                enabled.
              </p>
              {nextButton("Try again", () => {
                setEngine("loading");
                void initPhysics().then(setEngine, () => setEngine("error"));
              })}
            </div>
          ) : (
            screen === "home" && (
              <div className={css.home}>
                <div className={css.crest}>
                  <span />
                  <Leaf size={19} />
                  <span />
                </div>
                <Title>
                  Thimble
                  <br />
                  <em>Greens</em>
                </Title>
                <p>
                  36 holes <i /> 2 courses <i /> Par 126
                </p>
                {nextButton(
                  data.active
                    ? "Resume hole " + number(data.active.i)
                    : complete
                      ? "Play again"
                      : done
                        ? "Play hole " + number(data.next)
                        : "Tee off",
                  () => start(data.active?.i ?? data.next, !!data.active),
                )}
                <button className={css.map} onClick={() => go("worlds")}>
                  Choose a course <ChevronRight />
                </button>
                <div className={css.links}>
                  <button onClick={() => go("awards")}>
                    <Trophy /> Awards
                  </button>
                  <button onClick={() => go("settings")}>
                    <Settings2 /> Settings
                  </button>
                </div>
              </div>
            )
          )}
          {screen === "worlds" && (
            <div className={css.board}>
              {back("Home", "home")}
              <Title>Choose a garden</Title>
              <div className={css.tabs} aria-label="Course">
                <button
                  aria-pressed={!expertTab}
                  onClick={() => chooseExpert(false)}
                >
                  Adventure Course
                </button>
                <button
                  aria-pressed={expertTab}
                  disabled={!data.expertUnlocked}
                  onClick={() => chooseExpert(true)}
                >
                  Expert Course {data.expertUnlocked ? "" : "· Locked"}
                </button>
              </div>
              <p>
                {expertTab
                  ? "Holes 19–36 · Par 72 · Direction only, no guide"
                  : data.expertUnlocked
                    ? "Holes 01–18 · Par 54 · Trajectory guide"
                    : "Finish Adventure to unlock Expert · " +
                      data.best.slice(0, 18).filter(Boolean).length +
                      "/18"}
              </p>
              <div className={css.cards}>
                {worlds.map((name, j) => {
                  if (j >= 3 !== expertTab) return null;
                  const played = data.best.slice(j * 6, j * 6 + 6),
                    num = played.filter(Boolean).length;
                  return (
                    <button
                      key={name}
                      onClick={() => {
                        setId(j * 6);
                        go("courses");
                      }}
                    >
                      <img
                        src={"/assets/thimble-greens/" + (j % 3) + ".webp"}
                        alt=""
                      />
                      <div>
                        <small>
                          Holes {number(j * 6)} – {number(j * 6 + 5)}
                        </small>
                        <strong>{name}</strong>
                        <span>
                          {medal(data, j) || num + " of 6 played"} · Par{" "}
                          {pars[j]}
                        </span>
                      </div>
                      <ChevronRight />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {screen === "courses" && (
            <div className={css.board}>
              {back("Gardens", "worlds")}
              <Title>{worlds[w]}</Title>
              <p>
                {w >= 3
                  ? "Expert Course · No trajectory guide"
                  : "Adventure Course · Trajectory guide"}
              </p>
              <div className={css.score}>
                {scores.map((score, j) => {
                  const i = w * 6 + j;
                  return (
                    <button key={i} onClick={() => start(i)}>
                      <b>{number(i)}</b>
                      <span>
                        {courses[i].name}
                        <small>
                          Par {courses[i].par}
                          {score ? "  ·  Best " + score : ""}
                        </small>
                      </span>
                      {score ? <Check /> : <ChevronRight />}
                    </button>
                  );
                })}
              </div>
              <p>
                {medal(data, w)
                  ? medal(data, w) + " · " + total(scores) + " strokes"
                  : "Best scores count toward medals"}{" "}
                · Par {pars[w]}
              </p>
            </div>
          )}
          {screen === "pause" &&
            menu(
              "Paused",
              number(id) + "  /  " + h.name,
              <>
                {nextButton("Resume", () => {
                  audio.start(w % 3, data.music, data.sound);
                  show("play");
                })}
                <button onClick={() => start(id)}>
                  <RotateCcw /> Restart hole
                </button>
                {controls}
                <button onClick={() => go("courses")}>Choose a hole</button>
                <button onClick={() => go("home")}>Save & exit</button>
              </>,
            )}
          {screen === "settings" &&
            menu(
              "Settings",
              "Thimble Greens",
              <>
                {controls}
                <p>
                  Press the ball and pull back, away from your target. Pull
                  farther for more power. Release to putt, or return to the ball
                  to cancel.
                </p>
                <p>
                  Time freezes as you aim. Adventure shows the path. Expert
                  shows only your direction. Land on a lift or lantern to ride
                  it. A splash adds a penalty. You have four shots over par.
                </p>
                <p>
                  On a keyboard, focus the green. Use the arrows to aim and
                  adjust power. Press Enter to putt.
                </p>
                {back("Home", "home")}
              </>,
            )}
          {screen === "awards" && (
            <div className={css.board}>
              {back("Home", "home")}
              <Title>Awards</Title>
              <div className={css.medals}>
                {worlds.map((name, j) => (
                  <span key={name}>
                    <Medal />
                    {name} · {medal(data, j) || "—"}
                  </span>
                ))}
              </div>
              <div className={css.awards}>
                {awards.map((name, i) => (
                  <div key={name} data-on={data.earned[i]}>
                    <Trophy />
                    <div>
                      <strong>{name}</strong>
                      <span>{criteria[i]}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p>
                Gold at par or better · Silver up to +3 · Bronze for finishing
              </p>
            </div>
          )}
          {screen === "failed" &&
            menu(
              "Out of strokes",
              number(id) + "  /  " + h.name,
              <>
                <p>{h.hint}</p>
                {nextButton("Try again", () => start(id))}
                {back("Choose a hole", "courses")}
              </>,
            )}
          {screen === "won" &&
            menu(
              result(current.strokes, h.par),
              number(id) + "  /  " + h.name,
              <>
                <div className={css.numbers}>
                  <span>
                    Shots<b>{current.strokes}</b>
                  </span>
                  <span>
                    Par<b>{h.par}</b>
                  </span>
                  <span>
                    Best<b>{data.best[id]}</b>
                  </span>
                </div>
                {newAward && (
                  <p className={css.badge}>
                    <Trophy />
                    {newAward}
                  </p>
                )}
                {nextButton(gardenDone ? "Garden results" : "Next hole", next)}
                <button onClick={() => start(id)}>
                  <RotateCcw /> Replay hole
                </button>
                {back("Courses", "courses")}
              </>,
            )}
          {screen === "world" &&
            menu(
              worlds[w],
              "Garden complete",
              <>
                <p className={css.badge}>
                  <Medal />
                  {medal(data, w)} · {total(scores)} / {pars[w]} par
                </p>
                <div className={css.numbers}>
                  {scores.map((v, i) => (
                    <span key={i}>
                      {number(w * 6 + i)}
                      <b>{v}</b>
                    </span>
                  ))}
                </div>
                {w < 3 && data.expertUnlocked && !complete && (
                  <p>
                    Adventure complete · {total(data.best.slice(0, 18))} / 54
                    <br />
                    Expert unlocked. Aim with direction and power alone.
                  </p>
                )}
                {nextButton(
                  complete
                    ? "Final results"
                    : w < 3 && data.expertUnlocked
                      ? "Play Expert Course"
                      : "Next garden",
                  next,
                )}
                {back("Courses", "courses")}
              </>,
            )}
          {screen === "victory" &&
            menu(
              "All 36 holes!",
              "Tour complete",
              <>
                <p className={css.badge}>
                  <Trophy />
                  Best total {best} · Par 126
                </p>
                <div className={css.results}>
                  {worlds.map((name, j) => (
                    <div key={name}>
                      <span>{name}</span>
                      <b>{medal(data, j)}</b>
                    </div>
                  ))}
                </div>
                {nextButton("View awards", () => go("awards"))}
                {back("Home", "home")}
              </>,
            )}
        </div>
      )}
      {failed && (
        <span className={css.warning}>Storage unavailable · session only</span>
      )}
    </section>
  );
}
