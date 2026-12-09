import Link from "next/link";
import { Hopscape } from "./Hopscape";
import styles from "./hopscape-work.module.css";

export function HopscapeWork({ instructions }: { instructions: string }) {
  return (
    <div className={styles.work}>
      <section id="play-hopscape" className={styles.player} aria-label="Play HOPSCAPE" tabIndex={-1}>
        <Hopscape embedded />
      </section>

      <article className={`surface ${styles.guide}`} aria-labelledby="hopscape-guide">
        <h2 id="hopscape-guide">HOPSCAPE player guide</h2>
        <nav className={styles.links} aria-label="Player guide contents">
          <a href="#hopscape-how-to-play">How to play</a>
          <a href="#hopscape-worlds">Journey and Endless</a>
          <a href="#hopscape-progress">Progress and settings</a>
        </nav>

        <section id="hopscape-how-to-play">
          <h3>How to play</h3>
          <p>{instructions}</p>
          <ol>
            <li>Choose Begin Journey to learn the controls with Lantern Frog. Hold until the charge needle reaches the landing band, then release. A short hold makes a short hop. A longer hold sends you farther.</li>
            <li>The green band earns a safe landing and 100 points. The gold band earns a Perfect and 200 points times your Perfect streak, up to a ×5 multiplier. A safe landing resets the streak. A miss ends the current attempt.</li>
            <li>Pass through light fragments in midair for 50 points each. Collect unique Journey fragments or catch them in Endless to fill the Spirit Collection.</li>
          </ol>
        </section>

        <section id="hopscape-worlds">
          <h3>Journey and Endless</h3>
          <dl>
            <div><dt>Moon Garden</dt><dd>Cross stone and lotus platforms. Earn bronze for a clear, silver for at least half Perfects, and gold for an all-Perfect run.</dd></div>
            <div><dt>Lantern Town</dt><dd>Follow the shifting release band as lifts drift between rooftops.</dd></div>
            <div><dt>Celestial Shrine</dt><dd>For fading stones, start when the meter says Ready to charge. Spring seals lift your next jump higher.</dd></div>
          </dl>
          <p>Finish each of the 24 Journey levels to unlock the next. Endless opens after level 4. Chase a new personal best, restart with the same seed, or start a new route.</p>
        </section>

        <section id="hopscape-progress">
          <h3>Progress and settings</h3>
          <p>Choose from six cosmetic companions as you earn fragments and clear milestones. All companions jump the same way. Use the Pause button or press Escape while the game has focus. Settings include master volume, music, sound effects, mute, and reduced motion.</p>
          <p>Progress, best scores, unlocks, and settings save in your current browser on oeeco.com. The game is free and requires no account.</p>
        </section>

        <nav className={styles.links} aria-label="More OEECO games">
          <a href="#play-hopscape">Back to the game</a>
          <Link href="/categories/game">Browse browser games</Link>
          <Link href="/latest">See the latest works</Link>
        </nav>
      </article>
    </div>
  );
}
