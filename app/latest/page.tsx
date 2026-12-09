import { Directory } from "@/components/arcade/Directory";
import { gameCatalog, latestGames } from "@/lib/game-catalog";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Latest games",
  description: "Browse new browser game releases by publication date.",
  alternates: { canonical: "/latest" },
};
export default async function LatestPage() {
  return <Directory title="Latest" games={latestGames(await gameCatalog())} />;
}
