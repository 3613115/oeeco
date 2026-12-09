import Link from "next/link";

const platformLinks = [
  ["Explore", "/"],
  ["Latest", "/latest"],
  ["Search", "/search"],
  ["Most Played", "/rank"],
  ["Blog", "/blog"],
  ["Case Studies", "/blog/topics/case-studies"],
  ["RSS Feed", "/blog/rss.xml"],
  ["Submit Work", "/upload"],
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
        <Link className="brand" href="/" aria-label="oeeco home">
          <span className="brand-mark">oe</span>
          <span className="brand-name">oeeco</span>
        </Link>
        <p>Free browser games from OEECO and independent creators.</p>
        <div className="footer-legal">
          <p>© 2026 OEECO LLC. All rights reserved.</p>
          <p>1209 Mountain Road PL NE, Ste R, Albuquerque, NM 87110, USA</p>
        </div>
      </div>

      <nav className="footer-links" aria-label="Platform links">
        <span>Platform</span>
        {platformLinks.map(([label, href]) => (
          <Link href={href} key={href}>
            {label}
          </Link>
        ))}
      </nav>


      <nav className="footer-links" aria-label="Policy links">
        <span>Policies</span>
        {policyLinks.map(([label, href]) => (
          <Link href={href} key={href}>
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
