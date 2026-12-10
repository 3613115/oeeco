import { getPublicWork } from "@/lib/work-service";
export const dynamic = "force-dynamic";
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

export default async function LittleHarborPreview() {
  if (!await getPublicWork("little-harbor")) notFound();
  if (process.env.NODE_ENV !== "development") notFound();
  return <LittleHarbor />;
}
