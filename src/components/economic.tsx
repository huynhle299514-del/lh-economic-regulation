import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { fmtNumber } from "@/lib/format";

/**
 * Shows where a number comes from. Actual figures, estimates/forecasts and
 * illustrative demo data must never look alike (Phase 2 requirement).
 */
export function BasisBadge({ basis, demo, className }: { basis: string | null | undefined; demo?: boolean; className?: string }) {
  if (demo) {
    return (
      <Badge tone="violet" className={className} title="Dữ liệu minh họa trong tổ chức mẫu, không phải số liệu thật">
        Minh họa
      </Badge>
    );
  }
  if (!basis) return null;
  if (basis === "actual")
    return <Badge tone="green" className={className} title="Tính từ chứng từ đã ghi nhận">Thực tế</Badge>;
  if (basis === "forecast")
    return <Badge tone="violet" className={cn("border-dashed", className)} title="Dự báo, chưa xảy ra">Dự báo</Badge>;
  return <Badge tone="amber" className={cn("border-dashed", className)} title="Ước tính, chưa đối chiếu chứng từ">Ước tính</Badge>;
}

/** Money cell: estimates are shown in italics with a "~" so they cannot pass as actuals. */
export function Money({ value, basis, className }: { value: number | string | null | undefined; basis?: string | null; className?: string }) {
  if (value === null || value === undefined || value === "") return <span className="text-muted-foreground">—</span>;
  const est = basis && basis !== "actual";
  return (
    <span className={cn("tabular-nums", est && "italic text-amber-800", className)} title={est ? "Ước tính / dự báo" : undefined}>
      {est && "~"}
      {fmtNumber(Math.round(Number(value)))} ₫
    </span>
  );
}

export function fmtMillions(v: number | string | null | undefined) {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Math.abs(n) >= 1e9) return (n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + " tỷ";
  if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tr";
  return fmtNumber(Math.round(n));
}

export function Pct({ value }: { value: number | string | null | undefined }) {
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>;
  const n = Number(value);
  return <span className={cn("tabular-nums", n < 0 && "text-destructive")}>{n.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%</span>;
}

/** Metric tile; a null value shows "not available" with the reason, never zero. */
export function MetricTile({
  label,
  en,
  value,
  basis,
  demo,
  hint,
  missing,
  tone,
}: {
  label: string;
  en?: string;
  value: React.ReactNode;
  basis?: string | null;
  demo?: boolean;
  hint?: string;
  missing?: string;
  tone?: "warn" | "good";
}) {
  return (
    <div role="group" aria-label={label} className="rounded-lg border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          {en && <p className="text-[10px] text-muted-foreground/70">{en}</p>}
        </div>
        {value !== null && value !== undefined && <BasisBadge basis={basis} demo={demo} />}
      </div>
      <div className="mt-2 min-h-8">
        {value === null || value === undefined ? (
          <span className="text-sm text-muted-foreground" title={missing}>Chưa có dữ liệu <span className="text-xs opacity-70">(Not available)</span></span>
        ) : (
          <p className={cn("metric-value text-2xl font-semibold tabular-nums", tone === "warn" && "text-warn", tone === "good" && "text-good")}>{value}</p>
        )}
      </div>
      {(hint || (value == null && missing)) && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{value == null ? missing : hint}</p>}
    </div>
  );
}
