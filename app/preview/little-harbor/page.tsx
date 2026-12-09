import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LittleHarbor } from "@/components/little-harbor/LittleHarbor";

export const metadata: Metadata = {
  title: "Little Harbor",
  description: "Small Port. Big Dreams. A harbor management game by OEECO.",
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
  alternates: { canonical: "/preview/little-harbor" },
};

export default function LittleHarborPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <LittleHarbor />;
}
