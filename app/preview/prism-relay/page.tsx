import type { Metadata } from "next";
import { PrismRelay } from "@/components/prism-relay/PrismRelay";

export const metadata: Metadata = {
  title: "Prism Relay",
  description: "Restore the Light. Solve the Path. An optical puzzle game by OEECO.",
  alternates: { canonical: "/preview/prism-relay" },
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
};

export default function PrismRelayPage() {
  return <PrismRelay />;
}
