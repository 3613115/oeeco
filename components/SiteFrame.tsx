"use client";

import { usePathname } from "next/navigation";
import { GameSearchProvider } from "./arcade/GameSearch";
import type { ReactNode } from "react";

function useStandalonePreview() {
  const pathname = usePathname();
  return pathname === "/preview/thimble-greens" || pathname === "/preview/prism-relay" || pathname === "/preview/updraft" ||
    pathname === "/preview/little-harbor" || pathname === "/preview/hopscape";
}

export function SiteOnly({ children }: { children: ReactNode }) {
  return useStandalonePreview() ? null : children;
}

export function AdLoader({ children }: { children: ReactNode }) {
  const standalone = useStandalonePreview();
  const path = usePathname();
  return standalone || /^\/(works|play|preview)\/(?:glowtail|reactor-td)\/?$/.test(path) ? null : children;
}

export function SiteFrame({ children, header, footer }: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
}) {
  if (useStandalonePreview()) return children;
  return <GameSearchProvider>{header}<main className="app-shell">{children}</main>{footer}</GameSearchProvider>;
}
