import Link from "next/link";
import { Activity, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InlineAction } from "@/components/forms";
import { BasisBadge, Money } from "@/components/economic";
import { principles, signalRule } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { createFindingFromSignal } from "./actions";

/**
 * Rule-based signals computed from stored data. A signal is not a finding:
 * the user decides whether to record it, and it then enters the evidence
 * chain as a hypothesis with the underlying numbers attached as evidence.
 */
export async function SignalList({
  slug,
  orgId,
  canWrite,
  principles: only,
  title = "Tín hiệu từ dữ liệu",
  limit,
}: {
  slug: string;
  orgId: string;
  canWrite: boolean;
  principles?: number[];
  title?: string;
  limit?: number;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("economic_signals", { p_org: orgId });
  if (error) throw error;
  const rows = (data ?? []).filter((s) => !only || only.includes(s.principle)).slice(0, limit);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Activity className="size-4" /> {title}</CardTitle>
        <CardDescription>
          Hệ thống tự phát hiện theo quy tắc cố định trên dữ liệu đã lưu. Mỗi tín hiệu có thể ghi nhận thành phát hiện dạng <b>giả thuyết</b>, kèm số liệu làm bằng chứng để kiểm chứng.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        {!rows.length && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-good" /> Không có tín hiệu nào từ dữ liệu hiện tại.</p>
        )}
        {rows.map((s) => {
          const rule = s.signal_key.split(":")[0];
          return (
            <div
              key={s.signal_key}
              id={s.signal_key}
              className={cn(
                "flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-start sm:justify-between",
                s.severity >= 4 ? "border-amber-200 bg-amber-50/40" : "",
              )}
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge tone="neutral">{signalRule[rule]?.vi ?? rule}</Badge>
                  <span>Nguyên lý {s.principle} · {principles[s.principle]?.vi}</span>
                  <span>· Mức {s.severity}/5</span>
                </p>
                <p className="mt-1 text-sm font-medium">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.detail}</p>
                {s.amount !== null && (
                  <p className="mt-1 text-xs">Giá trị liên quan: <Money value={s.amount} basis={s.basis} /> <BasisBadge basis={s.basis} /></p>
                )}
              </div>
              <div className="shrink-0">
                {s.finding_id ? (
                  <Button asChild size="sm" variant="outline"><Link href={`/${slug}/findings/${s.finding_id}`}>Xem phát hiện</Link></Button>
                ) : canWrite ? (
                  <InlineAction action={createFindingFromSignal} fields={{ organization_id: orgId, signal_key: s.signal_key }}>
                    Ghi nhận thành phát hiện
                  </InlineAction>
                ) : null}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
