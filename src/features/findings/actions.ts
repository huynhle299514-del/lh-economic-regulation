"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";
import { FINDING_STEPS } from "@/lib/labels";

const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");

const findingSchema = z
  .object({
    title: z.string().trim().min(1, "Nhập tiêu đề phát hiện.").max(300),
    description: z.string().trim().max(4000).optional().default(""),
    kind: z.enum([
      "risk", "dependency", "concentration", "bottleneck", "duplicate_information", "outdated_document",
      "unused_resource", "process_delay", "department_imbalance", "gap", "observation",
    ]),
    principle: z.union([z.literal(""), z.enum(["13", "14", "15", "16", "17"])]).optional().default(""),
    assertion_type: z.enum(["fact", "hypothesis", "interpretation"]),
    severity: z.coerce.number().int().min(1).max(5),
    location: z.string().trim().max(300).optional().default(""),
    estimated_impact: z.string().trim().max(2000).optional().default(""),
    impact_amount: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((v) => v === "" || /^[\d.,\s]+$/.test(v), "Nhập số tiền hợp lệ (VND), ví dụ 1.850.000.000."),
    impact_basis: z.union([z.literal(""), z.enum(["actual", "estimate", "forecast"])]).optional().default(""),
    responsible_employee_id: optUuid,
    department_id: optUuid,
  })
  .refine((v) => v.impact_amount === "" || v.impact_basis !== "", {
    message: "Cho biết số tiền là thực tế, ước tính hay dự báo.",
    path: ["impact_basis"],
  });

export async function saveFinding(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = findingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const evidenceIds = fd.getAll("evidence_ids").map(String);
  if (v.assertion_type === "fact" && evidenceIds.length === 0) {
    return { ...fail("Một 'Sự thật' cần ít nhất 1 bằng chứng đã xác minh.", fd), fieldErrors: { evidence_ids: "Chọn bằng chứng đã xác minh." } };
  }
  const { data, error } = await supabase.rpc("save_finding", {
    p_org: orgId,
    p_id: (id || null) as string,
    p: { ...v, impact_amount: v.impact_amount.replace(/[^\d]/g, "") },
    p_evidence_ids: evidenceIds,
    p_resource_ids: fd.getAll("resource_ids").map(String),
  });
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/findings/${data}`);
}

export async function moveFinding(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const to = z.enum(FINDING_STEPS).safeParse(fd.get("status"));
  if (!to.success) return fail("Trạng thái không hợp lệ.");
  const note = String(fd.get("status_note") ?? "").trim();
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("findings")
    .update({ status: to.data, ...(note ? { status_note: note } : {}) })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã chuyển trạng thái.");
}

export async function setFindingArchived(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const archive = fd.get("archive") === "1";
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("findings")
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success(archive ? "Đã lưu trữ phát hiện." : "Đã khôi phục phát hiện.");
}

export async function deleteFinding(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed, slug } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("findings").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  redirect(`/${slug}/findings`);
}
