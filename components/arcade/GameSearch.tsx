"use client";

import { Search, X } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { GameCardData } from "@/lib/game-catalog";
import { Wordmark } from "@/components/Wordmark";
import { searchGames } from "@/lib/game-discovery";
import { arcadeEvent } from "@/lib/arcade-events";
import { GamePreviewCard } from "./GamePreviewCard";

const SearchContext = createContext<(query: string) => void>(() => {});

export function GameSearchProvider({ children }: { children: ReactNode }) {
  const [initialQuery, openSearch] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<GameCardData[] | null>(null);
  return (
    <SearchContext.Provider value={openSearch}>
      {children}
      {initialQuery !== null && (
        <SearchDialog
          initialQuery={initialQuery}
          catalog={catalog}
          onLoaded={setCatalog}
          onClose={() => { openSearch(null); setCatalog(null); }}
        />
      )}
    </SearchContext.Provider>
  );
}

export function SearchTrigger({
  query = "",
  className,
  children,
}: {
  query?: string;
  className?: string;
  children: ReactNode;
}) {
  const openSearch = useContext(SearchContext);
  return (
    <button
      type="button"
      className={className}
      aria-label={className === "arc-nav-search" ? "Search games" : undefined}
      aria-haspopup="dialog"
      onClick={() => openSearch(query)}
    >
      {children}
    </button>
  );
}

// Open legacy search bookmarks in place and keep the home URL clean on reload.
export function OpenSearchOnArrival({ query }: { query: string }) {
  const openSearch = useContext(SearchContext);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("q")) {
      openSearch(query);
      url.searchParams.delete("q");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [query, openSearch]);
  return null;
}

function SearchDialog({
  initialQuery,
  catalog,
  onLoaded,
  onClose,
}: {
  initialQuery: string;
  catalog: GameCardData[] | null;
  onLoaded: (games: GameCardData[]) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const originPage = useRef(pathname);
  const [query, setQuery] = useState(initialQuery);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const backdropPress = useRef(false);

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    input.current?.focus({ preventScroll: true });
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previous;
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    if (originPage.current !== pathname) onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    if (catalog) return;
    const abort = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/games/catalog", {
          signal: abort.signal,
        });
        if (!response.ok) throw new Error("Catalog unavailable");
        const games: GameCardData[] = await response.json();
        if (!abort.signal.aborted) onLoaded(games);
      } catch {
        if (!abort.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => abort.abort();
  }, [catalog, attempt, onLoaded]);

  const { results, suggestions } = catalog ? searchGames(catalog, query) : { results: undefined, suggestions: [] };
  const count = results?.length;
  useEffect(() => {
    if (count === undefined || !query.trim()) return;
    const timer = setTimeout(() => arcadeEvent({ kind: "search", count }), 300);
    return () => clearTimeout(timer);
  }, [count, query]);
  return (
    <dialog
      ref={dialog}
      className="arc-search-dialog"
      aria-labelledby="game-search-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        backdropPress.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (backdropPress.current && event.target === event.currentTarget)
          onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <div className="arc-search-panel">
        <header>
          <Wordmark />
          <button
            type="button"
            className="arc-close"
            aria-label="Close search"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <h2 id="game-search-title">Search games</h2>
        <form
          role="search"
          className="arc-query"
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(query.trim());
            if (results?.length) dialog.current?.querySelector<HTMLElement>(".arc-search-grid a")?.focus();
          }}
        >
          <Search size={19} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            value={query}
            aria-label="Game name or keyword"
            placeholder="Name or keyword"
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit">Search</button>
        </form>
        <div className="arc-search-body">
          {failed ? (
            <p role="alert">
              Games couldn’t load.{" "}
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Try again
              </button>
            </p>
          ) : !results ? (
            <p role="status">Loading games…</p>
          ) : (
            <>
              <p role="status">
                {results.length
                  ? `${results.length} ${results.length === 1 ? "game" : "games"}`
                  : "No games match this search."}
              </p>
              {!results.length && suggestions.length > 0 && <strong>Try these games</strong>}
              {(results.length > 0 || suggestions.length > 0) && (
                <ul className="arc-search-grid">
                  {(results.length ? results : suggestions).map((game) => (
                    <li key={game.id}>
                      <GamePreviewCard game={game} onNavigate={onClose} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
