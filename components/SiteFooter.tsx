import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { SearchTrigger } from "./arcade/GameSearch";

const platformLinks = [
  ["Discover", "/"],
  ["All games", "/categories/game"],
  ["Latest", "/latest"],
  ["Most Played", "/rank"],
  ["Blog", "/blog"],
  ["Case Studies", "/blog/topics/case-studies"],
  ["RSS Feed", "/blog/rss.xml"],
  ["Account", "/account"],
];


const policyLinks = [
  ["About", "/about"],
  ["FAQ", "/faq"],
  ["Contact", "/contact"],
  ["Editorial Team", "/authors/oeeco-editorial"],
  ["Editorial Policy", "/editorial-policy"],
  ["Submission Guidelines", "/guidelines"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <Link prefetch={false} className="brand" href="/" aria-label="oeeco home">
          <Wordmark />
        </Link>
        <p>Free browser games from OEECO and independent creators.</p>
        <div className="footer-legal">
          <p>© 2026 OEECO LLC. All rights reserved.</p>
          <p>1209 Mountain Road PL NE, Ste R, Albuquerque, NM 87110, USA</p>
        </div>
      </div>

      <nav className="footer-links" aria-label="Platform links">
        <span>Platform</span>
        <SearchTrigger>Search</SearchTrigger>
        {platformLinks.map(([label, href]) => (
          <Link prefetch={false} href={href} key={href}>
            {label}
          </Link>
        ))}
      </nav>


      <nav className="footer-links" aria-label="For Creators">
        <span>For Creators</span><Link prefetch={false} href="/creator">Creator Studio</Link>
        <Link prefetch={false} href="/upload">Submit a game</Link>
      </nav>
      <nav className="footer-links" aria-label="Policy links">
        <span>Policies</span>
        {policyLinks.map(([label, href]) => (
          <Link prefetch={false} href={href} key={href}>
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
