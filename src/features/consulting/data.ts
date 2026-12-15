import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { OrgContext } from "@/lib/org";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** LH-only pages (leads, clients, packages, portfolio, audits). */
export function requireConsultancy(ctx: OrgContext) {
  if (!ctx.isConsultancy) notFound();
}

/** The project workspace is the consultant interface; client users get the portal. */
export function requireConsultantWorkspace(ctx: OrgContext) {
  if (ctx.isConsultancy) notFound();
  if (!ctx.isConsultant) redirect(`/${ctx.org.slug}/portal`);
}

export async function profileNames(supabase: Supabase, ids: (string | null | undefined)[]) {
  const uniq = [...new Set(ids.filter(Boolean) as string[])];
  if (!uniq.length) return new Map<string, string>();
  const { data } = await supabase.from("profiles").select("id, full_name, email").in("id", uniq);
  return new Map((data ?? []).map((p) => [p.id, p.full_name || p.email || "—"]));
}

/** LH staff who can be put on a project team. */
export async function lhPeople(supabase: Supabase, lhOrgId: string) {
  const { data } = await supabase
    .from("memberships")
    .select("user_id, role")
    .eq("organization_id", lhOrgId)
    .in("role", ["owner", "admin", "consultant"])
    .is("revoked_at", null);
  const names = await profileNames(supabase, (data ?? []).map((m) => m.user_id));
  return (data ?? []).map((m) => ({ value: m.user_id, label: names.get(m.user_id) ?? "—" }));
}

export async function packageOptions(supabase: Supabase, lhOrgId: string, activeOnly = true) {
  let q = supabase.from("service_packages").select("id, code, name, active").eq("organization_id", lhOrgId).order("sort");
  if (activeOnly) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
}

export const PROJECT_SELECT =
  "*, client:clients!projects_consultancy_org_id_client_id_fkey(id, code, name, client_org_id), package:service_packages!projects_consultancy_org_id_service_package_id_fkey(code, name, includes_audit)";

export const todayVN = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });


/** One project in this client workspace (RLS decides visibility). */
export const getProject = cache(async (orgId: string, id: string) => {
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select(PROJECT_SELECT).eq("organization_id", orgId).eq("id", id).maybeSingle();
  if (!data) notFound();
  return data;
});
