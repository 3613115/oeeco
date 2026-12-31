import type { MetadataRoute } from "next";
import { getAllBlogPosts } from "@/lib/blog-posts";
import { getAllBlogTopics } from "@/lib/blog-topics";
import { categories, type CategoryId } from "@/lib/data";
import { absoluteUrl } from "@/lib/site";
import { getHomeWorks } from "@/lib/work-service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const publishedWorks = await getHomeWorks();
  const allWorksById = new Map(publishedWorks.map((work) => [work.id, work]));

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: absoluteUrl("/rank"),
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      url: absoluteUrl("/latest"),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/blog"),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: absoluteUrl("/upload"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/about"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/faq"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/authors/oeeco-editorial"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/guidelines"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/editorial-policy"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/contact"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: absoluteUrl("/privacy"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: absoluteUrl("/terms"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const creatorKeys = new Set(publishedWorks.filter(work => work.category === "game")
    .map(work => work.creator?.handle?.replace(/^@/, "") || work.creatorId));
  const creatorRoutes: MetadataRoute.Sitemap = [...creatorKeys].map(key => ({
    url: absoluteUrl(`/creators/${key}`),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const populatedCategories = new Set<CategoryId>(Array.from(allWorksById.values(), (work) => work.category));
  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter(([id]) => populatedCategories.has(id))
    .map(([id]) => ({
      url: absoluteUrl(`/categories/${id}`),
      changeFrequency: "daily" as const,
      priority: 0.7,
    }));

  const workRoutes: MetadataRoute.Sitemap = Array.from(allWorksById.values()).map((work) => ({
    url: absoluteUrl(`/works/${work.id}`),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const blogRoutes: MetadataRoute.Sitemap = getAllBlogPosts().map((post) => ({
    url: absoluteUrl(`/blog/${post.slug}`),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const blogTopicRoutes: MetadataRoute.Sitemap = getAllBlogTopics().map((topic) => ({
    url: absoluteUrl(`/blog/topics/${topic.slug}`),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...categoryRoutes, ...creatorRoutes, ...workRoutes, ...blogRoutes, ...blogTopicRoutes];
}
