"use client";

import Link from "next/link";
import { ActionForm, LinkPicker, SelectField, SubmitButton, TextField, type PickOption } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { assertion, basis, findingKind, levels, principles } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import { saveFinding } from "./actions";

type Opt = { value: string; label: string };

export function FindingForm({
  orgId,
  slug,
  finding,
  employees,
  departments,
  evidence,
  resources,
  selectedEvidence,
  selectedResources,
  defaultKind,
}: {
  orgId: string;
  slug: string;
  finding?: Tables<"findings">;
  employees: Opt[];
  departments: Opt[];
  evidence: PickOption[];
  resources: PickOption[];
  selectedEvidence: string[];
  selectedResources: string[];
  defaultKind?: string;
}) {
  const f = finding;
  return (
    <ActionForm action={saveFinding} refresh={false}>
      <input type="hidden" name="organization_id" value={orgId} />
      {f && <input type="hidden" name="id" value={f.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <TextField name="title" label="Phát hiện" required defaultValue={f?.title} className="md:col-span-2" placeholder="VD: Toàn bộ công nợ phụ thuộc vào một người" />
        <SelectField
          name="kind"
          label="Loại phát hiện"
          required
          options={Object.entries(findingKind).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }))}
          defaultValue={f?.kind ?? defaultKind ?? "observation"}
        />
        <SelectField
          name="principle"
          label="Nguyên lý liên quan"
          options={Object.entries(principles).map(([k, v]) => ({ value: k, label: `${k} · ${v.vi}` }))}
          defaultValue={f?.principle}
          emptyLabel="— Không xác định —"
        />
        <SelectField
          name="assertion_type"
          label="Mức độ khẳng định"
          required
          options={Object.entries(assertion).map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en}) — ${v.hint}` }))}
          defaultValue={f?.assertion_type ?? "hypothesis"}
          hint="Chỉ chọn 'Sự thật' khi có bằng chứng đã xác minh."
        />
        <SelectField
          name="severity"
          label="Mức độ nghiêm trọng"
          required
          options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} · ${levels[n]}` }))}
          defaultValue={f?.severity ?? 3}
        />
        <TextField name="description" label="Mô tả" multiline defaultValue={f?.description} className="md:col-span-2" />
        <TextField name="location" label="Vị trí / nơi xảy ra" defaultValue={f?.location} />
        <SelectField name="department_id" label="Phòng ban" options={departments} defaultValue={f?.department_id} emptyLabel="— Không ghi —" />
        <SelectField name="responsible_employee_id" label="Người chịu trách nhiệm" options={employees} defaultValue={f?.responsible_employee_id} emptyLabel="— Chưa giao —" />
        <TextField name="estimated_impact" label="Tác động ước tính" multiline defaultValue={f?.estimated_impact} />
        <TextField name="impact_amount" label="Giá trị tác động (VND, nếu có)" defaultValue={f?.impact_amount} placeholder="VD: 1.850.000.000" />
        <SelectField
          name="impact_basis"
          label="Giá trị này là"
          options={Object.entries(basis).map(([k, v]) => ({ value: k, label: v.vi }))}
          defaultValue={f?.impact_basis}
          emptyLabel="— Không có số tiền —"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <LinkPicker
          name="evidence_ids"
          label="Bằng chứng hỗ trợ"
          options={evidence}
          defaultSelected={selectedEvidence}
          hint="Cần ít nhất 1 bằng chứng để chuyển phát hiện khỏi trạng thái 'Phát hiện'."
          emptyText="Chưa có bằng chứng nào. Hãy thêm bằng chứng trước, hoặc lưu phát hiện ở dạng giả thuyết."
        />
        <LinkPicker name="resource_ids" label="Nguồn lực bị ảnh hưởng" options={resources} defaultSelected={selectedResources} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={f ? `/${slug}/findings/${f.id}` : `/${slug}/findings`}>Hủy</Link>
        </Button>
        <SubmitButton>{f ? "Lưu thay đổi" : "Lưu phát hiện"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
