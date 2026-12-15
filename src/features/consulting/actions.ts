"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";
import { moneyField, optDate, optText, optUuid, parseMoney } from "@/lib/parse";

const orgOf = (fd: FormData) => String(fd.get("organization_id") ?? "");
const idOf = (fd: FormData) => String(fd.get("id") ?? "");
const nn = (s: string | undefined | null) => (s === "" || s === undefined ? null : s);
const STAGES = ["discovery", "diagnosis", "architecture", "implementation", "verification", "handover"] as const;
const WORK_STAGES = ["discovery", "diagnosis", "architecture", "implementation", "verification"] as const;
const emailField = z.union([z.literal(""), z.string().trim().email("Email không hợp lệ.")]).optional().default("");

// ---------------------------------------------------------------------------
// LH workspace: leads, clients, packages
// ---------------------------------------------------------------------------
export async function saveLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      company_name: z.string().trim().min(2, "Nhập tên doanh nghiệp.").max(200),
      contact_name: optText(200),
      phone: optText(30),
      email: emailField,
      industry: optText(120),
      source: z.enum(["referral", "website", "event", "social", "partner", "outbound", "other"]),
      stage: z.enum(["new", "contacted", "qualified", "proposal", "lost"]),
      service_package_id: optUuid,
      estimated_value: moneyField(),
      next_action: optText(300),
      next_action_date: optDate,
      lost_reason: optText(500),
      notes: optText(),
    })
    .refine((v) => v.stage !== "lost" || v.lost_reason !== "", { path: ["lost_reason"], message: "Ghi lý do không thành." })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    company_name: v.company_name, contact_name: nn(v.contact_name), phone: nn(v.phone), email: nn(v.email),
    industry: nn(v.industry), source: v.source, stage: v.stage, service_package_id: nn(v.service_package_id),
    estimated_value: parseMoney(v.estimated_value), next_action: nn(v.next_action), next_action_date: nn(v.next_action_date),
    lost_reason: v.stage === "lost" ? nn(v.lost_reason) : null, notes: nn(v.notes),
  };
  const { error } = id
    ? await supabase.from("leads").update(row).eq("id", id).eq("organization_id", orgId).is("client_id", null)
    : await supabase.from("leads").insert({ ...row, organization_id: orgId, created_by: userId, owner_user_id: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật khách hàng tiềm năng." : "Đã thêm khách hàng tiềm năng.");
}

export async function setLeadStage(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const stage = String(fd.get("stage") ?? "");
  if (!["new", "contacted", "qualified", "proposal"].includes(stage)) return fail("Giai đoạn không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase.from("leads").update({ stage }).eq("id", idOf(fd)).eq("organization_id", orgId).is("client_id", null);
  if (error) return fail(dbMessage(error));
  return success("Đã chuyển giai đoạn.");
}

export async function convertLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ owner_email: emailField }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, slug } = await requireOrg(orgOf(fd), "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu, Quản trị hoặc Tư vấn viên LH được chuyển đổi.", fd);
  const { data, error } = await supabase.rpc("convert_lead", { p_lead: idOf(fd), p_owner_email: parsed.data.owner_email || undefined });
  if (error || !data) return fail(dbMessage(error), fd);
  redirect(`/${slug}/clients/${data}`);
}

export async function saveClient(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Nhập tên.").max(200),
      contact_name: optText(200),
      phone: optText(30),
      email: emailField,
      industry: optText(120),
      notes: optText(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const { error } = await supabase
    .from("clients")
    .update({ name: v.name, contact_name: nn(v.contact_name), phone: nn(v.phone), email: nn(v.email), industry: nn(v.industry), notes: nn(v.notes) })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error), fd);
  return success("Đã cập nhật khách hàng.");
}

export async function inviteClientOwner(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.string().trim().email("Email không hợp lệ.") }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const supabase = await createClient();
  const { error } = await supabase.rpc("invite_client_owner", { p_client: idOf(fd), p_email: parsed.data.email });
  if (error) return fail(dbMessage(error), fd);
  return success("Đã gửi lời mời. Chủ doanh nghiệp đăng nhập bằng email này để chấp nhận.");
}

