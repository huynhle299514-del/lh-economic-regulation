import type { Metadata } from "next";
import Link from "next/link";
import { FileSearch, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { basis, evidenceSource, label, verification } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { EvidenceTabs } from "@/features/evidence/tabs";

export const metadata: Metadata = { title: "Thông tin & Bằng chứng" };

type SP = { q?: string; status?: string; source?: string; archived?: string };

export default async function EvidencePage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<SP> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  let q = supabase
    .from("evidence")
    .select("*, finding_evidence(count), evidence_resources(count), decision_evidence(count)")
    .eq("organization_id", ctx.org.id)
    .order("collected_at", { ascending: false })
    .order("code", { ascending: false });
  q = sp.archived === "1" ? q.not("archived_at", "is", null) : q.is("archived_at", null);
  if (sp.status) q = q.eq("verification_status", sp.status);
  if (sp.source) q = q.eq("source_type", sp.source);
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data: rows, error } = await q;
  if (error) throw error;
  const filtered = Object.values(sp).some(Boolean);

  return (
    <>
      <PageHeader
        title="Thông tin & Bằng chứng"
        en="Information & Evidence"
        description="Thông tin → Tri thức → Bằng chứng → Quyết định → Kết quả. Mọi phát hiện phải dựa trên bằng chứng; chỉ bằng chứng đã xác minh mới đủ để gọi một phát hiện là sự thật."
        actions={
          ctx.canWrite && (
            <Button asChild>
              <Link href={`/${slug}/evidence/new`}><Plus /> Thêm bằng chứng</Link>
            </Button>
          )
        }
      />
      <EvidenceTabs slug={slug} active="evidence" />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_repeat(2,minmax(0,12rem))_auto_auto]" role="search">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input name="q" placeholder="Tìm theo tiêu đề…" defaultValue={sp.q} className="pl-8" aria-label="Tìm bằng chứng" />
        </div>
        <Select name="status" defaultValue={sp.status ?? ""} aria-label="Xác minh">
          <option value="">Mọi trạng thái xác minh</option>
          {Object.entries(verification).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Select name="source" defaultValue={sp.source ?? ""} aria-label="Loại nguồn">
          <option value="">Mọi loại nguồn</option>
          {Object.entries(evidenceSource).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <input type="checkbox" name="archived" value="1" defaultChecked={sp.archived === "1"} /> Đã lưu trữ
        </label>
        <Button type="submit" variant="secondary">Lọc</Button>
      </form>

      {!rows?.length ? (
        <EmptyState
          icon={FileSearch}
          title={filtered ? "Không có bằng chứng phù hợp" : "Chưa có bằng chứng"}
          description={filtered ? "Thử bỏ bớt điều kiện lọc." : "Ghi lại số liệu, tài liệu, quan sát hoặc phỏng vấn giúp chứng minh một điều về doanh nghiệp."}
          action={
            !filtered && ctx.canWrite ? (
              <Button asChild><Link href={`/${slug}/evidence/new`}><Plus /> Thêm bằng chứng</Link></Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>Mã</TH><TH>Bằng chứng</TH><TH>Nguồn</TH><TH>Ngày thu thập</TH><TH>Xác minh</TH><TH>Bản chất</TH>
                <TH className="text-right">Phát hiện</TH><TH className="text-right">Quyết định</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((e) => (
                <TR key={e.id}>
                  <TD><CodeLink href={`/${slug}/evidence/${e.id}`} code={e.code} /></TD>
                  <TD className="min-w-64">
                    <Link href={`/${slug}/evidence/${e.id}`} className="font-medium hover:underline">{e.title}</Link>
                    <p className="text-xs text-muted-foreground">{e.source_description}</p>
                  </TD>
                  <TD className="text-xs">{label(evidenceSource, e.source_type).vi}</TD>
                  <TD className="text-xs whitespace-nowrap">{fmtDate(e.collected_at)}</TD>
                  <TD><StatusBadge map={verification} value={e.verification_status} /></TD>
                  <TD><StatusBadge map={basis} value={e.basis} /></TD>
                  <TD className="text-right">{e.finding_evidence?.[0]?.count ?? 0}</TD>
                  <TD className="text-right">{e.decision_evidence?.[0]?.count ?? 0}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
