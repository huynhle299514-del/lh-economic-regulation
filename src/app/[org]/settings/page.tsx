import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { roles } from "@/lib/labels";
import { fmtDateTime } from "@/lib/format";
import { DeleteDemo, InviteForm, MemberRow, OrgProfileForm, RevokeInvite } from "@/features/settings-forms";

export const metadata: Metadata = { title: "Cài đặt" };

const TABLE_VI: Record<string, string> = {
  organizations: "Tổ chức", memberships: "Thành viên", organization_invitations: "Lời mời", departments: "Phòng ban",
  employees: "Nhân sự", resources: "Nguồn lực", resource_dependencies: "Phụ thuộc", documents: "Tài liệu",
  evidence: "Bằng chứng", evidence_resources: "Liên kết bằng chứng–nguồn lực", findings: "Phát hiện",
  finding_evidence: "Liên kết phát hiện–bằng chứng", finding_resources: "Liên kết phát hiện–nguồn lực",
  recommendations: "Khuyến nghị", recommendation_findings: "Liên kết khuyến nghị–phát hiện", decisions: "Quyết định",
  decision_evidence: "Liên kết quyết định–bằng chứng", decision_recommendations: "Liên kết quyết định–khuyến nghị", outcomes: "Kết quả",
};
const ACTION_VI: Record<string, string> = {
  insert: "tạo", update: "sửa", delete: "xóa", status_change: "đổi trạng thái", verify: "xác minh", archive: "lưu trữ", restore: "khôi phục",
};

export default async function SettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const [{ data: members }, { data: invites }, { data: logs }] = await Promise.all([
    supabase.from("memberships").select("id, role, user_id, created_at").eq("organization_id", ctx.org.id).is("revoked_at", null).order("created_at"),
    ctx.isManager
      ? supabase.from("organization_invitations").select("*").eq("organization_id", ctx.org.id).is("accepted_at", null).is("revoked_at", null)
      : Promise.resolve({ data: [] as { id: string; email: string; role: string; created_at: string }[] }),
    ctx.canGovern
      ? supabase.from("audit_logs").select("*").eq("organization_id", ctx.org.id).order("occurred_at", { ascending: false }).limit(40)
      : Promise.resolve({ data: null }),
  ]);
  const userIds = [...new Set([...(members ?? []).map((m) => m.user_id), ...(logs ?? []).map((l) => l.actor_user_id).filter((x): x is string => !!x)])];
  const { data: profiles } = userIds.length ? await supabase.from("profiles").select("id, full_name, email").in("id", userIds) : { data: [] };
  const pmap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return (
    <>
      <PageHeader title="Cài đặt" en="Settings" description="Thông tin tổ chức, thành viên và nhật ký hoạt động." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Thông tin tổ chức</CardTitle><CardDescription>Organization profile</CardDescription></CardHeader>
          <CardContent><OrgProfileForm org={ctx.org} canEdit={ctx.isManager} /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Thành viên</CardTitle>
            <CardDescription>Mỗi tổ chức hoàn toàn tách biệt; chỉ thành viên mới xem được dữ liệu. Vai trò của bạn: {roles[ctx.role]?.vi}.</CardDescription>
          </CardHeader>
          <CardContent>
            {(members ?? []).map((m) => {
              const p = pmap.get(m.user_id);
              return (
                <MemberRow
                  key={m.id}
                  orgId={ctx.org.id}
                  m={{ id: m.id, role: m.role, name: p?.full_name ?? "—", email: p?.email ?? "" }}
                  isSelf={m.user_id === ctx.user.id}
                  canManage={ctx.isManager}
                  callerIsOwner={ctx.role === "owner"}
                />
              );
            })}
            {ctx.isManager && (
              <div className="mt-4 border-t pt-4">
                <p className="mb-2 text-sm font-medium">Mời thành viên</p>
                <InviteForm orgId={ctx.org.id} />
                <p className="mt-2 text-xs text-muted-foreground">
                  Hệ thống không gửi email. Hãy báo người được mời đăng ký hoặc đăng nhập bằng đúng email này; lời mời sẽ hiện ở trang bắt đầu của họ.
                </p>
                {(invites ?? []).length > 0 && (
                  <div className="mt-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">Lời mời đang chờ</p>
                    {(invites ?? []).map((i) => (
                      <div key={i.id} className="flex items-center justify-between border-b py-1.5 text-sm last:border-0">
                        <span>{i.email} · {roles[i.role]?.vi}</span>
                        <RevokeInvite orgId={ctx.org.id} id={i.id} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {logs && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Nhật ký hoạt động</CardTitle>
              <CardDescription>Audit log — 40 thay đổi gần nhất, ghi tự động ở tầng cơ sở dữ liệu, không thể sửa hay xóa.</CardDescription>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có hoạt động.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {logs.map((l) => (
                    <li key={l.id} className="flex flex-wrap gap-x-2 py-1.5">
                      <span className="w-36 shrink-0 text-xs text-muted-foreground">{fmtDateTime(l.occurred_at)}</span>
                      <span className="font-medium">{l.actor_user_id ? pmap.get(l.actor_user_id)?.full_name ?? "Người dùng" : "Hệ thống"}</span>
                      <span>{ACTION_VI[l.action] ?? l.action}</span>
                      <span className="text-muted-foreground">{TABLE_VI[l.table_name] ?? l.table_name}</span>
                      {l.record_label && <span className="min-w-0 truncate">“{l.record_label}”</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}

        {ctx.org.is_demo && ctx.role === "owner" && (
          <Card className="border-red-200 lg:col-span-2">
            <CardHeader><CardTitle>Xóa dữ liệu mẫu</CardTitle><CardDescription>Chỉ áp dụng cho tổ chức dữ liệu mẫu.</CardDescription></CardHeader>
            <CardContent><DeleteDemo orgId={ctx.org.id} name={ctx.org.name} /></CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
