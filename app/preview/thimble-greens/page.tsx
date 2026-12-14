import { notFound } from "next/navigation";
import { ThimbleGreens } from "@/components/thimble-greens/ThimbleGreens";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Thimble Greens",
  robots: { index: false, follow: false },
  openGraph: null,
  twitter: null,
};

export default function Preview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ThimbleGreens />;
}
