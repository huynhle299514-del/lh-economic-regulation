"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";
import { basisEnum, moneyField, optDate, optText, optUuid, parseMoney, parseQty, qtyField } from "@/lib/parse";

const orgOf = (fd: FormData) => String(fd.get("organization_id") ?? "");
const idOf = (fd: FormData) => String(fd.get("id") ?? "");
const nn = (s: string) => (s === "" ? null : s);
const level = z.coerce.number().int().min(1).max(5);

// ---------------------------------------------------------------------------
// Bottleneck registry
// ---------------------------------------------------------------------------
export async function saveBottleneck(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      title: z.string().trim().min(1, "Nhập tên điểm nghẽn.").max(300),
      description: optText(),
      area: z.enum(["approval", "capacity", "information", "inventory", "cash", "people", "process", "supplier", "customer", "other"]),
      process_id: optUuid,
      department_id: optUuid,
      resource_id: optUuid,
      owner_employee_id: optUuid,
      queue_size: qtyField(),
      avg_delay_days: qtyField(),
      impact_amount: moneyField(),
      impact_basis: z.union([z.literal(""), basisEnum]).optional().default(""),
      measurement_basis: basisEnum,
      measured_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày đo."),
      severity: level,
      status: z.enum(["open", "monitoring", "resolved"]),
    })
    .refine((v) => !v.impact_amount || v.impact_basis !== "", { message: "Cho biết giá trị này là thực tế hay ước tính.", path: ["impact_basis"] })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const amount = parseMoney(v.impact_amount);
  const row = {
    title: v.title, description: nn(v.description), area: v.area, process_id: nn(v.process_id), department_id: nn(v.department_id),
    resource_id: nn(v.resource_id), owner_employee_id: nn(v.owner_employee_id), queue_size: parseQty(v.queue_size),
    avg_delay_days: parseQty(v.avg_delay_days), impact_amount: amount, impact_basis: amount === null ? null : nn(v.impact_basis),
    measurement_basis: v.measurement_basis, measured_at: v.measured_at, severity: v.severity, status: v.status,
  };
  const { error } = id
    ? await supabase.from("bottlenecks").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("bottlenecks").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật điểm nghẽn." : "Đã đăng ký điểm nghẽn.");
}

export async function bottleneckToFinding(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const { supabase, allowed, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền ghi nhận phát hiện.");
  const { data, error } = await supabase.rpc("create_finding_from_bottleneck", { p_org: orgId, p_bottleneck: idOf(fd) });
  if (error) return fail(dbMessage(error));
  redirect(`/${slug}/findings/${data}`);
}

// ---------------------------------------------------------------------------
// Processes, steps, RACI
// ---------------------------------------------------------------------------
export async function saveProcess(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Nhập tên quy trình.").max(200),
      description: optText(),
      department_id: optUuid,
      owner_employee_id: optUuid,
      resource_id: optUuid,
      criticality: level,
      target_cycle_days: qtyField(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    name: v.name, description: nn(v.description), department_id: nn(v.department_id), owner_employee_id: nn(v.owner_employee_id),
    resource_id: nn(v.resource_id), criticality: v.criticality, target_cycle_days: parseQty(v.target_cycle_days),
  };
  if (id) {
    const { error } = await supabase.from("processes").update(row).eq("id", id).eq("organization_id", orgId);
    if (error) return fail(dbMessage(error), fd);
    return success("Đã cập nhật quy trình.");
  }
  const { data, error } = await supabase.from("processes").insert({ ...row, organization_id: orgId, created_by: userId }).select("id").single();
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/organization/processes/${data.id}`);
}

export async function saveStep(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      process_id: z.string().uuid(),
      seq: z.coerce.number({ message: "Nhập số thứ tự." }).int().min(1, "Từ 1 đến 99.").max(99, "Từ 1 đến 99."),
      name: z.string().trim().min(1, "Nhập tên bước.").max(200),
      expected_output: optText(500),
      department_id: optUuid,
      sla_days: qtyField(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = { seq: v.seq, name: v.name, expected_output: nn(v.expected_output), department_id: nn(v.department_id), sla_days: parseQty(v.sla_days) };
  const { error } = id
    ? await supabase.from("process_steps").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("process_steps").insert({ ...row, process_id: v.process_id, organization_id: orgId });
  if (error) return fail(error.code === "23505" ? "Đã có bước với số thứ tự này." : dbMessage(error), fd);
  return success(id ? "Đã cập nhật bước." : "Đã thêm bước.");
}

export async function deleteStep(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase.from("process_steps").delete().eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa bước.");
}

export async function addResponsibility(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      process_id: z.string().uuid(),
      process_step_id: optUuid,
      employee_id: z.string().uuid("Chọn nhân sự."),
      raci_role: z.enum(["R", "A", "C", "I"]),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const { error } = await supabase.from("responsibilities").insert({
    organization_id: orgId, process_id: v.process_id, process_step_id: nn(v.process_step_id), employee_id: v.employee_id, raci_role: v.raci_role,
  });
  if (error) {
    if (error.code === "23505")
      return fail(
        error.message.includes("one_a") ? "Mỗi quy trình (hoặc mỗi bước) chỉ có một người Chịu trách nhiệm cuối (A)." : "Người này đã có vai trò đó.",
        fd,
      );
    return fail(dbMessage(error), fd);
  }
  return success("Đã gán trách nhiệm.");
}

export async function removeResponsibility(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase.from("responsibilities").delete().eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã bỏ gán.");
}

// ---------------------------------------------------------------------------
// KPIs
// ---------------------------------------------------------------------------
export async function saveKpi(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Nhập tên chỉ số.").max(200),
      description: optText(),
      unit: z.string().trim().max(20).optional().default(""),
      direction: z.enum(["higher_better", "lower_better"]),
      target: qtyField("Nhập mục tiêu hợp lệ."),
      frequency: z.enum(["weekly", "monthly", "quarterly"]),
      owner_employee_id: optUuid,
      department_id: optUuid,
      process_id: optUuid,
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    name: v.name, description: nn(v.description), unit: v.unit, direction: v.direction, target: parseQty(v.target), frequency: v.frequency,
    owner_employee_id: nn(v.owner_employee_id), department_id: nn(v.department_id), process_id: nn(v.process_id),
  };
  const { error } = id
    ? await supabase.from("kpis").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("kpis").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật chỉ số." : "Đã thêm chỉ số.");
}

export async function saveKpiValue(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      kpi_id: z.string().uuid(),
      period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày bắt đầu kỳ."),
      period_end: optDate,
      value: z.string().min(1, "Nhập giá trị.").refine((s) => { const n = parseQty(s); return n !== null && !Number.isNaN(n); }, "Nhập số hợp lệ."),
      basis: basisEnum,
      evidence_id: optUuid,
      notes: optText(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const v = parsed.data;
  const end = v.period_end || v.period_start;
  if (end < v.period_start) return { ...fail("Vui lòng kiểm tra lại.", fd), fieldErrors: { period_end: "Ngày kết thúc phải sau ngày bắt đầu." } };
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const { error } = await supabase.from("kpi_values").upsert(
    {
      organization_id: orgId, kpi_id: v.kpi_id, period_start: v.period_start, period_end: end, value: parseQty(v.value)!,
      basis: v.basis, evidence_id: nn(v.evidence_id), notes: nn(v.notes), created_by: userId,
    },
    { onConflict: "kpi_id,period_start" },
  );
  if (error) return fail(dbMessage(error), fd);
  return success("Đã ghi nhận giá trị chỉ số.");
}

export async function deleteKpiValue(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase.from("kpi_values").delete().eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success("Đã xóa giá trị.");
}
