import type { Metadata } from "next";
import { getOrgContext } from "@/lib/org";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { fmtDateTime, fmtNumber } from "@/lib/format";
import { PROVIDER_LABEL } from "@/features/intelligence/data";
import { ANALYSIS_LABEL, type Analysis } from "@/features/intelligence/types";

export const metadata: Metadata = { title: "Nhật ký phân tích AI" };

type Stat = { candidates: number; created: number; repeated: number; dropped_claims: number; dropped_candidates: number; error?: string; fallback?: string };

export default async function RunsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: runs } = await supabase
    .from("ai_runs")
    .select("id, analyses, provider, model, external, status, stats, sent_summary, error, started_at, finished_at, started_by, project:projects(code)")
    .eq("organization_id", ctx.org.id)
    .order("started_at", { ascending: false })
    .limit(50);
  const ids = [...new Set((runs ?? []).map((r) => r.started_by).filter((x): x is string => !!x))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name]));

  if (!runs?.length) return <EmptyState title="Chưa có lượt phân tích nào" />;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table>
        <THead>
          <TR>
            <TH>Thời điểm</TH>
            <TH>Người chạy</TH>
            <TH>Phương pháp</TH>
            <TH>Kết quả theo phân tích</TH>
            <TH>Dữ liệu gửi ra ngoài</TH>
          </TR>
        </THead>
        <TBody>
          {runs.map((r) => {
            const stats = ((r.stats as { analyses?: Record<string, Stat>; note?: string })?.analyses ?? {}) as Record<string, Stat>;
            const note = (r.stats as { note?: string })?.note;
            const sent = r.sent_summary as { calls: number; items: number; characters: number; redactions: number; fields: string[] } | null;
            return (
              <TR key={r.id}>
                <TD className="whitespace-nowrap">
                  {fmtDateTime(r.started_at)}
                  <div>
                    <Badge tone={r.status === "succeeded" ? "green" : r.status === "failed" ? "red" : "amber"}>
                      {r.status === "succeeded" ? "Hoàn tất" : r.status === "failed" ? "Lỗi" : "Đang chạy"}
                    </Badge>
                  </div>
                  {r.project && <div className="text-xs text-muted-foreground">Dự án {r.project.code}</div>}
                </TD>
                <TD>{(r.started_by && name.get(r.started_by)) || "—"}</TD>
                <TD className="text-xs">
                  {PROVIDER_LABEL(r.provider, r.model)}
                  {note === "external_key_missing" && <div className="text-amber-700">Thiếu khóa máy chủ, đã dùng bộ nội bộ</div>}
                  {note === "external_not_authorized" && <div className="text-amber-700">Chưa được ủy quyền, đã dùng bộ nội bộ</div>}
                </TD>
                <TD className="text-xs">
                  <ul className="grid gap-0.5">
                    {Object.entries(stats).map(([a, s]) => (
                      <li key={a}>
                        <span className="font-medium">{ANALYSIS_LABEL[a as Analysis]?.vi ?? a}</span>: {s.created} mới
                        {s.repeated ? `, ${s.repeated} đã có` : ""}
                        {s.dropped_candidates || s.dropped_claims
                          ? `, loại bỏ ${s.dropped_candidates} gợi ý / ${s.dropped_claims} nhận định không khớp dữ liệu`
                          : ""}
                        {s.error && <span className="text-red-700"> · lỗi: {s.error}</span>}
                        {s.fallback && <span className="text-amber-700"> · dùng bộ nội bộ thay thế</span>}
                      </li>
                    ))}
                  </ul>
                  {r.error && <p className="text-red-700">{r.error}</p>}
                </TD>
                <TD className="text-xs">
                  {r.external && sent ? (
                    <>
                      {fmtNumber(sent.calls)} lượt gọi, {fmtNumber(sent.items)} mục, {fmtNumber(sent.characters)} ký tự; đã che{" "}
                      {fmtNumber(sent.redactions)} thông tin liên hệ/mã số.
                      <div className="text-muted-foreground">Trường: {sent.fields.join(", ")}</div>
                    </>
                  ) : (
                    "Không"
                  )}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </div>
  );
}
