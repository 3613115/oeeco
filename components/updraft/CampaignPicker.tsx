"use client";

import { ArrowLeft, ArrowRight, Check, CircleGauge, Flag, LockKeyhole, Wind } from "lucide-react";
import { useEffect, useRef } from "react";
import { chapters, levels, type Level } from "@/lib/updraft/levels";
import { chapterProgress, formatTime, isUnlocked, medals, speedTarget, type LevelRecord, type Progress } from "@/lib/updraft/progress";
import { renderChapterVignette } from "@/lib/updraft/render";
import styles from "./updraft.module.css";

function ChapterArt({ theme }: { theme: Level["sky"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface?.getContext("2d");
    if (!surface || !ctx) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(width * ratio);
      surface.height = Math.round(height * ratio);
      ctx.scale(ratio, ratio);
      renderChapterVignette(ctx, width, height, theme);
    });
    resize.observe(surface);
    return () => resize.disconnect();
  }, [theme]);
  return <canvas className={styles.chapterArt} ref={canvas} aria-hidden="true" />;
}

export function MedalRow({ index, record, compact = false }: { index: number; record?: LevelRecord; compact?: boolean }) {
  const earned = medals(record);
  const objectives = [
    { key: "speed", name: "Speed", detail: `${formatTime(speedTarget(index))} or faster`, won: earned.speed, Icon: CircleGauge },
    { key: "tokens", name: "Wind Tokens", detail: `${record?.mostTokens ?? 0}/3 best`, won: earned.tokens, Icon: Wind },
    { key: "landing", name: "Perfect Landing", detail: "Marked strip", won: earned.perfect, Icon: Flag },
  ];

  return <ul className={compact ? styles.miniMedals : styles.medals} aria-label="Mastery medals">
    {objectives.map(({ key, name, detail, won, Icon }) => <li key={key} data-earned={won} data-medal={key}>
      <span aria-hidden="true"><Icon size={compact ? 14 : 19} /></span>
      {compact ? <span className={styles.visuallyHidden}>{name}, {won ? "earned" : "available"}</span> :
        <div><strong>{name}</strong><small>{won ? "Earned" : detail}</small></div>}
    </li>)}
  </ul>;
}

export function CampaignPicker({ embedded, selected, progress, onSelect, onStart, onBack }: {
  embedded: boolean;
  selected: number;
  progress: Progress;
  onSelect: (chapter: number) => void;
  onStart: (index: number) => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [selected]);
  const chapter = chapters[selected];
  const current = chapterProgress(progress, selected);
  const total = chapters.reduce((sum, _, i) => sum + chapterProgress(progress, i).tokens, 0);
  const Heading = embedded ? "h2" : "h1";

  return <section className={styles.campaign} data-theme={chapter.theme} aria-label="Flight routes">
    <div className={styles.campaignTools}>
      <button type="button" className={styles.textButton} onClick={onBack}><ArrowLeft size={17} aria-hidden="true" /> Main Menu</button>
      <span><Wind size={16} aria-hidden="true" /> {total}/36 Wind Tokens</span>
    </div>
    <nav className={styles.chapterNav} aria-label="Chapters">
      {chapters.map((entry, i) => {
        const status = chapterProgress(progress, i);
        return <button type="button" key={entry.theme} aria-pressed={i === selected} onClick={() => onSelect(i)}>
          {entry.name}
          {status.completed === 4 ? <Check size={15} aria-label="Complete" /> : !status.unlocked ? <LockKeyhole size={14} aria-label="Locked" /> : null}
        </button>;
      })}
    </nav>
    <div className={styles.chapterHeading}>
      <div>
        <span className={styles.chapterStatus}>{current.completed === 4 ? "Chapter complete" : `${current.completed}/4 routes complete`}</span>
        <Heading ref={heading} tabIndex={-1}>{chapter.name}</Heading>
        <p>{chapter.description}</p>
      </div>
      <ChapterArt theme={chapter.theme} />
    </div>
    <ol className={styles.levelGrid} start={chapter.start + 1}>
      {levels.slice(chapter.start, chapter.end).map((level, offset) => {
        const i = chapter.start + offset;
        const unlocked = isUnlocked(progress, i);
        const record = progress.records[level.id];
        return <li key={level.id} className={styles.levelCard}>
          <button type="button" aria-label={`Level ${i + 1} ${level.name}`} onClick={() => onStart(i)} disabled={!unlocked}>
            <span className={styles.routeIndex}>{String(i + 1).padStart(2, "0")}</span>
            <span className={styles.routeTitle}><strong>{level.name}</strong><span>{record ? `Best ${formatTime(record.best, true)} · ${record.mostTokens}/3 tokens` : unlocked ? `Speed target ${formatTime(speedTarget(i))}` : "Locked"}</span></span>
            {unlocked ? <ArrowRight size={17} aria-hidden="true" /> : <LockKeyhole size={15} aria-hidden="true" />}
          </button>
          <MedalRow index={i} compact record={record} />
        </li>;
      })}
    </ol>
    <p className={styles.landingNote}><Flag size={16} aria-hidden="true" /> For Perfect Landing, touch down gently on the marked strip and finish without checkpoint recovery.</p>
  </section>;
}
