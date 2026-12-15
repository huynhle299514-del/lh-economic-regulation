import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PrintButton } from "@/components/print-button";
import { ReportView } from "@/features/consulting/report-view";

export const metadata: Metadata = { title: "Báo cáo chẩn đoán" };

/** Published Diagnostic Report as the client sees it (RLS hides drafts). */
export default async function PortalReport({ params }: { params: Promise<{ org: string; rid: string }> }) {
  const { org: slug, rid } = await params;
  const ctx = await getOrgContext(slug);
  if (ctx.isConsultancy) notFound();
  const supabase = await createClient();
  const { data: r } = await supabase.from("reports").select("*").eq("organization_id", ctx.org.id).eq("id", rid).neq("status", "draft").maybeSingle();
  if (!r) notFound();
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2 print:hidden">
        <Link href={`/${slug}/portal`} className="text-sm text-primary hover:underline">← Dự án cùng LH</Link>
        <div className="ml-auto"><PrintButton /></div>
      </div>
      {r.status === "superseded" && <p className="rounded-md border bg-muted px-3 py-2 text-sm print:hidden">Đã có phiên bản mới hơn của báo cáo này.</p>}
      <ReportView report={r} />
    </div>
  );
}
