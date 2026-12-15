"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { FormDialog, SelectField, TextField, useFormState } from "@/components/forms";
import { docTypes } from "@/lib/labels";
import { saveDocument } from "./actions";

function FileInput() {
  const s = useFormState();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="f-doc-file">Tệp (tùy chọn, tối đa 10 MB)</Label>
      <Input id="f-doc-file" type="file" name="file" className="py-1" aria-invalid={!!s.fieldErrors?.file || undefined} />
      {s.fieldErrors?.file && <p className="text-xs text-destructive">{s.fieldErrors.file}</p>}
    </div>
  );
}

export function DocumentDialog({ orgId, employees }: { orgId: string; employees: { value: string; label: string }[] }) {
  return (
    <FormDialog
      wide
      title="Ghi nhận tài liệu"
      description="Tải tệp lên, lưu liên kết, hoặc chỉ ghi nhận nơi tài liệu đang nằm (VD: tủ hồ sơ giấy). Không cần số hóa trước khi hiểu nhu cầu."
      action={saveDocument}
      trigger={<Button><Plus /> Ghi nhận tài liệu</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="title" label="Tên tài liệu" required className="sm:col-span-2" />
        <SelectField name="doc_type" label="Loại" required options={Object.entries(docTypes).map(([k, v]) => ({ value: k, label: v.vi }))} defaultValue="file" />
        <TextField name="source_system" label="Đang lưu ở đâu" placeholder="VD: Tủ hồ sơ BGD, máy kế toán…" />
        <FileInput />
        <TextField name="external_url" label="Liên kết" placeholder="https://…" />
        <TextField name="document_date" label="Ngày tài liệu" type="date" />
        <TextField name="valid_until" label="Hiệu lực đến" type="date" />
        <SelectField name="owner_employee_id" label="Người giữ" options={employees} emptyLabel="— Không ghi —" />
        <TextField name="description" label="Mô tả" multiline className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}
