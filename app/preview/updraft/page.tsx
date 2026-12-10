import { getPublicWork } from "@/lib/work-service";
export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Updraft } from "@/components/updraft/Updraft";

export const metadata: Metadata = {
  title: "UPDRAFT",
  description: "Ride the Wind. Find Your Way. A sky adventure by OEECO.",
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
  alternates: { canonical: "/preview/updraft" },
};

export default async function UpdraftPreview() {
  if (!await getPublicWork("updraft")) notFound();
  if (process.env.NODE_ENV !== "development") notFound();
  return <Updraft />;
}
