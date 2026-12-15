import "server-only";
import type { Supabase } from "@/lib/supabase/server";
import { label, verification, findingStatus } from "@/lib/labels";

export async function loadOptions(supabase: Supabase, orgId: string) {
  const [emp, dep, cats] = await Promise.all([
    supabase.from("employees").select("id, full_name, title").eq("organization_id", orgId).is("archived_at", null).order("full_name"),
    supabase.from("departments").select("id, name, code").eq("organization_id", orgId).is("archived_at", null).order("name"),
    supabase.from("resource_categories").select("key, label_vi, label_en, flow_stage").order("sort_order"),
  ]);
  return {
    employees: (emp.data ?? []).map((e) => ({ value: e.id, label: e.full_name + (e.title ? ` — ${e.title}` : "") })),
    departments: (dep.data ?? []).map((d) => ({ value: d.id, label: d.name })),
    categories: (cats.data ?? []).map((c) => ({ value: c.key, label: `${c.label_vi} (${c.label_en})` })),
    categoryMap: Object.fromEntries((cats.data ?? []).map((c) => [c.key, c])),
  };
}

export async function pickResources(supabase: Supabase, orgId: string) {
  const { data } = await supabase
    .from("resources")
    .select("id, code, name, category")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .order("code");
  return (data ?? []).map((r) => ({ id: r.id, code: r.code, label: r.name }));
}

export async function pickEvidence(supabase: Supabase, orgId: string) {
  const { data } = await supabase
    .from("evidence")
    .select("id, code, title, verification_status")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .order("code");
  return (data ?? []).map((e) => ({
    id: e.id,
    code: e.code,
    label: e.title,
    meta: label(verification, e.verification_status).vi,
    tone: e.verification_status === "verified" ? ("ok" as const) : ("warn" as const),
  }));
}

export async function pickFindings(supabase: Supabase, orgId: string) {
  const { data } = await supabase
    .from("findings")
    .select("id, code, title, status")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .order("code");
  return (data ?? []).map((f) => ({ id: f.id, code: f.code, label: f.title, meta: label(findingStatus, f.status).vi }));
}

export async function pickRecommendations(supabase: Supabase, orgId: string) {
  const { data } = await supabase
    .from("recommendations")
    .select("id, code, title")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .order("code");
  return (data ?? []).map((r) => ({ id: r.id, code: r.code, label: r.title }));
}
