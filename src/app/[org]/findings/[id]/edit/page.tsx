import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { FindingForm } from "@/features/findings/form";
import { findingFormData } from "@/features/findings/loaders";

export const metadata: Metadata = { title: "Sửa phát hiện" };

export default async function EditFinding({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const [{ data: f }, d, ev, rs] = await Promise.all([
    supabase.from("findings").select("*").eq("organization_id", ctx.org.id).eq("id", id).maybeSingle(),
    findingFormData(supabase, ctx.org.id),
    supabase.from("finding_evidence").select("evidence_id").eq("finding_id", id),
    supabase.from("finding_resources").select("resource_id").eq("finding_id", id),
  ]);
  if (!f) notFound();
  return (
    <>
      <PageHeader title={`Sửa phát hiện ${f.code}`} en="Edit finding" />
      <Card>
        <CardContent className="pt-4">
          <FindingForm
            orgId={ctx.org.id}
            slug={slug}
            finding={f}
            {...d}
            selectedEvidence={(ev.data ?? []).map((x) => x.evidence_id)}
            selectedResources={(rs.data ?? []).map((x) => x.resource_id)}
          />
        </CardContent>
      </Card>
    </>
  );
}
