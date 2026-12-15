"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import type { Supabase } from "@/lib/supabase/server";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";

const MAX_BYTES = 10 * 1024 * 1024;
const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");

const evidenceSchema = z.object({
  title: z.string().trim().min(1, "Nhập tiêu đề bằng chứng.").max(300),
  description: z.string().trim().max(4000).optional().default(""),
  source_type: z.enum(["document", "data_record", "observation", "interview", "meeting", "system_export", "knowledge_record"], {
    message: "Chọn loại nguồn.",
  }),
  source_description: z.string().trim().min(1, "Ghi rõ nguồn: lấy từ đâu, của ai.").max(500),
  collected_at: z
    .string()
    .min(1, "Chọn ngày thu thập.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Ngày không hợp lệ.")
    .refine((v) => new Date(v) <= new Date(Date.now() + 86_400_000), "Ngày thu thập không thể ở tương lai."),
  collected_by_employee_id: optUuid,
  basis: z.enum(["actual", "estimate", "forecast"]),
  document_id: optUuid,
  data_reference: z.string().trim().max(1000).optional().default(""),
  external_url: z.union([z.literal(""), z.string().trim().url("Liên kết phải bắt đầu bằng http:// hoặc https://")]).optional().default(""),
});

function safeName(name: string) {
  return name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
}

async function createDocumentFromInput(
  supabase: Supabase,
  orgId: string,
  userId: string,
  title: string,
  file: File | null,
  externalUrl: string,
): Promise<{ id?: string; error?: string }> {
  if (file && file.size > 0) {
    if (file.size > MAX_BYTES) return { error: "Tệp vượt quá 10 MB." };
    const path = `${orgId}/evidence/${crypto.randomUUID()}-${safeName(file.name)}`;
    const up = await supabase.storage.from("evidence").upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (up.error) return { error: "Không tải được tệp lên. Vui lòng thử lại." };
    const { data, error } = await supabase
      .from("documents")
      .insert({
        organization_id: orgId,
        title,
        doc_type: /sheet|excel|csv/i.test(file.type + file.name) ? "spreadsheet" : "file",
        storage_path: path,
        file_name: file.name,
        mime_type: file.type || null,
        size_bytes: file.size,
        source_system: "Tải lên LH",
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) {
      await supabase.storage.from("evidence").remove([path]);
      return { error: dbMessage(error) };
    }
    return { id: data.id };
  }
  if (externalUrl) {
    const { data, error } = await supabase
      .from("documents")
      .insert({ organization_id: orgId, title, doc_type: "link", external_url: externalUrl, source_system: new URL(externalUrl).host, created_by: userId })
      .select("id")
      .single();
    if (error) return { error: dbMessage(error) };
    return { id: data.id };
  }
  return {};
}

export async function saveEvidence(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const raw = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = evidenceSchema.safeParse(raw);
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;

  const file = fd.get("file");
  const doc = await createDocumentFromInput(supabase, orgId, userId, v.title, file instanceof File ? file : null, v.external_url);
  if (doc.error) return { ...fail(doc.error, fd), fieldErrors: { file: doc.error } };
  const documentId = doc.id ?? v.document_id ?? "";

  const resourceIds = fd.getAll("resource_ids").map(String);
  const findingIds = fd.getAll("finding_ids").map(String);
  const payload = {
    title: v.title,
    description: v.description,
    source_type: v.source_type,
    source_description: v.source_description,
    collected_at: v.collected_at,
    collected_by_employee_id: v.collected_by_employee_id,
    basis: v.basis,
    document_id: documentId,
    data_ref: v.data_reference ? { reference: v.data_reference } : null,
  };
  const { data, error } = await supabase.rpc("save_evidence", {
    p_org: orgId,
    p_id: (id || null) as string,
    p: payload,
    p_resource_ids: resourceIds,
    p_finding_ids: findingIds,
  });
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/evidence/${data}`);
}

export async function setEvidenceVerification(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const status = z.enum(["unverified", "verified", "disputed", "superseded"]).safeParse(fd.get("status"));
  if (!status.success) return fail("Trạng thái không hợp lệ.");
  const note = String(fd.get("verification_note") ?? "").trim();
  if (status.data === "disputed" && !note) return { ...fail("Ghi rõ lý do tranh luận.", fd), fieldErrors: { verification_note: "Bắt buộc khi đánh dấu tranh luận." } };
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên mới được xác minh bằng chứng.");
  const { error } = await supabase
    .from("evidence")
    .update({ verification_status: status.data, verification_note: note || null })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã cập nhật trạng thái xác minh.");
}

export async function setEvidenceArchived(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const archive = fd.get("archive") === "1";
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("evidence")
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success(archive ? "Đã lưu trữ bằng chứng." : "Đã khôi phục bằng chứng.");
}

export async function deleteEvidence(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed, slug } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("evidence").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  redirect(`/${slug}/evidence`);
}

/* ---------------- Documents ---------------- */

export async function saveDocument(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const parsed = z
    .object({
      title: z.string().trim().min(1, "Nhập tên tài liệu.").max(300),
      doc_type: z.enum(["file", "spreadsheet", "link", "note", "record", "paper_reference"]),
      description: z.string().trim().max(2000).optional().default(""),
      source_system: z.string().trim().max(200).optional().default(""),
      external_url: z.union([z.literal(""), z.string().trim().url("Liên kết không hợp lệ.")]).optional().default(""),
      document_date: z.string().optional().default(""),
      valid_until: z.string().optional().default(""),
      owner_employee_id: optUuid,
    })
    .safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.", fd);
  const v = parsed.data;
  const file = fd.get("file");
  if (v.doc_type === "link" && !v.external_url) return { ...fail("Nhập liên kết.", fd), fieldErrors: { external_url: "Bắt buộc với loại Liên kết." } };

  if (file instanceof File && file.size > 0) {
    const doc = await createDocumentFromInput(supabase, orgId, userId, v.title, file, "");
    if (doc.error) return { ...fail(doc.error, fd), fieldErrors: { file: doc.error } };
    await supabase
      .from("documents")
      .update({
        description: v.description || null,
        document_date: v.document_date || null,
        valid_until: v.valid_until || null,
        owner_employee_id: v.owner_employee_id || null,
      })
      .eq("id", doc.id!);
    return success("Đã tải tài liệu lên.");
  }
  const { error } = await supabase.from("documents").insert({
    organization_id: orgId,
    title: v.title,
    doc_type: v.doc_type,
    description: v.description || null,
    source_system: v.source_system || null,
    external_url: v.external_url || null,
    document_date: v.document_date || null,
    valid_until: v.valid_until || null,
    owner_employee_id: v.owner_employee_id || null,
    created_by: userId,
  });
  if (error) return fail(dbMessage(error), fd);
  return success("Đã ghi nhận tài liệu.");
}

export async function deleteDocument(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { data, error } = await supabase
    .from("documents")
    .delete()
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId)
    .select("storage_path")
    .maybeSingle();
  if (error) return fail(dbMessage(error));
  if (data?.storage_path) await supabase.storage.from("evidence").remove([data.storage_path]);
  return success("Đã xóa tài liệu.");
}
