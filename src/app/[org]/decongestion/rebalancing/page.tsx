import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus, Shuffle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { BasisBadge, Money } from "@/components/economic";
import { bottleneckStatus, findingStatus, recommendationStatus } from "@/lib/labels";
import { DecongestionTabs } from "@/features/findings/tabs";

export const metadata: Metadata = { title: "Tái cân bằng nguồn lực" };

export default async function RebalancingPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: recs }, { data: signals }, { data: idle }, { data: blocks }] = await Promise.all([
    supabase
      .from("recommendations")
      .select(
        "id, code, title, status, expected_amount, expected_amount_basis, from_res:resources!recommendations_from_res_fk(id, name), to_res:resources!recommendations_to_res_fk(id, name), recommendation_findings(finding_id)",
      )
      .eq("organization_id", ctx.org.id)
      .eq("kind", "rebalancing")
      .is("archived_at", null)
      .order("priority", { ascending: false }),
    supabase.rpc("economic_signals", { p_org: ctx.org.id }),
    supabase
      .from("findings")
      .select("id, code, title, status, impact_amount, impact_basis")
      .eq("organization_id", ctx.org.id)
      .eq("kind", "unused_resource")
      .is("archived_at", null)
      .not("status", "in", "(verified,closed)"),
    supabase
      .from("bottlenecks")
      .select("id, code, title, status, severity")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .neq("status", "resolved")
      .order("severity", { ascending: false }),
  ]);
  const surplus = (signals ?? []).filter((s) => s.signal_key.startsWith("slow_stock:"));
  const deficit = (signals ?? []).filter((s) => s.signal_key.startsWith("shortage:"));
  const newHref = `/${slug}/recommendations/new?kind=rebalancing`;

  return (
    <>
      <PageHeader
        title="Khơi thông & Tối ưu"
        en="Decongestion & Optimization"
        description="Tái cân bằng: chuyển nguồn lực từ nơi đang ứ đọng sang nơi đang thiếu. Mỗi đề xuất phải dựa trên phát hiện có bằng chứng; giá trị dự kiến được ghi rõ là ước tính."
        actions={ctx.canWrite ? <Button asChild size="sm"><Link href={newHref}><Plus /> Đề xuất tái cân bằng</Link></Button> : undefined}
      />
      <DecongestionTabs slug={slug} active="decongestion/rebalancing" />

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Đang ứ đọng</CardTitle><CardDescription>Hàng tồn lâu và nguồn lực không được dùng hết.</CardDescription></CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {!surplus.length && !idle?.length && <p className="text-muted-foreground">Không thấy nguồn lực ứ đọng trong dữ liệu hiện tại.</p>}
            {surplus.map((s) => (
              <div key={s.signal_key} className="flex items-start justify-between gap-2 rounded-md border p-2">
                <span>{s.title}<span className="block text-xs text-muted-foreground">{s.detail}</span></span>
                {s.finding_id ? <CodeLink href={`/${slug}/findings/${s.finding_id}`} code="Phát hiện" /> : <Link className="shrink-0 text-xs underline" href={`/${slug}/decongestion/signals#${s.signal_key}`}>Ghi nhận</Link>}
              </div>
            ))}
            {(idle ?? []).map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-2 rounded-md border p-2">
                <span><CodeLink href={`/${slug}/findings/${f.id}`} code={f.code} /> {f.title}</span>
                <span className="flex shrink-0 items-center gap-1"><Money value={f.impact_amount} basis={f.impact_basis} /> <StatusBadge map={findingStatus} value={f.status} /></span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Đang thiếu hoặc nghẽn</CardTitle><CardDescription>Mặt hàng dưới điểm đặt lại và điểm nghẽn chưa khơi thông.</CardDescription></CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {!deficit.length && !blocks?.length && <p className="text-muted-foreground">Không thấy thiếu hụt trong dữ liệu hiện tại.</p>}
            {deficit.map((s) => (
              <div key={s.signal_key} className="rounded-md border p-2">{s.title}<span className="block text-xs text-muted-foreground">{s.detail}</span></div>
            ))}
            {(blocks ?? []).map((b) => (
              <div key={b.id} className="flex items-start justify-between gap-2 rounded-md border p-2">
                <span><span className="font-mono text-xs text-muted-foreground">{b.code}</span> {b.title}</span>
                <StatusBadge map={bottleneckStatus} value={b.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Đề xuất tái cân bằng</CardTitle></CardHeader>
        <CardContent className="px-0">
          {!recs?.length ? (
            <div className="px-4">
              <EmptyState
                icon={Shuffle}
                title="Chưa có đề xuất tái cân bằng"
                description="Từ một phát hiện về nguồn lực ứ đọng, đề xuất chuyển vốn hoặc năng lực sang nơi đang thiếu."
                action={ctx.canWrite ? <Button asChild variant="outline"><Link href={newHref}>Đề xuất tái cân bằng</Link></Button> : undefined}
              />
            </div>
          ) : (
            <Table>
              <THead><TR><TH>Mã</TH><TH>Đề xuất</TH><TH>Chuyển từ → sang</TH><TH className="text-right">Giá trị dự kiến</TH><TH>Trạng thái</TH><TH className="text-right">Phát hiện</TH></TR></THead>
              <TBody>
                {recs.map((r) => (
                  <TR key={r.id}>
                    <TD><CodeLink href={`/${slug}/recommendations/${r.id}`} code={r.code} /></TD>
                    <TD className="min-w-56">{r.title}</TD>
                    <TD className="text-xs">
                      <span className="inline-flex items-center gap-1">{r.from_res?.name ?? "—"} <ArrowRight className="size-3" /> {r.to_res?.name ?? "—"}</span>
                    </TD>
                    <TD className="whitespace-nowrap text-right"><Money value={r.expected_amount} basis={r.expected_amount_basis} /> <BasisBadge basis={r.expected_amount != null ? r.expected_amount_basis : null} /></TD>
                    <TD><StatusBadge map={recommendationStatus} value={r.status} /></TD>
                    <TD className="text-right tabular-nums">{r.recommendation_findings.length}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
