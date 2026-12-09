"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gamepad2, Search, UserRound } from "lucide-react";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="arc-header">
      <nav aria-label="Main navigation">
        <Link
          href="/"
          aria-label="OEECO home"
          className="arc-logo"
          onClick={(event) => {
            if (
              pathname === "/" &&
              !location.search &&
              !event.metaKey &&
              !event.ctrlKey
            ) {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "instant" });
            }
          }}
        >
          <Gamepad2 aria-hidden="true" />
          <b>oeeco</b>
        </Link>
        <Link
          href="/latest"
          aria-current={pathname === "/latest" ? "page" : undefined}
        >
          Latest
        </Link>
        <Link
          href="/rank"
          aria-current={pathname === "/rank" ? "page" : undefined}
        >
          Most Played
        </Link>
        <Link
          href="/search"
          className="arc-nav-search"
          aria-label="Search games"
          aria-current={pathname === "/search" ? "page" : undefined}
        >
          <Search size={18} />
          <span>Search</span>
        </Link>
        <Link
          href="/account"
          className="arc-account"
          aria-label="User account and login"
        >
          <UserRound size={18} />
          <span>Account</span>
        </Link>
      </nav>
    </header>
  );
}
