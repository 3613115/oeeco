import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublicCreator, getPublicWorksByCreator } from "@/lib/work-service";
import { CreatorShareButton } from "@/components/CreatorShareButton";
export const dynamic = "force-dynamic";
const portfolio = cache(async (key: string) => {
  const creator = await getPublicCreator(key);
  if (!creator) return null;
  const games = await getPublicWorksByCreator(creator.id);
  return games.length
    ? { creator, games, slug: creator.handle.replace(/^@/, "") || creator.id }
    : null;
});
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await portfolio((await params).id);
  if (!data)
    return {
      title: "Creator not found",
      robots: { index: false, follow: false },
    };
  const url = "/creators/" + data.slug;
  const description =
    data.creator.bio.length >= 50
      ? data.creator.bio
      : `Play ${data.games
          .map((game) => game.title)
          .slice(0, 3)
          .join(
            ", ",
          )} and explore browser games published by ${data.creator.name} on OEECO.`;
  return {
    title: data.creator.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile",
      url,
      title: data.creator.name,
      description,
      images: [data.creator.avatar],
    },
  };
}
export default async function Page({ params }: Props) {
  const { id: username } = await params;
  const data = await portfolio(username);
  if (!data) notFound();
  const { creator, games, slug } = data;
  if (username !== slug) permanentRedirect("/creators/" + slug);
  return (
    <>
      <section className="creator-header surface">
        <Image src={creator.avatar} width={96} height={96} alt="" />
        <div>
          <h1>{creator.name}</h1>
          <p>@{slug}</p>
          <p>{creator.bio}</p>
        </div>
        <CreatorShareButton
          creatorName={creator.name}
          summary={creator.bio}
          url={"/creators/" + slug}
        />
      </section>
      <h2>Published games</h2>
      <section className="grid" id="creator-works">
        {games.map((game) => (
          <Link key={game.id} href={"/works/" + game.id} className="work-card">
            <Image src={game.cover} width={360} height={220} alt="" />
            <h3>{game.title}</h3>
          </Link>
        ))}
      </section>
    </>
  );
}
