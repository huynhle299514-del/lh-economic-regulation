import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { getOrgContext } from "@/lib/org";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SuggestionCard, type SuggestionRow } from "@/features/intelligence/cards";
import { resolveSources } from "@/features/intelligence/data";
import { RunForm } from "@/features/intelligence/forms";
import { externalKeyConfigured } from "@/features/intelligence/providers";
import { ANALYSES, ANALYSIS_LABEL, type Analysis, type Claim } from "@/features/intelligence/types";

export const metadata: Metadata = { title: "Phân tích AI" };

const STATUSES = [
  { v: "pending", vi: "Chờ duyệt" },
  { v: "accepted", vi: "Đã duyệt" },
  { v: "rejected", vi: "Đã từ chối" },
  { v: "all", vi: "Tất cả" },
];

export default async function IntelligencePage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ status?: string; analysis?: string; project?: string }>;
}) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const status = STATUSES.some((s) => s.v === sp.status) ? sp.status! : "pending";
  const analysis = (ANALYSES as readonly string[]).includes(sp.analysis ?? "") ? (sp.analysis as Analysis) : null;

  const [{ data: settings }, { data: projects }, countsRes] = await Promise.all([
    supabase.from("ai_settings").select("provider, model, external_allowed").eq("organization_id", ctx.org.id).maybeSingle(),
    ctx.isConsultant || ctx.hasProjects
      ? supabase.from("projects").select("id, code, name, status").eq("organization_id", ctx.org.id).order("code")
      : Promise.resolve({ data: [] as { id: string; code: string; name: string; status: string }[] }),
    supabase.from("ai_suggestions").select("analysis, status").eq("organization_id", ctx.org.id),
  ]);

  let q = supabase
    .from("ai_suggestions")
    .select("id, code, analysis, title, body, claims, confidence, severity, status, provider, model, created_at, project_id, result_type, result_id, review_note")
    .eq("organization_id", ctx.org.id)
    .order("severity", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (status !== "all") q = q.eq("status", status);
  if (analysis) q = q.eq("analysis", analysis);
  if (sp.project) q = q.eq("project_id", sp.project);
  const { data: rows } = await q;
  const list = (rows ?? []) as SuggestionRow[];

  const refs = list.flatMap((s) => ((s.claims as Claim[]) ?? []).flatMap((c) => c.sources));
  const sources = await resolveSources(supabase, slug, refs);
  const projMap = new Map((projects ?? []).map((p) => [p.id, `${p.code} · ${p.name}`]));
  const counts = new Map<string, number>();
  for (const r of countsRes.data ?? []) {
    if (r.status === status || status === "all") counts.set(r.analysis, (counts.get(r.analysis) ?? 0) + 1);
  }
  const external = settings?.provider === "anthropic" && settings.external_allowed;
  const keyOk = externalKeyConfigured();
  const activeProjects = (projects ?? []).filter((p) => p.status === "active");
  const canReview = (s: SuggestionRow) => ctx.canGovern && ((!s.project_id && s.analysis !== "report_summary") || ctx.isConsultant);
  const href = (p: Record<string, string | null>) => {
    const u = new URLSearchParams();
    const merged = { status, analysis, project: sp.project ?? null, ...p };
    for (const [k, v] of Object.entries(merged)) if (v) u.set(k, v);
    return `/${slug}/intelligence?${u.toString()}`;
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              {external && keyOk ? <ShieldAlert className="size-4 text-amber-600" /> : <ShieldCheck className="size-4 text-emerald-600" />}
              Nguồn AI đang dùng
            </CardTitle>
            <CardDescription>
              {external && keyOk
                ? `Claude (Anthropic) · ${settings?.model || "claude-opus-5-5"}. Dữ liệu tài liệu và nhận định được gửi ra ngoài theo ủy quyền của chủ doanh nghiệp, sau khi che thông tin liên hệ.`
                : external
                  ? "Đã được ủy quyền dùng Claude nhưng máy chủ chưa có khóa API, nên đang chạy bộ phân tích nội bộ. Không dữ liệu nào rời khỏi hệ thống."
                  : "Bộ phân tích nội bộ dựa trên quy tắc. Không dữ liệu nào được gửi ra ngoài."}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            <Link href={`/${slug}/intelligence/settings`} className="text-primary hover:underline">
              Cấu hình AI
            </Link>
          </CardContent>
        </Card>
        {ctx.canWrite && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-sm">Chạy phân tích</CardTitle>
              <CardDescription>
                Mỗi lượt đọc dữ liệu đã lưu của tổ chức này. Gợi ý đã có (kể cả đã từ chối) không được đề xuất lại.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RunForm orgId={ctx.org.id} projects={ctx.isConsultant ? activeProjects : []} defaultProject={sp.project ?? null} />
            </CardContent>
          </Card>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-sm" role="navigation" aria-label="Lọc theo trạng thái">
        {STATUSES.map((s) => (
          <Link
            key={s.v}
            href={href({ status: s.v })}
            aria-current={s.v === status ? "page" : undefined}
            className={cn("rounded-md border px-2.5 py-1", s.v === status ? "border-primary bg-primary/5 font-medium" : "text-muted-foreground")}
          >
            {s.vi}
          </Link>
        ))}
        <span className="mx-1 border-l" />
        <Link href={href({ analysis: null })} className={cn("rounded-md border px-2.5 py-1", !analysis ? "font-medium" : "text-muted-foreground")}>
          Mọi loại
        </Link>
        {ANALYSES.filter((a) => counts.get(a)).map((a) => (
          <Link
            key={a}
            href={href({ analysis: a })}
            className={cn("rounded-md border px-2.5 py-1", a === analysis ? "border-primary bg-primary/5 font-medium" : "text-muted-foreground")}
          >
            {ANALYSIS_LABEL[a].vi} ({counts.get(a)})
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          title={status === "pending" ? "Không có gợi ý chờ duyệt" : "Chưa có gợi ý"}
          description={ctx.canWrite ? "Chọn các phân tích ở trên rồi bấm “Chạy phân tích”." : "Người có quyền ghi sẽ chạy phân tích."}
        />
      ) : (
        <div className="grid gap-3">
          {list.map((s) => (
            <SuggestionCard
              key={s.id}
              slug={slug}
              orgId={ctx.org.id}
              s={s}
              sources={sources}
              canReview={canReview(s)}
              projectLabel={s.project_id ? projMap.get(s.project_id) ?? "Dự án tư vấn" : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}
