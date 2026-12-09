import type { Metadata } from "next";
import { GamePage } from "@/components/arcade/GamePage";
import { getPublicWork } from "@/lib/work-service";

import { OneButtonDodgeGame } from "@/components/OneButtonDodgeGame";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "One Button Dodge",
  description:
    "A polished 30-second one-button reflex game with lane switching, combo scoring, near-dodge bonuses, and arcade feedback.",
  alternates: {
    canonical: "/works/2945fae1-c5c1-4943-80a0-6534bbca3bcd",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function OneButtonDodgeDemoPage() {
  const work = await getPublicWork("2945fae1-c5c1-4943-80a0-6534bbca3bcd");
  return work?.category === "game" ? <GamePage work={work} /> : <OneButtonDodgeGame />;
}
