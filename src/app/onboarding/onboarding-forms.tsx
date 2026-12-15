"use client";

import { ActionForm, InlineAction, SelectField, SubmitButton, TextField } from "@/components/forms";
import { industries, sizes } from "@/lib/labels";
import { acceptInvitation, createConsultancy, createDemoOrganization, createOrganization } from "../org-actions";

export function CreateOrgForm() {
  return (
    <ActionForm action={createOrganization} refresh={false}>
      <TextField name="name" label="Tên doanh nghiệp" required placeholder="Công ty TNHH …" />
      <SelectField name="industry" label="Ngành" options={industries.map((i) => ({ value: i, label: i }))} emptyLabel="— Chọn ngành —" />
      <SelectField name="employee_count_range" label="Quy mô nhân sự" options={sizes.map((s) => ({ value: s, label: s + " người" }))} emptyLabel="— Chọn quy mô —" />
      <SubmitButton>Tạo tổ chức</SubmitButton>
    </ActionForm>
  );
}

export function CreateConsultancyForm() {
  return (
    <ActionForm action={createConsultancy} refresh={false}>
      <TextField name="name" label="Tên đơn vị tư vấn" required defaultValue="LH Services" />
      <SubmitButton variant="outline">Tạo không gian tư vấn</SubmitButton>
    </ActionForm>
  );
}

export function DemoButton() {
  return (
    <ActionForm action={createDemoOrganization} refresh={false}>
      <SubmitButton variant="outline">Tạo tổ chức dữ liệu mẫu</SubmitButton>
    </ActionForm>
  );
}

export function AcceptInvite({ id }: { id: string }) {
  return (
    <InlineAction action={acceptInvitation} fields={{ invitation_id: id }} variant="default">
      Chấp nhận
    </InlineAction>
  );
}
