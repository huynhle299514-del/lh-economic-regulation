import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { EvidenceForm } from "@/features/evidence/form";
import { evidenceFormData } from "@/features/evidence/loaders";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Thêm bằng chứng" };

export default async function NewEvidence({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ resource?: string; finding?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const d = await evidenceFormData(supabase, ctx.org.id);
  return (
    <>
      <PageHeader
        title="Thêm bằng chứng"
        en="New evidence"
        description="Bằng chứng là bản ghi có thể kiểm tra lại, hỗ trợ cho một phát hiện. Ghi rõ nguồn để người khác có thể xác minh."
      />
      <Card>
        <CardContent className="pt-4">
          <EvidenceForm
            orgId={ctx.org.id}
            slug={slug}
            {...d}
            selectedResources={sp.resource ? [sp.resource] : []}
            selectedFindings={sp.finding ? [sp.finding] : []}
          />
        </CardContent>
      </Card>
    </>
  );
}
