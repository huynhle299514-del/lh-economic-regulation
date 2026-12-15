import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { DecisionForm } from "@/features/decisions/forms";
import { decisionFormData } from "@/features/decisions/loaders";

export const metadata: Metadata = { title: "Lập quyết định" };

export default async function NewDecision({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ recommendation?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const d = await decisionFormData(supabase, ctx.org.id);
  // Pre-select evidence behind the chosen recommendation's findings
  let preEvidence: string[] = [];
  if (sp.recommendation) {
    const { data } = await supabase
      .from("recommendation_findings")
      .select("finding:findings(finding_evidence(evidence_id))")
      .eq("recommendation_id", sp.recommendation);
    preEvidence = [...new Set((data ?? []).flatMap((x) => x.finding?.finding_evidence.map((fe) => fe.evidence_id) ?? []))];
  }
  return (
    <>
      <PageHeader title="Lập quyết định" en="New decision" description="Quyết định phải dựa trên bằng chứng. Bằng chứng của khuyến nghị đã chọn được điền sẵn; bạn có thể điều chỉnh." />
      <Card>
        <CardContent className="pt-4">
          <DecisionForm
            orgId={ctx.org.id}
            slug={slug}
            {...d}
            selectedEvidence={preEvidence}
            selectedRecommendations={sp.recommendation ? [sp.recommendation] : []}
            canGovern={ctx.canGovern}
          />
        </CardContent>
      </Card>
    </>
  );
}
