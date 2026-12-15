import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions, pickFindings } from "@/lib/options";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { RecommendationForm } from "@/features/recommendations/form";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Đề xuất khuyến nghị" };

export default async function NewRecommendation({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ finding?: string; kind?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const [opts, findings, resources] = await Promise.all([loadOptions(supabase, ctx.org.id), pickFindings(supabase, ctx.org.id), resourceOptions(supabase, ctx.org.id)]);
  return (
    <>
      <PageHeader title="Đề xuất khuyến nghị" en="New recommendation" />
      <Card>
        <CardContent className="pt-4">
          <RecommendationForm orgId={ctx.org.id} slug={slug} employees={opts.employees} findings={findings} selectedFindings={sp.finding ? [sp.finding] : []} resources={resources} defaultKind={sp.kind} />
        </CardContent>
      </Card>
    </>
  );
}
