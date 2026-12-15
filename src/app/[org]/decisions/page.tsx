import type { Metadata } from "next";
import Link from "next/link";
import { Gavel, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { decisionStatus, outcomeVerification } from "@/lib/labels";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Quyết định" };

export default async function DecisionsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ status?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase
    .from("decisions")
    .select(
      "*, owner:employees!decisions_organization_id_decision_owner_employee_id_fkey(full_name), decision_evidence(count), outcomes(id, verification_status)",
    )
    .eq("organization_id", ctx.org.id)
    .is("archived_at", null)
    .order("created_at", { ascending: false });
  if (sp.status) q = q.eq("status", sp.status);
  const { data: rows, error } = await q;
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="Quyết định"
        en="Decisions"
        description="Mỗi quyết định ghi rõ bằng chứng hỗ trợ, tác động kỳ vọng, rủi ro và người chịu trách nhiệm — sau đó theo dõi kết quả thực tế."
        actions={ctx.canWrite && <Button asChild><Link href={`/${slug}/decisions/new`}><Plus /> Lập quyết định</Link></Button>}
      />
      <form className="mb-4 flex gap-2" role="search">
        <Select name="status" defaultValue={sp.status ?? ""} className="max-w-60" aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(decisionStatus).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Button type="submit" variant="secondary">Lọc</Button>
      </form>
      {!rows?.length ? (
        <EmptyState
          icon={Gavel}
          title="Chưa có quyết định"
          description="Lập quyết định từ một khuyến nghị để giữ nguyên chuỗi bằng chứng."
          action={ctx.canWrite ? <Button asChild><Link href={`/${slug}/decisions/new`}><Plus /> Lập quyết định</Link></Button> : undefined}
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Quyết định</TH><TH>Trạng thái</TH><TH>Ngày</TH><TH>Chịu trách nhiệm</TH><TH className="text-right">Bằng chứng</TH><TH>Kết quả</TH></TR>
            </THead>
            <TBody>
              {rows.map((d) => {
                const latest = d.outcomes?.[d.outcomes.length - 1];
                return (
                  <TR key={d.id}>
                    <TD><CodeLink href={`/${slug}/decisions/${d.id}`} code={d.code} /></TD>
                    <TD className="min-w-64">
                      <Link href={`/${slug}/decisions/${d.id}`} className="font-medium hover:underline">{d.title}</Link>
                      {d.expected_impact && <p className="text-xs text-muted-foreground">{d.expected_impact}</p>}
                    </TD>
                    <TD><StatusBadge map={decisionStatus} value={d.status} /></TD>
                    <TD className="text-xs whitespace-nowrap">{fmtDate(d.decision_date)}</TD>
                    <TD className="text-xs">{d.owner?.full_name ?? "—"}</TD>
                    <TD className="text-right">{d.decision_evidence?.[0]?.count ?? 0}</TD>
                    <TD>{latest ? <StatusBadge map={outcomeVerification} value={latest.verification_status} /> : <span className="text-xs text-muted-foreground">Chưa ghi nhận</span>}</TD>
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
