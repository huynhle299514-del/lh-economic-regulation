"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";

const level = z.coerce.number().int().min(1, "Chọn mức 1–5.").max(5, "Chọn mức 1–5.");
const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");

const resourceSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên nguồn lực.").max(200, "Tối đa 200 ký tự."),
  category: z.string().min(1, "Chọn nhóm nguồn lực."),
  description: z.string().trim().max(4000).optional().default(""),
  owner_employee_id: optUuid,
  department_id: optUuid,
  status: z.enum(["active", "at_risk", "inactive", "retired"], { message: "Chọn trạng thái." }),
  importance_level: level,
  dependency_level: level,
  replacement_difficulty: level,
  location: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(4000).optional().default(""),
});

export async function saveResource(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = resourceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    name: v.name,
    category: v.category,
    description: v.description || null,
    owner_employee_id: v.owner_employee_id || null,
    department_id: v.department_id || null,
    status: v.status,
    importance_level: v.importance_level,
    dependency_level: v.dependency_level,
    replacement_difficulty: v.replacement_difficulty,
    location: v.location || null,
    notes: v.notes || null,
  };
  if (id) {
    const { error } = await supabase.from("resources").update(row).eq("id", id).eq("organization_id", orgId);
    if (error) return fail(dbMessage(error), fd);
    return success("Đã cập nhật nguồn lực.");
  }
  const { data, error } = await supabase
    .from("resources")
    .insert({ ...row, organization_id: orgId, created_by: userId })
    .select("id")
    .single();
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/resources/${data.id}`);
}

export async function setResourceArchived(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const archive = fd.get("archive") === "1";
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("resources")
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success(archive ? "Đã lưu trữ nguồn lực." : "Đã khôi phục nguồn lực.");
}

export async function deleteResource(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed, slug } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("resources").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  redirect(`/${slug}/resources`);
}

const depSchema = z
  .object({
    from_resource_id: z.string().uuid("Chọn nguồn lực."),
    to_resource_id: z.string().uuid("Chọn nguồn lực được phụ thuộc."),
    dependency_type: z.enum(["supplies", "operates", "stores", "sells_through", "knows", "hosts", "approves", "finances", "other"]),
    strength: level,
    is_single_point: z.string().optional(),
    description: z.string().trim().max(1000).optional().default(""),
  })
  .refine((v) => v.from_resource_id !== v.to_resource_id, {
    message: "Một nguồn lực không thể phụ thuộc vào chính nó.",
    path: ["to_resource_id"],
  });

export async function addDependency(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const parsed = depSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.", fd);
  const v = parsed.data;
  const { error } = await supabase.from("resource_dependencies").insert({
    organization_id: orgId,
    from_resource_id: v.from_resource_id,
    to_resource_id: v.to_resource_id,
    dependency_type: v.dependency_type,
    strength: v.strength,
    is_single_point: v.is_single_point === "on",
    description: v.description || null,
    created_by: userId,
  });
  if (error) {
    return fail(error.code === "23505" ? "Quan hệ phụ thuộc này đã tồn tại." : dbMessage(error), fd);
  }
  return success("Đã ghi nhận quan hệ phụ thuộc.");
}

export async function removeDependency(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("resource_dependencies")
    .delete()
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa quan hệ phụ thuộc.");
}
