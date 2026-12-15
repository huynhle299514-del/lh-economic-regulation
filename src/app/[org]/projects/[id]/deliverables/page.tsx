import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { deliverableStatus, projectStage } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { getProject, profileNames } from "@/features/consulting/data";
import { DeliverableDialog } from "@/features/consulting/forms";

export const metadata: Metadata = { title: "Sản phẩm bàn giao" };

export default async function ProjectDeliverables({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  const supabase = await createClient();
  const [{ data: rows, error }, { data: docs }] = await Promise.all([
    supabase
      .from("project_deliverables")
      .select("*, document:documents!project_deliverables_organization_id_document_id_fkey(id, code, title), report:reports!project_deliverables_organization_id_report_id_fkey(id, code, version)")
      .eq("project_id", id)
      .order("sort"),
    supabase.from("documents").select("id, code, title").eq("organization_id", ctx.org.id).is("archived_at", null).order("code"),
  ]);
  if (error) throw error;
  const names = await profileNames(supabase, (rows ?? []).map((r) => r.accepted_by));
  const documents = (docs ?? []).map((d) => ({ value: d.id, label: `${d.code} · ${d.title}` }));
  const open = p.status !== "closed";

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Tạo từ mẫu của gói {p.package?.code}. Khách hàng nghiệm thu trong Cổng khách hàng; báo cáo chẩn đoán phát hành sẽ tự gửi vào sản phẩm tương ứng.
        </p>
        {open && <DeliverableDialog orgId={ctx.org.id} projectId={id} documents={documents} />}
      </div>
      <Card className="px-0">
        <Table>
          <THead><TR><TH>Sản phẩm</TH><TH>Giai đoạn</TH><TH>Trạng thái</TH><TH>Kèm theo</TH><TH>Hạn</TH><TH /></TR></THead>
          <TBody>
            {(rows ?? []).map((d) => (
              <TR key={d.id}>
                <TD className="min-w-56">
                  <span className="font-medium">{d.title}</span>
                  {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                  {d.status === "waived" && <p className="text-xs text-muted-foreground">Miễn trừ: {d.waived_reason}</p>}
                  {d.status === "accepted" && <p className="text-xs text-emerald-800">Nghiệm thu bởi {names.get(d.accepted_by ?? "") ?? "khách hàng"} · {fmtDateTime(d.accepted_at)}</p>}
                </TD>
                <TD className="text-xs">{projectStage[d.stage]?.vi}</TD>
                <TD><StatusBadge map={deliverableStatus} value={d.status} /></TD>
                <TD className="text-xs">
                  {d.report && <Link className="text-primary hover:underline" href={`/${slug}/projects/${id}/reports/${d.report.id}`}>{d.report.code} v{d.report.version}</Link>}
                  {d.document && <Link className="block text-primary hover:underline" href={`/${slug}/documents/${d.document.id}`}>{d.document.code} · {d.document.title}</Link>}
                  {!d.report && !d.document && "—"}
                </TD>
                <TD className="text-xs">{fmtDate(d.due_date)}</TD>
                <TD className="text-right">{open && d.status !== "accepted" && <DeliverableDialog orgId={ctx.org.id} projectId={id} row={d} documents={documents} />}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
