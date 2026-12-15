"use client";

import Link from "next/link";
import { ActionForm, LinkPicker, SelectField, SubmitButton, TextField, type PickOption } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { basis, effort, levels, recommendationKind, recommendationStatus } from "@/lib/labels";
import { fmtNumber } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { saveRecommendation } from "./actions";

export function RecommendationForm({
  orgId,
  slug,
  rec,
  employees,
  findings,
  selectedFindings,
  resources = [],
  defaultKind,
}: {
  orgId: string;
  slug: string;
  rec?: Tables<"recommendations">;
  employees: { value: string; label: string }[];
  findings: PickOption[];
  selectedFindings: string[];
  resources?: { value: string; label: string }[];
  defaultKind?: string;
}) {
  return (
    <ActionForm action={saveRecommendation} refresh={false}>
      <input type="hidden" name="organization_id" value={orgId} />
      {rec && <input type="hidden" name="id" value={rec.id} />}
      <LinkPicker
        name="finding_ids"
        label="Dựa trên phát hiện"
        required
        options={findings}
        defaultSelected={selectedFindings}
        hint="Mọi khuyến nghị phải truy được về ít nhất một phát hiện đã ghi nhận."
        emptyText="Chưa có phát hiện. Hãy ghi nhận phát hiện trước."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <TextField name="title" label="Khuyến nghị" required defaultValue={rec?.title} className="md:col-span-2" />
        <TextField name="description" label="Hành động cụ thể" required multiline defaultValue={rec?.description} className="md:col-span-2" />
        <TextField name="rationale" label="Vì sao quan trọng" multiline defaultValue={rec?.rationale} />
        <TextField name="expected_benefit" label="Lợi ích kỳ vọng" multiline defaultValue={rec?.expected_benefit} />
        <SelectField name="priority" label="Ưu tiên" required options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} · ${levels[n]}` }))} defaultValue={rec?.priority ?? 3} />
        <SelectField name="effort" label="Công sức" options={Object.entries(effort).map(([k, v]) => ({ value: k, label: v.vi }))} defaultValue={rec?.effort} emptyLabel="— Chưa đánh giá —" />
        <SelectField name="responsible_employee_id" label="Người phụ trách" options={employees} defaultValue={rec?.responsible_employee_id} emptyLabel="— Chưa giao —" />
        <TextField name="due_date" label="Hạn" type="date" defaultValue={rec?.due_date} />
        <SelectField name="status" label="Trạng thái" required options={Object.entries(recommendationStatus).map(([k, v]) => ({ value: k, label: v.vi }))} defaultValue={rec?.status ?? "proposed"} />
      </div>
      <fieldset className="grid gap-4 rounded-md border p-3 md:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Loại khuyến nghị và tái cân bằng nguồn lực</legend>
        <SelectField
          name="kind"
          label="Loại"
          required
          options={Object.entries(recommendationKind).map(([k, v]) => ({ value: k, label: v.vi }))}
          defaultValue={rec?.kind ?? defaultKind ?? "general"}
          className="md:col-span-2"
        />
        <SelectField name="from_resource_id" label="Chuyển nguồn lực từ (đang ứ đọng)" options={resources} defaultValue={rec?.from_resource_id} emptyLabel="— Không áp dụng —" />
        <SelectField name="to_resource_id" label="Sang (nơi đang thiếu)" options={resources} defaultValue={rec?.to_resource_id} emptyLabel="— Không áp dụng —" />
        <TextField name="expected_amount" label="Giá trị dự kiến chuyển / giải phóng (VND)" defaultValue={rec?.expected_amount != null ? fmtNumber(rec.expected_amount) : ""} />
        <SelectField
          name="expected_amount_basis"
          label="Giá trị này là"
          options={Object.entries(basis).map(([k, v]) => ({ value: k, label: v.vi }))}
          defaultValue={rec?.expected_amount_basis}
          emptyLabel="— Không có số tiền —"
        />
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={rec ? `/${slug}/recommendations/${rec.id}` : `/${slug}/recommendations`}>Hủy</Link>
        </Button>
        <SubmitButton>{rec ? "Lưu thay đổi" : "Lưu khuyến nghị"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
