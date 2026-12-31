import { connection } from "next/server";
import { dodgeId } from "@/lib/game-discovery";
import { gameCatalog } from "@/lib/game-catalog";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, Clock, Tag, UserRound } from "lucide-react";
import { blogAuthor, blogAuthorPath, getAllBlogPosts, getBlogPost } from "@/lib/blog-posts";
import { absoluteUrl, siteName } from "@/lib/site";

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAllBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    return {
      title: "Article Not Found",
    };
  }

  return {
    title: post.title,
    description: post.description,
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `/blog/${post.slug}`,
      siteName,
      type: "article",
      publishedTime: post.date,
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    notFound();
  }

  const study = slug === "best-ai-made-browser-games-to-study";
  const review = slug === "one-button-dodge-first-minute-review";
  if (study || review) await connection();
  const live = new Set(study || review ? (await gameCatalog()).map(game => game.id) : []);
  const relatedPosts = getAllBlogPosts()
    .filter((item) => item.slug !== post.slug)
    .map((item) => ({
      item,
      score:
        item.tags.filter((tag) => post.tags.includes(tag)).length * 3 +
        (item.category === post.category ? 2 : 0) +
        post.relatedLinks.filter((link) => link.href === `/blog/${item.slug}`).length * 4,
    }))
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date))
    .slice(0, 2)
    .map(({ item }) => item);
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: study || review ? undefined : post.date,
    author: {
      "@type": "Organization",
      name: blogAuthor,
      url: absoluteUrl(blogAuthorPath),
    },
    publisher: {
      "@type": "Organization",
      name: siteName,
      url: absoluteUrl("/"),
    },
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    keywords: post.tags.join(", "),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: absoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blog",
        item: absoluteUrl("/blog"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: post.title,
        item: absoluteUrl(`/blog/${post.slug}`),
      },
    ],
  };

  return (
    <article className="blog-article surface">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }}
      />

      <nav className="blog-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/blog">Blog</Link>
      </nav>

      <header className="blog-article-header">
        <span className="blog-category">{post.category}</span>
        <h1 className="page-title">{post.title}</h1>
        <p>{post.description}</p>
        <div className="blog-meta">
          <Link href={blogAuthorPath}>
            <UserRound size={15} aria-hidden="true" />
            {blogAuthor}
          </Link>
          <span>
            <CalendarDays size={15} aria-hidden="true" />
            {post.date}
          </span>
          <span>
            <Clock size={15} aria-hidden="true" />
            {post.readingTime}
          </span>
        </div>
        <div className="blog-tags" aria-label="Article tags">
          {post.tags.map((tag) => (
            <span key={tag}>
              <Tag size={13} aria-hidden="true" />
              {tag}
            </span>
          ))}
        </div>
      </header>

      <div className="blog-prose">
        {post.intro.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}

        {(post.testedWith || post.verdict || post.keyTakeaways) && (
          <aside className="blog-article-dossier" aria-label="Article evidence and conclusion">
            {post.testedWith && (
              <div>
                <span>Evidence checked</span>
                <ul>
                  {post.testedWith.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {post.verdict && (
              <div className="blog-article-verdict">
                <span>Editorial verdict</span>
                <p>{post.verdict}</p>
              </div>
            )}
            {post.keyTakeaways && (
              <div>
                <span>What to carry forward</span>
                <ul>
                  {post.keyTakeaways.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        )}

        {study && live.has("hopscape") && <p>
          Try two jumps in <Link prefetch={false} href="/works/hopscape">HOPSCAPE</Link>. Release early on the first gap, then hold a little longer. The frog turns toward the next platform for you, so the landing tells you exactly what to change about your timing.
        </p>}
        {study && live.has("thimble-greens") && <p>
          In <Link prefetch={false} href="/works/thimble-greens">Thimble Greens</Link>, pull back from the ball in Adventure and watch the predicted path bend off a wall. Move your finger a fraction before releasing. That small preview teaches the rebound angle you’ll need when Expert takes the guide away.
        </p>}
        {review && live.has(dodgeId) && <p>
          <Link prefetch={false} href={`/works/${dodgeId}`}>Play One Button Dodge</Link> and watch the first approaching block. How soon do you know which lane to switch to?
        </p>}
        {post.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets && (
              <ul className="blog-prose-list">
                {section.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.table && (
              <div className="blog-table-wrap">
                <table>
                  <thead>
                    <tr>
                      {section.table.columns.map((column) => (
                        <th key={column} scope="col">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row, rowIndex) => (
                      <tr key={`${section.heading}-${rowIndex}`}>
                        {row.map((cell, cellIndex) => (
                          <td key={`${cell}-${cellIndex}`}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {section.note && (
              <aside className="blog-editor-note">
                <strong>{section.note.label}</strong>
                <p>{section.note.text}</p>
              </aside>
            )}
          </section>
        ))}
      </div>

      <section className="blog-context-links">
        <div>
          <span className="section-kicker">Continue exploring</span>
          <h2>Related oeeco pages</h2>
        </div>
        <div className="blog-context-grid">
          {post.relatedLinks.map((item) => (
            <Link
              className="blog-context-card"
              href={item.href}
              key={item.href}
              prefetch={item.href.startsWith("/works/") ? false : undefined}
            >
              <strong>{item.label}</strong>
              <span>{item.description}</span>
              {item.href.startsWith("/works/") ? (
                <span className="blog-context-action">
                  Explore Project <ArrowRight size={16} aria-hidden="true" />
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </section>

      <footer className="blog-article-footer">
        <div className="blog-cta-panel">
          <div>
            <span className="section-kicker">Build with us</span>
            <h2>Have a browser game ready to share?</h2>
            <p>Send a playable link, cover and controls for review by OEECO.</p>
          </div>
          <div className="blog-cta-actions">
            <Link className="solid-button" href="/upload">
              Submit a game
            </Link>
            <Link className="ghost-button" href="/guidelines">
              Read Guidelines
            </Link>
          </div>
        </div>
        <div>
          <span className="section-kicker">Keep exploring</span>
          <h2>Related oeeco reading</h2>
        </div>
        <div className="blog-related-grid">
          {relatedPosts.map((related) => (
            <Link className="blog-related-card" href={`/blog/${related.slug}`} key={related.slug}>
              <span>{related.category}</span>
              <strong>{related.title}</strong>
              <small>{related.readingTime}</small>
            </Link>
          ))}
        </div>
      </footer>
    </article>
  );
}
