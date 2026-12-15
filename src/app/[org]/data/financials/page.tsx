import type { Metadata } from "next";
import { Landmark, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction } from "@/components/forms";
import { BasisBadge, Money } from "@/components/economic";
import { financialMetric } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { FinancialRecordDialog } from "@/features/economic/forms";
import { deleteRecord } from "@/features/economic/actions";
import { evidenceOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Số liệu tài chính" };

export default async function FinancialsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: rows }, evidence] = await Promise.all([
    supabase
      .from("financial_records")
      .select("*, evidence:evidence!financial_records_organization_id_evidence_id_fkey(id, code)")
      .eq("organization_id", ctx.org.id)
      .order("period_end", { ascending: false })
      .order("metric"),
    evidenceOptions(supabase, ctx.org.id),
  ]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Số liệu theo kỳ (từ báo cáo kế toán, sao kê ngân hàng…). Khi chưa có sổ mua bán chi tiết, chu kỳ tiền mặt được tính từ các số liệu này và ghi rõ nguồn.
        </p>
        {ctx.canWrite && <FinancialRecordDialog orgId={ctx.org.id} evidence={evidence} />}
      </div>
      {!rows?.length ? (
        <EmptyState icon={Landmark} title="Chưa có số liệu tài chính" description="Thêm doanh thu, giá vốn, phải thu, phải trả, tồn kho theo kỳ nếu chưa ghi chứng từ chi tiết." />
      ) : (
        <Card>
          <Table>
            <THead><TR><TH>Chỉ tiêu</TH><TH>Kỳ</TH><TH className="text-right">Số tiền</TH><TH>Tính chất</TH><TH>Nguồn</TH><TH>Ghi chú</TH><TH /></TR></THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD><StatusBadge map={financialMetric} value={r.metric} /></TD>
                  <TD className="whitespace-nowrap text-xs">{r.period_start === r.period_end ? fmtDate(r.period_end) : `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}`}</TD>
                  <TD className="text-right"><Money value={r.amount} basis={r.basis} /></TD>
                  <TD><BasisBadge basis={r.basis} /></TD>
                  <TD>{r.evidence ? <CodeLink href={`/${slug}/evidence/${r.evidence.id}`} code={r.evidence.code} /> : <span className="text-xs text-muted-foreground">—</span>}</TD>
                  <TD className="max-w-xs text-xs">{r.notes}</TD>
                  <TD className="whitespace-nowrap text-right">
                    {ctx.canWrite && <FinancialRecordDialog orgId={ctx.org.id} row={r} evidence={evidence} />}
                    {ctx.canGovern && (
                      <ConfirmAction
                        action={deleteRecord}
                        fields={{ organization_id: ctx.org.id, table: "financial_records", id: r.id }}
                        title="Xóa số liệu này?"
                        confirmLabel="Xóa"
                        destructive
                        trigger={<Button variant="ghost" size="icon" aria-label="Xóa số liệu"><Trash2 /></Button>}
                      />
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
