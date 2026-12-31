import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <section className="empty-state surface">
      <h1 className="page-title">Page not found</h1>
      <p>Browse the arcade to find a game to play.</p>
      <Link className="solid-button" href="/">
        Back to Discover
      </Link>
    </section>
  );
}
