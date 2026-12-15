"use client";

import { useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { ActionForm, ConfirmAction, FormDialog, SubmitButton, TextField, useFormState } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { reviewSuggestion, runAnalysisAction, saveAiSettings } from "./actions";
import { ANALYSES, ANALYSIS_LABEL } from "./types";

export function RunForm({
  orgId,
  projects,
  defaultProject,
}: {
  orgId: string;
  projects: { id: string; code: string; name: string }[];
  defaultProject?: string | null;
}) {
  const [project, setProject] = useState(defaultProject ?? "");
  return (
    <ActionForm action={runAnalysisAction}>
      <input type="hidden" name="organization_id" value={orgId} />
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Chọn phân tích</legend>
        {ANALYSES.map((a) => {
          const disabled = a === "report_summary" && !project;
          return (
            <label key={a} className="flex items-start gap-2 rounded-md border p-2 text-sm has-[:disabled]:opacity-50">
              <input
                type="checkbox"
                name="analysis"
                value={a}
                defaultChecked={a !== "report_summary"}
                disabled={disabled}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium">{ANALYSIS_LABEL[a].vi}</span>
                <span className="block text-xs text-muted-foreground">
                  {disabled ? "Chọn một dự án tư vấn có bản nháp báo cáo." : ANALYSIS_LABEL[a].hint}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {projects.length > 0 && (
        <div className="grid gap-1.5 sm:max-w-sm">
          <Label htmlFor="f-project_id">Phạm vi dự án tư vấn</Label>
          <Select id="f-project_id" name="project_id" defaultValue={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">Toàn bộ tổ chức (không gắn dự án)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">Gợi ý gắn dự án là tài liệu nội bộ của tư vấn viên cho đến khi được duyệt.</p>
        </div>
      )}
      <div>
        <SubmitButton>
          <Sparkles /> Chạy phân tích
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function ReviewActions({ orgId, id, code }: { orgId: string; id: string; code: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmAction
        action={reviewSuggestion}
        fields={{ organization_id: orgId, id, decision: "accept" }}
        title={`Duyệt gợi ý ${code}?`}
        description="Gợi ý sẽ trở thành bản ghi chính thức (phát hiện dạng giả thuyết kèm bằng chứng chưa xác minh, khuyến nghị ở trạng thái đề xuất, hoặc cập nhật tài liệu). Bạn chịu trách nhiệm đã đọc các nguồn trích dẫn."
        confirmLabel="Duyệt"
        trigger={
          <Button size="sm">
            <Check /> Duyệt
          </Button>
        }
      >
        <TextField name="note" label="Ghi chú duyệt (không bắt buộc)" multiline />
      </ConfirmAction>
      <FormDialog
        action={reviewSuggestion}
        title={`Từ chối gợi ý ${code}`}
        description="Gợi ý bị từ chối sẽ không được đề xuất lại."
        submitLabel="Từ chối"
        trigger={
          <Button size="sm" variant="outline">
            <X /> Từ chối
          </Button>
        }
      >
        <input type="hidden" name="organization_id" value={orgId} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="decision" value="reject" />
        <TextField name="note" label="Lý do từ chối" required multiline />
      </FormDialog>
    </div>
  );
}

/** Remounted after every submit (React resets the form), starting from the values just submitted. */
function ExternalFieldsKeyed(props: { defaults: SettingsDefaults; keyConfigured: boolean }) {
  const state = useFormState();
  return <ExternalFields key={state.ts ?? 0} {...props} />;
}

function ExternalFields({ defaults, keyConfigured }: { defaults: SettingsDefaults; keyConfigured: boolean }) {
  const state = useFormState();
  const echoed = state.ok ? undefined : state.values;
  const [provider, setProvider] = useState(echoed?.provider ?? defaults.provider);
  const err = state.fieldErrors?.external_allowed;
  return (
    <>
      <div className="grid gap-1.5 sm:max-w-sm">
        <Label htmlFor="f-provider">Nhà cung cấp AI</Label>
        <Select id="f-provider" name="provider" defaultValue={provider} onChange={(e) => setProvider(e.target.value)}>
          <option value="local">Bộ phân tích nội bộ (không gửi dữ liệu ra ngoài)</option>
          <option value="anthropic">Claude của Anthropic (dịch vụ bên ngoài)</option>
        </Select>
      </div>
      {provider === "anthropic" && (
        <div className="grid gap-3 rounded-md border border-amber-200 bg-amber-50/60 p-3">
          {!keyConfigured && (
            <p className="text-sm text-amber-900">
              Máy chủ chưa có khóa API cho Claude (biến môi trường <code>LH_AI_ANTHROPIC_API_KEY</code>). Bạn vẫn có thể ủy quyền, nhưng
              phân tích sẽ tiếp tục chạy bằng bộ nội bộ cho đến khi quản trị hệ thống cấu hình khóa.
            </p>
          )}
          <TextField name="model" label="Mô hình" defaultValue={defaults.model ?? "claude-opus-5-5"} hint="Mặc định: claude-opus-5-5." />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="external_allowed"
              value="on"
              defaultChecked={echoed ? echoed.external_allowed === "on" : defaults.external_allowed}
              className="mt-0.5"
            />
            <span>
              Tôi là chủ doanh nghiệp và đồng ý gửi tiêu đề, mô tả, tên tệp tài liệu và các nhận định số liệu (đã che email, số điện thoại,
              mã số dài) tới dịch vụ AI của Anthropic để phân loại, trích xuất và viết lại gợi ý.
            </span>
          </label>
          {err && <p className="text-xs text-destructive">{err}</p>}
          <TextField
            name="authorization_note"
            label="Phạm vi ủy quyền"
            required
            multiline
            defaultValue={defaults.authorization_note ?? ""}
            hint="Ví dụ: đồng ý cho dự án chẩn đoán 2027, chỉ dữ liệu tài liệu và số liệu tổng hợp."
          />
        </div>
      )}
    </>
  );
}

type SettingsDefaults = { provider: string; model: string | null; external_allowed: boolean; authorization_note: string | null };

export function AiSettingsForm({ orgId, defaults, keyConfigured }: { orgId: string; defaults: SettingsDefaults; keyConfigured: boolean }) {
  return (
    <ActionForm action={saveAiSettings}>
      <input type="hidden" name="organization_id" value={orgId} />
      <ExternalFieldsKeyed defaults={defaults} keyConfigured={keyConfigured} />
      <div>
        <SubmitButton>Lưu cấu hình</SubmitButton>
      </div>
    </ActionForm>
  );
}
