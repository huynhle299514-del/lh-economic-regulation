import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { recommendationStatus } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { DecongestionTabs } from "@/features/findings/tabs";

export const metadata: Metadata = { title: "Khuyến nghị" };

export default async function RecommendationsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ status?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase
    .from("recommendations")
    .select(
      "*, responsible:employees!recommendations_organization_id_responsible_employee_id_fkey(full_name), recommendation_findings(finding:findings(id, code)), decision_recommendations(count)",
    )
    .eq("organization_id", ctx.org.id)
    .is("archived_at", null)
    .order("priority", { ascending: false })
    .order("code");
  if (sp.status) q = q.eq("status", sp.status);
  const { data: rows, error } = await q;
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="Khơi thông & Tối ưu"
        en="Recommendations"
        description="Khuyến nghị cải tiến. Mỗi khuyến nghị truy được về phát hiện và bằng chứng gốc. Tạo khuyến nghị từ trang chi tiết của một phát hiện."
        actions={ctx.canWrite && <Button asChild variant="outline"><Link href={`/${slug}/findings`}>Chọn phát hiện để đề xuất</Link></Button>}
      />
      <DecongestionTabs slug={slug} active="recommendations" />
      <form className="mb-4 flex gap-2" role="search">
        <Select name="status" defaultValue={sp.status ?? ""} className="max-w-60" aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(recommendationStatus).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Button type="submit" variant="secondary">Lọc</Button>
      </form>
      {!rows?.length ? (
        <EmptyState icon={ListChecks} title="Chưa có khuyến nghị" description="Khuyến nghị được tạo từ một phát hiện đã ghi nhận, để luôn có cơ sở bằng chứng." />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Khuyến nghị</TH><TH>Ưu tiên</TH><TH>Trạng thái</TH><TH>Dựa trên</TH><TH>Phụ trách</TH><TH>Hạn</TH><TH className="text-right">Quyết định</TH></TR>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD><CodeLink href={`/${slug}/recommendations/${r.id}`} code={r.code} /></TD>
                  <TD className="min-w-64">
                    <Link href={`/${slug}/recommendations/${r.id}`} className="font-medium hover:underline">{r.title}</Link>
                    {r.expected_benefit && <p className="text-xs text-muted-foreground">{r.expected_benefit}</p>}
                  </TD>
                  <TD><Badge tone={r.priority >= 4 ? "red" : "neutral"}>{r.priority}</Badge></TD>
                  <TD><StatusBadge map={recommendationStatus} value={r.status} /></TD>
                  <TD className="text-xs">
                    {r.recommendation_findings.map(({ finding: f }) => f && <CodeLink key={f.id} href={`/${slug}/findings/${f.id}`} code={f.code + " "} />)}
                  </TD>
                  <TD className="text-xs">{r.responsible?.full_name ?? "—"}</TD>
                  <TD className="text-xs whitespace-nowrap">{fmtDate(r.due_date)}</TD>
                  <TD className="text-right">{r.decision_recommendations?.[0]?.count ?? 0}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
