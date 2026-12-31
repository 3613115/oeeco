"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "./Wordmark";
import { SearchTrigger } from "./arcade/GameSearch";
import { Menu, Search, X } from "lucide-react";

const links = [["Discover", "/"], ["Latest", "/latest"], ["Most Played", "/rank"]];
export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  useEffect(() => {
    if (!open) return;
    function outside(e: Event) {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  return (
    <header className="arc-header" ref={header} onKeyDown={e => {
      if (open && e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    }}>
      <nav aria-label="Main navigation">
        <Link href="/" aria-label="oeeco home" className="arc-logo" onClick={() => {
          setOpen(false);
          if (path === "/") window.scrollTo({ top: 0, behavior: "instant" });
        }}><Wordmark /></Link>
        <button className="arc-menu-toggle" ref={toggle} aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open} aria-controls="arc-links" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <div id="arc-links" data-open={open} onClick={() => setOpen(false)}>
          {[...links, ["All games", "/categories/game"], ["Account", "/account"]].map(([label, href]) =>
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
          )}
        </div>
        <SearchTrigger className="arc-nav-search">
          <Search size={22} /><span>Search games</span>
        </SearchTrigger>
        <Link prefetch={false} href="/account" className="arc-account" aria-current={path === "/account" ? "page" : undefined}>Account</Link>
      </nav>
    </header>
  );
}
