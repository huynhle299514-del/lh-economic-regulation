"use client";

import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog, SelectField, TextField } from "@/components/forms";
import { employmentStatus } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import { saveDepartment, saveEmployee } from "./actions";

type Opt = { value: string; label: string };

export function DepartmentDialog({
  orgId,
  dept,
  departments,
  employees,
}: {
  orgId: string;
  dept?: Tables<"departments">;
  departments: Opt[];
  employees: Opt[];
}) {
  return (
    <FormDialog
      title={dept ? `Sửa phòng ban` : "Thêm phòng ban"}
      action={saveDepartment}
      trigger={
        dept ? (
          <Button variant="ghost" size="icon" aria-label={`Sửa ${dept.name}`}><Pencil /></Button>
        ) : (
          <Button size="sm"><Plus /> Thêm phòng ban</Button>
        )
      }
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {dept && <input type="hidden" name="id" value={dept.id} />}
      <TextField name="name" label="Tên phòng ban" required defaultValue={dept?.name} />
      <TextField name="code" label="Mã viết tắt" defaultValue={dept?.code} placeholder="VD: KD" />
      <SelectField
        name="parent_department_id"
        label="Trực thuộc"
        options={departments.filter((d) => d.value !== dept?.id)}
        defaultValue={dept?.parent_department_id}
        emptyLabel="— Cấp cao nhất —"
      />
      <SelectField name="head_employee_id" label="Trưởng phòng" options={employees} defaultValue={dept?.head_employee_id} emptyLabel="— Chưa có —" />
      <TextField name="description" label="Chức năng / mô tả" multiline defaultValue={dept?.description} />
    </FormDialog>
  );
}

export function EmployeeDialog({ orgId, emp, departments }: { orgId: string; emp?: Tables<"employees">; departments: Opt[] }) {
  return (
    <FormDialog
      title={emp ? "Sửa thông tin nhân sự" : "Thêm nhân sự"}
      description="Chỉ ghi nhận vai trò và trách nhiệm trong quy trình — hệ thống không theo dõi cá nhân."
      action={saveEmployee}
      trigger={
        emp ? (
          <Button variant="ghost" size="icon" aria-label={`Sửa ${emp.full_name}`}><Pencil /></Button>
        ) : (
          <Button size="sm"><Plus /> Thêm nhân sự</Button>
        )
      }
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {emp && <input type="hidden" name="id" value={emp.id} />}
      <TextField name="full_name" label="Họ và tên" required defaultValue={emp?.full_name} />
      <TextField name="title" label="Chức danh" defaultValue={emp?.title} />
      <SelectField name="department_id" label="Phòng ban" options={departments} defaultValue={emp?.department_id} emptyLabel="— Chưa có —" />
      <SelectField
        name="employment_status"
        label="Tình trạng"
        required
        options={Object.entries(employmentStatus).map(([k, v]) => ({ value: k, label: v.vi }))}
        defaultValue={emp?.employment_status ?? "active"}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="email" label="Email công việc" type="email" defaultValue={emp?.email} />
        <TextField name="phone" label="Điện thoại" defaultValue={emp?.phone} />
      </div>
    </FormDialog>
  );
}
