import { ExternalLink, Play, Shield } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrackedExternalLink } from "@/components/TrackedExternalLink";
import { WorkReportButton } from "@/components/WorkReportButton";
import { WorkShareButton } from "@/components/WorkShareButton";
import { PrismRelayWork } from "@/components/prism-relay/PrismRelayWork";
import prismStyles from "@/components/prism-relay/prism-relay-work.module.css";
import { UpdraftWork } from "@/components/updraft/UpdraftWork";
import updraftStyles from "@/components/updraft/updraft-work.module.css";
import { LittleHarborWork } from "@/components/little-harbor/LittleHarborWork";
import harborStyles from "@/components/little-harbor/little-harbor-work.module.css";
import { HopscapeWork } from "@/components/hopscape/HopscapeWork";
import hopscapeStyles from "@/components/hopscape/hopscape-work.module.css";
import { formatNumber, getWorkCreator, works, type Work } from "@/lib/data";
import { tagToSlug } from "@/lib/discovery";
import { getRunnerPolicy } from "@/lib/play-runner";
import { absoluteUrl, defaultOgImage, siteName, toAbsoluteUrl } from "@/lib/site";
import { workGuides } from "@/lib/work-guides";
import { getPublicWork, recordWorkEngagement } from "@/lib/work-service";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return works.map((work) => ({ id: work.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const work = await getPublicWork(id);

  if (!work) {
    return {
      title: "Work not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const creator = getWorkCreator(work);
  const nativeTitles = {
    "prism-relay": "Prism Relay – Optical Puzzle Game",
    updraft: "UPDRAFT – Gliding Platform Adventure",
    "little-harbor": "Little Harbor – Port Management Game",
    hopscape: "HOPSCAPE – Precision Jumping Game",
  };
  const title = work.nativeGame ? nativeTitles[work.nativeGame] : `${work.title} by ${creator.name}`;
  const description = getMetaDescription(
    work.summary || work.detail,
    `Explore ${work.title}, an AI-made ${work.type.toLowerCase()} by ${creator.name} on oeeco, with browser-first details, tags, and a safe TRY route.`,
  );
  const image = work.cover || defaultOgImage;
  const path = `/works/${work.id}`;
  const url = absoluteUrl(path);
  const imageUrl = toAbsoluteUrl(image);

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    ...(work.nativeGame ? { robots: { index: true, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url,
      siteName,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 675,
          alt: `${work.title} cover`,
        },
      ],
      type: "article",
      publishedTime: work.createdAt,
      authors: [creator.name],
      tags: work.tags,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function WorkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const work = await getPublicWork(id);

  if (!work) {
    notFound();
  }

  if (!work.nativeGame) await recordWorkEngagement(work.id, "view");

  const creator = getWorkCreator(work);
  const runnerPolicy = getRunnerPolicy(work.demoUrl);
  const guide = workGuides[work.id];
  const summary = work.summary.trim();
  const instructions = work.detail.trim();
  const hasSeparateInstructions = Boolean(summary && instructions && summary !== instructions);
  const howToHeading = work.category === "game" ? "How to play" : work.category === "tool" ? "How to use it" : "How to explore it";
  const shareUrl = absoluteUrl(`/works/${work.id}`);
  const nativeDetailStyles = {
    "prism-relay": prismStyles.detail,
    updraft: updraftStyles.detail,
    "little-harbor": harborStyles.detail,
    hopscape: hopscapeStyles.detail,
  };
  const detailStyles = work.nativeGame ? nativeDetailStyles[work.nativeGame] : "";
  const workJsonLd = {
    "@context": "https://schema.org",
    "@type": ["CreativeWork", "WebApplication"],
    name: work.title,
    description: work.summary,
    url: absoluteUrl(`/works/${work.id}`),
    image: toAbsoluteUrl(work.cover),
    datePublished: work.createdAt,
    applicationCategory: work.type,
    operatingSystem: "Web browser",
    isAccessibleForFree: true,
    creativeWorkStatus: "Published",
    sameAs: runnerPolicy.playableUrl ? [runnerPolicy.playableUrl] : undefined,
    creator: {
      "@type": work.nativeGame ? "Organization" : "Person",
      name: creator.name,
      url: absoluteUrl(`/creators/${creator.id}`),
    },
    genre: work.type,
    keywords: work.tags.join(", "),
    potentialAction: {
      "@type": "PlayAction",
      target: absoluteUrl(work.nativeGame ? `/works/${work.id}#play-${work.id}` : `/play/${work.id}`),
    },
    interactionStatistic: work.nativeGame ? undefined : [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/ViewAction",
        userInteractionCount: work.views,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: work.likes,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/PlayAction",
        userInteractionCount: work.tryClicks,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/ShareAction",
        userInteractionCount: work.shares,
      },
    ],
  };

  return (
    <section className={`detail-grid ${detailStyles}`.trim()}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(workJsonLd).replace(/</g, "\\u003c") }}
      />
      <article className="surface detail-hero">
        <Image src={work.cover} width={1200} height={675} alt={work.title} priority />
        <div className="detail-body">
          <span className="section-kicker">{work.type}</span>
          <h1>{work.title}</h1>
          <Link className="author-strip" href={`/creators/${creator.id}`}>
            <Image src={creator.avatar} width={46} height={46} alt="" />
            <span>
              <strong>{creator.name}</strong>
              {creator.handle ? <span>{creator.handle}</span> : null}
            </span>
          </Link>
          <p>{summary || instructions}</p>
          <div className="detail-actions">
            <Link className="solid-button" href={work.nativeGame ? `#play-${work.id}` : `/play/${work.id}`}>
              <Play size={17} aria-hidden="true" />
              {work.nativeGame ? `Play ${work.title}` : "Try It"}
            </Link>
            {runnerPolicy.playableUrl ? (
              <TrackedExternalLink className="ghost-button" href={runnerPolicy.playableUrl} metric="demo_open" workId={work.id}>
                <ExternalLink size={17} aria-hidden="true" />
                Open Demo
              </TrackedExternalLink>
            ) : null}
            <WorkShareButton summary={work.summary} title={work.title} url={shareUrl} workId={work.nativeGame ? undefined : work.id} />
          </div>
          {!work.nativeGame && (guide || hasSeparateInstructions) ? (
            <section className="detail-editorial" aria-labelledby="work-guide-heading">
              <div>
                <h2 id="work-guide-heading">{howToHeading}</h2>
                {hasSeparateInstructions ? <p>{instructions}</p> : null}
              </div>
              {guide ? (
                <div className="detail-editorial-grid">
                  <article>
                    <h3>What to expect</h3>
                    <p>{guide.outcome}</p>
                  </article>
                  <article>
                    <h3>Before you try</h3>
                    <p>{guide.limitation}</p>
                  </article>
                </div>
              ) : null}
            </section>
          ) : null}
          {!work.nativeGame && <div className="detail-runner-card">
            <span>
              <Shield size={17} aria-hidden="true" />
              {runnerPolicy.label}
            </span>
            <p>{runnerPolicy.helper}</p>
          </div>}
          <div className="tag-row">
            {work.tags.map((tag) => (
              <Link className="small-pill" href={`/tags/${tagToSlug(tag)}`} key={tag}>
                {tag}
              </Link>
            ))}
          </div>
        </div>
      </article>

      {work.nativeGame === "prism-relay" && <PrismRelayWork instructions={instructions} />}
      {work.nativeGame === "updraft" && <UpdraftWork instructions={instructions} />}
      {work.nativeGame === "little-harbor" && <LittleHarborWork instructions={instructions} />}
      {work.nativeGame === "hopscape" && <HopscapeWork instructions={instructions} />}

      <aside className="surface side-panel">
        <div className="report-panel">
          <span className="section-kicker">Report A Problem</span>
          <strong>Something wrong with this work?</strong>
          <p>Report broken demos, unsafe links, misleading metadata, or playback problems.</p>
          <WorkReportButton context="work" label="Report Issue" work={work} />
        </div>
        <div>
          <span className="section-kicker">{work.nativeGame ? "Work Details" : "Work Stats"}</span>
          <div className="stat-list">
            {!work.nativeGame && <><div className="stat-item">
              <span>Views</span>
              <strong>{formatNumber(work.views)}</strong>
            </div>
            <div className="stat-item">
              <span>TRY</span>
              <strong>{formatNumber(work.tryClicks)}</strong>
            </div>
            <div className="stat-item">
              <span>Demo opens</span>
              <strong>{formatNumber(work.demoOpens)}</strong>
            </div>
            <div className="stat-item">
              <span>Shares</span>
              <strong>{formatNumber(work.shares)}</strong>
            </div>
            <div className="stat-item">
              <span>Likes</span>
              <strong>{formatNumber(work.likes)}</strong>
            </div>
            <div className="stat-item">
              <span>Saves</span>
              <strong>{formatNumber(work.collections)}</strong>
            </div></>}
            <div className="stat-item">
              <span>Tools</span>
              <strong>{work.tool}</strong>
            </div>
            <div className="stat-item">
              <span>Category</span>
              <strong>{work.type}</strong>
            </div>
            <div className="stat-item">
              <span>Published</span>
              <strong>{work.createdAt}</strong>
            </div>
          </div>
        </div>
        {work.comments.length ? (
          <div>
            <span className="section-kicker">Comments</span>
            <div className="comment-list">
              {work.comments.map(([name, avatar, text]) => (
                <div className="comment" key={`${name}-${text}`}>
                  <Image src={avatar} width={36} height={36} alt="" />
                  <div>
                    <strong>{name}</strong>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </aside>
    </section>
  );
}

function getMetaDescription(value: string, fallback: string) {
  const clean = value.trim().replace(/\s+/g, " ");
  const source = clean.length >= 50 ? clean : `${clean ? `${clean}. ` : ""}${fallback}`;
  if (source.length <= 155) return source;
  return `${source.slice(0, 152).trim()}...`;
}
