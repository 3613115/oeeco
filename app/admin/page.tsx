import { Workspace } from "@/components/Workspace";

export const metadata = {
  title: "Owner administration",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Workspace area="admin" />;
}
