import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";

export type Role = "owner" | "admin" | "editor" | "viewer" | "consultant";

export type OrgContext = {
  user: { id: string; email: string; name: string };
  org: Tables<"organizations">;
  role: Role;
  canWrite: boolean;
  canGovern: boolean;
  isManager: boolean;
};

export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", data.user.id).maybeSingle();
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    name: profile?.full_name || data.user.email || "",
  };
});

export const getMyOrganizations = cache(async () => {
  const user = await getUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("role, organization:organizations(id, name, slug, is_demo)")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .order("created_at");
  return (data ?? []).filter((m) => m.organization).map((m) => ({ ...m.organization!, role: m.role as Role }));
});

/** Resolve the tenant from the URL slug. Non-members get 404 (ARCHITECTURE §4.3). */
export const getOrgContext = cache(async (slug: string): Promise<OrgContext> => {
  const user = await getUser();
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("*").eq("slug", slug).maybeSingle();
  if (!org) notFound();
  const { data: m } = await supabase
    .from("memberships")
    .select("role")
    .eq("organization_id", org.id)
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .maybeSingle();
  if (!m) notFound();
  const role = m.role as Role;
  return {
    user,
    org,
    role,
    canWrite: ["owner", "admin", "editor", "consultant"].includes(role),
    canGovern: ["owner", "admin", "consultant"].includes(role),
    isManager: ["owner", "admin"].includes(role),
  };
});

/** For server actions: re-check membership from the database, never trust the client. */
export async function requireOrg(orgId: string, need: "write" | "govern" | "manage" = "write") {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/login");
  const { data: m } = await supabase
    .from("memberships")
    .select("role, organization:organizations(slug)")
    .eq("organization_id", orgId)
    .eq("user_id", userData.user.id)
    .is("revoked_at", null)
    .maybeSingle();
  const role = m?.role as Role | undefined;
  const allowed =
    !!role &&
    (need === "write"
      ? ["owner", "admin", "editor", "consultant"].includes(role)
      : need === "govern"
        ? ["owner", "admin", "consultant"].includes(role)
        : ["owner", "admin"].includes(role));
  return { supabase, userId: userData.user.id, role, allowed, slug: m?.organization?.slug ?? "" };
}
