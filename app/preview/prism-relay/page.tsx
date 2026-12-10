import { notFound } from "next/navigation";
import { getPublicWork } from "@/lib/work-service";
export const dynamic = "force-dynamic";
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

export default async function PrismRelayPage() {
  if (!await getPublicWork("prism-relay")) notFound();
  return <PrismRelay />;
}
