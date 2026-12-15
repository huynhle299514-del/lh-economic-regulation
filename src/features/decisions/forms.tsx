"use client";

import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { ActionForm, FormDialog, LinkPicker, SelectField, SubmitButton, TextField, type PickOption } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { decisionStatus } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import { saveDecision, saveOutcome } from "./actions";

export function DecisionForm({
  orgId,
  slug,
  decision,
  employees,
  evidence,
  recommendations,
  selectedEvidence,
  selectedRecommendations,
  canGovern,
}: {
  orgId: string;
  slug: string;
  decision?: Tables<"decisions">;
  employees: { value: string; label: string }[];
  evidence: PickOption[];
  recommendations: PickOption[];
  selectedEvidence: string[];
  selectedRecommendations: string[];
  canGovern: boolean;
}) {
  const d = decision;
  const statusOpts = Object.entries(decisionStatus)
    .filter(([k]) => canGovern || k === "draft" || k === d?.status)
    .map(([k, v]) => ({ value: k, label: `${v.vi} (${v.en})` }));
  return (
    <ActionForm action={saveDecision} refresh={false}>
      <input type="hidden" name="organization_id" value={orgId} />
      {d && <input type="hidden" name="id" value={d.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <TextField name="title" label="Quyết định" required defaultValue={d?.title} className="md:col-span-2" />
        <TextField name="description" label="Nội dung quyết định" required multiline defaultValue={d?.description} className="md:col-span-2" />
        <TextField name="expected_impact" label="Tác động kỳ vọng" multiline defaultValue={d?.expected_impact} />
        <TextField name="risk" label="Rủi ro" multiline defaultValue={d?.risk} />
        <SelectField name="decision_owner_employee_id" label="Người chịu trách nhiệm quyết định" options={employees} defaultValue={d?.decision_owner_employee_id} emptyLabel="— Chưa có —" />
        <SelectField
          name="status"
          label="Trạng thái"
          required
          options={statusOpts}
          defaultValue={d?.status ?? "draft"}
          hint={canGovern ? "Ban hành (khác Dự thảo) cần ít nhất 1 bằng chứng." : "Chỉ Chủ sở hữu/Quản trị viên được ban hành quyết định."}
        />
        <TextField name="decision_date" label="Ngày quyết định" type="date" defaultValue={d?.decision_date} />
        <TextField name="review_date" label="Ngày rà soát kết quả" type="date" defaultValue={d?.review_date} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <LinkPicker name="evidence_ids" label="Bằng chứng hỗ trợ" options={evidence} defaultSelected={selectedEvidence} hint="Ưu tiên bằng chứng đã xác minh." />
        <LinkPicker name="recommendation_ids" label="Thực hiện khuyến nghị" options={recommendations} defaultSelected={selectedRecommendations} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" asChild>
          <Link href={d ? `/${slug}/decisions/${d.id}` : `/${slug}/decisions`}>Hủy</Link>
        </Button>
        <SubmitButton>{d ? "Lưu thay đổi" : "Lưu quyết định"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function OutcomeDialog({ orgId, decisionId, outcome }: { orgId: string; decisionId: string; outcome?: Tables<"outcomes"> }) {
  const o = outcome;
  return (
    <FormDialog
      wide
      title={o ? `Cập nhật kết quả ${o.code}` : "Ghi nhận kết quả"}
      description="So sánh kết quả kỳ vọng với thực tế. Chênh lệch được tính tự động khi có cả hai giá trị."
      action={saveOutcome}
      trigger={
        o ? (
          <Button variant="outline" size="sm"><Pencil /> Cập nhật</Button>
        ) : (
          <Button size="sm"><Plus /> Ghi nhận kết quả</Button>
        )
      }
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="decision_id" value={decisionId} />
      {o && <input type="hidden" name="id" value={o.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="expected_outcome" label="Kết quả kỳ vọng" required multiline defaultValue={o?.expected_outcome} />
        <TextField name="actual_outcome" label="Kết quả thực tế" multiline defaultValue={o?.actual_outcome} />
        <TextField name="metric_name" label="Chỉ số đo" defaultValue={o?.metric_name} placeholder="VD: Thời gian đối chiếu" />
        <TextField name="unit" label="Đơn vị" defaultValue={o?.unit} placeholder="VD: ngày, triệu đồng, %" />
        <TextField name="expected_value" label="Giá trị kỳ vọng" defaultValue={o?.expected_value} />
        <TextField name="actual_value" label="Giá trị thực tế" defaultValue={o?.actual_value} />
        <TextField name="measured_at" label="Ngày đo" type="date" defaultValue={o?.measured_at} />
        <TextField name="lessons_learned" label="Bài học rút ra" multiline defaultValue={o?.lessons_learned} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}
