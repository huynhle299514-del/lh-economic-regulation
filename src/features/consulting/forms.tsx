"use client";

import { useState } from "react";
import { ArrowRightLeft, Link2, Pencil, Plus, Send, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionForm, ConfirmAction, FormDialog, SelectField, SubmitButton, TextField } from "@/components/forms";
import {
  auditStepStatus,
  deliverableStatus,
  leadSource,
  meetingKind,
  projectStage,
  taskStatus,
  levels,
} from "@/lib/labels";
import { fmtNumber } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import {
  assignConsultant,
  convertLead,
  createProject,
  deleteReport,
  generateReport,
  publishReport,
  handoverProject,
  inviteClientOwner,
  linkRecord,
  saveAuditStep,
  saveClient,
  saveDeliverable,
  saveLead,
  saveMeeting,
  savePackage,
  saveProject,
  saveTask,
} from "./actions";

type Opt = { value: string; label: string };
const entries = (m: Record<string, { vi: string }>, only?: readonly string[]) =>
  Object.entries(m)
    .filter(([k]) => !only || only.includes(k))
    .map(([k, v]) => ({ value: k, label: v.vi }));
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const money = (v: number | null | undefined) => (v === null || v === undefined ? "" : fmtNumber(v));
const WORK_STAGES = ["discovery", "diagnosis", "architecture", "implementation", "verification"] as const;

