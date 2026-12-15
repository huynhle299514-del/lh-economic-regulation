"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOrg } from "@/lib/org";
import { dbMessage, fail, success, zodFail, type ActionState } from "@/lib/actions";
import { basisEnum, moneyField, optDate, optText, optUuid, parseMoney, parseQty, qtyField } from "@/lib/parse";

const orgOf = (fd: FormData) => String(fd.get("organization_id") ?? "");
const idOf = (fd: FormData) => String(fd.get("id") ?? "");
const nn = (s: string) => (s === "" ? null : s);

// ---------------------------------------------------------------------------
// Master data
// ---------------------------------------------------------------------------
const partyBase = {
  name: z.string().trim().min(1, "Nhập tên.").max(200),
  tax_code: optText(30),
  contact_name: optText(200),
  phone: optText(30),
  email: z.union([z.literal(""), z.string().trim().email("Email không hợp lệ.")]).optional().default(""),
  address: optText(500),
  resource_id: optUuid,
  notes: optText(),
};

export async function saveSupplier(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      ...partyBase,
      category: optText(100),
      payment_terms_days: z.coerce.number({ message: "Nhập số ngày." }).int("Nhập số nguyên.").min(0, "Không âm.").max(365, "Tối đa 365 ngày."),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    name: v.name, tax_code: nn(v.tax_code), contact_name: nn(v.contact_name), phone: nn(v.phone), email: nn(v.email),
    address: nn(v.address), category: nn(v.category), payment_terms_days: v.payment_terms_days,
    resource_id: nn(v.resource_id), notes: nn(v.notes),
  };
  const { error } = id
    ? await supabase.from("suppliers").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("suppliers").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(error.code === "23505" ? "Đã có nhà cung cấp cùng tên." : dbMessage(error), fd);
  return success(id ? "Đã cập nhật nhà cung cấp." : "Đã thêm nhà cung cấp.");
}

export async function saveCustomer(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      ...partyBase,
      segment: z.enum(["contractor", "retailer", "developer", "individual", "other"]),
      credit_terms_days: z.coerce.number({ message: "Nhập số ngày." }).int("Nhập số nguyên.").min(0, "Không âm.").max(365, "Tối đa 365 ngày."),
      credit_limit: moneyField(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    name: v.name, tax_code: nn(v.tax_code), contact_name: nn(v.contact_name), phone: nn(v.phone), email: nn(v.email),
    address: nn(v.address), segment: v.segment, credit_terms_days: v.credit_terms_days,
    credit_limit: parseMoney(v.credit_limit), resource_id: nn(v.resource_id), notes: nn(v.notes),
  };
  const { error } = id
    ? await supabase.from("customers").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("customers").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(error.code === "23505" ? "Đã có khách hàng cùng tên." : dbMessage(error), fd);
  return success(id ? "Đã cập nhật khách hàng." : "Đã thêm khách hàng.");
}