export async function savePackage(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Nhập tên gói.").max(200),
      name_en: optText(200),
      description: optText(),
      default_duration_days: z.coerce.number({ message: "Nhập số ngày." }).int("Nhập số nguyên.").min(1, "Tối thiểu 1 ngày.").max(730, "Tối đa 730 ngày."),
      base_price: moneyField(),
      includes_audit: z.enum(["on", ""]).optional().default(""),
      active: z.enum(["on", ""]).optional().default(""),
      deliverables: z.string().max(5000).optional().default(""),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "manage");
  if (!allowed) return fail("Chỉ Chủ sở hữu hoặc Quản trị LH được cấu hình gói dịch vụ.", fd);
  const v = parsed.data;
  // one deliverable per line, optionally "Tên sản phẩm | giai đoạn"
  const templates = v.deliverables
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [title, stage] = l.split("|").map((x) => x.trim());
      return { title, stage: (STAGES as readonly string[]).includes(stage ?? "") ? stage : "diagnosis" };
    });
  const { error } = await supabase
    .from("service_packages")
    .update({
      name: v.name, name_en: nn(v.name_en), description: nn(v.description), default_duration_days: v.default_duration_days,
      base_price: parseMoney(v.base_price), includes_audit: v.includes_audit === "on", active: v.active === "on",
      deliverable_templates: templates,
    })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error), fd);
  return success("Đã cập nhật gói dịch vụ.");
}

export async function createProject(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      client_id: z.string().uuid("Chọn khách hàng."),
      service_package_id: z.string().uuid("Chọn gói dịch vụ."),
      name: z.string().trim().min(2, "Nhập tên dự án.").max(200),
      scope: optText(),
      objectives: optText(),
      budget: moneyField(),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày bắt đầu."),
      end_date: optDate,
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const v = parsed.data;
  if (v.end_date && v.end_date < v.start_date) return fail("Ngày kết thúc phải sau ngày bắt đầu.", fd);
  const { supabase, allowed } = await requireOrg(orgOf(fd), "govern");
  if (!allowed) return fail("Chỉ Chủ sở hữu, Quản trị hoặc Tư vấn viên LH được tạo dự án.", fd);
  const { data, error } = await supabase.rpc("create_project", {
    p_client: v.client_id, p_package: v.service_package_id, p_name: v.name, p_scope: v.scope || undefined,
    p_objectives: v.objectives || undefined, p_budget: parseMoney(v.budget) ?? undefined, p_start: v.start_date,
    p_end: v.end_date || undefined,
  });
  if (error || !data) return fail(dbMessage(error), fd);
  const { data: p } = await supabase.from("projects").select("organization:organizations!projects_organization_id_fkey(slug)").eq("id", data).single();
  redirect(`/${p?.organization?.slug}/projects/${data}`);
}

// ---------------------------------------------------------------------------
// Project workspace (client tenant)
// ---------------------------------------------------------------------------
async function projectSlug(projectId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("organization:organizations!projects_organization_id_fkey(slug)").eq("id", projectId).maybeSingle();
  return data?.organization?.slug ?? "";
}

export async function saveProject(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Nhập tên dự án.").max(200),
      scope: optText(),
      objectives: optText(),
      budget: moneyField(),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày bắt đầu."),
      end_date: optDate,
      status: z.enum(["active", "on_hold", "cancelled"]),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const v = parsed.data;
  if (v.end_date && v.end_date < v.start_date) return fail("Ngày kết thúc phải sau ngày bắt đầu.", fd);
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên của dự án được chỉnh sửa.", fd);
  const { error } = await supabase
    .from("projects")
    .update({ name: v.name, scope: nn(v.scope), objectives: nn(v.objectives), budget: parseMoney(v.budget), start_date: v.start_date, end_date: nn(v.end_date), status: v.status })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error), fd);
  return success("Đã cập nhật dự án.");
}

export async function setProjectStage(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const stage = String(fd.get("stage") ?? "");
  if (!(WORK_STAGES as readonly string[]).includes(stage)) return fail("Bàn giao dùng chức năng Bàn giao.");
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên của dự án được chuyển giai đoạn.");
  const { error } = await supabase.from("projects").update({ stage }).eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã chuyển giai đoạn dự án.");
}

export async function assignConsultant(_: ActionState, fd: FormData): Promise<ActionState> {
  const userId = String(fd.get("user_id") ?? "");
  if (!z.string().uuid().safeParse(userId).success) return fail("Chọn tư vấn viên.", fd);
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_consultant", { p_project: idOf(fd), p_user: userId });
  if (error) return fail(dbMessage(error), fd);
  return success("Đã thêm vào đội dự án và cấp quyền truy cập có thời hạn.");
}

export async function removeConsultant(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_consultant", { p_project: idOf(fd), p_user: String(fd.get("user_id") ?? "") });
  if (error) return fail(dbMessage(error));
  return success("Đã gỡ khỏi dự án.");
}

export async function setDiagnosticEdit(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_diagnostic_edit", {
    p_org: orgOf(fd), p_user: String(fd.get("user_id") ?? ""), p_allow: fd.get("allow") === "1",
  });
  if (error) return fail(dbMessage(error));
  return success(fd.get("allow") === "1" ? "Đã cho phép chỉnh sửa hồ sơ chẩn đoán." : "Đã chuyển về chỉ xem.");
}

