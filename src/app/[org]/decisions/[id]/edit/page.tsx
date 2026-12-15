import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { DecisionForm } from "@/features/decisions/forms";
import { decisionFormData } from "@/features/decisions/loaders";

export const metadata: Metadata = { title: "Sửa quyết định" };

export default async function EditDecision({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const [{ data: dec }, d, ev, rc] = await Promise.all([
    supabase.from("decisions").select("*").eq("organization_id", ctx.org.id).eq("id", id).maybeSingle(),
    decisionFormData(supabase, ctx.org.id),
    supabase.from("decision_evidence").select("evidence_id").eq("decision_id", id),
    supabase.from("decision_recommendations").select("recommendation_id").eq("decision_id", id),
  ]);
  if (!dec) notFound();
  return (
    <>
      <PageHeader title={`Sửa quyết định ${dec.code}`} en="Edit decision" />
      <Card>
        <CardContent className="pt-4">
          <DecisionForm
            orgId={ctx.org.id}
            slug={slug}
            decision={dec}
            {...d}
            selectedEvidence={(ev.data ?? []).map((x) => x.evidence_id)}
            selectedRecommendations={(rc.data ?? []).map((x) => x.recommendation_id)}
            canGovern={ctx.canGovern}
          />
        </CardContent>
      </Card>
    </>
  );
}
