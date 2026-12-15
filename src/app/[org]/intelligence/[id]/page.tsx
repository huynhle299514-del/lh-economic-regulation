import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrgContext } from "@/lib/org";
import { createClient } from "@/lib/supabase/server";
import { DetailRow } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { SuggestionCard, type SuggestionRow } from "@/features/intelligence/cards";
import { PROVIDER_LABEL, resolveSources, SOURCE_TYPE_LABEL } from "@/features/intelligence/data";
import { DOC_CATEGORY_LABEL, type Claim, type DocCategory, type Proposal, type SourceType } from "@/features/intelligence/types";

export const metadata: Metadata = { title: "Gợi ý AI" };

function proposalText(p: Proposal): string {
  switch (p.action) {
    case "finding":
      return "Tạo một phát hiện dạng giả thuyết, kèm bằng chứng “Phân tích AI” ở trạng thái chưa xác minh. Phát hiện sau đó đi theo chuỗi bằng chứng bình thường (xác minh → khuyến nghị → quyết định).";
    case "recommendation":
      return `Tạo khuyến nghị ở trạng thái “Đề xuất”, liên kết với phát hiện đã trích dẫn: “${p.title}”. Khuyến nghị vẫn cần được chấp nhận và quyết định như mọi khuyến nghị khác.`;
    case "classify":
      return `Đặt loại nghiệp vụ của tài liệu là “${DOC_CATEGORY_LABEL[p.category as DocCategory] ?? p.category}” (đánh dấu là AI gợi ý, người duyệt).`;
    case "extract":
      return `Điền ${[p.document_date && `ngày lập ${fmtDate(p.document_date)}`, p.valid_until && `ngày hết hiệu lực ${fmtDate(p.valid_until)}`].filter(Boolean).join(" và ")} vào tài liệu (chỉ khi các trường này đang trống).`;
    case "report_summary":
      return "Đưa phần tóm tắt có trích dẫn vào bản nháp báo cáo chẩn đoán, ghi rõ do AI hỗ trợ và tên người duyệt. Báo cáo vẫn cần được phát hành riêng.";
  }
}

export default async function SuggestionPage({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: s } = await supabase
    .from("ai_suggestions")
    .select("*, run:ai_runs(id, provider, model, external, prompt_version, started_at)")
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!s) notFound();
  const { data: srcRows } = await supabase.from("ai_suggestion_sources").select("source_type, source_id").eq("suggestion_id", id);
  const all = (srcRows ?? []).map((r) => ({ type: r.source_type as SourceType, id: r.source_id }));
  const sources = await resolveSources(supabase, slug, [...all, ...((s.claims as Claim[]) ?? []).flatMap((c) => c.sources)]);
  const { data: reviewer } = s.reviewed_by
    ? await supabase.from("profiles").select("full_name").eq("id", s.reviewed_by).maybeSingle()
    : { data: null };
  const canReview = ctx.canGovern && ((!s.project_id && s.analysis !== "report_summary") || ctx.isConsultant);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <SuggestionCard slug={slug} orgId={ctx.org.id} s={s as SuggestionRow} sources={sources} canReview={canReview} />
      </div>
      <div className="grid content-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Khi được duyệt</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{proposalText(s.proposal as Proposal)}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Nguồn gốc</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <DetailRow label="Phương pháp">{PROVIDER_LABEL(s.provider, s.model)}</DetailRow>
            <DetailRow label="Dữ liệu gửi ra ngoài">{s.run?.external ? "Có, theo ủy quyền của chủ doanh nghiệp" : "Không"}</DetailRow>
            <DetailRow label="Phiên bản quy tắc">{s.run?.prompt_version ?? "—"}</DetailRow>
            <DetailRow label="Thời điểm">{fmtDateTime(s.created_at)}</DetailRow>
            {s.reviewed_at && (
              <DetailRow label="Người duyệt">
                {reviewer?.full_name ?? "—"} · {fmtDateTime(s.reviewed_at)}
              </DetailRow>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Bản ghi nguồn ({all.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-1 text-sm">
              {all.map((r) => {
                const v = sources.get(r.type + r.id);
                return (
                  <li key={r.type + r.id} className="flex justify-between gap-2">
                    <span className="text-muted-foreground">{SOURCE_TYPE_LABEL[r.type]}</span>
                    {v?.href ? (
                      <a href={v.href} className="text-primary hover:underline">
                        {v.label}
                      </a>
                    ) : (
                      <span>{v?.label ?? "không hiển thị"}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
