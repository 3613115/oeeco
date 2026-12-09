"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

function useStandalonePreview() {
  const pathname = usePathname();
  return pathname === "/preview/prism-relay" || pathname === "/preview/updraft" ||
    pathname === "/preview/little-harbor" || pathname === "/preview/hopscape";
}

export function SiteOnly({ children }: { children: ReactNode }) {
  return useStandalonePreview() ? null : children;
}

export function SiteFrame({ children, header, footer }: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
}) {
  if (useStandalonePreview()) return children;
  return <>{header}<main className="app-shell">{children}</main>{footer}</>;
}