export async function saveProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Nhập tên sản phẩm.").max(200),
      sku: optText(50),
      category: optText(100),
      unit: z.string().trim().min(1, "Nhập đơn vị tính.").max(30),
      standard_cost: moneyField(),
      list_price: moneyField(),
      reorder_point: qtyField(),
      lead_time_days: z.union([z.literal(""), z.coerce.number().int("Nhập số nguyên.").min(0).max(365)]).optional().default(""),
      resource_id: optUuid,
      notes: optText(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const rop = parseQty(v.reorder_point);
  if (rop !== null && rop < 0) return { ...fail("Vui lòng kiểm tra lại.", fd), fieldErrors: { reorder_point: "Không âm." } };
  const row = {
    name: v.name, sku: nn(v.sku), category: nn(v.category), unit: v.unit,
    standard_cost: parseMoney(v.standard_cost), list_price: parseMoney(v.list_price), reorder_point: rop ?? 0,
    lead_time_days: v.lead_time_days === "" ? null : v.lead_time_days, resource_id: nn(v.resource_id), notes: nn(v.notes),
  };
  const { error } = id
    ? await supabase.from("products").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("products").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(error.code === "23505" ? "Mã hàng (SKU) đã tồn tại." : dbMessage(error), fd);
  return success(id ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm.");
}

export async function saveWarehouse(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({ name: z.string().trim().min(1, "Nhập tên kho.").max(200), location: optText(300), department_id: optUuid, resource_id: optUuid })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = { name: v.name, location: nn(v.location), department_id: nn(v.department_id), resource_id: nn(v.resource_id) };
  const { error } = id
    ? await supabase.from("warehouses").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("warehouses").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(error.code === "23505" ? "Đã có kho cùng tên." : dbMessage(error), fd);
  return success(id ? "Đã cập nhật kho." : "Đã thêm kho.");
}

const ARCHIVABLE = ["suppliers", "customers", "products", "warehouses", "processes", "kpis", "bottlenecks"] as const;
type Archivable = (typeof ARCHIVABLE)[number];

export async function archiveRecord(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const table = String(fd.get("table")) as Archivable;
  if (!ARCHIVABLE.includes(table)) return fail("Không hợp lệ.");
  const restore = fd.get("restore") === "1";
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase
    .from(table)
    .update({ archived_at: restore ? null : new Date().toISOString() })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success(restore ? "Đã khôi phục." : "Đã lưu trữ. Dữ liệu lịch sử vẫn được giữ nguyên.");
}

const DELETABLE = [...ARCHIVABLE, "transactions", "financial_records", "inventory_movements"] as const;
export async function deleteRecord(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const table = String(fd.get("table")) as (typeof DELETABLE)[number];
  if (!DELETABLE.includes(table)) return fail("Không hợp lệ.");
  const need = table === "inventory_movements" ? "write" : "govern";
  const { supabase, allowed, slug } = await requireOrg(orgId, need);
  if (!allowed) return fail("Chỉ Chủ sở hữu, Quản trị viên hoặc Tư vấn được xóa.");
  const { error, count } = await supabase.from(table).delete({ count: "exact" }).eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  if (!count) return fail("Không xóa được bản ghi này.");
  const back = String(fd.get("redirect_to") ?? "");
  if (back) redirect(`/${slug}/${back}`);
  return success("Đã xóa.");
}

// ---------------------------------------------------------------------------
// Purchases and sales
// ---------------------------------------------------------------------------
export async function saveTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      txn_type: z.enum(["purchase", "sale"]),
      party_id: z.string().uuid("Chọn đối tác."),
      department_id: optUuid,
      document_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày chứng từ."),
      due_date: optDate,
      settled_date: optDate,
      status: z.enum(["draft", "confirmed", "cancelled"]),
      basis: basisEnum,
      external_ref: optText(100),
      notes: optText(),
    })
    .refine((v) => !v.due_date || v.due_date >= v.document_date, { message: "Hạn thanh toán không được trước ngày chứng từ.", path: ["due_date"] })
    .refine((v) => !v.settled_date || v.settled_date >= v.document_date, { message: "Ngày thanh toán không được trước ngày chứng từ.", path: ["settled_date"] })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);

  const lineIds = fd.getAll("line_id").map(String);
  const products = fd.getAll("line_product").map(String);
  const warehouses = fd.getAll("line_warehouse").map(String);
  const qtys = fd.getAll("line_qty").map(String);
  const prices = fd.getAll("line_price").map(String);
  const lines: { id: string; product_id: string; warehouse_id: string; quantity: number; unit_price: number }[] = [];
  for (let i = 0; i < products.length; i++) {
    if (!products[i] && !qtys[i] && !prices[i]) continue; // blank row
    const q = parseQty(qtys[i]);
    const p = parseMoney(prices[i]);
    if (!products[i]) return { ...fail(`Dòng ${i + 1}: chọn sản phẩm.`, fd), fieldErrors: { lines: `Dòng ${i + 1}: chọn sản phẩm.` } };
    if (!warehouses[i]) return { ...fail(`Dòng ${i + 1}: chọn kho.`, fd), fieldErrors: { lines: `Dòng ${i + 1}: chọn kho.` } };
    if (q === null || Number.isNaN(q) || q <= 0)
      return { ...fail(`Dòng ${i + 1}: số lượng phải lớn hơn 0.`, fd), fieldErrors: { lines: `Dòng ${i + 1}: số lượng phải lớn hơn 0.` } };
    if (p === null || Number.isNaN(p) || p < 0)
      return { ...fail(`Dòng ${i + 1}: nhập đơn giá.`, fd), fieldErrors: { lines: `Dòng ${i + 1}: nhập đơn giá.` } };
    lines.push({ id: lineIds[i] ?? "", product_id: products[i], warehouse_id: warehouses[i], quantity: q, unit_price: p });
  }
  if (!lines.length) return { ...fail("Thêm ít nhất một dòng hàng.", fd), fieldErrors: { lines: "Thêm ít nhất một dòng hàng." } };

  const { supabase, allowed, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const { data, error } = await supabase.rpc("save_transaction", {
    p_org: orgId,
    p_id: (id || null) as string,
    p: parsed.data,
    p_lines: lines,
  });
  if (error) return fail(dbMessage(error), fd);
  redirect(`/${slug}/data/transactions/${data}`);
}

export async function settleTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z.object({ settled_date: optDate }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase
    .from("transactions")
    .update({ settled_date: nn(parsed.data.settled_date) })
    .eq("id", idOf(fd))
    .eq("organization_id", orgId);
  if (error) return fail(dbMessage(error), fd);
  return success(parsed.data.settled_date ? "Đã ghi nhận thanh toán." : "Đã bỏ ghi nhận thanh toán.");
}

