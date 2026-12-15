"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";

const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");
const STATUSES = ["proposed", "accepted", "rejected", "in_progress", "done", "cancelled"] as const;

export async function saveRecommendation(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = z
    .object({
      title: z.string().trim().min(1, "Nhập tiêu đề khuyến nghị.").max(300),
      description: z.string().trim().min(1, "Mô tả hành động cần làm.").max(4000),
      rationale: z.string().trim().max(2000).optional().default(""),
      expected_benefit: z.string().trim().max(2000).optional().default(""),
      priority: z.coerce.number().int().min(1).max(5),
      effort: z.union([z.literal(""), z.enum(["low", "medium", "high"])]).optional().default(""),
      responsible_employee_id: optUuid,
      due_date: z.string().optional().default(""),
      status: z.enum(STATUSES),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const findingIds = fd.getAll("finding_ids").map(String);
  if (findingIds.length === 0) {
    return {
      ...fail("Khuyến nghị phải dựa trên ít nhất 1 phát hiện.", fd),
      fieldErrors: { finding_ids: "Chọn ít nhất 1 phát hiện." },
    };
  }
  const { supabase, allowed, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const { data, error } = await supabase.rpc("save_recommendation", {
    p_org: orgId,
    p_id: (id || null) as string,
    p: parsed.data,
    p_finding_ids: findingIds,
  });
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/recommendations/${data}`);
}

export async function setRecommendationStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const st = z.enum(STATUSES).safeParse(fd.get("status"));
  if (!st.success) return fail("Trạng thái không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("recommendations")
    .update({ status: st.data })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã cập nhật trạng thái khuyến nghị.");
}

export async function deleteRecommendation(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed, slug } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("recommendations").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  redirect(`/${slug}/recommendations`);
}