export async function saveTask(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      project_id: z.string().uuid(),
      title: z.string().trim().min(1, "Nhập tên nhiệm vụ.").max(300),
      description: optText(),
      stage: z.enum(STAGES),
      status: z.enum(["todo", "in_progress", "blocked", "done"]),
      priority: z.coerce.number().int().min(1).max(5),
      due_date: optDate,
      assignee_user_id: optUuid,
      assignee_employee_id: optUuid,
      finding_id: optUuid,
      recommendation_id: optUuid,
      visible_to_client: z.enum(["on", ""]).optional().default(""),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa nhiệm vụ.", fd);
  const v = parsed.data;
  const row = {
    title: v.title, description: nn(v.description), stage: v.stage, status: v.status, priority: v.priority,
    due_date: nn(v.due_date), assignee_user_id: nn(v.assignee_user_id), assignee_employee_id: nn(v.assignee_employee_id),
    finding_id: nn(v.finding_id), recommendation_id: nn(v.recommendation_id), visible_to_client: v.visible_to_client === "on",
  };
  const { error } = id
    ? await supabase.from("tasks").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("tasks").insert({ ...row, organization_id: orgId, project_id: v.project_id, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật nhiệm vụ." : "Đã thêm nhiệm vụ.");
}

export async function setTaskStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const status = String(fd.get("status") ?? "");
  if (!["todo", "in_progress", "blocked", "done"].includes(status)) return fail("Trạng thái không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa nhiệm vụ.");
  const { error } = await supabase.from("tasks").update({ status }).eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã cập nhật nhiệm vụ.");
}

export async function deleteTask(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Bạn không có quyền xóa.");
  const { error, count } = await supabase.from("tasks").delete({ count: "exact" }).eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  if (!count) return fail("Chỉ tư vấn viên được xóa nhiệm vụ.");
  return success("Đã xóa nhiệm vụ.");
}

export async function saveDeliverable(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      project_id: z.string().uuid(),
      title: z.string().trim().min(1, "Nhập tên sản phẩm.").max(300),
      description: optText(),
      stage: z.enum(STAGES),
      due_date: optDate,
      status: z.enum(["planned", "in_progress", "submitted", "waived"]),
      document_id: optUuid,
      waived_reason: optText(500),
    })
    .refine((v) => v.status !== "waived" || v.waived_reason !== "", { path: ["waived_reason"], message: "Ghi lý do miễn trừ." })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên được quản lý sản phẩm bàn giao.", fd);
  const v = parsed.data;
  const row = {
    title: v.title, description: nn(v.description), stage: v.stage, due_date: nn(v.due_date), status: v.status,
    document_id: nn(v.document_id), waived_reason: v.status === "waived" ? nn(v.waived_reason) : null,
    submitted_at: v.status === "submitted" ? new Date().toISOString() : null,
  };
  const { error } = id
    ? await supabase.from("project_deliverables").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("project_deliverables").insert({ ...row, organization_id: orgId, project_id: v.project_id });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm bàn giao.");
}

export async function acceptDeliverable(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_deliverable", { p_deliverable: idOf(fd) });
  if (error) return fail(dbMessage(error));
  return success("Đã nghiệm thu sản phẩm.");
}

export async function saveAuditStep(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({ status: z.enum(["not_started", "in_progress", "done", "skipped"]), notes: optText() })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên cập nhật bước kiểm toán.", fd);
  const { error } = await supabase
    .from("audit_steps")
    .update({ status: parsed.data.status, notes: nn(parsed.data.notes) })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error), fd);
  return success("Đã cập nhật bước kiểm toán.");
}

