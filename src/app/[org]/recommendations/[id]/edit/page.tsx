import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions, pickFindings } from "@/lib/options";
import { PageHeader } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { RecommendationForm } from "@/features/recommendations/form";
import { resourceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Sửa khuyến nghị" };

export default async function EditRecommendation({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const [{ data: rec }, opts, findings, links, resources] = await Promise.all([
    supabase.from("recommendations").select("*").eq("organization_id", ctx.org.id).eq("id", id).maybeSingle(),
    loadOptions(supabase, ctx.org.id),
    pickFindings(supabase, ctx.org.id),
    supabase.from("recommendation_findings").select("finding_id").eq("recommendation_id", id),
    resourceOptions(supabase, ctx.org.id),
  ]);
  if (!rec) notFound();
  return (
    <>
      <PageHeader title={`Sửa khuyến nghị ${rec.code}`} en="Edit recommendation" />
      <Card>
        <CardContent className="pt-4">
          <RecommendationForm
            orgId={ctx.org.id}
            slug={slug}
            rec={rec}
            employees={opts.employees}
            findings={findings}
            selectedFindings={(links.data ?? []).map((l) => l.finding_id)}
            resources={resources}
          />
        </CardContent>
      </Card>
    </>
  );
}