function Check({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 accent-slate-800" />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

// ---------------------------------------------------------------------------
// LH workspace
// ---------------------------------------------------------------------------
export function LeadDialog({ orgId, row, packages }: { orgId: string; row?: Tables<"leads">; packages: Opt[] }) {
  return (
    <FormDialog
      wide
      title={row ? `Sửa ${row.code}` : "Thêm khách hàng tiềm năng"}
      action={saveLead}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa ${row.company_name}`}><Pencil /></Button> : <Button size="sm"><Plus /> Thêm khách hàng tiềm năng</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="company_name" label="Tên doanh nghiệp" required defaultValue={row?.company_name} className="sm:col-span-2" />
        <TextField name="contact_name" label="Người liên hệ" defaultValue={row?.contact_name} />
        <TextField name="phone" label="Điện thoại" defaultValue={row?.phone} />
        <TextField name="email" label="Email" type="email" defaultValue={row?.email} />
        <TextField name="industry" label="Ngành" defaultValue={row?.industry} />
        <SelectField name="source" label="Nguồn" required options={entries(leadSource)} defaultValue={row?.source ?? "referral"} />
        <SelectField name="stage" label="Giai đoạn" required options={[...entries({ new: { vi: "Mới" }, contacted: { vi: "Đã liên hệ" }, qualified: { vi: "Đủ điều kiện" }, proposal: { vi: "Đã gửi đề xuất" }, lost: { vi: "Không thành" } })]} defaultValue={row?.stage ?? "new"} />
        <SelectField name="service_package_id" label="Gói quan tâm" options={packages} defaultValue={row?.service_package_id} emptyLabel="— Chưa rõ —" />
        <TextField name="estimated_value" label="Giá trị ước tính (VND)" defaultValue={money(row?.estimated_value)} hint="Ước tính, không phải doanh thu." />
        <TextField name="next_action" label="Việc tiếp theo" defaultValue={row?.next_action} />
        <TextField name="next_action_date" label="Hạn việc tiếp theo" type="date" defaultValue={row?.next_action_date} />
        <TextField name="lost_reason" label="Lý do không thành" defaultValue={row?.lost_reason} hint="Bắt buộc khi chọn Không thành." className="sm:col-span-2" />
        <TextField name="notes" label="Ghi chú" multiline defaultValue={row?.notes} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function ConvertLeadDialog({ orgId, lead }: { orgId: string; lead: Tables<"leads"> }) {
  return (
    <FormDialog
      title={`Chuyển ${lead.company_name} thành khách hàng`}
      description="Tạo không gian làm việc riêng cho khách hàng. Bạn được cấp quyền tư vấn viên 60 ngày để chuẩn bị dự án. Nếu nhập email, chủ doanh nghiệp sẽ nhận lời mời làm Chủ sở hữu không gian của họ."
      action={convertLead}
      submitLabel="Chuyển thành khách hàng"
      trigger={<Button size="sm" variant="outline" aria-label={`Chuyển ${lead.company_name} thành khách hàng`}><ArrowRightLeft /> Chuyển thành khách hàng</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="id" value={lead.id} />
      <TextField name="owner_email" label="Email chủ doanh nghiệp" type="email" defaultValue={lead.email} hint="Không bắt buộc. Có thể mời sau." />
    </FormDialog>
  );
}

export function ClientDialog({ orgId, row }: { orgId: string; row: Tables<"clients"> }) {
  return (
    <FormDialog
      title={`Sửa ${row.code}`}
      action={saveClient}
      trigger={<Button variant="outline" size="sm"><Pencil /> Sửa thông tin</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="id" value={row.id} />
      <TextField name="name" label="Tên khách hàng" required defaultValue={row.name} />
      <TextField name="contact_name" label="Người liên hệ" defaultValue={row.contact_name} />
      <TextField name="phone" label="Điện thoại" defaultValue={row.phone} />
      <TextField name="email" label="Email" type="email" defaultValue={row.email} />
      <TextField name="industry" label="Ngành" defaultValue={row.industry} />
      <TextField name="notes" label="Ghi chú" multiline defaultValue={row.notes} />
    </FormDialog>
  );
}

export function InviteOwnerDialog({ clientId }: { clientId: string }) {
  return (
    <FormDialog
      title="Mời chủ doanh nghiệp"
      description="Chủ doanh nghiệp đăng ký/đăng nhập bằng email này và chấp nhận lời mời để trở thành Chủ sở hữu không gian của họ. Không bao giờ hỏi mật khẩu của khách hàng."
      action={inviteClientOwner}
      submitLabel="Gửi lời mời"
      trigger={<Button size="sm" variant="outline"><Send /> Mời chủ doanh nghiệp</Button>}
    >
      <input type="hidden" name="id" value={clientId} />
      <TextField name="email" label="Email" type="email" required />
    </FormDialog>
  );
}

export function PackageDialog({ orgId, row }: { orgId: string; row: Tables<"service_packages"> }) {
  const templates = (row.deliverable_templates as { title: string; stage?: string }[]) ?? [];
  return (
    <FormDialog
      wide
      title={`Cấu hình gói ${row.code}`}
      action={savePackage}
      trigger={<Button variant="outline" size="sm" aria-label={`Cấu hình ${row.name}`}><Pencil /> Cấu hình</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="id" value={row.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên gói" required defaultValue={row.name} />
        <TextField name="name_en" label="Tên tiếng Anh" defaultValue={row.name_en} />
        <TextField name="description" label="Mô tả" multiline defaultValue={row.description} className="sm:col-span-2" />
        <TextField name="default_duration_days" label="Thời lượng mặc định (ngày)" required defaultValue={row.default_duration_days} />
        <TextField name="base_price" label="Giá cơ sở (VND)" defaultValue={money(row.base_price)} hint="Để trống nếu báo giá theo từng dự án." />
        <TextField
          name="deliverables"
          label="Sản phẩm bàn giao mẫu"
          multiline
          defaultValue={templates.map((t) => `${t.title} | ${t.stage ?? "diagnosis"}`).join("\n")}
          hint="Mỗi dòng một sản phẩm: Tên | giai đoạn (discovery, diagnosis, architecture, implementation, verification, handover). Áp dụng cho dự án tạo sau."
          className="sm:col-span-2"
        />
        <Check name="includes_audit" label="Có quy trình kiểm toán 10 bước" defaultChecked={row.includes_audit} />
        <Check name="active" label="Đang cung cấp" defaultChecked={row.active} />
      </div>
    </FormDialog>
  );
}

export function NewProjectDialog({
  orgId,
  clients,
  packages,
  defaultClient,
}: {
  orgId: string;
  clients: Opt[];
  packages: Opt[];
  defaultClient?: string;
}) {
  return (
    <FormDialog
      wide
      title="Tạo dự án tư vấn"
      description="Dự án và mọi hồ sơ của nó nằm trong không gian của khách hàng. Bạn trở thành trưởng dự án, có quyền truy cập đến 30 ngày sau ngày kết thúc."
      action={createProject}
      submitLabel="Tạo dự án"
      trigger={<Button size="sm"><Plus /> Tạo dự án</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="client_id" label="Khách hàng" required options={clients} defaultValue={defaultClient} emptyLabel="— Chọn —" />
        <SelectField name="service_package_id" label="Gói dịch vụ" required options={packages} emptyLabel="— Chọn —" />
        <TextField name="name" label="Tên dự án" required className="sm:col-span-2" />
        <TextField name="scope" label="Phạm vi" multiline className="sm:col-span-2" />
        <TextField name="objectives" label="Mục tiêu" multiline className="sm:col-span-2" />
        <TextField name="budget" label="Ngân sách (VND)" />
        <div />
        <TextField name="start_date" label="Ngày bắt đầu" type="date" required defaultValue={today()} />
        <TextField name="end_date" label="Ngày kết thúc" type="date" hint="Để trống: tính theo thời lượng của gói." />
      </div>
    </FormDialog>
  );
}

// ---------------------------------------------------------------------------
// Project workspace
// ---------------------------------------------------------------------------
export function ProjectEditDialog({ orgId, row }: { orgId: string; row: Tables<"projects"> }) {
  return (
    <FormDialog wide title={`Sửa ${row.code}`} action={saveProject} trigger={<Button variant="outline" size="sm"><Pencil /> Sửa dự án</Button>}>
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="id" value={row.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Tên dự án" required defaultValue={row.name} className="sm:col-span-2" />
        <TextField name="scope" label="Phạm vi" multiline defaultValue={row.scope} className="sm:col-span-2" />
        <TextField name="objectives" label="Mục tiêu" multiline defaultValue={row.objectives} className="sm:col-span-2" />
        <TextField name="budget" label="Ngân sách (VND)" defaultValue={money(row.budget)} />
        <SelectField name="status" label="Trạng thái" required options={[{ value: "active", label: "Đang thực hiện" }, { value: "on_hold", label: "Tạm dừng" }, { value: "cancelled", label: "Đã hủy" }]} defaultValue={row.status} />
        <TextField name="start_date" label="Ngày bắt đầu" type="date" required defaultValue={row.start_date} />
        <TextField name="end_date" label="Ngày kết thúc" type="date" defaultValue={row.end_date} />
      </div>
    </FormDialog>
  );
}

export function AssignConsultantDialog({ projectId, people }: { projectId: string; people: Opt[] }) {
  return (
    <FormDialog
      title="Thêm tư vấn viên"
      description="Chỉ nhân sự của LH Services. Người được thêm có quyền tư vấn viên trong không gian khách hàng đến 30 ngày sau ngày kết thúc dự án; quyền bị thu hồi khi bàn giao."
      action={assignConsultant}
      submitLabel="Thêm vào dự án"
      trigger={<Button size="sm" variant="outline"><UserPlus /> Thêm tư vấn viên</Button>}
    >
      <input type="hidden" name="id" value={projectId} />
      <SelectField name="user_id" label="Tư vấn viên" required options={people} emptyLabel="— Chọn —" />
    </FormDialog>
  );
}

export function TaskDialog({
  orgId,
  projectId,
  row,
  people,
  employees,
  findings,
  recommendations,
  defaultStage,
}: {
  orgId: string;
  projectId: string;
  row?: Tables<"tasks">;
  people: Opt[];
  employees: Opt[];
  findings: Opt[];
  recommendations: Opt[];
  defaultStage?: string;
}) {
  return (
    <FormDialog
      wide
      title={row ? `Sửa ${row.code}` : "Thêm nhiệm vụ"}
      action={saveTask}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa ${row.title}`}><Pencil /></Button> : <Button size="sm"><Plus /> Thêm nhiệm vụ</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="project_id" value={projectId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="title" label="Nhiệm vụ" required defaultValue={row?.title} className="sm:col-span-2" />
        <TextField name="description" label="Mô tả" multiline defaultValue={row?.description} className="sm:col-span-2" />
        <SelectField name="stage" label="Giai đoạn" required options={entries(projectStage)} defaultValue={row?.stage ?? defaultStage ?? "discovery"} />
        <SelectField name="status" label="Trạng thái" required options={entries(taskStatus)} defaultValue={row?.status ?? "todo"} />
        <SelectField name="priority" label="Ưu tiên" required options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} · ${levels[n]}` }))} defaultValue={String(row?.priority ?? 3)} />
        <TextField name="due_date" label="Hạn" type="date" defaultValue={row?.due_date} />
        <SelectField name="assignee_user_id" label="Tư vấn viên phụ trách" options={people} defaultValue={row?.assignee_user_id} emptyLabel="— Không —" />
        <SelectField name="assignee_employee_id" label="Nhân sự khách hàng phụ trách" options={employees} defaultValue={row?.assignee_employee_id} emptyLabel="— Không —" />
        <SelectField name="finding_id" label="Thuộc phát hiện" options={findings} defaultValue={row?.finding_id} emptyLabel="— Không —" />
        <SelectField name="recommendation_id" label="Triển khai khuyến nghị" options={recommendations} defaultValue={row?.recommendation_id} emptyLabel="— Không —" />
        <Check name="visible_to_client" label="Khách hàng xem được" defaultChecked={row?.visible_to_client ?? true} />
      </div>
    </FormDialog>
  );
}

export function DeliverableDialog({
  orgId,
  projectId,
  row,
  documents,
}: {
  orgId: string;
  projectId: string;
  row?: Tables<"project_deliverables">;
  documents: Opt[];
}) {
  return (
    <FormDialog
      wide
      title={row ? "Sửa sản phẩm bàn giao" : "Thêm sản phẩm bàn giao"}
      description="Khách hàng nghiệm thu sản phẩm ở trạng thái Đã gửi khách. Miễn trừ cần ghi lý do."
      action={saveDeliverable}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa ${row.title}`}><Pencil /></Button> : <Button size="sm"><Plus /> Thêm sản phẩm</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="project_id" value={projectId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="title" label="Sản phẩm" required defaultValue={row?.title} className="sm:col-span-2" />
        <TextField name="description" label="Mô tả" multiline defaultValue={row?.description} className="sm:col-span-2" />
        <SelectField name="stage" label="Giai đoạn" required options={entries(projectStage)} defaultValue={row?.stage ?? "diagnosis"} />
        <SelectField name="status" label="Trạng thái" required options={entries(deliverableStatus, ["planned", "in_progress", "submitted", "waived"])} defaultValue={row?.status === "accepted" ? "submitted" : (row?.status ?? "planned")} />
        <TextField name="due_date" label="Hạn" type="date" defaultValue={row?.due_date} />
        <SelectField name="document_id" label="Tài liệu đính kèm" options={documents} defaultValue={row?.document_id} emptyLabel="— Không —" />
        <TextField name="waived_reason" label="Lý do miễn trừ" defaultValue={row?.waived_reason} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function AuditStepDialog({ orgId, row }: { orgId: string; row: Tables<"audit_steps"> }) {
  return (
    <FormDialog
      title={`Bước ${row.step_no}. ${row.name}`}
      action={saveAuditStep}
      trigger={<Button variant="ghost" size="icon" aria-label={`Cập nhật bước ${row.step_no}`}><Pencil /></Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="id" value={row.id} />
      <SelectField name="status" label="Trạng thái" required options={entries(auditStepStatus)} defaultValue={row.status} />
      <TextField name="notes" label="Ghi chú" multiline defaultValue={row.notes} />
    </FormDialog>
  );
}

export function MeetingDialog({ orgId, projectId, row, steps }: { orgId: string; projectId: string; row?: Tables<"meetings">; steps: Opt[] }) {
  return (
    <FormDialog
      wide
      title={row ? `Sửa ${row.code}` : "Ghi biên bản làm việc"}
      description="Phỏng vấn, hội thảo, quan sát tại chỗ. Ghi đúng những gì nghe/thấy; nhận định để ở phần Phát hiện."
      action={saveMeeting}
      trigger={row ? <Button variant="ghost" size="icon" aria-label={`Sửa ${row.title}`}><Pencil /></Button> : <Button size="sm" variant="outline"><Plus /> Ghi biên bản</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="project_id" value={projectId} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="title" label="Tiêu đề" required defaultValue={row?.title} className="sm:col-span-2" />
        <SelectField name="kind" label="Hình thức" required options={entries(meetingKind)} defaultValue={row?.kind ?? "interview"} />
        <TextField name="held_on" label="Ngày" type="date" required defaultValue={row?.held_on ?? today()} />
        <TextField name="participants" label="Người tham gia" defaultValue={row?.participants} className="sm:col-span-2" />
        <SelectField name="audit_step_no" label="Thuộc bước kiểm toán" options={steps} defaultValue={row?.audit_step_no} emptyLabel="— Không —" className="sm:col-span-2" />
        <TextField name="notes" label="Nội dung" multiline defaultValue={row?.notes} className="sm:col-span-2" />
      </div>
    </FormDialog>
  );
}

export function LinkRecordDialog({
  orgId,
  projectId,
  groups,
}: {
  orgId: string;
  projectId: string;
  groups: { table: string; label: string; options: Opt[] }[];
}) {
  const [table, setTable] = useState(groups[0]?.table ?? "findings");
  const current = groups.find((g) => g.table === table);
  return (
    <FormDialog
      title="Gắn hồ sơ vào dự án"
      description="Gắn phát hiện, bằng chứng, khuyến nghị, quyết định, kết quả hoặc tài liệu đã có của khách hàng vào dự án này."
      action={linkRecord}
      submitLabel="Gắn vào dự án"
      trigger={<Button size="sm" variant="outline"><Link2 /> Gắn hồ sơ</Button>}
    >
      <input type="hidden" name="organization_id" value={orgId} />
      <input type="hidden" name="project_id" value={projectId} />
      <div className="grid gap-1.5">
        <label htmlFor="f-table" className="text-sm font-medium">Loại hồ sơ</label>
        <select
          id="f-table"
          name="table"
          value={table}
          onChange={(e) => setTable(e.target.value)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          {groups.map((g) => (
            <option key={g.table} value={g.table}>
              {g.label} ({g.options.length})
            </option>
          ))}
        </select>
      </div>
      <SelectField key={table} name="record_id" label="Hồ sơ" required options={current?.options ?? []} emptyLabel={current?.options.length ? "— Chọn —" : "Không có hồ sơ chưa gắn"} />
    </FormDialog>
  );
}

export function StageSelect({ orgId, projectId, stage, action }: { orgId: string; projectId: string; stage: string; action: React.ComponentProps<typeof ConfirmAction>["action"] }) {
  return (
    <ConfirmAction
      action={action}
      fields={{ organization_id: orgId, id: projectId }}
      title="Chuyển giai đoạn dự án"
      description="Bàn giao không chọn ở đây; dùng chức năng Bàn giao khi mọi sản phẩm đã được nghiệm thu."
      confirmLabel="Chuyển giai đoạn"
      trigger={<Button size="sm" variant="outline"><ArrowRightLeft /> Chuyển giai đoạn</Button>}
    >
      <SelectField name="stage" label="Giai đoạn" required options={entries(projectStage, WORK_STAGES)} defaultValue={stage === "handover" ? "verification" : stage} />
    </ConfirmAction>
  );
}

export function HandoverDialog({ projectId, openDeliverables }: { projectId: string; openDeliverables: number }) {
  return (
    <ConfirmAction
      action={handoverProject}
      fields={{ id: projectId }}
      destructive
      title="Bàn giao và đóng dự án"
      description="Dự án chuyển sang Bàn giao, mọi tư vấn viên bị thu hồi quyền truy cập vào không gian của khách hàng ngay lập tức (kể cả bạn). Khách hàng giữ toàn bộ hồ sơ. Không thể hoàn tác."
      confirmLabel="Bàn giao và thu hồi quyền"
      trigger={<Button size="sm" disabled={openDeliverables > 0}>Bàn giao dự án</Button>}
    >
      <TextField name="handover_note" label="Nội dung bàn giao" required multiline placeholder="Đã bàn giao: báo cáo chẩn đoán, sổ bằng chứng, lộ trình…" />
    </ConfirmAction>
  );
}

export function GenerateReportForm({ projectId }: { projectId: string }) {
  return (
    <ActionForm action={generateReport} refresh={false}>
      <input type="hidden" name="project_id" value={projectId} />
      <TextField
        name="executive_summary"
        label="Tóm tắt điều hành"
        required
        multiline
        hint="Viết bằng lời của tư vấn viên. Các chương còn lại được lập tự động từ phát hiện, bằng chứng, khuyến nghị và tài liệu đã gắn với dự án."
      />
      <div>
        <SubmitButton>Lập báo cáo (bản nháp)</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PublishReportButton({ reportId }: { reportId: string }) {
  return (
    <ConfirmAction
      action={publishReport}
      fields={{ id: reportId }}
      title="Phát hành báo cáo cho khách hàng?"
      description="Khách hàng sẽ xem được báo cáo trong Cổng khách hàng. Phát hiện, bằng chứng và khuyến nghị được trích dẫn sẽ chuyển sang khách hàng xem được. Nội dung báo cáo không sửa được sau khi phát hành."
      confirmLabel="Phát hành"
      trigger={<Button size="sm"><Send /> Phát hành cho khách hàng</Button>}
    />
  );
}

export function DeleteReportButton({ orgId, reportId, projectId }: { orgId: string; reportId: string; projectId: string }) {
  return (
    <ConfirmAction
      action={deleteReport}
      fields={{ organization_id: orgId, id: reportId, project_id: projectId }}
      destructive
      title="Xóa bản nháp này?"
      confirmLabel="Xóa"
      trigger={<Button size="sm" variant="outline">Xóa bản nháp</Button>}
    />
  );
}