export async function setTransactionStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const status = z.enum(["draft", "confirmed", "cancelled"]).safeParse(fd.get("status"));
  if (!status.success) return fail("Trạng thái không hợp lệ.");
  const { supabase, allowed } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.");
  const { error } = await supabase.from("transactions").update({ status: status.data }).eq("id", idOf(fd)).eq("organization_id", orgId);
  if (error) return fail(dbMessage(error));
  return success(status.data === "cancelled" ? "Đã hủy giao dịch; tồn kho đã được hoàn lại." : status.data === "confirmed" ? "Đã ghi nhận giao dịch." : "Đã chuyển về nháp.");
}

// ---------------------------------------------------------------------------
// Inventory movements (opening balances and stock-count adjustments)
// ---------------------------------------------------------------------------
export async function saveMovement(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const parsed = z
    .object({
      product_id: z.string().uuid("Chọn sản phẩm."),
      warehouse_id: z.string().uuid("Chọn kho."),
      movement_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày."),
      reason: z.enum(["opening", "adjustment", "return"]),
      quantity: z.string().min(1, "Nhập số lượng.").refine((v) => { const n = parseQty(v); return n !== null && !Number.isNaN(n) && n !== 0; }, "Số lượng khác 0; dùng số âm để giảm tồn."),
      unit_cost: moneyField(),
      notes: optText(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  let unitCost = parseMoney(v.unit_cost);
  if (unitCost === null) {
    const { data: p } = await supabase.from("products").select("standard_cost").eq("id", v.product_id).single();
    unitCost = Number(p?.standard_cost ?? 0);
  }
  const { error } = await supabase.from("inventory_movements").insert({
    organization_id: orgId, product_id: v.product_id, warehouse_id: v.warehouse_id, movement_date: v.movement_date,
    quantity: parseQty(v.quantity)!, unit_cost: unitCost, reason: v.reason, notes: nn(v.notes), created_by: userId,
  });
  if (error) return fail(dbMessage(error), fd);
  return success("Đã ghi nhận biến động tồn kho.");
}

// ---------------------------------------------------------------------------
// Financial records
// ---------------------------------------------------------------------------
export async function saveFinancialRecord(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const id = idOf(fd);
  const parsed = z
    .object({
      metric: z.enum(["revenue", "cogs", "purchases", "accounts_receivable", "accounts_payable", "inventory_value", "cash", "operating_expense"]),
      period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày bắt đầu."),
      period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày kết thúc."),
      amount: z.string().min(1, "Nhập số tiền.").refine((v) => !Number.isNaN(parseMoney(v)), "Nhập số tiền hợp lệ."),
      basis: basisEnum,
      evidence_id: optUuid,
      notes: optText(),
    })
    .refine((v) => v.period_end >= v.period_start, { message: "Ngày kết thúc phải sau ngày bắt đầu.", path: ["period_end"] })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodFail(parsed.error, fd);
  const { supabase, allowed, userId } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền chỉnh sửa.", fd);
  const v = parsed.data;
  const row = {
    metric: v.metric, period_start: v.period_start, period_end: v.period_end, amount: parseMoney(v.amount)!,
    basis: v.basis, evidence_id: nn(v.evidence_id), notes: nn(v.notes),
  };
  const { error } = id
    ? await supabase.from("financial_records").update(row).eq("id", id).eq("organization_id", orgId)
    : await supabase.from("financial_records").insert({ ...row, organization_id: orgId, created_by: userId });
  if (error) return fail(dbMessage(error), fd);
  return success(id ? "Đã cập nhật số liệu." : "Đã thêm số liệu tài chính.");
}

// ---------------------------------------------------------------------------
// Signals → evidence + draft finding
// ---------------------------------------------------------------------------
export async function createFindingFromSignal(_: ActionState, fd: FormData): Promise<ActionState> {
  const orgId = orgOf(fd);
  const key = String(fd.get("signal_key") ?? "");
  if (!key) return fail("Thiếu tín hiệu.");
  const { supabase, allowed, slug } = await requireOrg(orgId, "write");
  if (!allowed) return fail("Bạn không có quyền ghi nhận phát hiện.");
  const { data, error } = await supabase.rpc("create_finding_from_signal", { p_org: orgId, p_signal_key: key });
  if (error) return fail(dbMessage(error));
  if (fd.get("open") === "1") redirect(`/${slug}/findings/${data}`);
  return success("Đã tạo phát hiện (giả thuyết) kèm bằng chứng số liệu. Hãy kiểm chứng trước khi dùng làm căn cứ.");
}
