import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LevelDots } from "@/components/common";
import { fmtDateTime } from "@/lib/format";
import { PROVIDER_LABEL, SOURCE_TYPE_LABEL, type SourceView } from "./data";
import { ReviewActions } from "./forms";
import { ANALYSIS_LABEL, type Analysis, type Claim } from "./types";

export function AiLabel() {
  return (
    <Badge tone="violet" title="Do AI tạo ra; chưa phải kết luận chính thức cho đến khi người có thẩm quyền duyệt">
      <Sparkles className="size-3" /> Giả thuyết do AI tạo
    </Badge>
  );
}

const STATUS: Record<string, { vi: string; tone: "amber" | "green" | "neutral" }> = {
  pending: { vi: "Chờ duyệt", tone: "amber" },
  accepted: { vi: "Đã duyệt", tone: "green" },
  rejected: { vi: "Đã từ chối", tone: "neutral" },
};
export function SuggestionStatus({ value }: { value: string }) {
  const s = STATUS[value] ?? STATUS.pending;
  return <Badge tone={s.tone}>{s.vi}</Badge>;
}

export const RESULT_ROUTE: Record<string, (id: string) => string> = {
  finding: (id) => `findings/${id}`,
  recommendation: (id) => `recommendations/${id}`,
  document: () => "documents",
};

export function SourceChips({ claim, sources }: { claim: Claim; sources: Map<string, SourceView> }) {
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {claim.sources.map((s) => {
        const v = sources.get(s.type + s.id);
        const text = `${SOURCE_TYPE_LABEL[s.type] ?? s.type}${v?.label ? " " + v.label : " (không hiển thị)"}`;
        return v?.href ? (
          <Link
            key={s.type + s.id}
            href={v.href}
            className="rounded border bg-muted/50 px-1.5 py-0.5 text-[11px] text-primary hover:underline"
          >
            {text}
          </Link>
        ) : (
          <span key={s.type + s.id} className="rounded border bg-muted/50 px-1.5 py-0.5 text-[11px] text-muted-foreground">
            {text}
          </span>
        );
      })}
    </span>
  );
}

export type SuggestionRow = {
  id: string;
  code: string;
  analysis: string;
  title: string;
  body: string | null;
  claims: unknown;
  confidence: number | null;
  severity: number | null;
  status: string;
  provider: string;
  model: string | null;
  created_at: string;
  project_id: string | null;
  result_type: string | null;
  result_id: string | null;
  review_note: string | null;
};

export function SuggestionCard({
  slug,
  orgId,
  s,
  sources,
  canReview,
  projectLabel,
}: {
  slug: string;
  orgId: string;
  s: SuggestionRow;
  sources: Map<string, SourceView>;
  canReview: boolean;
  projectLabel?: string | null;
}) {
  const claims = (s.claims as Claim[]) ?? [];
  const analysis = ANALYSIS_LABEL[s.analysis as Analysis];
  const result = s.result_type && s.result_id ? RESULT_ROUTE[s.result_type] : null;
  return (
    <Card>
      <CardContent className="grid gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <AiLabel />
          <SuggestionStatus value={s.status} />
          <span>{analysis?.vi ?? s.analysis}</span>
          {s.severity && (
            <span className="inline-flex items-center gap-1">
              Mức <LevelDots value={s.severity} label="Mức nghiêm trọng" />
            </span>
          )}
          {s.confidence !== null && <span>Độ tin cậy {Math.round(Number(s.confidence) * 100)}%</span>}
          {projectLabel && <Badge tone="blue">{projectLabel}</Badge>}
        </div>
        <div>
          <h3 className="text-sm font-semibold">
            <Link href={`/${slug}/intelligence/${s.id}`} className="hover:underline">
              <span className="mr-1 font-mono text-xs text-muted-foreground">{s.code}</span>
              {s.title}
            </Link>
          </h3>
          {s.body && <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>}
        </div>
        <ul className="grid gap-2 text-sm" aria-label="Nhận định và nguồn trích dẫn">
          {claims.map((c, i) => (
            <li key={i} className="border-l-2 border-violet-200 pl-3">
              {c.text}
              <SourceChips claim={c} sources={sources} />
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {PROVIDER_LABEL(s.provider, s.model)} · {fmtDateTime(s.created_at)}
          </span>
          {s.status === "pending" ? (
            canReview ? (
              <ReviewActions orgId={orgId} id={s.id} code={s.code} />
            ) : (
              <span>{s.project_id ? "Chờ tư vấn viên LH duyệt" : "Chờ chủ sở hữu/quản trị viên duyệt"}</span>
            )
          ) : (
            <span>
              {s.review_note && <>Ghi chú: {s.review_note} · </>}
              {result && s.result_id && (
                <Link href={`/${slug}/${result(s.result_id)}`} className="text-primary hover:underline">
                  Xem bản ghi đã tạo
                </Link>
              )}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
