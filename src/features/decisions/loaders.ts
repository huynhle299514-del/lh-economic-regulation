import "server-only";
import type { Supabase } from "@/lib/supabase/server";
import { loadOptions, pickEvidence, pickRecommendations } from "@/lib/options";

export async function decisionFormData(supabase: Supabase, orgId: string) {
  const [opts, evidence, recommendations] = await Promise.all([
    loadOptions(supabase, orgId),
    pickEvidence(supabase, orgId),
    pickRecommendations(supabase, orgId),
  ]);
  return { employees: opts.employees, evidence, recommendations };
}
