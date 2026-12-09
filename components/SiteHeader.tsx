"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Wordmark";
import { SearchTrigger } from "./arcade/GameSearch";
import { Search, UserRound } from "lucide-react";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="arc-header">
      <nav aria-label="Main navigation">
        <Link
          href="/"
          aria-label="oeeco home"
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
          <Wordmark />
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
        <SearchTrigger className="arc-nav-search">
          <Search size={18} />
          <span>Search</span>
        </SearchTrigger>
        <Link
          href="/account"
          className="arc-account"
          aria-current={pathname === "/account" ? "page" : undefined}
          aria-label="Account"
        >
          <UserRound size={18} />
          <span>Account</span>
        </Link>
      </nav>
    </header>
  );
}
