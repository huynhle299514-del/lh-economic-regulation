"use client";

import Link from "next/link";
import { ActionForm, LinkPicker, SelectField, SubmitButton, TextField, type PickOption } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { effort, levels, recommendationStatus } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import { saveRecommendation } from "./actions";

export function RecommendationForm({
  orgId,
  slug,
  rec,
  employees,
  findings,
  selectedFindings,
}: {
  orgId: string;
  slug: string;
  rec?: Tables<"recommendations">;
  employees: { value: string; label: string }[];
  findings: PickOption[];
  selectedFindings: string[];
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
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={rec ? `/${slug}/recommendations/${rec.id}` : `/${slug}/recommendations`}>Hủy</Link>
        </Button>
        <SubmitButton>{rec ? "Lưu thay đổi" : "Lưu khuyến nghị"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
