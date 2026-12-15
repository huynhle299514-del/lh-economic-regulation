import type { Metadata } from "next";
import { Download, FileText, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { EmptyState, PageHeader } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction } from "@/components/forms";
import { docTypes, label } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { DOC_CATEGORY_LABEL, type DocCategory } from "@/features/intelligence/types";
import { EvidenceTabs } from "@/features/evidence/tabs";
import { DocumentDialog } from "@/features/evidence/document-dialog";
import { deleteDocument } from "@/features/evidence/actions";

export const metadata: Metadata = { title: "Tài liệu" };

export default async function DocumentsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [opts, { data: docs, error }] = await Promise.all([
    loadOptions(supabase, ctx.org.id),
    supabase
      .from("documents")
      .select("*, owner:employees!documents_organization_id_owner_employee_id_fkey(full_name), evidence(count)")
      .eq("organization_id", ctx.org.id)
      .is("archived_at", null)
      .order("code", { ascending: false }),
  ]);
  if (error) throw error;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader
        title="Thông tin & Bằng chứng"
        en="Information & Evidence"
        description="Danh mục tài liệu và nơi lưu giữ thông tin hiện tại của doanh nghiệp — kiểm kê thực trạng, không áp đặt công cụ mới."
        actions={ctx.canWrite && <DocumentDialog orgId={ctx.org.id} employees={opts.employees} />}
      />
      <EvidenceTabs slug={slug} active="documents" />
      {!docs?.length ? (
        <EmptyState icon={FileText} title="Chưa có tài liệu" description="Ghi nhận các file, bảng tính, sổ sách giấy và liên kết mà doanh nghiệp đang dùng." />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Mã</TH><TH>Tài liệu</TH><TH>Loại</TH><TH>Lưu tại</TH><TH>Người giữ</TH><TH>Hiệu lực</TH><TH className="text-right">Bằng chứng</TH><TH /></TR>
            </THead>
            <TBody>
              {docs.map((d) => {
                const expired = d.valid_until && d.valid_until < today;
                const used = d.evidence?.[0]?.count ?? 0;
                return (
                  <TR key={d.id}>
                    <TD className="font-mono text-xs">{d.code}</TD>
                    <TD className="min-w-56">
                      <span className="font-medium">{d.title}</span>
                      {d.description && <p className="text-xs text-muted-foreground">{d.description}</p>}
                    </TD>
                    <TD className="text-xs">
                      {label(docTypes, d.doc_type).vi}
                      {d.category && (
                        <div>
                          <Badge tone="violet" title={d.category_source === "ai_reviewed" ? "Phân loại do AI gợi ý, đã được duyệt" : undefined}>
                            {DOC_CATEGORY_LABEL[d.category as DocCategory] ?? d.category}
                            {d.category_source === "ai_reviewed" && " · AI"}
                          </Badge>
                        </div>
                      )}
                    </TD>
                    <TD className="text-xs">{d.source_system ?? "—"}</TD>
                    <TD className="text-xs">{d.owner?.full_name ?? "—"}</TD>
                    <TD className="text-xs whitespace-nowrap">
                      {d.valid_until ? (expired ? <Badge tone="red">Hết hạn {fmtDate(d.valid_until)}</Badge> : fmtDate(d.valid_until)) : "—"}
                    </TD>
                    <TD className="text-right">{used}</TD>
                    <TD className="whitespace-nowrap text-right">
                      {(d.storage_path || d.external_url) && (
                        <Button variant="ghost" size="icon" asChild>
                          <a href={`/${slug}/documents/${d.id}/download`} target="_blank" rel="noreferrer" aria-label="Tải / mở"><Download /></a>
                        </Button>
                      )}
                      {ctx.canGovern && used === 0 && (
                        <ConfirmAction
                          action={deleteDocument}
                          fields={{ organization_id: ctx.org.id, id: d.id }}
                          destructive
                          title={`Xóa ${d.code}?`}
                          description="Tệp đính kèm (nếu có) cũng sẽ bị xóa. Không thể hoàn tác."
                          confirmLabel="Xóa"
                          trigger={<Button variant="ghost" size="icon" aria-label="Xóa"><Trash2 /></Button>}
                        />
                      )}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
    </>
  );
}
