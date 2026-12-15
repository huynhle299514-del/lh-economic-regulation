"use client";

import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog, SelectField, TextField } from "@/components/forms";
import { basis, bottleneckArea, bottleneckStatus, kpiDirection, kpiFrequency, levels, raci } from "@/lib/labels";
import { fmtNumber } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { addResponsibility, saveBottleneck, saveKpi, saveKpiValue, saveProcess, saveStep } from "./actions";

type Opt = { value: string; label: string };
const basisOpts = Object.entries(basis).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }));
const levelOpts = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} · ${levels[n]}` }));
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const num = (v: number | null | undefined) => (v === null || v === undefined ? "" : fmtNumber(v));
const entries = (m: Record<string, { vi: string }>) => Object.entries(m).map(([k, v]) => ({ value: k, label: v.vi }));

export function BottleneckDialog({
  orgId,
  row,
  processes,
  departments,
  resources,
  employees,
}: {
  orgId: string;
  row?: Tables<"bottlenecks">;
  processes: Opt[];
  departments: Opt[];
  resources: Opt[];
  employees: Opt[];
}) {
  return (
    <FormDialog
      wide
      title={row ? `Sửa điểm nghẽn ${row.code}` : "Đăng ký điểm nghẽn"}
      description="Ghi nơi công việc, hàng hóa hoặc tiền bị ứ lại. Ghi rõ số đo là thực tế (đếm được) hay ước tính."
      action={saveBottleneck}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa ${row.title}`}><Pencil /></Button> : <Button size="sm"><Plus /> Đăng ký điểm nghẽn</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="title" label="Điểm nghẽn" required defaultValue={row?.title} className="sm:col-span-2" placeholder="VD: Chờ duyệt chiết khấu" />
        <TextField name="description" label="Mô tả" multiline defaultValue={row?.description} className="sm:col-span-2" />
        <SelectField name="area" label="Loại" required options={entries(bottleneckArea)} defaultValue={row?.area ?? "process"} />
        <SelectField name="severity" label="Mức độ nghiêm trọng" required options={levelOpts} defaultValue={String(row?.severity ?? 3)} />
        <SelectField name="process_id" label="Quy trình" options={processes} defaultValue={row?.process_id} emptyLabel="— Không gắn —" />
        <SelectField name="department_id" label="Bộ phận" options={departments} defaultValue={row?.department_id} emptyLabel="— Không ghi —" />
        <SelectField name="resource_id" label="Nguồn lực bị ứ" options={resources} defaultValue={row?.resource_id} emptyLabel="— Không gắn —" />
        <SelectField name="owner_employee_id" label="Người phụ trách khơi thông" options={employees} defaultValue={row?.owner_employee_id} emptyLabel="— Chưa giao —" />
        <TextField name="queue_size" label="Số việc / đơn đang chờ" defaultValue={num(row?.queue_size)} />
        <TextField name="avg_delay_days" label="Chậm trung bình (ngày)" defaultValue={num(row?.avg_delay_days)} hint="VD: 0,5 = nửa ngày" />
        <SelectField name="measurement_basis" label="Số đo là" required options={basisOpts} defaultValue={row?.measurement_basis ?? "estimate"} />
        <TextField name="measured_at" label="Ngày đo" type="date" required defaultValue={row?.measured_at ?? today()} />
        <TextField name="impact_amount" label="Thiệt hại / vốn bị giữ (VND)" defaultValue={num(row?.impact_amount)} />
        <SelectField name="impact_basis" label="Giá trị này là" options={basisOpts} defaultValue={row?.impact_basis} emptyLabel="— Không có số tiền —" />
        <SelectField name="status" label="Trạng thái" required options={entries(bottleneckStatus)} defaultValue={row?.status ?? "open"} />
      </div>
    </FormDialog>
  );
}

