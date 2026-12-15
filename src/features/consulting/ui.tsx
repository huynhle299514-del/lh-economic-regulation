import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PROJECT_STAGES, projectStage } from "@/lib/labels";

/** Discovery → Diagnosis → Architecture → Implementation → Verification → Handover */
export function StageStepper({ stage, compact }: { stage: string; compact?: boolean }) {
  const idx = PROJECT_STAGES.indexOf(stage as (typeof PROJECT_STAGES)[number]);
  return (
    <ol className={cn("flex items-center", compact ? "gap-0.5" : "flex-wrap gap-1")} aria-label="Giai đoạn dự án">
      {PROJECT_STAGES.map((s, i) => {
        const done = i < idx || (stage === "handover" && i === idx);
        const current = i === idx && stage !== "handover";
        return (
          <li
            key={s}
            aria-current={current ? "step" : undefined}
            title={`${projectStage[s].vi} · ${projectStage[s].en}`}
            className={cn(
              "flex items-center gap-1 rounded-md border text-xs",
              compact ? "size-5 justify-center p-0" : "px-2 py-1",
              done && "border-emerald-200 bg-emerald-50 text-emerald-800",
              current && "border-slate-800 bg-slate-800 text-white",
              !done && !current && "border-border bg-muted/50 text-muted-foreground",
            )}
          >
            {compact ? (
              done ? <Check className="size-3" /> : <span className="text-[10px]">{i + 1}</span>
            ) : (
              <>
                {done ? <Check className="size-3" /> : <span className="tabular-nums opacity-70">{i + 1}</span>}
                {projectStage[s].vi}
              </>
            )}
            {compact && <span className="sr-only">{projectStage[s].vi}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function Progress({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="grid gap-1" role="group" aria-label={label}>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums">
          {value}/{total}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function VisibilityBadge({ value }: { value: string | null | undefined }) {
  return value === "internal" ? <Badge tone="violet">Nội bộ tư vấn</Badge> : null;
}
