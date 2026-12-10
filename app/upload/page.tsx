import { Workspace } from "@/components/Workspace";

export const metadata = {
  title: "Submit a game",
  description:
    "Submit a playable browser game URL to OEECO. Create a creator profile, save a game draft and track feedback through Owner review.",
  alternates: { canonical: "/upload" },
};
export default function Page() {
  return <Workspace area="upload" />;
}
