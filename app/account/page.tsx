import { Workspace } from "@/components/Workspace";

export const metadata = {
  title: "Account",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Workspace area="account" />;
}
