"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Flag } from "lucide-react";
import type { GardenAudio } from "@/lib/thimble-greens/audio";
import { courses, worlds } from "@/lib/thimble-greens/courses";
import { paint, scenery, type Burst, type Aim } from "@/lib/thimble-greens/art";
import {
  DT,
  dispose,
  powerOf,
  rails,
  type Point,
  hit,
  limit,
  predict,
  PULL,
  step,
  type Round,
} from "@/lib/thimble-greens/physics";
import { coursePoint, pointerPull } from "@/lib/thimble-greens/input";
import styles from "./greens.module.css";

export function CourseView({
  id,
  round,
  audio,
  paused,
  onPause,
  onRest,
}: {
  id: number;
  round: Round;
  audio: GardenAudio;
  paused: boolean;
  onPause: () => void;
  onRest: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tip, setTip] = useState(""),
    [power, setPower] = useState(-1);
  const [count, setCount] = useState(round.strokes);
  const h = courses[id];
  // Pause keeps the sleeping/rolling body and the solver's warm contact state.
  useEffect(() => () => dispose(round), [round]);
  useEffect(() => {
    if (paused) return;
    setTip("");
    const el = canvas.current!,
      c = el.getContext("2d", { alpha: false })!,
      s = round;
    let bg: HTMLCanvasElement,
      scale = 1,
      frame = 0,
      last = 0,
      clock = 0,
      acc = 0,
      timeout = 0,
      stopped = false;
    let bursts: Burst[] = [],
      aim: Aim | null = null,
      drag: { pointer: number; start: Point } | null = null,
      pending: Point | null = null;
    function fit() {
      const r = el.getBoundingClientRect(),
        ratio = Math.min(
          2.5,
          window.devicePixelRatio || 1,
          1750 / Math.max(r.width, r.height),
        );
      const width = Math.max(1, Math.round(r.width * ratio)),
        height = Math.max(1, Math.round(r.height * ratio));
      if (bg && el.width === width && el.height === height) return;
      if (bg) cancel();
      el.width = width;
      el.height = height;
      scale = Math.min(width, height) / 440;
      bg = scenery(h, id, width, height, scale);
    }
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    fit();
    rails(h); // Cache the static mesh before the first pointer move.
    const visibility = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) pause();
    });
    visibility.observe(el);
    function notice(t: string) {
      setTip(t);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setTip(""), 2100);
    }
    function draw() {
      paint(c, bg, h, s, id, scale, clock, aim, bursts);
      el.dataset.mode = s.mode;
      if (s.mode === "ready") {
        el.dataset.ball = [s.x, s.y].join(",");
        el.dataset.time = String(s.time);
        el.dataset.open = String(s.open);
      }
    }
    function run(now: number) {
      const delta = Math.min(0.08, (now - (last || now)) / 1000);
      last = now;
      clock += delta;
      if (pending) {
        update(...pending);
        pending = null;
      }
      if (!aim && !stopped) acc += delta;
      while (acc >= DT && !stopped) {
        const rolling = s.mode === "rolling",
          old = s.event,
          x = s.x,
          y = s.y;
        step(h, s);
        acc -= DT;
        if (s.event !== old && s.effect) {
          const fx = s.effect;
          audio.fx(fx, s.impact);
          bursts.push({
            x: fx === "splash" ? x : s.x,
            y: fx === "splash" ? y : s.y,
            fx,
            at: clock,
          });
          if (fx === "splash") notice("Water  ·  +1 penalty");
          if (fx === "switch")
            notice(h.banks ? "Rail lock released" : "Eclipse lifted");
        }
        if (rolling && s.mode !== "rolling") {
          setCount(s.strokes);
          if (s.mode === "ready") onRest();
          else {
            stopped = true;
            window.clearTimeout(timeout);
            timeout = window.setTimeout(onRest, 660);
          }
        }
      }
      bursts = bursts.filter((f) => clock - f.at < 0.64);
      audio.frame(s, h);
      draw();
      frame = requestAnimationFrame(run);
    }
    function cancel() {
      pending = null;
      aim = null;
      drag = null;
      setPower(-1);
    }
    function update(dx: number, dy: number) {
      if (aim?.dx === dx && aim.dy === dy) return;
      aim = { dx, dy, trail: h.expert ? null : predict(h, s, dx, dy) };
      if (process.env.NODE_ENV === "development" && aim.trail) {
        const end = aim.trail.end;
        el.dataset.prediction = JSON.stringify([
          end.x,
          end.y,
          end.mode,
          end.penalties,
        ]);
      }
      setPower(Math.round(powerOf(dx, dy) * 100));
    }
    function pull(e: PointerEvent): Point {
      const rect = el.getBoundingClientRect();
      return pointerPull(
        rect,
        [window.innerWidth, window.innerHeight],
        [s.x, s.y],
        drag!.start,
        coursePoint(rect, e.clientX, e.clientY),
      );
    }
    function down(e: PointerEvent) {
      if (
        paused ||
        s.mode !== "ready" ||
        drag ||
        e.button !== 0 ||
        !e.isPrimary
      )
        return;
      const r = el.getBoundingClientRect(),
        p = coursePoint(r, e.clientX, e.clientY);
      if (
        Math.hypot(s.x - p[0], s.y - p[1]) >
        Math.max(22, (24 * 440) / Math.min(r.width, r.height))
      ) {
        notice("Press the white ball and pull back.");
        return;
      }
      setTip("");
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      drag = { start: p, pointer: e.pointerId };
      update(0, 0);
      draw();
    }
    function move(e: PointerEvent) {
      if (!drag || drag.pointer !== e.pointerId) return;
      pending = pull(e);
    }
    function release(vector: Point | null) {
      if (vector && hit(s, ...vector)) {
        setCount(s.strokes);
        audio.fx("putt", s.power);
        el.dataset.mode = s.mode;
      }
      cancel();
    }
    function up(e: PointerEvent) {
      if (drag?.pointer === e.pointerId) {
        release(pull(e));
      }
    }
    function lost(e: PointerEvent) {
      if (drag?.pointer === e.pointerId) cancel();
    }
    function key(e: KeyboardEvent) {
      if (
        s.mode !== "ready" ||
        drag ||
        ![
          "ArrowRight",
          "ArrowLeft",
          "ArrowUp",
          "ArrowDown",
          "Enter",
          " ",
        ].includes(e.key)
      )
        return;
      e.preventDefault();
      if (e.key === "Enter" || e.key === " ") {
        if (!e.repeat) release(aim ? [aim.dx, aim.dy] : null);
        return;
      }
      const a = aim
        ? Math.atan2(aim.dy, aim.dx)
        : h.expert
          ? Math.PI / 2
          : Math.atan2(s.y - h.cup[1], s.x - h.cup[0]);
      const angle =
        a +
        (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) *
          (e.shiftKey ? 0.009 : 0.044);
      const d = Math.min(
        PULL,
        Math.max(
          5,
          (aim ? Math.hypot(aim.dx, aim.dy) : 54) +
            (e.key === "ArrowUp" ? 2 : e.key === "ArrowDown" ? -2 : 0),
        ),
      );
      update(Math.cos(angle) * d, Math.sin(angle) * d);
    }
    function pause() {
      if (s.mode === "ready" || s.mode === "rolling") {
        cancel();
        onPause();
      }
    }
    function hide() {
      if (document.hidden) pause();
    }
    function esc(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        el.parentElement?.contains(document.activeElement)
      )
        pause();
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", lost);
    el.addEventListener("lostpointercapture", lost);
    el.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", pause);
    window.addEventListener("keydown", esc);
    frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      window.clearTimeout(timeout);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", lost);
      el.removeEventListener("lostpointercapture", lost);
      el.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", pause);
      window.removeEventListener("keydown", esc);
    };
  }, [id, h, round, paused, audio, onPause, onRest]);
  return (
    <div className={styles.play} data-expert={!!h.expert} inert={paused}>
      <header className={styles.hud}>
        <div className={styles.hole}>
          <Flag size={15} fill="currentColor" />
          {String(id + 1).padStart(2, "0")}
        </div>
        <div className={styles.label}>
          <small>{worlds[Math.floor(id / 6)]}</small>
          <strong>{h.name}</strong>
        </div>
        <div className={styles.stat}>
          Par <b>{h.par}</b>
        </div>
        <div className={styles.stat}>
          Shots{" "}
          <b>
            {count}
            <span>/{limit(h)}</span>
          </b>
        </div>
        <button type="button" aria-label="Pause" onClick={onPause}>
          <Pause size={19} fill="currentColor" />
        </button>
      </header>
      <canvas
        data-assist={h.expert ? "off" : "trajectory"}
        tabIndex={0}
        ref={canvas}
        aria-label={
          "Putting green. " +
          h.hint +
          " Arrow keys aim and change power. Enter shoots."
        }
      />
      <div className={styles.tip} role="status">
        {power >= 0 ? (
          <>
            <meter min={0} max={100} value={power} aria-label="Power" />
            <b>{power}%</b>
            <span>{power ? "Release to putt" : "Pull back to aim"}</span>
          </>
        ) : (
          tip ||
          (round.ride
            ? "Riding · Hold the ball to freeze the platform."
            : h.hint)
        )}
      </div>
    </div>
  );
}
