import { Workspace } from "@/components/Workspace";

export const metadata = {
  title: "Creator Submissions",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Workspace area="creator" view="submissions" />;
}
