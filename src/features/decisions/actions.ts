"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";

const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");
const STATUSES = ["draft", "decided", "implementing", "completed", "reversed"] as const;

export async function saveDecision(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = z
    .object({
      title: z.string().trim().min(1, "Nhập tên quyết định.").max(300),
      description: z.string().trim().min(1, "Mô tả nội dung quyết định.").max(4000),
      expected_impact: z.string().trim().max(2000).optional().default(""),
      risk: z.string().trim().max(2000).optional().default(""),
      decision_owner_employee_id: optUuid,
      decision_date: z.string().optional().default(""),
      review_date: z.string().optional().default(""),
      status: z.enum(STATUSES),
    })
    .refine((v) => v.status === "draft" || v.decision_date !== "", { message: "Nhập ngày quyết định.", path: ["decision_date"] })
    .refine((v) => !v.review_date || !v.decision_date || v.review_date >= v.decision_date, {
      message: "Ngày rà soát phải sau ngày quyết định.",
      path: ["review_date"],
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const evidenceIds = fd.getAll("evidence_ids").map(String);
  if (parsed.data.status !== "draft" && evidenceIds.length === 0) {
    return { ...fail("Quyết định cần ít nhất 1 bằng chứng hỗ trợ. Có thể lưu ở dạng dự thảo trước.", fd), fieldErrors: { evidence_ids: "Chọn bằng chứng hỗ trợ." } };
  }
  const { supabase, allowed, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const { data, error } = await supabase.rpc("save_decision", {
    p_org: orgId,
    p_id: (id || null) as string,
    p: parsed.data,
    p_evidence_ids: evidenceIds,
    p_recommendation_ids: fd.getAll("recommendation_ids").map(String),
  });
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/decisions/${data}`);
}

export async function setDecisionStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const st = z.enum(STATUSES).safeParse(fd.get("status"));
  if (!st.success) return fail("Trạng thái không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const patch: { status: (typeof STATUSES)[number]; decision_date?: string } = { status: st.data };
  if (st.data === "decided") patch.decision_date = new Date().toISOString().slice(0, 10);
  let q = supabase.from("decisions").update(patch).eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (st.data === "decided") q = q.is("decision_date", null);
  const { data, error } = await q.select("id");
  if (error) return fail(dbMessage(error));
  if (st.data === "decided" && !data?.length) {
    const { error: e2 } = await supabase.from("decisions").update({ status: st.data }).eq("id", String(fd.get("id"))).eq("organization_id", orgId);
    if (e2) return fail(dbMessage(e2));
  }
  return success("Đã cập nhật trạng thái quyết định.");
}

export async function deleteDecision(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed, slug } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("decisions").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  redirect(`/${slug}/decisions`);
}

const num = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine((v) => v === "" || !Number.isNaN(Number(v.replace(",", "."))), "Nhập số hợp lệ.");

export async function saveOutcome(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = z
    .object({
      decision_id: z.string().uuid(),
      expected_outcome: z.string().trim().min(1, "Mô tả kết quả kỳ vọng.").max(2000),
      actual_outcome: z.string().trim().max(2000).optional().default(""),
      metric_name: z.string().trim().max(200).optional().default(""),
      unit: z.string().trim().max(50).optional().default(""),
      expected_value: num,
      actual_value: num,
      measured_at: z.string().optional().default(""),
      lessons_learned: z.string().trim().max(4000).optional().default(""),
    })
    .refine((v) => !v.actual_outcome || v.measured_at, { message: "Nhập ngày đo khi đã có kết quả thực tế.", path: ["measured_at"] })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.", fd);
  const v = parsed.data;
  const toNum = (s: string) => (s === "" ? null : Number(s.replace(",", ".")));
  const row = {
    expected_outcome: v.expected_outcome,
    actual_outcome: v.actual_outcome || null,
    metric_name: v.metric_name || null,
    unit: v.unit || null,
    expected_value: toNum(v.expected_value),
    actual_value: toNum(v.actual_value),
    measured_at: v.measured_at || null,
    lessons_learned: v.lessons_learned || null,
  };
  const { error } = id
    ? await supabase.from("outcomes").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("outcomes").insert({ ...row, organization_id: orgId, decision_id: v.decision_id, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật kết quả." : "Đã ghi nhận kết quả.");
}

export async function setOutcomeVerification(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const st = z.enum(["unverified", "verified", "disputed"]).safeParse(fd.get("status"));
  if (!st.success) return fail("Trạng thái không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được kiểm chứng kết quả.");
  const { error } = await supabase
    .from("outcomes")
    .update({ verification_status: st.data })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) {
    if (error.code === "23514") return fail("Cần có kết quả thực tế và ngày đo trước khi kiểm chứng.");
    return fail(dbMessage(error));
  }
  return success("Đã cập nhật kiểm chứng kết quả.");
}

export async function deleteOutcome(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("outcomes").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa kết quả.");
}
