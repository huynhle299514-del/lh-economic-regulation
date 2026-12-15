import "server-only";
import type { Supabase } from "@/lib/supabase/server";
import { loadOptions, pickEvidence, pickResources } from "@/lib/options";

export async function findingFormData(supabase: Supabase, orgId: string) {
  const [opts, evidence, resources] = await Promise.all([loadOptions(supabase, orgId), pickEvidence(supabase, orgId), pickResources(supabase, orgId)]);
  return { employees: opts.employees, departments: opts.departments, evidence, resources };
}
