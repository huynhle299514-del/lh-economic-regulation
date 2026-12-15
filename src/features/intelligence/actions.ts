"use server";

import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";
import { runAnalyses } from "./engine";
import { LocalProvider } from "./providers/local";
import { ANALYSES, ANALYSIS_LABEL, type Analysis } from "./types";

const orgOf = (fd: FormData) => String(fd.get("organization_id") ?? "");

export async function runAnalysisAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const analyses = fd.getAll("analysis").map(String).filter((a): a is Analysis => (ANALYSES as readonly string[]).includes(a));
  const projectId = String(fd.get("project_id") ?? "") || null;
  if (analyses.length === 0) return fail("Chọn ít nhất một loại phân tích.", fd);
  if (analyses.includes("report_summary") && !projectId) {
    return fail("Tóm tắt báo cáo chẩn đoán cần chọn một dự án tư vấn.", fd);
  }
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chạy phân tích.", fd);
  try {
    const r = await runAnalyses(supabase, { orgId, userId, projectId, analyses, local: new LocalProvider() });
    const errors = Object.entries(r.stats)
      .filter(([, s]) => s?.error)
      .map(([a]) => ANALYSIS_LABEL[a as Analysis].vi);
    const notes: string[] = [];
    if (r.note === "external_key_missing") notes.push("Chưa có khóa máy chủ cho dịch vụ AI bên ngoài, đã dùng bộ phân tích nội bộ.");
    if (r.note === "external_not_authorized") notes.push("Dịch vụ AI bên ngoài chưa được chủ doanh nghiệp ủy quyền, đã dùng bộ phân tích nội bộ.");
    if (errors.length) notes.push(`Có lỗi ở: ${errors.join(", ")} (xem nhật ký).`);
    return success(
      `Đã phân tích xong: ${r.created} gợi ý mới chờ duyệt.${notes.length ? " " + notes.join(" ") : ""}`,
    );
  } catch (e) {
    return fail(dbMessage({ message: e instanceof Error ? e.message : String(e) }), fd);
  }
}

export async function reviewSuggestion(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      id: z.string().uuid(),
      decision: z.enum(["accept", "reject"]),
      note: z.string().trim().max(1000).optional().default(""),
    })
    .refine((v) => v.decision === "accept" || v.note.length >= 3, { path: ["note"], message: "Ghi lý do từ chối." })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ chủ sở hữu, quản trị viên hoặc tư vấn viên được duyệt gợi ý AI.", fd);
  const v = parsed.data;
  const { error } = await supabase.rpc("review_ai_suggestion", {
    p_id: v.id,
    p_accept: v.decision === "accept",
    p_note: v.note || undefined,
  });
  if (error) return fail(dbMessage(error), fd);
  return success(v.decision === "accept" ? "Đã duyệt. Bản ghi mới đi vào chuỗi bằng chứng ở trạng thái chờ xác minh." : "Đã từ chối gợi ý.");
}

export async function saveAiSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      provider: z.enum(["local", "anthropic"]),
      model: z.string().trim().max(80).optional().default(""),
      external_allowed: z.enum(["on", ""]).optional().default(""),
      authorization_note: z.string().trim().max(1000).optional().default(""),
    })
    .refine((v) => v.provider === "local" || v.external_allowed === "on", {
      path: ["external_allowed"],
      message: "Dịch vụ bên ngoài cần chủ doanh nghiệp xác nhận ủy quyền.",
    })
    .refine((v) => v.external_allowed !== "on" || v.authorization_note.length >= 5, {
      path: ["authorization_note"],
      message: "Ghi rõ phạm vi ủy quyền (ít nhất 5 ký tự).",
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, role } = await requireOrg(orgId, "manage");
  if (role !== "owner") return fail("Chỉ chủ sở hữu tổ chức được thay đổi cấu hình AI.", fd);
  const v = parsed.data;
  const external = v.provider === "anthropic" && v.external_allowed === "on";
  const { error } = await supabase.from("ai_settings").upsert(
    {
      organization_id: orgId,
      provider: external ? "anthropic" : "local",
      model: external ? v.model || null : null,
      external_allowed: external,
      authorization_note: external ? v.authorization_note : null,
    },
    { onConflict: "organization_id" },
  );
  if (error) return fail(dbMessage(error), fd);
  return success(external ? "Đã ủy quyền dùng dịch vụ AI bên ngoài." : "Đã chuyển về bộ phân tích nội bộ; không dữ liệu nào được gửi ra ngoài.");
}
