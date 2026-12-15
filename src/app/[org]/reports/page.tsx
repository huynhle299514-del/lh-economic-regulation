import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";
import { basis, evidenceSource, label, verification, assertion } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Báo cáo" };

export default async function ReportsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("evidence")
    .select(
      "id, code, title, source_type, source_description, collected_at, verification_status, basis, finding_evidence(finding:findings(code, title, assertion_type, recommendation_findings(recommendation:recommendations(code))))",
    )
    .eq("organization_id", ctx.org.id)
    .is("archived_at", null)
    .order("code");
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="Báo cáo"
        en="Reports · Evidence Register"
        description="Sổ đăng ký bằng chứng: mỗi bằng chứng, nguồn gốc, trạng thái xác minh và các phát hiện, khuyến nghị dựa trên nó. Báo cáo chẩn đoán 5 chương sẽ có ở Giai đoạn 3."
        actions={rows?.length ? <PrintButton /> : undefined}
      />
      <div className="mb-3 hidden print:block">
        <p className="text-lg font-semibold">{ctx.org.name} — Sổ đăng ký bằng chứng</p>
        <p className="text-xs">Xuất ngày {fmtDateTime(new Date().toISOString())}{ctx.org.is_demo ? " · DỮ LIỆU MẪU" : ""}</p>
      </div>
      {!rows?.length ? (
        <EmptyState icon={FileText} title="Chưa có bằng chứng để lập sổ đăng ký" />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Bằng chứng</TH><TH>Nguồn</TH><TH>Ngày</TH><TH>Xác minh</TH><TH>Bản chất</TH><TH>Phát hiện liên quan</TH><TH>Khuyến nghị</TH></TR>
            </THead>
            <TBody>
              {rows.map((e) => {
                const findings = e.finding_evidence.map((x) => x.finding).filter((x) => !!x);
                const recs = [...new Set(findings.flatMap((f) => f.recommendation_findings.map((r) => r.recommendation?.code).filter(Boolean)))];
                return (
                  <TR key={e.id} className="align-top">
                    <TD className="font-mono text-xs">{e.code}</TD>
                    <TD className="min-w-56 text-sm">{e.title}</TD>
                    <TD className="text-xs">{label(evidenceSource, e.source_type).vi}: {e.source_description}</TD>
                    <TD className="text-xs whitespace-nowrap">{fmtDate(e.collected_at)}</TD>
                    <TD className="text-xs">{label(verification, e.verification_status).vi}</TD>
                    <TD className="text-xs">{label(basis, e.basis).vi}</TD>
                    <TD className="text-xs">
                      {findings.length === 0 ? "—" : findings.map((f) => (
                        <p key={f.code}><span className="font-mono">{f.code}</span> {f.title} <span className="text-muted-foreground">({label(assertion, f.assertion_type).vi})</span></p>
                      ))}
                    </TD>
                    <TD className="font-mono text-xs">{recs.join(", ") || "—"}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
