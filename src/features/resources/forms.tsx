"use client";

import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormDialog, SelectField, TextField } from "@/components/forms";
import { Label } from "@/components/ui/input";
import { dependencyTypes, levels, resourceStatus } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import { addDependency, saveResource } from "./actions";

type Opt = { value: string; label: string };
const levelOpts = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} · ${levels[n]}` }));
const statusOpts = Object.entries(resourceStatus).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }));

export function ResourceFormDialog({
  orgId,
  resource,
  categories,
  employees,
  departments,
}: {
  orgId: string;
  resource?: Tables<"resources">;
  categories: Opt[];
  employees: Opt[];
  departments: Opt[];
}) {
  const r = resource;
  return (
    <FormDialog
      wide
      title={r ? `Sửa nguồn lực ${r.code}` : "Đăng ký nguồn lực"}
      description="Nguồn lực là bất cứ thứ gì doanh nghiệp dựa vào để vận hành: nhà cung cấp, khách hàng, nhân sự chủ chốt, dữ liệu, hạ tầng…"
      action={saveResource}
      trigger={
        r ? (
          <Button variant="outline" size="sm">
            <Pencil /> Sửa
          </Button>
        ) : (
          <Button>
            <Plus /> Đăng ký nguồn lực
          </Button>
        )
      }
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {r && <input type="hidden" name="id" value={r.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên nguồn lực" required defaultValue={r?.name} className="sm:col-span-2" />
        <SelectField name="category" label="Nhóm nguồn lực" required options={categories} defaultValue={r?.category} emptyLabel="— Chọn —" />
        <SelectField name="status" label="Trạng thái hiện tại" required options={statusOpts} defaultValue={r?.status ?? "active"} />
        <SelectField name="owner_employee_id" label="Người phụ trách" options={employees} defaultValue={r?.owner_employee_id} emptyLabel="— Chưa có —" />
        <SelectField name="department_id" label="Phòng ban chịu trách nhiệm" options={departments} defaultValue={r?.department_id} emptyLabel="— Chưa có —" />
        <SelectField name="importance_level" label="Mức độ quan trọng" required options={levelOpts} defaultValue={r?.importance_level ?? 3} />
        <SelectField name="dependency_level" label="Mức độ phụ thuộc" required options={levelOpts} defaultValue={r?.dependency_level ?? 3} />
        <SelectField name="replacement_difficulty" label="Độ khó thay thế" required options={levelOpts} defaultValue={r?.replacement_difficulty ?? 3} />
        <TextField name="location" label="Vị trí / nơi lưu giữ" defaultValue={r?.location} />
        <TextField name="description" label="Mô tả" multiline defaultValue={r?.description} className="sm:col-span-2" />
        <TextField name="notes" label="Ghi chú" multiline defaultValue={r?.notes} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function DependencyDialog({
  orgId,
  fromId,
  resources,
}: {
  orgId: string;
  fromId?: string;
  resources: { id: string; code: string | null; label: string }[];
}) {
  const opts = resources.map((r) => ({ value: r.id, label: `${r.code} · ${r.label}` }));
  return (
    <FormDialog
      title="Ghi nhận phụ thuộc"
      description="Nguồn lực A phụ thuộc vào nguồn lực B: nếu B gián đoạn, A bị ảnh hưởng."
      action={addDependency}
      trigger={
        <Button variant="outline" size="sm" disabled={resources.length < 2}>
          <Plus /> Thêm phụ thuộc
        </Button>
      }
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <SelectField name="from_resource_id" label="Nguồn lực (A)" required options={opts} defaultValue={fromId} emptyLabel="— Chọn —" />
      <SelectField
        name="dependency_type"
        label="Kiểu phụ thuộc"
        required
        options={Object.entries(dependencyTypes).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }))}
        defaultValue="supplies"
      />
      <SelectField name="to_resource_id" label="Phụ thuộc vào (B)" required options={opts} emptyLabel="— Chọn —" />
      <SelectField name="strength" label="Mức độ phụ thuộc" required options={levelOpts} defaultValue={3} />
      <div className="flex items-start gap-2">
        <input id="f-is_single_point" type="checkbox" name="is_single_point" className="mt-1" />
        <Label htmlFor="f-is_single_point" className="font-normal leading-snug">
          Điểm lỗi đơn (single point of failure) — không có phương án thay thế
        </Label>
      </div>
      <TextField name="description" label="Ghi chú" multiline />
    </FormDialog>
  );
}
