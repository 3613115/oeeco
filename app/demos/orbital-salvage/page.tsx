import type { Metadata } from "next";
import { GamePage } from "@/components/arcade/GamePage";
import { getPublicWork } from "@/lib/work-service";

export const dynamic = "force-dynamic";

import { OrbitalSalvage } from "@/components/OrbitalSalvage";

export const metadata: Metadata = {
  title: "ORBITAL//SALVAGE",
  description: "A Newtonian flight prototype for a precision orbital salvage game.",
  alternates: { canonical: "/works/8fcc2f29-d387-4a17-9ca9-872b4476a3b3" },
  robots: { index: false, follow: true },
};

export default async function OrbitalSalvagePage() {
  const work = await getPublicWork("8fcc2f29-d387-4a17-9ca9-872b4476a3b3");
  return work?.category === "game" ? <GamePage work={work} /> : <OrbitalSalvage />;
}