export async function saveMeeting(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      project_id: z.string().uuid(),
      title: z.string().trim().min(1, "Nhập tiêu đề.").max(300),
      kind: z.enum(["interview", "workshop", "observation", "review", "handover"]),
      held_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày."),
      participants: optText(500),
      notes: optText(10000),
      audit_step_no: z.union([z.literal(""), z.coerce.number().int().min(1).max(10)]).optional().default(""),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, role, userId } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên ghi biên bản.", fd);
  const v = parsed.data;
  const row = {
    title: v.title, kind: v.kind, held_on: v.held_on, participants: nn(v.participants), notes: nn(v.notes),
    audit_step_no: v.audit_step_no === "" ? null : v.audit_step_no,
  };
  const { error } = id
    ? await supabase.from("meetings").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("meetings").insert({ ...row, organization_id: orgId, project_id: v.project_id, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật biên bản." : "Đã ghi biên bản.");
}

/** Interview and observation notes become evidence (unverified, consultant-only until shared). */
export async function meetingToEvidence(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên.");
  const { data: m } = await supabase.from("meetings").select("*").eq("id", idOf(fd)).eq("organization_id", orgId).single();
  if (!m) return fail("Không tìm thấy biên bản.");
  const { data: existing } = await supabase.from("evidence").select("id").eq("meeting_id", m.id).limit(1);
  if (existing?.length) return fail("Biên bản này đã được ghi nhận thành bằng chứng.");
  const sourceType = m.kind === "interview" ? "interview" : m.kind === "observation" ? "observation" : "meeting";
  const { data: evId, error } = await supabase.rpc("save_evidence", {
    p_org: orgId,
    p_id: null as unknown as string,
    p: {
      title: m.title,
      description: m.notes ?? "",
      source_type: sourceType,
      source_description: `Biên bản ${m.code} ngày ${m.held_on}${m.participants ? ` · ${m.participants}` : ""}`,
      collected_at: m.held_on,
      verification_status: "unverified",
      basis: "actual",
    },
  });
  if (error || !evId) return fail(dbMessage(error));
  const { error: e2 } = await supabase.from("evidence").update({ meeting_id: m.id, project_id: m.project_id, visibility: "internal" }).eq("id", evId);
  if (e2) return fail(dbMessage(e2));
  return success("Đã tạo bằng chứng (chưa kiểm chứng, nội bộ) từ biên bản.");
}

export async function generateReport(_: ActionState, fd: FormData): Promise<ActionState> {
  const projectId = String(fd.get("project_id") ?? "");
  const summary = String(fd.get("executive_summary") ?? "").trim();
  if (summary.length < 10) return fail("Viết tóm tắt điều hành (ít nhất 10 ký tự).", fd);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_report", { p_project: projectId, p_summary: summary });
  if (error || !data) return fail(dbMessage(error), fd);
  redirect(`/${await projectSlug(projectId)}/projects/${projectId}/reports/${data}`);
}

export async function publishReport(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_report", { p_report: idOf(fd) });
  if (error) return fail(dbMessage(error));
  return success("Đã phát hành báo cáo cho khách hàng.");
}

export async function deleteReport(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const projectId = String(fd.get("project_id") ?? "");
  const { supabase, allowed } = await requireOrg(orgId, "govern");
  if (!allowed) return fail("Bạn không có quyền xóa.");
  const { error, count } = await supabase.from("reports").delete({ count: "exact" }).eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  if (!count) return fail("Chỉ xóa được bản nháp.");
  redirect(`/${await projectSlug(projectId)}/projects/${projectId}/reports`);
}

const LINKABLE = ["findings", "evidence", "recommendations", "decisions", "outcomes", "documents"] as const;
type Linkable = (typeof LINKABLE)[number];

export async function linkRecord(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const table = String(fd.get("table") ?? "") as Linkable;
  if (!LINKABLE.includes(table)) return fail("Loại hồ sơ không hợp lệ.");
  const recordId = String(fd.get("record_id") ?? "");
  if (!z.string().uuid().safeParse(recordId).success) return fail("Chọn hồ sơ.", fd);
  const projectId = String(fd.get("project_id") ?? "");
  const unlink = fd.get("unlink") === "1";
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên gắn hồ sơ vào dự án.", fd);
  const { error, count } = await supabase
    .from(table)
    .update({ project_id: unlink ? null : projectId }, { count: "exact" })
    .eq("id", recordId)
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error), fd);
  if (!count) return fail("Không cập nhật được hồ sơ này.", fd);
  return success(unlink ? "Đã gỡ hồ sơ khỏi dự án." : "Đã gắn hồ sơ vào dự án.");
}

export async function setVisibility(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const table = String(fd.get("table") ?? "");
  if (!["findings", "evidence", "recommendations"].includes(table)) return fail("Loại hồ sơ không hợp lệ.");
  const value = fd.get("visibility") === "internal" ? "internal" : "client";
  const { supabase, allowed, role } = await requireOrg(orgId, "govern");
  if (!allowed || role !== "consultant") return fail("Chỉ tư vấn viên.");
  const { error } = await supabase
    .from(table as "findings" | "evidence" | "recommendations")
    .update({ visibility: value })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success(value === "client" ? "Khách hàng đã xem được hồ sơ này." : "Đã chuyển về nội bộ tư vấn.");
}

export async function handoverProject(_: ActionState, fd: FormData): Promise<ActionState> {
  const projectId = idOf(fd);
  const note = String(fd.get("handover_note") ?? "").trim();
  if (note.length < 5) return fail("Ghi rõ nội dung bàn giao.", fd);
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("consultancy_org_id").eq("id", projectId).single();
  const { data: lh } = await supabase.from("organizations").select("slug").eq("id", p?.consultancy_org_id ?? "").maybeSingle();
  const { error } = await supabase.rpc("handover_project", { p_project: projectId, p_note: note });
  if (error) return fail(dbMessage(error), fd);
  // the consultant's access to the client workspace ends here
  redirect(lh ? `/${lh.slug}/projects?handover=${projectId}` : "/onboarding");
}
