import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PrintButton } from "@/components/print-button";
import { getProject } from "@/features/consulting/data";
import { ReportView } from "@/features/consulting/report-view";
import { DeleteReportButton, PublishReportButton } from "@/features/consulting/forms";

export const metadata: Metadata = { title: "Báo cáo chẩn đoán" };

export default async function ReportPage({ params }: { params: Promise<{ org: string; id: string; rid: string }> }) {
  const { org: slug, id, rid } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  const supabase = await createClient();
  const { data: r } = await supabase.from("reports").select("*").eq("project_id", id).eq("id", rid).maybeSingle();
  if (!r) notFound();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/${slug}/projects/${id}/reports`} className="text-sm text-primary hover:underline">← Các phiên bản</Link>
        <div className="ml-auto flex flex-wrap gap-2">
          {r.status === "draft" && p.status !== "closed" && <PublishReportButton reportId={r.id} />}
          {r.status === "draft" && <DeleteReportButton orgId={ctx.org.id} reportId={r.id} projectId={id} />}
          <PrintButton />
        </div>
      </div>
      {r.status === "draft" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 print:hidden">
          Bản nháp: khách hàng chưa xem được. Nếu cần sửa nội dung, cập nhật phát hiện/khuyến nghị rồi lập phiên bản mới.
        </p>
      )}
      <ReportView report={r} />
    </div>
  );
}
