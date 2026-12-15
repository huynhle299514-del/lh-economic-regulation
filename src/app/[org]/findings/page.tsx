import type { Metadata } from "next";
import Link from "next/link";
import { Lightbulb, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { assertion, findingKind, findingStatus, label } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { DecongestionTabs } from "@/features/findings/tabs";

export const metadata: Metadata = { title: "Phát hiện" };

type SP = { q?: string; status?: string; kind?: string; assertion?: string; archived?: string };

export default async function FindingsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<SP> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase
    .from("findings")
    .select("*, responsible:employees!findings_organization_id_responsible_employee_id_fkey(full_name)")
    .eq("organization_id", ctx.org.id)
    .order("created_at", { ascending: false });
  q = sp.archived === "1" ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.kind) q = q.eq("kind", sp.kind);
  if (sp.assertion) q = q.eq("assertion_type", sp.assertion);
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%_]/g, "")}%`);
  const [{ data: rows, error }, { data: chain }] = await Promise.all([
    q,
    supabase.from("v_finding_chain").select("*").eq("organization_id", ctx.org.id),
  ]);
  if (error) throw error;
  const chainMap = new Map((chain ?? []).map((c) => [c.id, c]));
  const filtered = Object.values(sp).some(Boolean);

  return (
    <>
      <PageHeader
        title="Khơi thông & Tối ưu"
        en="Findings"
        description="Tất cả phát hiện: rủi ro, phụ thuộc, điểm nghẽn, nguồn lực ứ đọng. Mỗi phát hiện phải liên kết với bằng chứng."
        actions={ctx.canWrite && <Button asChild><Link href={`/${slug}/findings/new`}><Plus /> Ghi nhận phát hiện</Link></Button>}
      />
      <DecongestionTabs slug={slug} active="findings" />
      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_repeat(3,minmax(0,11rem))_auto_auto]" role="search">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input name="q" placeholder="Tìm…" defaultValue={sp.q} className="pl-8" aria-label="Tìm phát hiện" />
        </div>
        <Select name="status" defaultValue={sp.status ?? ""} aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {Object.entries(findingStatus).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Select name="kind" defaultValue={sp.kind ?? ""} aria-label="Loại">
          <option value="">Mọi loại</option>
          {Object.entries(findingKind).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Select name="assertion" defaultValue={sp.assertion ?? ""} aria-label="Khẳng định">
          <option value="">Sự thật / giả thuyết…</option>
          {Object.entries(assertion).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <input type="checkbox" name="archived" value="1" defaultChecked={sp.archived === "1"} /> Đã lưu trữ
        </label>
        <Button type="submit" variant="secondary">Lọc</Button>
      </form>
      {!rows?.length ? (
        <EmptyState
          icon={Lightbulb}
          title={filtered ? "Không có phát hiện phù hợp" : "Chưa có phát hiện"}
          description={filtered ? "Thử bỏ bớt điều kiện lọc." : "Ghi nhận điều bạn nhận thấy về doanh nghiệp, sau đó gắn bằng chứng để kiểm chứng."}
          action={!filtered && ctx.canWrite ? <Button asChild><Link href={`/${slug}/findings/new`}><Plus /> Ghi nhận phát hiện</Link></Button> : undefined}
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Phát hiện</TH><TH>Loại</TH><TH>Khẳng định</TH><TH>Mức</TH><TH>Trạng thái</TH><TH className="text-right">Bằng chứng</TH><TH>Ngày</TH></TR>
            </THead>
            <TBody>
              {rows.map((f) => {
                const c = chainMap.get(f.id);
                return (
                  <TR key={f.id}>
                    <TD><CodeLink href={`/${slug}/findings/${f.id}`} code={f.code} /></TD>
                    <TD className="min-w-64">
                      <Link href={`/${slug}/findings/${f.id}`} className="font-medium hover:underline">{f.title}</Link>
                      <p className="text-xs text-muted-foreground">{f.responsible?.full_name ?? "Chưa giao người phụ trách"}</p>
                    </TD>
                    <TD className="text-xs">{label(findingKind, f.kind).vi}</TD>
                    <TD><StatusBadge map={assertion} value={f.assertion_type} /></TD>
                    <TD><Badge tone={f.severity >= 4 ? "red" : f.severity === 3 ? "amber" : "neutral"}>{f.severity}</Badge></TD>
                    <TD><StatusBadge map={findingStatus} value={f.status} /></TD>
                    <TD className="text-right">
                      {c?.evidence_count ? `${c.evidence_count} (${c.verified_evidence_count} ✓)` : <span className="text-amber-700">0</span>}
                    </TD>
                    <TD className="text-xs whitespace-nowrap">{fmtDate(f.created_at)}</TD>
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
