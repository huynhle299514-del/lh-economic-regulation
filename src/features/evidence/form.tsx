"use client";

import Link from "next/link";
import { ActionForm, LinkPicker, SelectField, SubmitButton, TextField, useFormState, type PickOption } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { basis, evidenceSource } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import { saveEvidence } from "./actions";

type Opt = { value: string; label: string };

function FileField() {
  const state = useFormState();
  const err = state.fieldErrors?.file;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="f-file">Tải tệp lên (tùy chọn, tối đa 10 MB)</Label>
      <Input id="f-file" name="file" type="file" className="py-1" aria-invalid={!!err || undefined} />
      {err ? <p className="text-xs text-destructive">{err}</p> : <p className="text-xs text-muted-foreground">Tệp được lưu riêng trong không gian của tổ chức, chỉ thành viên xem được.</p>}
    </div>
  );
}

export function EvidenceForm({
  orgId,
  slug,
  evidence,
  employees,
  documents,
  resources,
  findings,
  selectedResources,
  selectedFindings,
}: {
  orgId: string;
  slug: string;
  evidence?: Tables<"evidence">;
  employees: Opt[];
  documents: Opt[];
  resources: PickOption[];
  findings: PickOption[];
  selectedResources: string[];
  selectedFindings: string[];
}) {
  const e = evidence;
  const today = new Date().toISOString().slice(0, 10);
  const dataRef = (e?.data_ref as { reference?: string } | null)?.reference;
  return (
    <ActionForm action={saveEvidence} refresh={false}>
      <input type="hidden" name="organization_id" value={orgId} />
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <TextField name="title" label="Bằng chứng cho thấy điều gì?" required defaultValue={e?.title} className="md:col-span-2" placeholder="VD: Nhà cung cấp X chiếm 72% giá trị nhập 6 tháng" />
        <SelectField
          name="source_type"
          label="Loại nguồn"
          required
          options={Object.entries(evidenceSource).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }))}
          defaultValue={e?.source_type}
          emptyLabel="— Chọn —"
        />
        <TextField name="source_description" label="Nguồn cụ thể" required defaultValue={e?.source_description} placeholder="VD: Sổ mua hàng 6 tháng, phòng Mua hàng" />
        <TextField name="collected_at" label="Ngày thu thập" type="date" required defaultValue={e?.collected_at ?? today} />
        <SelectField name="collected_by_employee_id" label="Người thu thập" options={employees} defaultValue={e?.collected_by_employee_id} emptyLabel="— Không ghi —" />
        <SelectField
          name="basis"
          label="Bản chất số liệu"
          required
          options={Object.entries(basis).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }))}
          defaultValue={e?.basis ?? "actual"}
          hint="Ước tính và dự báo luôn được hiển thị khác với số liệu thực tế."
        />
        <TextField name="data_reference" label="Tham chiếu dữ liệu" defaultValue={dataRef} placeholder="VD: Sheet 'T10', dòng 4–52" />
        <TextField name="description" label="Mô tả chi tiết" multiline defaultValue={e?.description} className="md:col-span-2" />
      </div>

      <fieldset className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Tệp hoặc tài liệu tham chiếu</legend>
        <SelectField name="document_id" label="Chọn tài liệu đã có" options={documents} defaultValue={e?.document_id} emptyLabel="— Không chọn —" />
        <FileField />
        <TextField name="external_url" label="Hoặc liên kết ngoài" placeholder="https://…" hint="Chỉ lưu đường dẫn; hệ thống không truy cập vào hệ thống của bạn." className="md:col-span-2" />
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <LinkPicker name="resource_ids" label="Nguồn lực liên quan" options={resources} defaultSelected={selectedResources} />
        <LinkPicker
          name="finding_ids"
          label="Phát hiện được bằng chứng này hỗ trợ"
          options={findings}
          defaultSelected={selectedFindings}
          hint="Bỏ liên kết có thể bị từ chối nếu phát hiện đó cần bằng chứng này."
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={e ? `/${slug}/evidence/${e.id}` : `/${slug}/evidence`}>Hủy</Link>
        </Button>
        <SubmitButton>{e ? "Lưu thay đổi" : "Lưu bằng chứng"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
