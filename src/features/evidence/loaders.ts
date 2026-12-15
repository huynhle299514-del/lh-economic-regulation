import "server-only";
import type { Supabase } from "@/lib/supabase/server";
import { loadOptions, pickFindings, pickResources } from "@/lib/options";

export async function evidenceFormData(supabase: Supabase, orgId: string) {
  const [opts, resources, findings, docs] = await Promise.all([
    loadOptions(supabase, orgId),
    pickResources(supabase, orgId),
    pickFindings(supabase, orgId),
    supabase.from("documents").select("id, code, title").eq("organization_id", orgId).is("archived_at", null).order("code"),
  ]);
  return {
    employees: opts.employees,
    resources,
    findings,
    documents: (docs.data ?? []).map((d) => ({ value: d.id, label: `${d.code} · ${d.title}` })),
  };
}
