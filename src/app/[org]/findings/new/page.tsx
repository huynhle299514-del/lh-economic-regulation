import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { FindingForm } from "@/features/findings/form";
import { findingFormData } from "@/features/findings/loaders";

export const metadata: Metadata = { title: "Ghi nhận phát hiện" };

export default async function NewFinding({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ resource?: string; evidence?: string; kind?: string }>;
}) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const d = await findingFormData(supabase, ctx.org.id);
  return (
    <>
      <PageHeader
        title="Ghi nhận phát hiện"
        en="New finding"
        description="Phát hiện là một nhận định về doanh nghiệp: rủi ro, điểm nghẽn, sự phụ thuộc, nguồn lực ứ đọng… Ghi rõ đây là sự thật, giả thuyết hay diễn giải."
      />
      <Card>
        <CardContent className="pt-4">
          <FindingForm
            orgId={ctx.org.id}
            slug={slug}
            {...d}
            selectedEvidence={sp.evidence ? [sp.evidence] : []}
            selectedResources={sp.resource ? [sp.resource] : []}
            defaultKind={sp.kind}
          />
        </CardContent>
      </Card>
    </>
  );
}
