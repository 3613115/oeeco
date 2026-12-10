import { getPublicWork } from "@/lib/work-service";
export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hopscape } from "@/components/hopscape/Hopscape";
import { hopscapeDescription, hopscapeTitle } from "@/lib/hopscape/identity";

export const metadata: Metadata = {
  title: hopscapeTitle,
  description: hopscapeDescription,
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
  alternates: { canonical: "/preview/hopscape" },
};

export default async function HopscapePreview() {
  if (!await getPublicWork("hopscape")) notFound();
  if (process.env.NODE_ENV !== "development") notFound();
  return <Hopscape />;
}
