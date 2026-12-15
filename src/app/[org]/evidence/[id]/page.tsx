import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, ArrowLeft, Download, Pencil, ShieldCheck, ShieldQuestion, ShieldX, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { ProjectTag } from "@/features/consulting/project-tag";
import { CodeLink, DetailRow, PageHeader, StatusBadge } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmAction, InlineAction, TextField } from "@/components/forms";
import { assertion, basis, decisionStatus, docTypes, evidenceSource, findingStatus, label, verification } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { deleteEvidence, setEvidenceArchived, setEvidenceVerification } from "@/features/evidence/actions";

export const metadata: Metadata = { title: "Chi tiết bằng chứng" };

export default async function EvidenceDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: e } = await supabase
    .from("evidence")
    .select(
      "*, document:documents(id, code, title, doc_type, file_name, storage_path, external_url, source_system), collector:employees!evidence_organization_id_collected_by_employee_id_fkey(full_name)",
    )
    .eq("organization_id", ctx.org.id)
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();
  const canWrite = ctx.canWrite && (!e.project_id || ctx.canEditDiagnostics);
  const [res, fnd, dec, verifier] = await Promise.all([
    supabase.from("evidence_resources").select("resource:resources(id, code, name)").eq("evidence_id", id),
    supabase
      .from("finding_evidence")
      .select("finding:findings(id, code, title, status, assertion_type, recommendation_findings(recommendation:recommendations(id, code, title)))")
      .eq("evidence_id", id),
    supabase.from("decision_evidence").select("decision:decisions(id, code, title, status)").eq("evidence_id", id),
    e.verified_by ? supabase.from("profiles").select("full_name").eq("id", e.verified_by).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const fields = { organization_id: ctx.org.id, id: e.id };
  const archived = !!e.archived_at;
  const ref = (e.data_ref as { reference?: string } | null)?.reference;

  return (
    <>
      <Link href={`/${slug}/evidence`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> Sổ bằng chứng
      </Link>
      <PageHeader
        title={e.title}
        en={e.code}
        description={e.description ?? undefined}
        actions={
          canWrite && (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/${slug}/evidence/${e.id}/edit`}><Pencil /> Sửa</Link>
              </Button>
              <InlineAction action={setEvidenceArchived} fields={{ ...fields, archive: archived ? "0" : "1" }}>
                {archived ? <><ArchiveRestore /> Khôi phục</> : <><Archive /> Lưu trữ</>}
              </InlineAction>
              {ctx.canGovern && (
                <ConfirmAction
                  action={deleteEvidence}
                  fields={fields}
                  destructive
                  title={`Xóa ${e.code}?`}
                  description="Chỉ xóa được bằng chứng chưa hỗ trợ phát hiện hay quyết định nào. Nếu đã liên kết, hãy lưu trữ. Không thể hoàn tác."
                  confirmLabel="Xóa vĩnh viễn"
                  trigger={<Button variant="ghost" size="sm" className="text-destructive"><Trash2 /> Xóa</Button>}
                />
              )}
            </>
          )
        }
      />
      <ProjectTag ctx={ctx} projectId={e.project_id} visibility={e.visibility} />
      {archived && <p className="mb-4 rounded-md border bg-muted px-3 py-2 text-sm">Đã lưu trữ ngày {fmtDateTime(e.archived_at)}. Bằng chứng lưu trữ không được tính khi kiểm tra chuỗi bằng chứng.</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-1">
          <Card>
            <CardHeader><CardTitle>Hồ sơ bằng chứng</CardTitle></CardHeader>
            <CardContent>
              <dl className="divide-y">
                <DetailRow label="Mã bằng chứng"><span className="font-mono">{e.code}</span></DetailRow>
                <DetailRow label="Loại nguồn">{label(evidenceSource, e.source_type).vi}</DetailRow>
                <DetailRow label="Nguồn">{e.source_description}</DetailRow>
                <DetailRow label="Ngày thu thập">{fmtDate(e.collected_at)}</DetailRow>
                <DetailRow label="Người thu thập">{e.collector?.full_name}</DetailRow>
                <DetailRow label="Bản chất"><StatusBadge map={basis} value={e.basis} showEn /></DetailRow>
                <DetailRow label="Tham chiếu dữ liệu">{ref}</DetailRow>
                <DetailRow label="Tệp / tài liệu">
                  {e.document ? (
                    <span className="flex flex-col gap-1">
                      <span>
                        <span className="mr-1 font-mono text-xs text-muted-foreground">{e.document.code}</span>
                        {e.document.title} <span className="text-xs text-muted-foreground">({label(docTypes, e.document.doc_type).vi})</span>
                      </span>
                      {(e.document.storage_path || e.document.external_url) && (
                        <a className="inline-flex items-center gap-1 text-primary hover:underline" href={`/${slug}/documents/${e.document.id}/download`} target="_blank" rel="noreferrer">
                          <Download className="size-3.5" /> {e.document.storage_path ? "Tải tệp" : "Mở liên kết"}
                        </a>
                      )}
                      {e.document.source_system && <span className="text-xs text-muted-foreground">Lưu tại: {e.document.source_system}</span>}
                    </span>
                  ) : "—"}
                </DetailRow>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Xác minh</CardTitle>
              <CardDescription>Verification status</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="flex items-center gap-2">
                <StatusBadge map={verification} value={e.verification_status} showEn />
                {e.verified_at && <span className="text-xs text-muted-foreground">{verifier.data?.full_name ?? ""} · {fmtDateTime(e.verified_at)}</span>}
              </div>
              {e.verification_note && <p className="text-sm text-muted-foreground">{e.verification_note}</p>}
              {ctx.canGovern ? (
                <div className="flex flex-wrap gap-2">
                  {e.verification_status !== "verified" && (
                    <ConfirmAction
                      action={setEvidenceVerification}
                      fields={{ ...fields, status: "verified" }}
                      title="Xác nhận bằng chứng đã được kiểm tra"
                      description="Bạn xác nhận đã đối chiếu bằng chứng với nguồn gốc của nó."
                      confirmLabel="Xác minh"
                      trigger={<Button size="sm"><ShieldCheck /> Xác minh</Button>}
                    >
                      <TextField name="verification_note" label="Cách xác minh" multiline placeholder="VD: Đối chiếu với hóa đơn VAT đầu vào." />
                    </ConfirmAction>
                  )}
                  {e.verification_status !== "disputed" && (
                    <ConfirmAction
                      action={setEvidenceVerification}
                      fields={{ ...fields, status: "disputed" }}
                      title="Đánh dấu đang tranh luận"
                      confirmLabel="Đánh dấu"
                      trigger={<Button size="sm" variant="outline"><ShieldX /> Tranh luận</Button>}
                    >
                      <TextField name="verification_note" label="Lý do" required multiline />
                    </ConfirmAction>
                  )}
                  {e.verification_status !== "unverified" && (
                    <InlineAction action={setEvidenceVerification} fields={{ ...fields, status: "unverified" }}>
                      <ShieldQuestion /> Đặt lại chưa xác minh
                    </InlineAction>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Chỉ Chủ sở hữu hoặc Quản trị viên được xác minh bằng chứng.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Phát hiện được hỗ trợ</CardTitle>
                <CardDescription>Evidence → Finding → Recommendation</CardDescription>
              </div>
              {canWrite && (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/${slug}/findings/new?evidence=${e.id}`}>Ghi nhận phát hiện từ bằng chứng này</Link>
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-2">
              {(fnd.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Chưa hỗ trợ phát hiện nào.</p>}
              {(fnd.data ?? []).map(({ finding: f }) =>
                f ? (
                  <div key={f.id} className="rounded-md border p-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <CodeLink href={`/${slug}/findings/${f.id}`} code={f.code} />
                      <span className="min-w-0 flex-1">{f.title}</span>
                      <StatusBadge map={assertion} value={f.assertion_type} />
                      <StatusBadge map={findingStatus} value={f.status} />
                    </div>
                    {f.recommendation_findings.length > 0 && (
                      <ul className="mt-2 grid gap-1 border-l-2 pl-3">
                        {f.recommendation_findings.map(({ recommendation: r }) =>
                          r ? (
                            <li key={r.id} className="text-xs">
                              <CodeLink href={`/${slug}/recommendations/${r.id}`} code={r.code} /> {r.title}
                            </li>
                          ) : null,
                        )}
                      </ul>
                    )}
                  </div>
                ) : null,
              )}
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Nguồn lực liên quan</CardTitle></CardHeader>
              <CardContent className="grid gap-1.5">
                {(res.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Chưa liên kết.</p>}
                {(res.data ?? []).map(({ resource: r }) =>
                  r ? (
                    <p key={r.id} className="text-sm"><CodeLink href={`/${slug}/resources/${r.id}`} code={r.code} /> {r.name}</p>
                  ) : null,
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Quyết định dựa trên bằng chứng này</CardTitle></CardHeader>
              <CardContent className="grid gap-1.5">
                {(dec.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Chưa có.</p>}
                {(dec.data ?? []).map(({ decision: d }) =>
                  d ? (
                    <p key={d.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                      <CodeLink href={`/${slug}/decisions/${d.id}`} code={d.code} /> {d.title} <StatusBadge map={decisionStatus} value={d.status} />
                    </p>
                  ) : null,
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
