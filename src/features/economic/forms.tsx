"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { ActionForm, FormDialog, SelectField, SubmitButton, TextField, useFormState } from "@/components/forms";
import { basis, financialMetric, segments, txnStatus } from "@/lib/labels";
import { fmtNumber } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import {
  saveCustomer,
  saveFinancialRecord,
  saveMovement,
  saveProduct,
  saveSupplier,
  saveTransaction,
  saveWarehouse,
  settleTransaction,
} from "./actions";

type Opt = { value: string; label: string };
const basisOptions = Object.entries(basis).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }));
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const money = (v: number | null | undefined) => (v === null || v === undefined ? "" : fmtNumber(v));

function EditTrigger({ label }: { label: string }) {
  return (
    <Button variant="ghost" size="icon" aria-label={`Sửa ${label}`}>
      <Pencil />
    </Button>
  );
}

export function SupplierDialog({ orgId, row, resources }: { orgId: string; row?: Tables<"suppliers">; resources: Opt[] }) {
  return (
    <FormDialog
      wide
      title={row ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}
      action={saveSupplier}
      trigger={row ? <EditTrigger label={row.name} /> : <Button size="sm"><Plus /> Thêm nhà cung cấp</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên nhà cung cấp" required defaultValue={row?.name} className="sm:col-span-2" />
        <TextField name="category" label="Nhóm hàng cung cấp" defaultValue={row?.category} placeholder="VD: Xi măng" />
        <TextField name="payment_terms_days" label="Điều khoản thanh toán (ngày)" type="number" required defaultValue={row?.payment_terms_days ?? 30} />
        <TextField name="tax_code" label="Mã số thuế" defaultValue={row?.tax_code} />
        <TextField name="contact_name" label="Người liên hệ" defaultValue={row?.contact_name} />
        <TextField name="phone" label="Điện thoại" defaultValue={row?.phone} />
        <TextField name="email" label="Email" type="email" defaultValue={row?.email} />
        <TextField name="address" label="Địa chỉ" defaultValue={row?.address} className="sm:col-span-2" />
        <SelectField
          name="resource_id"
          label="Gắn với nguồn lực chiến lược"
          hint="Liên kết để rủi ro nhà cung cấp hiện trong Nguồn lực chiến lược."
          options={resources}
          defaultValue={row?.resource_id}
          emptyLabel="— Không gắn —"
          className="sm:col-span-2"
        />
        <TextField name="notes" label="Ghi chú" multiline defaultValue={row?.notes} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function CustomerDialog({ orgId, row, resources }: { orgId: string; row?: Tables<"customers">; resources: Opt[] }) {
  return (
    <FormDialog
      wide
      title={row ? "Sửa khách hàng" : "Thêm khách hàng"}
      action={saveCustomer}
      trigger={row ? <EditTrigger label={row.name} /> : <Button size="sm"><Plus /> Thêm khách hàng</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên khách hàng" required defaultValue={row?.name} className="sm:col-span-2" />
        <SelectField
          name="segment"
          label="Phân loại"
          required
          options={Object.entries(segments).map(([k, v]) => ({ value: k, label: v.vi }))}
          defaultValue={row?.segment ?? "other"}
        />
        <TextField name="credit_terms_days" label="Thời hạn công nợ (ngày)" type="number" required defaultValue={row?.credit_terms_days ?? 30} />
        <TextField name="credit_limit" label="Hạn mức công nợ (VND)" defaultValue={money(row?.credit_limit)} placeholder="VD: 500.000.000" />
        <TextField name="tax_code" label="Mã số thuế" defaultValue={row?.tax_code} />
        <TextField name="contact_name" label="Người liên hệ" defaultValue={row?.contact_name} />
        <TextField name="phone" label="Điện thoại" defaultValue={row?.phone} />
        <TextField name="email" label="Email" type="email" defaultValue={row?.email} />
        <TextField name="address" label="Địa chỉ" defaultValue={row?.address} />
        <SelectField
          name="resource_id"
          label="Gắn với nguồn lực chiến lược"
          options={resources}
          defaultValue={row?.resource_id}
          emptyLabel="— Không gắn —"
          className="sm:col-span-2"
        />
        <TextField name="notes" label="Ghi chú" multiline defaultValue={row?.notes} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function ProductDialog({ orgId, row, resources }: { orgId: string; row?: Tables<"products">; resources: Opt[] }) {
  return (
    <FormDialog
      wide
      title={row ? "Sửa sản phẩm" : "Thêm sản phẩm"}
      action={saveProduct}
      trigger={row ? <EditTrigger label={row.name} /> : <Button size="sm"><Plus /> Thêm sản phẩm</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên sản phẩm" required defaultValue={row?.name} className="sm:col-span-2" />
        <TextField name="sku" label="Mã hàng (SKU)" defaultValue={row?.sku} placeholder="VD: XM-PCB40" />
        <TextField name="category" label="Nhóm hàng" defaultValue={row?.category} placeholder="VD: Xi măng" />
        <TextField name="unit" label="Đơn vị tính" required defaultValue={row?.unit ?? ""} placeholder="VD: bao, cây, thùng" />
        <TextField name="reorder_point" label="Điểm đặt hàng lại" hint="Cảnh báo thiếu hàng khi tồn bằng hoặc dưới mức này." defaultValue={row ? fmtNumber(row.reorder_point) : ""} />
        <TextField name="standard_cost" label="Giá vốn tham khảo (VND)" defaultValue={money(row?.standard_cost)} />
        <TextField name="list_price" label="Giá bán niêm yết (VND)" defaultValue={money(row?.list_price)} />
        <TextField name="lead_time_days" label="Thời gian giao hàng của NCC (ngày)" type="number" defaultValue={row?.lead_time_days} />
        <SelectField name="resource_id" label="Gắn với nguồn lực chiến lược" options={resources} defaultValue={row?.resource_id} emptyLabel="— Không gắn —" />
      </div>
    </FormDialog>
  );
}

export function WarehouseDialog({
  orgId,
  row,
  resources,
  departments,
}: {
  orgId: string;
  row?: Tables<"warehouses">;
  resources: Opt[];
  departments: Opt[];
}) {
  return (
    <FormDialog
      title={row ? "Sửa kho" : "Thêm kho"}
      action={saveWarehouse}
      trigger={row ? <EditTrigger label={row.name} /> : <Button size="sm"><Plus /> Thêm kho</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <TextField name="name" label="Tên kho" required defaultValue={row?.name} />
      <TextField name="location" label="Địa điểm" defaultValue={row?.location} />
      <SelectField name="department_id" label="Bộ phận quản lý" options={departments} defaultValue={row?.department_id} emptyLabel="— Không ghi —" />
      <SelectField name="resource_id" label="Gắn với nguồn lực chiến lược" options={resources} defaultValue={row?.resource_id} emptyLabel="— Không gắn —" />
    </FormDialog>
  );
}

export function MovementDialog({ orgId, products, warehouses }: { orgId: string; products: Opt[]; warehouses: Opt[] }) {
  return (
    <FormDialog
      title="Ghi nhận tồn đầu kỳ / điều chỉnh kiểm kê"
      description="Nhập mua và xuất bán được ghi tự động từ chứng từ. Ở đây chỉ nhập số dư đầu kỳ, chênh lệch kiểm kê hoặc hàng trả lại."
      action={saveMovement}
      trigger={<Button size="sm" variant="outline"><Plus /> Tồn đầu kỳ / điều chỉnh</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <SelectField
        name="reason"
        label="Loại"
        required
        options={[
          { value: "opening", label: "Số dư đầu kỳ" },
          { value: "adjustment", label: "Điều chỉnh kiểm kê" },
          { value: "return", label: "Hàng trả lại" },
        ]}
        defaultValue="opening"
      />
      <SelectField name="product_id" label="Sản phẩm" required options={products} emptyLabel="— Chọn —" />
      <SelectField name="warehouse_id" label="Kho" required options={warehouses} emptyLabel="— Chọn —" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="movement_date" label="Ngày" type="date" required defaultValue={today()} />
        <TextField name="quantity" label="Số lượng" required hint="Số âm để giảm tồn." />
      </div>
      <TextField name="unit_cost" label="Đơn giá vốn (VND)" hint="Để trống sẽ dùng giá vốn tham khảo của sản phẩm." />
      <TextField name="notes" label="Ghi chú" defaultValue="" />
    </FormDialog>
  );
}

export function FinancialRecordDialog({ orgId, row, evidence }: { orgId: string; row?: Tables<"financial_records">; evidence: Opt[] }) {
  return (
    <FormDialog
      title={row ? "Sửa số liệu tài chính" : "Thêm số liệu tài chính"}
      description="Dùng khi doanh nghiệp chưa có sổ mua bán chi tiết, hoặc cho số dư mà sổ mua bán không có (tiền, chi phí). Ghi rõ đây là số thực tế hay ước tính."
      action={saveFinancialRecord}
      trigger={row ? <EditTrigger label={financialMetric[row.metric]?.vi ?? row.metric} /> : <Button size="sm"><Plus /> Thêm số liệu</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <SelectField
        name="metric"
        label="Chỉ tiêu"
        required
        options={Object.entries(financialMetric).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }))}
        defaultValue={row?.metric ?? "revenue"}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="period_start" label="Từ ngày" type="date" required defaultValue={row?.period_start} />
        <TextField name="period_end" label="Đến ngày" type="date" required defaultValue={row?.period_end} hint="Số dư: chọn cùng một ngày." />
      </div>
      <TextField name="amount" label="Số tiền (VND)" required defaultValue={money(row?.amount)} />
      <SelectField name="basis" label="Tính chất số liệu" required options={basisOptions} defaultValue={row?.basis ?? "actual"} />
      <SelectField name="evidence_id" label="Nguồn số liệu (bằng chứng)" options={evidence} defaultValue={row?.evidence_id} emptyLabel="— Chưa gắn —" />
      <TextField name="notes" label="Ghi chú" multiline defaultValue={row?.notes} />
    </FormDialog>
  );
}

export function SettleDialog({ orgId, id, current, type }: { orgId: string; id: string; current: string | null; type: string }) {
  return (
    <FormDialog
      title={type === "sale" ? "Ghi nhận khách đã thanh toán" : "Ghi nhận đã trả nhà cung cấp"}
      description="Ghi ngày thanh toán đủ. Để trống để bỏ ghi nhận."
      action={settleTransaction}
      trigger={<Button size="sm" variant="outline">{current ? "Sửa ngày thanh toán" : "Ghi nhận thanh toán"}</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="id" value={id} />
      <TextField name="settled_date" label="Ngày thanh toán" type="date" defaultValue={current ?? today()} />
    </FormDialog>
  );
}

// ---------------------------------------------------------------------------
// Purchase / sale form with lines
// ---------------------------------------------------------------------------
type ProductOpt = { value: string; label: string; unit: string; cost: number | null; price: number | null; warehouse?: string };
type LineRow = { key: number; id: string; product: string; warehouse: string; qty: string; price: string };

export function TransactionForm({
  orgId,
  type,
  parties,
  products,
  warehouses,
  departments,
  txn,
  lines,
  terms,
}: {
  orgId: string;
  type: "purchase" | "sale";
  parties: Opt[];
  products: ProductOpt[];
  warehouses: Opt[];
  departments: Opt[];
  txn?: Tables<"transactions">;
  lines?: Tables<"transaction_lines">[];
  terms: Record<string, number>;
}) {
  const [rows, setRows] = useState<LineRow[]>(
    lines?.length
      ? lines.map((l, i) => ({ key: i, id: l.id, product: l.product_id, warehouse: l.warehouse_id, qty: fmtNumber(l.quantity), price: fmtNumber(l.unit_price) }))
      : [{ key: 0, id: "", product: "", warehouse: warehouses.length === 1 ? warehouses[0].value : "", qty: "", price: "" }],
  );
  const [docDate, setDocDate] = useState(txn?.document_date ?? today());
  const [due, setDue] = useState(txn?.due_date ?? "");
  const productMap = new Map(products.map((p) => [p.value, p]));
  const set = (key: number, patch: Partial<LineRow>) => setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = rows.reduce((s, r) => {
    const q = Number(r.qty.replace(/\./g, "").replace(",", "."));
    const p = Number(r.price.replace(/[^\d]/g, ""));
    return s + (Number.isFinite(q) && Number.isFinite(p) ? q * p : 0);
  }, 0);
  const party = type === "purchase" ? "Nhà cung cấp" : "Khách hàng";

  return (
    <ActionForm action={saveTransaction} refresh={false}>
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="txn_type" value={type} />
      {txn && <input type="hidden" name="id" value={txn.id} />}
      <div className="grid gap-4 md:grid-cols-3">
        <PartySelect
          name="party_id"
          label={party}
          options={parties}
          defaultValue={txn ? (type === "purchase" ? txn.supplier_id : txn.customer_id) : ""}
          onPick={(id) => {
            if (!due && terms[id] !== undefined && docDate) {
              const d = new Date(docDate + "T00:00:00");
              d.setDate(d.getDate() + terms[id]);
              setDue(d.toLocaleDateString("sv-SE"));
            }
          }}
        />
        <div className="grid gap-1.5">
          <Label htmlFor="f-document_date">Ngày chứng từ<span aria-hidden="true" className="ml-0.5 text-destructive">*</span></Label>
          <Input id="f-document_date" name="document_date" type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
          <FieldError name="document_date" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="f-due_date">Hạn thanh toán</Label>
          <Input id="f-due_date" name="due_date" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <FieldError name="due_date" />
        </div>
        <TextField name="external_ref" label="Số hóa đơn / phiếu" defaultValue={txn?.external_ref} />
        <SelectField
          name="status"
          label="Trạng thái"
          required
          options={Object.entries(txnStatus).map(([k, v]) => ({ value: k, label: v.vi }))}
          defaultValue={txn?.status ?? "confirmed"}
        />
        <SelectField
          name="basis"
          label="Tính chất"
          required
          hint="Chỉ giao dịch Thực tế, Đã ghi nhận mới làm thay đổi tồn kho và chỉ số."
          options={basisOptions}
          defaultValue={txn?.basis ?? "actual"}
        />
        <SelectField name="department_id" label="Bộ phận" options={departments} defaultValue={txn?.department_id} emptyLabel="— Không ghi —" />
        <TextField name="settled_date" label="Ngày đã thanh toán đủ" type="date" defaultValue={txn?.settled_date} />
        <TextField name="notes" label="Ghi chú" defaultValue={txn?.notes} />
      </div>

      <fieldset className="rounded-md border">
        <legend className="ml-3 px-1 text-sm font-medium">Dòng hàng</legend>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">Sản phẩm</th>
                <th className="px-2 py-2 font-medium">Kho</th>
                <th className="w-28 px-2 py-2 font-medium">Số lượng</th>
                <th className="w-36 px-2 py-2 font-medium">Đơn giá (VND)</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.key} className="border-t">
                  <td className="px-3 py-1.5">
                    <input type="hidden" name="line_id" value={r.id} />
                    <Select
                      name="line_product"
                      aria-label={`Sản phẩm dòng ${i + 1}`}
                      value={r.product}
                      onChange={(e) => {
                        const p = productMap.get(e.target.value);
                        const def = type === "purchase" ? p?.cost : p?.price;
                        set(r.key, { product: e.target.value, price: r.price || (def ? fmtNumber(def) : "") });
                      }}
                    >
                      <option value="">— Chọn —</option>
                      {products.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </Select>
                  </td>
                  <td className="px-2 py-1.5">
                    <Select name="line_warehouse" aria-label={`Kho dòng ${i + 1}`} value={r.warehouse} onChange={(e) => set(r.key, { warehouse: e.target.value })}>
                      <option value="">— Chọn —</option>
                      {warehouses.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
                    </Select>
                  </td>
                  <td className="px-2 py-1.5">
                    <Input name="line_qty" aria-label={`Số lượng dòng ${i + 1}`} inputMode="decimal" value={r.qty} onChange={(e) => set(r.key, { qty: e.target.value })} />
                  </td>
                  <td className="px-2 py-1.5">
                    <Input name="line_price" aria-label={`Đơn giá dòng ${i + 1}`} inputMode="numeric" value={r.price} onChange={(e) => set(r.key, { price: e.target.value })} />
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Xóa dòng ${i + 1}`}
                      disabled={rows.length === 1}
                      onClick={() => setRows((cur) => cur.filter((x) => x.key !== r.key))}
                    >
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setRows((cur) => [...cur, { key: Math.max(...cur.map((x) => x.key)) + 1, id: "", product: "", warehouse: cur.at(-1)?.warehouse ?? "", qty: "", price: "" }])
            }
          >
            <Plus /> Thêm dòng
          </Button>
          <p className="text-sm">
            Tổng tạm tính: <b className="tabular-nums">{fmtNumber(Math.round(total))} ₫</b>
          </p>
        </div>
        <div className="px-3 pb-2"><FieldError name="lines" /></div>
      </fieldset>

      <div className="flex justify-end">
        <SubmitButton>{txn ? "Lưu thay đổi" : type === "purchase" ? "Lưu phiếu mua hàng" : "Lưu đơn bán hàng"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

function FieldError({ name }: { name: string }) {
  const s = useFormState();
  const e = s.fieldErrors?.[name];
  return e ? <p className="text-xs text-destructive">{e}</p> : null;
}

function PartySelect({
  name,
  label,
  options,
  defaultValue,
  onPick,
}: {
  name: string;
  label: string;
  options: Opt[];
  defaultValue?: string | null;
  onPick: (id: string) => void;
}) {
  const s = useFormState();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={`f-${name}`}>
        {label}
        <span aria-hidden="true" className="ml-0.5 text-destructive">*</span>
      </Label>
      <Select
        key={s.ts}
        id={`f-${name}`}
        name={name}
        defaultValue={s.values?.[name] ?? defaultValue ?? ""}
        onChange={(e) => onPick(e.target.value)}
        aria-invalid={!!s.fieldErrors?.[name] || undefined}
      >
        <option value="">— Chọn —</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
      <FieldError name={name} />
    </div>
  );
}
