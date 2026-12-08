import Link from "next/link";
import { Updraft } from "./Updraft";
import styles from "./updraft-work.module.css";

export function UpdraftWork({ instructions }: { instructions: string }) {
  return (
    <div className={styles.work}>
      <section id="play-updraft" className={styles.player} aria-label="Play UPDRAFT" tabIndex={-1}>
        <Updraft embedded />
      </section>

      <article className={`surface ${styles.guide}`} aria-label="UPDRAFT guide">
        <nav className={styles.links} aria-label="UPDRAFT guide contents">
          <a href="#updraft-overview">Overview</a>
          <a href="#updraft-how-to-play">How to play</a>
          <a href="#updraft-controls">Controls</a>
          <a href="#updraft-chapters">Chapters</a>
          <a href="#updraft-mastery">Medals</a>
          <a href="#updraft-faqs">FAQs</a>
        </nav>

        <section id="updraft-overview">
          <h2>Overview</h2>
          <p>In UPDRAFT, you play a sky courier carrying a delivery across a chain of floating islands. The twelve handcrafted routes take you from sunlit meadows to cloud canyons and the storm around a dark lighthouse. Each route ends at a beacon. Reach it to unlock the next flight.</p>
        </section>

        <section id="updraft-how-to-play">
          <h2>How to play</h2>
          <p>{instructions}</p>
          <p>Watch the wind streaks as you approach a gap. A tailwind can carry you farther than expected, while a headwind takes away some of your forward speed. Line up early for short landing shelves. On routes with a checkpoint, walk past its marker to light it and restart there if you fall.</p>
        </section>

        <section id="updraft-controls">
          <h2>Controls</h2>
          <dl className={styles.controls}>
            <div><dt>Move</dt><dd>Use A and D or the left and right arrow keys. On touch screens, hold a direction on the bottom left.</dd></div>
            <div><dt>Jump and glide</dt><dd>Press Space or Jump / Glide to take off. Keep holding it to open the canopy, and release it to fold the glider.</dd></div>
            <div><dt>Pause</dt><dd>Press Escape or use the pause button. From there you can resume, restart the route, or change the sound setting.</dd></div>
          </dl>
        </section>

        <section id="updraft-chapters">
          <h2>Three chapters</h2>
          <h3>Sunrise Isles</h3>
          <p>Build momentum over open meadows, use your first updraft, and land on the ridge above the morning clouds.</p>
          <h3>Cloudbreak</h3>
          <p>Cross a canyon of waterfalls and opposing winds. Climb a ladder of air currents or take a lower branch past the gust ledges.</p>
          <h3>Stormline</h3>
          <p>Read the rhythm of stronger gusts, cross a calm stretch in the eye of the storm, and make your final approach to the lighthouse.</p>
        </section>

        <section id="updraft-mastery">
          <h2>Medals and replay</h2>
          <ul>
            <li><strong>Speed</strong> — finish within the route’s posted time.</li>
            <li><strong>Wind Tokens</strong> — collect all three tokens on a route in a single run. There are 36 across the campaign.</li>
            <li><strong>Perfect Landing</strong> — touch down gently on the gold-marked strip and finish the run without checkpoint recovery.</li>
          </ul>
          <p>All medals are optional. The route picker shows your best times and token counts, so you can revisit a flight to try a different approach.</p>
        </section>

        <section id="updraft-faqs">
          <h2>FAQs</h2>
          <h3>Do I need an account?</h3>
          <p>All twelve levels are free to play here without an account.</p>
          <h3>Why am I still losing altitude with the canopy open?</h3>
          <p>The glider slows your descent in still air. To climb, steer into an updraft and keep the canopy open until you clear the next island.</p>
          <h3>Where does Continue Game take me?</h3>
          <p>It opens your saved route at the trailhead. Your unlocks, personal bests, tokens, and medals stay in the browser profile you used to play on this site.</p>
          <h3>What happens if I miss a token?</h3>
          <p>You can finish the route and unlock the next one. Replay the route to improve your token count.</p>
        </section>

        <div className={`${styles.links} ${styles.more}`}>
          <a href="#play-updraft">Back to the game</a>
          <Link href="/categories/game">Browse browser games</Link>
          <Link href="/latest">See the latest works</Link>
        </div>
      </article>
    </div>
  );
}
