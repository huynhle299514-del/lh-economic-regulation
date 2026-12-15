import { StatusBadge } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  assertion,
  docTypes,
  effort,
  evidenceSource,
  findingKind,
  findingStatus,
  levels,
  projectStage,
  recommendationStatus,
  reportStatus,
  verification,
  basis as basisLabels,
} from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/format";

type F = { id: string; code: string; title: string; kind: string; severity: number; assertion_type: string; status: string; description?: string | null; evidence: string[] };
type E = { id: string; code: string; title: string; source_type: string; source_description: string; verification_status: string; collected_at: string; basis: string };
type R = { id: string; code: string; title: string; description?: string | null; priority: number; effort: string | null; status: string; due_date: string | null; expected_benefit?: string | null; findings: string[] };
type Ch = {
  no: number;
  title: string;
  title_en: string;
  summary?: string | null;
  stats?: Record<string, number>;
  resources?: { category: string; label: string; count: number; critical: number }[];
  documents?: { total: number; by_type: Record<string, number>; outdated: number; never_reviewed: number; systems: string[] };
  project_documents?: { code: string; title: string; doc_type: string; source_system: string | null; valid_until: string | null }[];
  findings?: F[];
  evidence?: E[];
  recommendations?: R[];
};
export type ReportContent = {
  project: { code: string; name: string; package: string; client: string; stage: string; start_date: string; end_date: string | null };
  chapters: Ch[];
  /** AI-assisted summary, added only after a consultant approved it */
  ai_summary?: {
    code: string;
    claims: { text: string; sources: { type: string; id: string }[] }[];
    provider: string;
    model: string | null;
    approved_by: string;
    approved_at: string;
  };
};

/**
 * Renders a frozen Diagnostic Report snapshot (5 chapters). Every number and
 * row comes from the stored snapshot, never recomputed, so what the client
 * accepted is what they keep seeing.
 */
