import { Directory } from "@/components/arcade/Directory";
import { gameCatalog, rankedGames } from "@/lib/game-catalog";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Most Played games",
  description:
    "Discover the most played browser games by recorded game starts.",
  alternates: { canonical: "/rank" },
};
export default async function RankPage() {
  return (
    <Directory
      title="Most Played"
      games={await rankedGames(await gameCatalog())}
      ranking
    />
  );
}
