import Link from "next/link";
import { PrismRelay } from "./PrismRelay";
import styles from "./prism-relay-work.module.css";

export function PrismRelayWork({ instructions }: { instructions: string }) {
  return (
    <div className={styles.work}>
      <section id="play-prism-relay" className={styles.player} aria-label="Play Prism Relay" tabIndex={-1}>
        <PrismRelay embedded />
      </section>
      <div className={`surface ${styles.guide}`}>
        <nav className={styles.contents} aria-label="Prism Relay guide">
          <a href="#overview">Overview</a>
          <a href="#how-to-play">How to Play</a>
          <a href="#controls">Controls</a>
          <a href="#game-features">Game Features</a>
          <a href="#prism-relay-faqs">FAQs</a>
        </nav>

        <section id="overview">
          <h2>Overview</h2>
          <p>Prism Relay is an optical logic game about finding a route for light. A broken circuit might have a beam spilling off the board, a mirror aimed into a blocker, or an amber beam reaching a cyan receiver. Every turn shows what changed, so you can follow the light and work out where the next turn belongs.</p>
          <p>The four chapters begin with a single reflection and end at the Observatory, where several sources and prisms must serve five receivers at once. Each board is handcrafted and remains the same when you replay it.</p>
        </section>

        <section id="how-to-play">
          <h2>How to Play</h2>
          <p>{instructions}</p>
          <p>When paths get crowded, try tracing backward from an unlit receiver. Look for a mirror on its row or column, and work out which direction the beam must approach from. Start with one branch of a prism, then check whether a mirror is shared before adjusting another branch.</p>
        </section>

        <section id="controls">
          <h2>Controls</h2>
          <ul>
            <li><strong>Mouse or touch</strong> — click or tap a mirror to rotate it a quarter-turn.</li>
            <li><strong>Keyboard</strong> — press Tab to focus a mirror, then Enter or Space to turn it.</li>
            <li><strong>Undo and Reset</strong> — Undo reverses the last turn and removes that move. Reset returns the current board to its starting layout while keeping your best scores.</li>
            <li><strong>Show Hint and Sound</strong> — reveal a clue for the current board, or toggle the optional mirror and completion sounds.</li>
          </ul>
        </section>

        <section id="game-features">
          <h2>Game Features</h2>
          <p>Clear a level to unlock the next one. The chapter picker shows which levels are available and the best result you have earned on each. Finish at par or under for three stars, within two moves of par for two, or finish in more moves for one. Hints leave the board and your move count alone.</p>
          <p>Continue Game resumes the most recent attempt, including its undo history. Replay lets you try a cleared board again and keeps the better result. The game also respects your device’s reduced-motion setting.</p>
        </section>

        <section id="prism-relay-faqs">
          <h2>FAQs</h2>
          <h3>Do I need an account?</h3>
          <p>No. All 24 levels are free to play on this page without signing in.</p>
          <h3>Why is a receiver still unlit when a beam reaches it?</h3>
          <p>A receiver only accepts its matching color. On boards with several colors, a white receiver has a pale ring and needs unsplit light. A crossed beam keeps its own color and direction.</p>
          <h3>Where is my progress saved?</h3>
          <p>Your browser stores your latest attempt, unlocks, best scores, and sound setting on this site. Use the same browser profile and site address to continue. Clearing site data removes that progress.</p>
        </section>

        <div className={styles.more}>
          <a href="#play-prism-relay">Back to the game</a>
          <Link href="/categories/game">Browse browser games</Link>
          <Link href="/latest">See the latest works</Link>
        </div>
      </div>
    </div>
  );
}
