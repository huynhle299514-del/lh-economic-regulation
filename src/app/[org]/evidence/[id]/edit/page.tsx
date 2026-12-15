import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { EvidenceForm } from "@/features/evidence/form";
import { evidenceFormData } from "@/features/evidence/loaders";

export const metadata: Metadata = { title: "Sửa bằng chứng" };

export default async function EditEvidence({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const [{ data: e }, d, links, flinks] = await Promise.all([
    supabase.from("evidence").select("*").eq("organization_id", ctx.org.id).eq("id", id).maybeSingle(),
    evidenceFormData(supabase, ctx.org.id),
    supabase.from("evidence_resources").select("resource_id").eq("evidence_id", id),
    supabase.from("finding_evidence").select("finding_id").eq("evidence_id", id),
  ]);
  if (!e) notFound();
  return (
    <>
      <PageHeader title={`Sửa bằng chứng ${e.code}`} en="Edit evidence" />
      <Card>
        <CardContent className="pt-4">
          <EvidenceForm
            orgId={ctx.org.id}
            slug={slug}
            evidence={e}
            {...d}
            selectedResources={(links.data ?? []).map((l) => l.resource_id)}
            selectedFindings={(flinks.data ?? []).map((l) => l.finding_id)}
          />
        </CardContent>
      </Card>
    </>
  );
}
