import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { label as lbl, levels, type LabelMap } from "@/lib/labels";

export function PageHeader({
  title,
  en,
  description,
  actions,
}: {
  title: string;
  en?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">
          {title}
          {en && <span className="ml-2 text-sm font-normal text-muted-foreground">{en}</span>}
        </h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ map, value, showEn = false }: { map: LabelMap; value: string | null | undefined; showEn?: boolean }) {
  const l = lbl(map, value);
  return (
    <Badge tone={l.tone ?? "neutral"} title={l.hint ?? l.en}>
      {l.vi}
      {showEn && l.en && <span className="opacity-60">· {l.en}</span>}
    </Badge>
  );
}

export function LevelDots({ value, max = 5, label }: { value: number; max?: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1" title={`${label ? label + ": " : ""}${value}/5 · ${levels[value] ?? ""}`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-1.5 rounded-full",
            i < value ? (value >= 4 ? "bg-amber-600" : "bg-slate-500") : "bg-slate-200",
          )}
        />
      ))}
      <span className="sr-only">{value}/5</span>
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-card px-6 py-10 text-center">
      {Icon && <Icon className="mb-3 size-8 text-muted-foreground/60" />}
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function NotAvailable({ reason }: { reason?: string }) {
  return (
    <span className="text-sm text-muted-foreground" title={reason}>
      Chưa có dữ liệu <span className="text-xs opacity-70">(Not available)</span>
    </span>
  );
}

export function CodeLink({ href, code }: { href: string; code: string }) {
  return (
    <Link href={href} className="font-mono text-xs text-primary hover:underline">
      {code}
    </Link>
  );
}

export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2 min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}
