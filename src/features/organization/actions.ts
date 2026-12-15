"use server";

import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";

const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");

export async function saveDepartment(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Nhập tên phòng ban.").max(200),
      code: z.string().trim().max(20).optional().default(""),
      description: z.string().trim().max(2000).optional().default(""),
      parent_department_id: optUuid,
      head_employee_id: optUuid,
    })
    .refine((v) => !id || v.parent_department_id !== id, { message: "Phòng ban không thể trực thuộc chính nó.", path: ["parent_department_id"] })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    name: v.name,
    code: v.code || null,
    description: v.description || null,
    parent_department_id: v.parent_department_id || null,
    head_employee_id: v.head_employee_id || null,
  };
  const { error } = id
    ? await supabase.from("departments").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("departments").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(error.code === "23505" ? "Đã có phòng ban cùng tên." : dbMessage(error), fd);
  return success(id ? "Đã cập nhật phòng ban." : "Đã thêm phòng ban.");
}

export async function deleteDepartment(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("departments").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa phòng ban. Nhân sự và nguồn lực thuộc phòng ban này được giữ lại, không còn gắn phòng ban.");
}

export async function saveEmployee(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const id = String(fd.get("id") ?? "");
  const parsed = z
    .object({
      full_name: z.string().trim().min(1, "Nhập họ tên.").max(200),
      title: z.string().trim().max(200).optional().default(""),
      email: z.union([z.literal(""), z.string().trim().email("Email không hợp lệ.")]).optional().default(""),
      phone: z.string().trim().max(30).optional().default(""),
      department_id: optUuid,
      employment_status: z.enum(["active", "on_leave", "left"]),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    full_name: v.full_name,
    title: v.title || null,
    email: v.email || null,
    phone: v.phone || null,
    department_id: v.department_id || null,
    employment_status: v.employment_status,
  };
  const { error } = id
    ? await supabase.from("employees").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("employees").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật nhân sự." : "Đã thêm nhân sự.");
}

export async function deleteEmployee(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được xóa.");
  const { error } = await supabase.from("employees").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa nhân sự.");
}

export async function registerEmployeeAsResource(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase.rpc("register_employee_as_resource", { p_employee: String(fd.get("id")) });
  if (error) return fail(dbMessage(error));
  return success("Đã đăng ký là nhân sự chủ chốt trong danh mục nguồn lực.");
}
