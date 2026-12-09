import Link from "next/link";
import { LittleHarbor } from "./LittleHarbor";
import styles from "./little-harbor-work.module.css";

export function LittleHarborWork({ instructions }: { instructions: string }) {
  return (
    <div className={styles.work}>
      <section id="play-little-harbor" className={styles.player} aria-label="Play Little Harbor" tabIndex={-1}>
        <LittleHarbor embedded />
      </section>

      <article className={`surface ${styles.guide}`} aria-labelledby="little-harbor-guide">
        <h2 id="little-harbor-guide">Little Harbor player guide</h2>
        <nav className={styles.links} aria-label="Player guide contents">
          <a href="#harbor-how-to-play">How to play</a>
          <a href="#harbor-campaign">Campaign</a>
          <a href="#harbor-controls">Controls and saves</a>
        </nav>

        <section id="harbor-how-to-play">
          <h3>How to play</h3>
          <p>{instructions}</p>
          <ol>
            <li>Start with an affordable import or a sale you can fill from stock. Imports reserve cash and room in storage. Exports reserve the required cargo.</li>
            <li>Schedule the ship in Fleet and assign a berth. The register shows waiting ships, occupied berths, and cargo progress. Leave room at deep-water berths for ships that need them.</li>
            <li>Finish the transfer to settle the contract. Money and reputation post after the last crate moves. The berth becomes free after the ship leaves.</li>
            <li>Use Stores to check capacity and Works to build for your next route. If cash is tight, Local trade lets you sell spare cargo or book a small timber shipment.</li>
          </ol>
        </section>

        <section id="harbor-campaign">
          <h3>Three districts and Free Play</h3>
          <dl>
            <div><dt>Cedar Bay</dt><dd>Learn the timber and grain routes, build a second berth, and add cold storage for your first seafood sale.</dd></div>
            <div><dt>Trading Harbor</dt><dd>Open a reinforced freight yard for stone and metal components, trade textiles, and fit a third berth and a second cargo crew.</dd></div>
            <div><dt>Grand Harbor</dt><dd>Build the ocean terminal, bonded warehouses, port authority, and rail interchange. Use the fourth berth to ship machinery and bulk grain.</dd></div>
          </dl>
          <p>Follow the charter beside the waterfront to open each district. Your ships, stock, cash, and facilities carry forward. Finish the Grand Harbor charter to enter Free Play and keep trading or building.</p>
        </section>

        <section id="harbor-controls">
          <h3>Controls and saves</h3>
          <p>Click or tap the Trade, Fleet, Works, Stores, and Ledger tabs to manage the port. Pause, 1×, and 2× control simulation speed. The game’s Menu opens pause and sound controls, and Escape opens the same menu while the player has focus.</p>
          <p>The game is free and needs no account. Continue Game reads progress from this browser profile on oeeco.com. Eligible earlier Little Harbor saves on this origin can continue in the campaign. A save created on localhost stays in that browser’s localhost storage.</p>
        </section>

        <nav className={styles.links} aria-label="More OEECO games">
          <a href="#play-little-harbor">Back to the game</a>
          <Link href="/categories/game">Browse browser games</Link>
          <Link href="/latest">See the latest works</Link>
        </nav>
      </article>
    </div>
  );
}
