import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineAction } from "@/components/forms";
import { decisionStatus, findingStatus, outcomeVerification, recommendationStatus, verification } from "@/lib/labels";
import { getProject } from "@/features/consulting/data";
import { LinkRecordDialog } from "@/features/consulting/forms";
import { linkRecord, setVisibility } from "@/features/consulting/actions";
import { VisibilityBadge } from "@/features/consulting/ui";

export const metadata: Metadata = { title: "Hồ sơ liên kết" };

type Row = { id: string; code: string; title: string; href: string; status: React.ReactNode; visibility?: string };

export default async function ProjectRecords({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const p = await getProject(ctx.org.id, id);
  const supabase = await createClient();
  const org = ctx.org.id;
  const [f, e, r, d, o, docs] = await Promise.all([
    supabase.from("findings").select("id, code, title, status, visibility, project_id").eq("organization_id", org).is("archived_at", null).order("code"),
    supabase.from("evidence").select("id, code, title, verification_status, visibility, project_id").eq("organization_id", org).is("archived_at", null).order("code"),
    supabase.from("recommendations").select("id, code, title, status, visibility, project_id").eq("organization_id", org).is("archived_at", null).order("code"),
    supabase.from("decisions").select("id, code, title, status, project_id").eq("organization_id", org).is("archived_at", null).order("code"),
    supabase.from("outcomes").select("id, code, expected_outcome, verification_status, decision_id, project_id").eq("organization_id", org).order("code"),
    supabase.from("documents").select("id, code, title, project_id").eq("organization_id", org).is("archived_at", null).order("code"),
  ]);
  const groups: { table: string; label: string; all: { id: string; code: string; title: string; project_id: string | null }[]; rows: Row[]; vis: boolean }[] = [
    {
      table: "findings", label: "Phát hiện", vis: true,
      all: f.data ?? [],
      rows: (f.data ?? []).filter((x) => x.project_id === id).map((x) => ({ id: x.id, code: x.code, title: x.title, href: `/${slug}/findings/${x.id}`, status: <StatusBadge map={findingStatus} value={x.status} />, visibility: x.visibility })),
    },
    {
      table: "evidence", label: "Bằng chứng", vis: true,
      all: e.data ?? [],
      rows: (e.data ?? []).filter((x) => x.project_id === id).map((x) => ({ id: x.id, code: x.code, title: x.title, href: `/${slug}/evidence/${x.id}`, status: <StatusBadge map={verification} value={x.verification_status} />, visibility: x.visibility })),
    },
    {
      table: "recommendations", label: "Khuyến nghị", vis: true,
      all: r.data ?? [],
      rows: (r.data ?? []).filter((x) => x.project_id === id).map((x) => ({ id: x.id, code: x.code, title: x.title, href: `/${slug}/recommendations/${x.id}`, status: <StatusBadge map={recommendationStatus} value={x.status} />, visibility: x.visibility })),
    },
    {
      table: "decisions", label: "Quyết định", vis: false,
      all: d.data ?? [],
      rows: (d.data ?? []).filter((x) => x.project_id === id).map((x) => ({ id: x.id, code: x.code, title: x.title, href: `/${slug}/decisions/${x.id}`, status: <StatusBadge map={decisionStatus} value={x.status} /> })),
    },
    {
      table: "outcomes", label: "Kết quả", vis: false,
      all: (o.data ?? []).map((x) => ({ id: x.id, code: x.code, title: x.expected_outcome ?? "", project_id: x.project_id })),
      rows: (o.data ?? []).filter((x) => x.project_id === id).map((x) => ({ id: x.id, code: x.code, title: x.expected_outcome ?? "", href: `/${slug}/decisions/${x.decision_id}`, status: <StatusBadge map={outcomeVerification} value={x.verification_status} /> })),
    },
    {
      table: "documents", label: "Tài liệu / tài sản số", vis: false,
      all: docs.data ?? [],
      rows: (docs.data ?? []).filter((x) => x.project_id === id).map((x) => ({ id: x.id, code: x.code, title: x.title, href: `/${slug}/documents/${x.id}`, status: null })),
    },
  ];
  const open = p.status !== "closed";

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Phát hiện, bằng chứng, khuyến nghị, quyết định và kết quả của khách hàng được gắn với dự án này. Hồ sơ &ldquo;Nội bộ tư vấn&rdquo; chỉ tư vấn viên thấy; khi báo cáo được phát hành, hồ sơ được trích dẫn tự chuyển sang khách hàng xem được.
        </p>
        {open && (
          <LinkRecordDialog
            orgId={ctx.org.id}
            projectId={id}
            groups={groups.map((g) => ({ table: g.table, label: g.label, options: g.all.filter((x) => !x.project_id).map((x) => ({ value: x.id, label: `${x.code} · ${x.title}` })) }))}
          />
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((g) => (
          <Card key={g.table} role="group" aria-label={g.label}>
            <CardHeader><CardTitle>{g.label} <span className="text-sm font-normal text-muted-foreground">({g.rows.length})</span></CardTitle></CardHeader>
            <CardContent>
              {!g.rows.length ? (
                <p className="text-sm text-muted-foreground">Chưa gắn.</p>
              ) : (
                <ul className="grid gap-2 text-sm">
                  {g.rows.map((x) => (
                    <li key={x.id} className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <Link href={x.href} className="font-mono text-xs text-primary hover:underline">{x.code}</Link> {x.title}
                        <span className="mt-0.5 flex flex-wrap gap-1">{x.status}<VisibilityBadge value={x.visibility} /></span>
                      </span>
                      {open && (
                        <span className="flex shrink-0 gap-1">
                          {g.vis && (
                            <InlineAction action={setVisibility} fields={{ organization_id: ctx.org.id, table: g.table, id: x.id, visibility: x.visibility === "internal" ? "client" : "internal" }} variant="ghost">
                              {x.visibility === "internal" ? "Chia sẻ với khách" : "Chuyển nội bộ"}
                            </InlineAction>
                          )}
                          <InlineAction action={linkRecord} fields={{ organization_id: ctx.org.id, table: g.table, record_id: x.id, project_id: id, unlink: "1" }} variant="ghost" title="Gỡ khỏi dự án">
                            Gỡ
                          </InlineAction>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
