import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, Boxes, MapPin, OctagonAlert, ShieldAlert, Signpost } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { InlineAction } from "@/components/forms";
import { fmtMillions } from "@/components/economic";
import { accessAction, deliverableStatus } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { workingCapital } from "@/features/economic/data";
import { PROJECT_SELECT, profileNames } from "@/features/consulting/data";
import { acceptDeliverable } from "@/features/consulting/actions";
import { Progress, StageStepper } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Dự án cùng LH" };

function Question({ icon: Icon, q, children, href }: { icon: typeof Boxes; q: string; children: React.ReactNode; href?: string }) {
  return (
    <Card role="group" aria-label={q} className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium"><Icon className="size-4 text-muted-foreground" /> {q}</p>
      <div className="mt-2 text-sm">{children}</div>
      {href && <Link href={href} className="mt-2 inline-block text-xs text-primary hover:underline">Xem chi tiết</Link>}
    </Card>
  );
}

/**
 * Business Owner Mode (spec §5 B): plain Vietnamese, the five owner questions,
 * the engagement with LH (progress, deliverables to accept, published reports)
 * and the consultants' access trail.
 */
export default async function PortalPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  if (ctx.isConsultancy) notFound();
  const supabase = await createClient();
  const org = ctx.org.id;
  const [
    wc,
    { count: resources },
    { data: warehouses },
    { data: docs },
    { data: blocked },
    { data: risks },
    { data: recs },
    { data: projects },
    { data: events },
  ] = await Promise.all([
    workingCapital(supabase, org, 90),
    supabase.from("resources").select("id", { count: "exact", head: true }).eq("organization_id", org).is("archived_at", null),
    supabase.from("warehouses").select("name").eq("organization_id", org).is("archived_at", null),
    supabase.from("documents").select("source_system").eq("organization_id", org).is("archived_at", null),
    supabase.from("bottlenecks").select("title").eq("organization_id", org).is("archived_at", null).in("status", ["open", "monitoring"]).order("severity", { ascending: false }).limit(3),
    supabase.from("findings").select("id, title, severity").eq("organization_id", org).is("archived_at", null).gte("severity", 4).not("status", "in", "(verified,closed)").order("severity", { ascending: false }).limit(3),
    supabase.from("recommendations").select("id, code, title, priority, status, expected_benefit").eq("organization_id", org).is("archived_at", null).in("status", ["proposed", "approved", "in_progress"]).order("priority", { ascending: false }).limit(3),
    supabase.from("projects").select(PROJECT_SELECT).eq("organization_id", org).order("start_date", { ascending: false }),
    ctx.isManager
      ? Promise.all([
          supabase.from("access_events").select("user_id, action, path, detail, at").eq("organization_id", org).neq("action", "view").order("at", { ascending: false }).limit(50),
          supabase.from("access_events").select("user_id, action, path, detail, at").eq("organization_id", org).eq("action", "view").order("at", { ascending: false }).limit(15),
        ]).then(([a, b]) => ({ data: [...(a.data ?? []), ...(b.data ?? [])] }))
      : Promise.resolve({ data: [] as { user_id: string | null; action: string; path: string | null; detail: string | null; at: string }[] }),
  ]);
  const ids = (projects ?? []).map((p) => p.id);
  const [{ data: dels }, { data: reports }, { data: team }, { data: tasks }] = await Promise.all([
    ids.length ? supabase.from("project_deliverables").select("id, project_id, title, status, report_id, accepted_at").in("project_id", ids).order("sort") : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("reports").select("id, project_id, code, version, status, published_at").in("project_id", ids).neq("status", "draft").order("version", { ascending: false }) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("project_members").select("project_id, user_id, project_role").in("project_id", ids) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("tasks").select("project_id, status").in("project_id", ids) : Promise.resolve({ data: [] }),
  ]);
  const names = await profileNames(supabase, [...(team ?? []).map((t) => t.user_id), ...(events ?? []).map((e) => e.user_id)]);
  const systems = [...new Set((docs ?? []).map((d) => d.source_system).filter(Boolean))];

  return (
    <>
      <PageHeader
        title="Dự án cùng LH Services"
        en="Client Portal"
        description="Bức tranh doanh nghiệp bằng lời đơn giản, tiến độ dự án tư vấn, sản phẩm cần bạn nghiệm thu và báo cáo đã phát hành."
      />

      <section aria-label="Năm câu hỏi của chủ doanh nghiệp" className="mb-6 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <Question icon={Boxes} q="Tôi đang có gì?" href={`/${slug}/resources`}>
          <p>{resources ?? 0} nguồn lực quan trọng đã đăng ký.</p>
          <p className="text-muted-foreground">{wc.inventory_value != null ? `Hàng tồn kho ${fmtMillions(wc.inventory_value)} (theo sổ kho).` : "Chưa có số liệu tồn kho."}</p>
        </Question>
        <Question icon={MapPin} q="Nó nằm ở đâu?" href={`/${slug}/evidence`}>
          <p>{warehouses?.length ? `Kho: ${warehouses.map((w) => w.name).join(", ")}.` : "Chưa khai báo kho."}</p>
          <p className="text-muted-foreground">{docs?.length ?? 0} tài liệu{systems.length ? `, lưu ở ${systems.join(", ")}` : ""}.</p>
        </Question>
        <Question icon={OctagonAlert} q="Cái gì đang bị tắc?" href={`/${slug}/decongestion/bottlenecks`}>
          {blocked?.length ? <ul className="list-disc pl-4">{blocked.map((b) => <li key={b.title}>{b.title}</li>)}</ul> : <p className="text-muted-foreground">Chưa ghi nhận điểm nghẽn.</p>}
          {wc.receivables_overdue ? <p className="mt-1 text-warn">Công nợ quá hạn {fmtMillions(wc.receivables_overdue)}.</p> : null}
        </Question>
        <Question icon={ShieldAlert} q="Cái gì đang có rủi ro?" href={`/${slug}/findings`}>
          {risks?.length ? <ul className="list-disc pl-4">{risks.map((r) => <li key={r.id}><Link className="hover:underline" href={`/${slug}/findings/${r.id}`}>{r.title}</Link></li>)}</ul> : <p className="text-muted-foreground">Không có vấn đề nghiêm trọng đang mở.</p>}
        </Question>
        <Question icon={Signpost} q="Tôi nên làm gì tiếp theo?" href={`/${slug}/recommendations`}>
          {recs?.length ? (
            <ol className="list-decimal pl-4">{recs.map((r) => <li key={r.id}><Link className="hover:underline" href={`/${slug}/recommendations/${r.id}`}>{r.title}</Link></li>)}</ol>
          ) : <p className="text-muted-foreground">Chưa có khuyến nghị đang chờ.</p>}
        </Question>
      </section>

      {!projects?.length ? (
        <EmptyState icon={Briefcase} title="Chưa có dự án với LH Services" />
      ) : (
        <div className="grid gap-4">
          {projects.map((p) => {
            const ds = (dels ?? []).filter((d) => d.project_id === p.id);
            const rs = (reports ?? []).filter((r) => r.project_id === p.id);
            const ts = (tasks ?? []).filter((t) => t.project_id === p.id);
            const tm = (team ?? []).filter((t) => t.project_id === p.id);
            const accepted = ds.filter((d) => d.status === "accepted" || d.status === "waived").length;
            return (
              <Card key={p.id} role="region" aria-label={`Dự án ${p.name}`}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">{p.name} <Badge>{p.package?.name}</Badge>{p.status === "closed" && <Badge tone="green">Đã bàn giao {fmtDate(p.closed_at)}</Badge>}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {p.code} · {fmtDate(p.start_date)} – {fmtDate(p.end_date)} · Tư vấn viên: {tm.map((t) => names.get(t.user_id) + (t.project_role === "lead" ? " (trưởng dự án)" : "")).join(", ") || "—"}
                  </p>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <StageStepper stage={p.stage} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Progress value={accepted} total={ds.length} label="Sản phẩm đã nghiệm thu" />
                    <Progress value={ts.filter((t) => t.status === "done").length} total={ts.length} label="Công việc đã xong" />
                  </div>
                  {p.handover_note && <p className="rounded-md bg-muted p-2 text-sm">Nội dung bàn giao: {p.handover_note}</p>}
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Sản phẩm bàn giao</h3>
                      <ul className="grid gap-1.5 text-sm">
                        {ds.map((d) => (
                          <li key={d.id} className="flex items-center justify-between gap-2">
                            <span className="min-w-0">{d.title}</span>
                            <span className="flex shrink-0 items-center gap-1">
                              <StatusBadge map={deliverableStatus} value={d.status} />
                              {d.status === "submitted" && ctx.isManager && (
                                <InlineAction action={acceptDeliverable} fields={{ id: d.id }} variant="default">Nghiệm thu</InlineAction>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {ds.some((d) => d.status === "submitted") && !ctx.isManager && <p className="mt-2 text-xs text-muted-foreground">Chủ sở hữu hoặc Quản trị nghiệm thu sản phẩm.</p>}
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Báo cáo chẩn đoán</h3>
                      {rs.length ? (
                        <ul className="grid gap-1.5 text-sm">
                          {rs.map((r) => (
                            <li key={r.id}>
                              <Link className="text-primary hover:underline" href={`/${slug}/portal/reports/${r.id}`}>{r.code} · phiên bản {r.version}</Link>{" "}
                              <span className="text-xs text-muted-foreground">phát hành {fmtDate(r.published_at)}{r.status === "superseded" ? " · đã có bản mới hơn" : ""}</span>
                            </li>
                          ))}
                        </ul>
                      ) : <p className="text-sm text-muted-foreground">Chưa có báo cáo phát hành.</p>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {ctx.isManager && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Nhật ký truy cập của tư vấn viên</CardTitle>
            <p className="text-xs text-muted-foreground">Mọi lần cấp quyền, thu hồi quyền, bàn giao, và 15 trang tư vấn viên mở gần nhất trong không gian của bạn. LH không bao giờ hỏi mật khẩu hay mã OTP của bạn.</p>
          </CardHeader>
          <CardContent className="px-0">
            {!events?.length ? (
              <p className="px-4 pb-4 text-sm text-muted-foreground">Chưa có truy cập.</p>
            ) : (
              <Table>
                <THead><TR><TH>Thời điểm</TH><TH>Người</TH><TH>Hoạt động</TH><TH>Chi tiết</TH></TR></THead>
                <TBody>
                  {events.map((e, i) => (
                    <TR key={i}>
                      <TD className="whitespace-nowrap text-xs">{fmtDateTime(e.at)}</TD>
                      <TD className="text-xs">{e.user_id ? names.get(e.user_id) ?? "—" : "—"}</TD>
                      <TD><StatusBadge map={accessAction} value={e.action} /></TD>
                      <TD className="max-w-80 truncate text-xs text-muted-foreground">{e.detail ?? e.path?.replace(`/${slug}`, "") ?? ""}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
