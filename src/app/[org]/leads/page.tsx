import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { InlineAction } from "@/components/forms";
import { Money } from "@/components/economic";
import { LEAD_PIPELINE, leadSource, leadStage } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { packageOptions, requireConsultancy, todayVN } from "@/features/consulting/data";
import { ConvertLeadDialog, LeadDialog } from "@/features/consulting/forms";
import { setLeadStage } from "@/features/consulting/actions";

export const metadata: Metadata = { title: "Khách hàng tiềm năng" };

export default async function LeadsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ stage?: string }> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  requireConsultancy(ctx);
  const supabase = await createClient();
  let q = supabase
    .from("leads")
    .select("*, package:service_packages!leads_organization_id_service_package_id_fkey(code), client:clients!leads_organization_id_client_id_fkey(id, code)")
    .eq("organization_id", ctx.org.id)
    .is("archived_at", null)
    .order("updated_at", { ascending: false });
  if (sp.stage && sp.stage in leadStage) q = q.eq("stage", sp.stage);
  const [{ data: rows, error }, packages] = await Promise.all([q, packageOptions(supabase, ctx.org.id, false)]);
  if (error) throw error;
  const today = todayVN();

  return (
    <>
      <PageHeader
        title="Khách hàng tiềm năng"
        en="Leads"
        description="Theo dõi từ lần liên hệ đầu đến khi ký. Khi ký, chuyển thành khách hàng để tạo không gian làm việc riêng cho họ."
        actions={ctx.canWrite ? <LeadDialog orgId={ctx.org.id} packages={packages} /> : undefined}
      />
      <form className="mb-3 flex items-center gap-2" aria-label="Lọc khách hàng tiềm năng">
        <Select name="stage" defaultValue={sp.stage ?? ""} className="w-auto max-w-60" aria-label="Giai đoạn">
          <option value="">Mọi giai đoạn</option>
          {Object.entries(leadStage).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
        </Select>
        <Button type="submit" variant="secondary" size="sm">Lọc</Button>
      </form>
      {!rows?.length ? (
        <EmptyState icon={UserPlus} title="Chưa có khách hàng tiềm năng" description="Ghi lại doanh nghiệp quan tâm đến dịch vụ của LH, nguồn giới thiệu và việc cần làm tiếp theo." />
      ) : (
        <Card className="px-0">
          <Table>
            <THead><TR><TH>Doanh nghiệp</TH><TH>Giai đoạn</TH><TH>Gói</TH><TH className="text-right">Giá trị ước tính</TH><TH>Việc tiếp theo</TH><TH /></TR></THead>
            <TBody>
              {rows.map((l) => {
                const idx = LEAD_PIPELINE.indexOf(l.stage as (typeof LEAD_PIPELINE)[number]);
                const next = idx >= 0 && idx < LEAD_PIPELINE.length - 1 ? LEAD_PIPELINE[idx + 1] : null;
                return (
                  <TR key={l.id}>
                    <TD className="min-w-56">
                      <span className="font-medium">{l.company_name}</span>
                      <p className="text-xs text-muted-foreground">{l.code} · {l.contact_name ?? "—"} · {leadSource[l.source]?.vi}</p>
                    </TD>
                    <TD><StatusBadge map={leadStage} value={l.stage} />{l.stage === "lost" && l.lost_reason && <p className="mt-0.5 text-xs text-muted-foreground">{l.lost_reason}</p>}</TD>
                    <TD className="text-xs">{l.package?.code ?? "—"}</TD>
                    <TD className="text-right"><Money value={l.estimated_value} basis="estimate" /></TD>
                    <TD className="text-xs">
                      {l.next_action ?? "—"}
                      {l.next_action_date && <span className={cn("block", l.next_action_date < today && "text-warn")}>{fmtDate(l.next_action_date)}</span>}
                    </TD>
                    <TD className="whitespace-nowrap text-right">
                      {l.client ? (
                        <Link href={`/${slug}/clients/${l.client.id}`} className="text-xs text-primary hover:underline">Khách hàng {l.client.code}</Link>
                      ) : l.stage !== "lost" && ctx.canWrite ? (
                        <span className="inline-flex items-center gap-1">
                          {next && (
                            <InlineAction action={setLeadStage} fields={{ organization_id: ctx.org.id, id: l.id, stage: next }} variant="ghost" title={`Chuyển sang ${leadStage[next].vi}`}>
                              <ArrowRight /> <span className="sr-only">Chuyển sang</span> {leadStage[next].vi}
                            </InlineAction>
                          )}
                          {ctx.canGovern && <ConvertLeadDialog orgId={ctx.org.id} lead={l} />}
                          <LeadDialog orgId={ctx.org.id} row={l} packages={packages} />
                        </span>
                      ) : ctx.canWrite && !l.client ? (
                        <LeadDialog orgId={ctx.org.id} row={l} packages={packages} />
                      ) : null}
                    </TD>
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
