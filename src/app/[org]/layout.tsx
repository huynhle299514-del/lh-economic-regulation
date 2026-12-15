import { headers } from "next/headers";
import { getMyOrganizations, getOrgContext } from "@/lib/org";
import { createClient } from "@/lib/supabase/server";
import { roles } from "@/lib/labels";
import { Header } from "@/components/shell/header";
import { SidebarNav } from "@/components/shell/sidebar";
import { Brand } from "@/components/shell/brand";
import { signOut } from "../(auth)/actions";

export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const orgs = await getMyOrganizations();
  // Spec §8.3 "record access": every page an LH consultant opens in a client
  // workspace is logged; the client's owner can read the trail in the portal.
  const h = await headers();
  if (ctx.isConsultant && !h.get("next-router-prefetch")) {
    const path = h.get("x-pathname") ?? `/${slug}`;
    const supabase = await createClient();
    await supabase.from("access_events").insert({ organization_id: ctx.org.id, user_id: ctx.user.id, action: "view", path: path.slice(0, 300) });
  }
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto bg-sidebar lg:block">
        <Brand />
        <SidebarNav slug={slug} mode={ctx.mode} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          org={{ id: ctx.org.id, name: ctx.org.name, slug: ctx.org.slug, is_demo: ctx.org.is_demo, kind: ctx.org.kind }}
          orgs={orgs.map((o) => ({ id: o.id, name: o.name, slug: o.slug, is_demo: o.is_demo, kind: o.kind }))}
          mode={ctx.mode}
          user={{ name: ctx.user.name, email: ctx.user.email }}
          roleLabel={roles[ctx.role]?.vi ?? ctx.role}
          signOutAction={signOut}
        />
        {ctx.org.is_demo && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-1.5 text-xs text-amber-900">
            Bạn đang xem <b>dữ liệu mẫu</b> của một doanh nghiệp giả định. Số liệu không phải dữ liệu thật.{" "}
            <span className="opacity-70">Demo data — not real business records.</span>
          </div>
        )}
        {!ctx.canWrite && (
          <div className="border-b bg-sky-50 px-5 py-1.5 text-xs text-sky-900">Bạn đang ở chế độ chỉ xem (read-only).</div>
        )}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
