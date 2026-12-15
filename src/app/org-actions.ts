"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";

const orgSchema = z.object({
  name: z.string().trim().min(2, "Tên tổ chức cần ít nhất 2 ký tự.").max(200, "Tối đa 200 ký tự."),
  industry: z.string().trim().max(120).optional().default(""),
  employee_count_range: z.enum(["", "1-9", "10-49", "50-99", "100-249", "250+"]).optional().default(""),
});

export async function createOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = orgSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_organization", {
      p_name: parsed.data.name,
      p_industry: parsed.data.industry || undefined,
      p_employee_count_range: parsed.data.employee_count_range || undefined,
      p_is_demo: false,
    });
  if (error || !data) return fail(dbMessage(error), fd);
  redirect(`/${data.slug}/overview`);
}

/** LH Services' own workspace (kind = consultancy): leads, clients, packages, projects. */
export async function createConsultancy(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = orgSchema.pick({ name: true }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organization", { p_name: parsed.data.name, p_kind: "consultancy" });
  if (error || !data) return fail(dbMessage(error), fd);
  redirect(`/${data.slug}/overview`);
}

export async function createDemoOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_organization", {
      p_name: "Công ty TNHH Thương mại Vật liệu An Phát (Dữ liệu mẫu)",
      p_is_demo: true,
    });
  if (error || !data) return fail(dbMessage(error), fd);
  redirect(`/${data.slug}/overview`);
}

export async function acceptInvitation(_: ActionState, fd: FormData): Promise<ActionState> {
  const id = String(fd.get("invitation_id") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_invitation: id });
  if (error || !data) return fail(dbMessage(error));
  const { data: org } = await supabase.from("organizations").select("slug").eq("id", data).single();
  redirect(`/${org?.slug ?? ""}/overview`);
}

export async function updateOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const parsed = orgSchema
    .extend({
      tax_code: z.string().trim().max(20).optional().default(""),
      address: z.string().trim().max(300).optional().default(""),
      description: z.string().trim().max(2000).optional().default(""),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "manage");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị viên được sửa thông tin tổ chức.");
  const v = parsed.data;
  const { error } = await supabase
    .from("organizations")
    .update({
      name: v.name,
      industry: v.industry || null,
      employee_count_range: v.employee_count_range || null,
      tax_code: v.tax_code || null,
      address: v.address || null,
      description: v.description || null,
    })
    .eq("id", orgId);
  if (error) return fail(dbMessage(error), fd);
  return success("Đã cập nhật thông tin tổ chức.");
}

export async function inviteMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Email không hợp lệ."),
      role: z.enum(["admin", "editor", "viewer"], { message: "Chọn vai trò." }),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "manage");
  if (!allowed) return fail("Bạn không có quyền mời thành viên.");
  const { error } = await supabase
    .from("organization_invitations")
    .insert({ organization_id: orgId, email: parsed.data.email, role: parsed.data.role, invited_by: userId });
  if (error) return fail(error.code === "23505" ? "Email này đã có lời mời đang chờ." : dbMessage(error), fd);
  return success("Đã tạo lời mời. Người được mời đăng ký hoặc đăng nhập bằng email này để tham gia.");
}

export async function revokeInvitation(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "manage");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("organization_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã thu hồi lời mời.");
}

export async function changeMemberRole(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const role = z.enum(["owner", "admin", "editor", "viewer"]).safeParse(fd.get("role"));
  if (!role.success) return fail("Vai trò không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "manage");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase
    .from("memberships")
    .update({ role: role.data })
    .eq("id", String(fd.get("id")))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã cập nhật vai trò.");
}

export async function removeMember(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "manage");
  if (!allowed) return fail("Bạn không có quyền.");
  const { error } = await supabase.from("memberships").delete().eq("id", String(fd.get("id"))).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa thành viên khỏi tổ chức.");
}

export async function deleteDemoOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = String(fd.get("organization_id") ?? "");
  const { supabase } = await requireOrg(orgId, "manage");
  const { data, error } = await supabase.from("organizations").delete().eq("id", orgId).eq("is_demo", true).select("id");
  if (error) return fail(dbMessage(error));
  if (!data?.length) return fail("Chỉ Chủ sở hữu mới xóa được tổ chức dữ liệu mẫu.");
  redirect("/");
}