export function ReportView({
  report,
}: {
  report: { code: string; title: string; version: number; status: string; generated_at: string; published_at: string | null; content: unknown };
}) {
  const c = report.content as ReportContent;
  const [ch1, ch2, ch3, ch4, ch5] = c.chapters;
  return (
    <article className="report grid gap-8 rounded-lg border bg-card p-6 print:border-0 print:p-0">
      <header className="border-b pb-4">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">LH Services · Báo cáo chẩn đoán · Diagnostic Report</p>
        <h2 className="mt-1 text-2xl font-semibold">{c.project.client}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {c.project.code} · {c.project.name} · Gói {c.project.package} · Giai đoạn {projectStage[c.project.stage]?.vi}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">{report.code}</span> · Phiên bản {report.version} · <StatusBadge map={reportStatus} value={report.status} /> · Lập lúc{" "}
          {fmtDateTime(report.generated_at)}
          {report.published_at && <> · Phát hành {fmtDateTime(report.published_at)}</>}
        </p>
      </header>

      <Chapter ch={ch1}>
        {ch1.summary ? <p className="whitespace-pre-line text-sm leading-relaxed">{ch1.summary}</p> : <p className="text-sm text-muted-foreground">Chưa có tóm tắt.</p>}
        {c.ai_summary && (
          <section aria-label="Tóm tắt do AI hỗ trợ" className="mt-4 rounded-md border border-violet-200 bg-violet-50/50 p-3">
            <p className="text-xs font-medium text-violet-900">
              Tóm tắt do AI hỗ trợ ({c.ai_summary.code}, {c.ai_summary.provider === "anthropic" ? `Claude · ${c.ai_summary.model}` : "bộ phân tích nội bộ"}) · đã được{" "}
              {c.ai_summary.approved_by} duyệt lúc {fmtDateTime(c.ai_summary.approved_at)}
            </p>
            <ul className="mt-2 grid list-disc gap-1 pl-5 text-sm">
              {c.ai_summary.claims.map((cl, i) => (
                <li key={i}>
                  {cl.text} <span className="text-xs text-muted-foreground">({cl.sources.length} nguồn)</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Phát hiện" value={ch1.stats?.findings} />
          <Stat label="Mức nghiêm trọng cao (4–5)" value={ch1.stats?.high_severity} />
          <Stat label="Còn là giả thuyết" value={ch1.stats?.hypotheses} />
          <Stat label="Bằng chứng" value={ch1.stats?.evidence} />
          <Stat label="Bằng chứng đã kiểm chứng" value={ch1.stats?.evidence_verified} />
          <Stat label="Khuyến nghị" value={ch1.stats?.recommendations} />
        </dl>
      </Chapter>

      <Chapter ch={ch2}>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h4 className="mb-2 text-sm font-medium">Nguồn lực đã đăng ký</h4>
            {ch2.resources?.length ? (
              <Table>
                <THead><TR><TH>Nhóm</TH><TH className="text-right">Số lượng</TH><TH className="text-right">Phụ thuộc trọng yếu</TH></TR></THead>
                <TBody>
                  {ch2.resources.map((r) => (
                    <TR key={r.category}><TD>{r.label}</TD><TD className="text-right tabular-nums">{r.count}</TD><TD className="text-right tabular-nums">{r.critical}</TD></TR>
                  ))}
                </TBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground">Chưa đăng ký nguồn lực nào.</p>}
          </div>
          <div>
            <h4 className="mb-2 text-sm font-medium">Tài liệu và hệ thống thông tin</h4>
            <dl className="grid grid-cols-2 gap-3">
              <Stat label="Tài liệu" value={ch2.documents?.total} />
              <Stat label="Quá hạn hiệu lực" value={ch2.documents?.outdated} />
              <Stat label="Chưa từng rà soát" value={ch2.documents?.never_reviewed} />
            </dl>
            {ch2.documents && Object.keys(ch2.documents.by_type).length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                {Object.entries(ch2.documents.by_type).map(([k, n]) => `${docTypes[k]?.vi ?? k}: ${n}`).join(" · ")}
              </p>
            )}
            {!!ch2.documents?.systems.length && <p className="mt-1 text-xs text-muted-foreground">Nơi lưu trữ đang dùng: {ch2.documents.systems.join(", ")}</p>}
          </div>
        </div>
        {!!ch2.project_documents?.length && (
          <div className="mt-4">
            <h4 className="mb-2 text-sm font-medium">Tài sản số được kiểm kê trong dự án</h4>
            <ul className="grid gap-1 text-sm">
              {ch2.project_documents.map((d) => (
                <li key={d.code}><span className="font-mono text-xs">{d.code}</span> {d.title} <span className="text-xs text-muted-foreground">· {docTypes[d.doc_type]?.vi}{d.source_system ? ` · ${d.source_system}` : ""}{d.valid_until ? ` · hiệu lực đến ${fmtDate(d.valid_until)}` : ""}</span></li>
              ))}
            </ul>
          </div>
        )}
      </Chapter>

      <Chapter ch={ch3}>
        {ch3.findings?.length ? (
          <ol className="grid gap-3">
            {ch3.findings.map((f) => (
              <li key={f.code} className="rounded-md border p-3 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs">{f.code}</span>
                  <span className="font-medium">{f.title}</span>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {findingKind[f.kind]?.vi} · Mức {f.severity}/5 ({levels[f.severity]}) · <StatusBadge map={assertion} value={f.assertion_type} /> <StatusBadge map={findingStatus} value={f.status} />
                </p>
                {f.description && <p className="mt-1.5 text-sm">{f.description}</p>}
                <p className="mt-1.5 text-xs">
                  Bằng chứng:{" "}
                  {f.evidence.length ? f.evidence.map((code) => <Badge key={code} className="mr-1 font-mono">{code}</Badge>) : <span className="text-amber-700">chưa có bằng chứng — chỉ là quan sát ban đầu</span>}
                </p>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-muted-foreground">Chưa có phát hiện nào được gắn vào dự án.</p>}
      </Chapter>

      <Chapter ch={ch4}>
        {ch4.evidence?.length ? (
          <Table>
            <THead><TR><TH>Mã</TH><TH>Bằng chứng</TH><TH>Nguồn</TH><TH>Ngày thu thập</TH><TH>Kiểm chứng</TH></TR></THead>
            <TBody>
              {ch4.evidence.map((e) => (
                <TR key={e.code}>
                  <TD className="font-mono text-xs">{e.code}</TD>
                  <TD className="min-w-48">{e.title}<p className="text-xs text-muted-foreground">{e.source_description}</p></TD>
                  <TD className="text-xs">{evidenceSource[e.source_type]?.vi}{e.basis !== "actual" ? ` · ${basisLabels[e.basis]?.vi}` : ""}</TD>
                  <TD className="text-xs">{fmtDate(e.collected_at)}</TD>
                  <TD><StatusBadge map={verification} value={e.verification_status} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : <p className="text-sm text-muted-foreground">Chưa có bằng chứng.</p>}
      </Chapter>

      <Chapter ch={ch5}>
        {ch5.recommendations?.length ? (
          <ol className="grid gap-3">
            {ch5.recommendations.map((r, i) => (
              <li key={r.code} className="rounded-md border p-3 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums text-muted-foreground">{i + 1}.</span>
                  <span className="font-mono text-xs">{r.code}</span>
                  <span className="font-medium">{r.title}</span>
                  <StatusBadge map={recommendationStatus} value={r.status} />
                </p>
                {r.description && <p className="mt-1 text-sm">{r.description}</p>}
                <p className="mt-1 text-xs text-muted-foreground">
                  Ưu tiên {r.priority}/5{r.effort ? ` · Công sức: ${effort[r.effort]?.vi}` : ""}{r.due_date ? ` · Hạn ${fmtDate(r.due_date)}` : ""}
                  {r.expected_benefit ? ` · Lợi ích kỳ vọng: ${r.expected_benefit}` : ""}
                </p>
                <p className="mt-1.5 text-xs">Dựa trên phát hiện: {r.findings.map((code) => <Badge key={code} className="mr-1 font-mono">{code}</Badge>)}</p>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-muted-foreground">Chưa có khuyến nghị.</p>}
      </Chapter>

      <footer className="border-t pt-3 text-xs text-muted-foreground">
        Mọi khuyến nghị đều dựa trên phát hiện đã ghi nhận; mọi phát hiện ghi rõ là sự thật, giả thuyết hay nhận định và bằng chứng đi kèm.
        Báo cáo là ảnh chụp tại thời điểm lập và không thay đổi sau khi phát hành.
      </footer>
    </article>
  );
}

function Chapter({ ch, children }: { ch: Ch; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`ch-${ch.no}`} className="break-inside-avoid-page">
      <h3 id={`ch-${ch.no}`} className="mb-3 text-lg font-semibold">
        {ch.no}. {ch.title} <span className="text-sm font-normal text-muted-foreground">{ch.title_en}</span>
      </h3>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-md border p-2" role="group" aria-label={label}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value ?? 0}</dd>
    </div>
  );
}
