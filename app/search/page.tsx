import { redirect } from "next/navigation";

export default async function SearchBookmark({ searchParams }: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  redirect("/?q=" + encodeURIComponent(typeof q === "string" ? q : ""));
}