export function ProcessDialog({
  orgId,
  row,
  departments,
  employees,
  resources,
}: {
  orgId: string;
  row?: Tables<"processes">;
  departments: Opt[];
  employees: Opt[];
  resources: Opt[];
}) {
  return (
    <FormDialog
      wide
      title={row ? "Sửa quy trình" : "Thêm quy trình"}
      action={saveProcess}
      trigger={row ? <Button variant="outline" size="sm"><Pencil /> Sửa</Button> : <Button size="sm"><Plus /> Thêm quy trình</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên quy trình" required defaultValue={row?.name} className="sm:col-span-2" />
        <TextField name="description" label="Phạm vi" multiline defaultValue={row?.description} className="sm:col-span-2" />
        <SelectField name="department_id" label="Bộ phận chủ trì" options={departments} defaultValue={row?.department_id} emptyLabel="— Không ghi —" />
        <SelectField name="owner_employee_id" label="Chủ quy trình" options={employees} defaultValue={row?.owner_employee_id} emptyLabel="— Chưa có —" />
        <SelectField name="criticality" label="Mức độ quan trọng" required options={levelOpts} defaultValue={String(row?.criticality ?? 3)} />
        <TextField name="target_cycle_days" label="Thời gian mục tiêu (ngày)" defaultValue={num(row?.target_cycle_days)} />
        <SelectField name="resource_id" label="Gắn với nguồn lực" options={resources} defaultValue={row?.resource_id} emptyLabel="— Không gắn —" className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function StepDialog({ orgId, processId, row, nextSeq, departments }: { orgId: string; processId: string; row?: Tables<"process_steps">; nextSeq: number; departments: Opt[] }) {
  return (
    <FormDialog
      title={row ? `Sửa bước ${row.seq}` : "Thêm bước"}
      action={saveStep}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa bước ${row.name}`}><Pencil /></Button> : <Button size="sm" variant="outline"><Plus /> Thêm bước</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="process_id" value={processId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="seq" label="Thứ tự" type="number" required defaultValue={row?.seq ?? nextSeq} />
        <TextField name="name" label="Tên bước" required defaultValue={row?.name} className="sm:col-span-2" />
      </div>
      <TextField name="expected_output" label="Đầu ra mong đợi" defaultValue={row?.expected_output} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="department_id" label="Bộ phận thực hiện" options={departments} defaultValue={row?.department_id} emptyLabel="— Không ghi —" />
        <TextField name="sla_days" label="Thời hạn (ngày)" defaultValue={num(row?.sla_days)} />
      </div>
    </FormDialog>
  );
}

export function RaciDialog({ orgId, processId, steps, employees }: { orgId: string; processId: string; steps: Opt[]; employees: Opt[] }) {
  return (
    <FormDialog
      title="Gán trách nhiệm (RACI)"
      description="R: người làm · A: người chịu trách nhiệm cuối (chỉ một) · C: được hỏi ý kiến · I: được thông báo."
      action={addResponsibility}
      trigger={<Button size="sm" variant="outline"><Plus /> Gán trách nhiệm</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="process_id" value={processId} />
      <SelectField name="process_step_id" label="Phạm vi" options={steps} emptyLabel="Toàn bộ quy trình" />
      <SelectField name="employee_id" label="Nhân sự" required options={employees} emptyLabel="— Chọn —" />
      <SelectField name="raci_role" label="Vai trò" required options={Object.entries(raci).map(([k, v]) => ({ value: k, label: `${k} · ${v.vi} (${v.en})` }))} defaultValue="R" />
    </FormDialog>
  );
}

export function KpiDialog({
  orgId,
  row,
  employees,
  departments,
  processes,
}: {
  orgId: string;
  row?: Tables<"kpis">;
  employees: Opt[];
  departments: Opt[];
  processes: Opt[];
}) {
  return (
    <FormDialog
      wide
      title={row ? "Sửa chỉ số" : "Thêm chỉ số (KPI)"}
      description="Chỉ số đo kết quả của quy trình, không theo dõi hành vi cá nhân."
      action={saveKpi}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa ${row.name}`}><Pencil /></Button> : <Button size="sm"><Plus /> Thêm chỉ số</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên chỉ số" required defaultValue={row?.name} className="sm:col-span-2" />
        <TextField name="description" label="Cách tính" multiline defaultValue={row?.description} className="sm:col-span-2" />
        <TextField name="unit" label="Đơn vị" defaultValue={row?.unit} placeholder="VD: ngày, %, giờ" />
        <SelectField name="direction" label="Chiều tốt" required options={entries(kpiDirection)} defaultValue={row?.direction ?? "higher_better"} />
        <TextField name="target" label="Mục tiêu" defaultValue={num(row?.target)} />
        <SelectField name="frequency" label="Tần suất đo" required options={entries(kpiFrequency)} defaultValue={row?.frequency ?? "monthly"} />
        <SelectField name="owner_employee_id" label="Người chịu trách nhiệm" options={employees} defaultValue={row?.owner_employee_id} emptyLabel="— Chưa giao —" />
        <SelectField name="department_id" label="Bộ phận" options={departments} defaultValue={row?.department_id} emptyLabel="— Không ghi —" />
        <SelectField name="process_id" label="Quy trình" options={processes} defaultValue={row?.process_id} emptyLabel="— Không gắn —" className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function KpiValueDialog({ orgId, kpi, evidence }: { orgId: string; kpi: { id: string; name: string; unit: string }; evidence: Opt[] }) {
  return (
    <FormDialog
      title={`Ghi giá trị: ${kpi.name}`}
      description="Ghi cùng ngày bắt đầu kỳ sẽ cập nhật giá trị đã có."
      action={saveKpiValue}
      trigger={<Button size="sm" variant="outline" aria-label={`Ghi giá trị ${kpi.name}`}><Plus /> Ghi giá trị</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="kpi_id" value={kpi.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="period_start" label="Từ ngày" type="date" required />
        <TextField name="period_end" label="Đến ngày" type="date" />
      </div>
      <TextField name="value" label={`Giá trị${kpi.unit ? ` (${kpi.unit})` : ""}`} required />
      <SelectField name="basis" label="Số liệu là" required options={basisOpts} defaultValue="actual" />
      <SelectField name="evidence_id" label="Nguồn (bằng chứng)" options={evidence} emptyLabel="— Chưa gắn —" />
      <TextField name="notes" label="Ghi chú" />
    </FormDialog>
  );
}
