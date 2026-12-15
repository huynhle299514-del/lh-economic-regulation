"use client";

import { Trash2, UserPlus } from "lucide-react";
import { ActionForm, ConfirmAction, InlineAction, SelectField, SubmitButton, TextField } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { industries, roles, sizes } from "@/lib/labels";
import type { Tables } from "@/lib/supabase/database.types";
import {
  changeMemberRole,
  deleteDemoOrganization,
  inviteMember,
  removeMember,
  revokeInvitation,
  updateOrganization,
} from "@/app/org-actions";

export function OrgProfileForm({ org, canEdit }: { org: Tables<"organizations">; canEdit: boolean }) {
  return (
    <ActionForm action={updateOrganization}>
      <input type="hidden" name="organization_id" value={org.id} />
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên doanh nghiệp" required defaultValue={org.name} className="sm:col-span-2" />
        <SelectField name="industry" label="Ngành" options={[...new Set([...(org.industry ? [org.industry] : []), ...industries])].map((i) => ({ value: i, label: i }))} defaultValue={org.industry} emptyLabel="— Chọn —" />
        <SelectField name="employee_count_range" label="Quy mô" options={sizes.map((s) => ({ value: s, label: s + " người" }))} defaultValue={org.employee_count_range} emptyLabel="— Chọn —" />
        <TextField name="tax_code" label="Mã số thuế" defaultValue={org.tax_code} />
        <TextField name="address" label="Địa chỉ" defaultValue={org.address} />
        <TextField name="description" label="Mô tả" multiline defaultValue={org.description} className="sm:col-span-2" />
      </fieldset>
      {canEdit && <div><SubmitButton>Lưu thông tin</SubmitButton></div>}
    </ActionForm>
  );
}

export function InviteForm({ orgId }: { orgId: string }) {
  return (
    <ActionForm action={inviteMember} resetOnSuccess className="sm:grid-cols-[1fr_12rem_auto] sm:items-end">
      <input type="hidden" name="organization_id" value={orgId} />
      <TextField name="email" label="Email người được mời" type="email" required />
      <SelectField
        name="role"
        label="Vai trò"
        required
        options={(["admin", "editor", "viewer"] as const).map((r) => ({ value: r, label: roles[r].vi }))}
        defaultValue="viewer"
      />
      <SubmitButton><UserPlus /> Mời</SubmitButton>
    </ActionForm>
  );
}

export function MemberRow({
  orgId,
  m,
  isSelf,
  canManage,
  callerIsOwner,
}: {
  orgId: string;
  m: { id: string; role: string; name: string; email: string };
  isSelf: boolean;
  canManage: boolean;
  callerIsOwner: boolean;
}) {
  const editable = canManage && (callerIsOwner || m.role !== "owner");
  const options = (["owner", "admin", "editor", "viewer"] as const).filter((r) => r !== "owner" || callerIsOwner);
  return (
    <div className="flex flex-wrap items-center gap-2 border-b py-2 text-sm last:border-0">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{m.name}{isSelf && <span className="ml-1 text-xs text-muted-foreground">(bạn)</span>}</p>
        <p className="text-xs text-muted-foreground">{m.email}</p>
      </div>
      {editable ? (
        <div className="flex flex-wrap items-center gap-1">
          {options.filter((r) => r !== m.role).map((r) => (
            <InlineAction key={r} action={changeMemberRole} fields={{ organization_id: orgId, id: m.id, role: r }} variant="ghost" size="sm" title={`Đổi thành ${roles[r].vi}`}>
              → {roles[r].vi}
            </InlineAction>
          ))}
          <ConfirmAction
            action={removeMember}
            fields={{ organization_id: orgId, id: m.id }}
            destructive
            title={`Xóa ${m.name} khỏi tổ chức?`}
            description="Người này sẽ mất quyền truy cập ngay lập tức. Dữ liệu họ đã tạo vẫn được giữ lại."
            confirmLabel="Xóa thành viên"
            trigger={<Button variant="ghost" size="icon" aria-label="Xóa thành viên"><Trash2 /></Button>}
          />
        </div>
      ) : null}
      <span className="rounded bg-muted px-2 py-0.5 text-xs">{roles[m.role]?.vi ?? m.role}</span>
    </div>
  );
}

export function RevokeInvite({ orgId, id }: { orgId: string; id: string }) {
  return (
    <InlineAction action={revokeInvitation} fields={{ organization_id: orgId, id }} variant="ghost" size="sm">
      Thu hồi
    </InlineAction>
  );
}

export function DeleteDemo({ orgId, name }: { orgId: string; name: string }) {
  return (
    <ConfirmAction
      action={deleteDemoOrganization}
      fields={{ organization_id: orgId }}
      destructive
      title="Xóa tổ chức dữ liệu mẫu?"
      description={`Toàn bộ dữ liệu mẫu của "${name}" sẽ bị xóa vĩnh viễn. Dữ liệu thật của bạn ở các tổ chức khác không bị ảnh hưởng.`}
      confirmLabel="Xóa dữ liệu mẫu"
      trigger={<Button variant="destructive"><Trash2 /> Xóa tổ chức dữ liệu mẫu</Button>}
    />
  );
}
