import { redirect } from "next/navigation";
import { getMyOrganizations } from "@/lib/org";

export default async function Home() {
  const orgs = await getMyOrganizations();
  if (orgs.length === 0) redirect("/onboarding");
  const live = orgs.find((o) => !o.is_demo) ?? orgs[0];
  redirect(`/${live.slug}/overview`);
}
