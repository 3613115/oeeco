import { LockKeyhole, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import { chapters, levels, levelsPerChapter } from "@/lib/prism-relay/levels";
import { isUnlocked, stars, type Session } from "@/lib/prism-relay/session";
import styles from "./prism-relay.module.css";

export const levelNumber = (index: number) => String(index + 1).padStart(2, "0");

export function Stars({ count }: { count: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${count} out of 3 stars`}>
      {[1, 2, 3].map((star) => <Star key={star} size={19} aria-hidden="true" data-earned={star <= count} />)}
    </span>
  );
}

export function LevelList({ chapter, session, onOpen, onChapters, embedded }: {
  chapter: number;
  session: Session | null;
  onOpen: (level: number) => void;
  onChapters?: () => void;
  embedded: boolean;
}) {
  const first = chapter * levelsPerChapter;
  const Heading = embedded ? "h3" : "h2";
  return (
    <nav className={styles.levelNav} aria-label={onChapters ? "Levels" : "Chapter levels"}>
      <div className={styles.levelNavHeading}>
        <Heading className={styles.eyebrow}>{onChapters ? "Levels" : chapters[chapter].title}</Heading>
        {onChapters && <button type="button" className={styles.chapterShortcut} onClick={onChapters}>Chapters</button>}
      </div>
      {levels.slice(first, first + levelsPerChapter).map((candidate, offset) => {
        const index = first + offset;
        const current = Boolean(onChapters) && session?.level === index;
        const unlocked = isUnlocked(index, session);
        const best = session?.best[index];
        return (
          <button
            key={candidate.title}
            type="button"
            className={styles.levelChoice}
            aria-current={current ? "step" : undefined}
            aria-disabled={current || !unlocked}
            aria-label={unlocked ? undefined : `${levelNumber(index)} ${candidate.title}, locked`}
            disabled={!unlocked}
            onClick={() => { if (!current) onOpen(index); }}
          >
            <span className={styles.levelIndex}>{levelNumber(index)}</span>
            <span>{candidate.title}</span>
            {best != null ? <Stars count={stars(best, candidate.par)} /> : !unlocked && <LockKeyhole size={13} aria-hidden="true" />}
          </button>
        );
      })}
    </nav>
  );
}

export function ChapterPicker({ selected, onSelect, onOpen, session, embedded }: {
  selected: number;
  onSelect: (chapter: number) => void;
  onOpen: (level: number) => void;
  session: Session | null;
  embedded: boolean;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const Heading = embedded ? "h2" : "h1";
  useEffect(() => { title.current?.focus(); }, []);

  return (
    <section className={styles.chapterPicker} aria-labelledby="prism-chapters">
      <div className={styles.chapterTitle}>
        <Heading ref={title} id="prism-chapters" tabIndex={-1}>Chapters</Heading>
      </div>
      <div className={styles.chapterLayout}>
        <nav className={styles.chapterChoices} aria-label="Choose a chapter">
          {chapters.map((chapter, index) => {
            const start = index * levelsPerChapter;
            const unlocked = levels.slice(start, start + levelsPerChapter)
              .some((_, offset) => isUnlocked(start + offset, session));
            const cleared = session?.best.slice(start, start + levelsPerChapter).filter((score) => score != null).length ?? 0;
            return (
              <button key={chapter.title} type="button" className={styles.chapterChoice} aria-pressed={selected === index} onClick={() => onSelect(index)}>
                <span className={styles.levelIndex}>{levelNumber(index)}</span>
                <span className={styles.chapterCopy}><strong>{chapter.title}</strong><span>{chapter.description}</span></span>
                <span className={styles.chapterStatus}>
                  {unlocked ? <span aria-label={`${cleared} of ${levelsPerChapter} levels completed`}>{cleared}/{levelsPerChapter}</span>
                    : <><LockKeyhole size={14} aria-hidden="true" /><span className={styles.srOnly}>Locked</span></>}
                </span>
              </button>
            );
          })}
        </nav>
        <LevelList chapter={selected} session={session} onOpen={onOpen} embedded={embedded} />
      </div>
    </section>
  );
}
