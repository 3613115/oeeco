import { Workspace } from "@/components/Workspace";

export const metadata = {
  title: "Creator Profile",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Workspace area="creator" view="profile" />;
}
