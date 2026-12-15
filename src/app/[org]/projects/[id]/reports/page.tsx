import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { reportStatus } from "@/lib/labels";
import { fmtDateTime } from "@/lib/format";
import { getProject } from "@/features/consulting/data";
import { GenerateReportForm } from "@/features/consulting/forms";

export const metadata: Metadata = { title: "Báo cáo chẩn đoán" };

export default async function ProjectReports({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  const supabase = await createClient();
  const { data: rows } = await supabase.from("reports").select("id, code, version, status, generated_at, published_at, content").eq("project_id", id).order("version", { ascending: false });

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader><CardTitle>Các phiên bản</CardTitle></CardHeader>
        <CardContent className="px-0">
          {!rows?.length ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">Chưa lập báo cáo.</p>
          ) : (
            <Table>
              <THead><TR><TH>Báo cáo</TH><TH>Trạng thái</TH><TH className="text-right">Phát hiện / khuyến nghị</TH><TH>Thời điểm</TH></TR></THead>
              <TBody>
                {rows.map((r) => {
                  const stats = (r.content as { chapters: { stats?: Record<string, number> }[] }).chapters[0]?.stats ?? {};
                  return (
                    <TR key={r.id}>
                      <TD><Link className="font-medium hover:underline" href={`/${slug}/projects/${id}/reports/${r.id}`}>{r.code} · phiên bản {r.version}</Link></TD>
                      <TD><StatusBadge map={reportStatus} value={r.status} /></TD>
                      <TD className="text-right tabular-nums">{stats.findings ?? 0} / {stats.recommendations ?? 0}</TD>
                      <TD className="text-xs">Lập {fmtDateTime(r.generated_at)}{r.published_at && <span className="block">Phát hành {fmtDateTime(r.published_at)}</span>}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {p.status !== "closed" && (
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lập báo cáo mới</CardTitle>
            <p className="text-xs text-muted-foreground">5 chương: Tóm tắt điều hành · Bức tranh thông tin · Khoảng trống và rủi ro · Sổ đăng ký bằng chứng · Lộ trình cải tiến. Mỗi lần lập là một phiên bản mới, giữ nguyên các phiên bản cũ.</p>
          </CardHeader>
          <CardContent><GenerateReportForm projectId={id} /></CardContent>
        </Card>
      )}
    </div>
  );
}
