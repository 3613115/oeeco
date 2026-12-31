import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description: "Play free browser games from OEECO Studio and independent creators. Learn how OEECO LLC reviews and publishes games.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <article className="info-page surface">
      <span className="section-kicker">Discover. Play. Share.</span>
      <h1 className="page-title">About oeeco</h1>
      <p>
        OEECO is a free browser arcade. Play original games from OEECO Studio alongside games by independent creators. You can start as a guest without installing an app.
      </p>

      <section className="info-section">
        <h2>What We Do</h2>
        <p>
          Browse <Link href="/categories/game">all games</Link> by play style, check the controls and start a round. Share a favorite with a friend.
          Creators can sign in and submit their projects for review before they are published on the platform.
        </p>
      </section>

      <section className="info-section">
        <h2>Our Mission</h2>
        <p>
          We want players to find a game that fits the time they have, from a single putt to a full tower defense campaign. Our <Link href="/blog">editorial archive</Link> also covers the tools and interactive projects that shaped our early community.
        </p>
      </section>

      <section className="info-section">
        <h2>About OEECO LLC</h2>
        <p>
          oeeco.com is operated by OEECO LLC, a limited liability company formed in New Mexico, USA, in 2026.
          The company focuses on developing and operating digital products, including oeeco.com.
        </p>
      </section>

      <div className="info-actions">
        <Link className="solid-button" href="/">
          Explore games
        </Link>
      </div>
    </article>
  );
}
