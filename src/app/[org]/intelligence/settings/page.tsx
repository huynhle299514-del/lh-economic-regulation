import type { Metadata } from "next";
import { getOrgContext } from "@/lib/org";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DetailRow } from "@/components/common";
import { fmtDateTime } from "@/lib/format";
import { AiSettingsForm } from "@/features/intelligence/forms";
import { externalKeyConfigured } from "@/features/intelligence/providers";

export const metadata: Metadata = { title: "Cấu hình AI" };

export default async function AiSettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: s } = await supabase.from("ai_settings").select("*").eq("organization_id", ctx.org.id).maybeSingle();
  const { data: who } = s?.authorized_by
    ? await supabase.from("profiles").select("full_name").eq("id", s.authorized_by).maybeSingle()
    : { data: null };
  const keyOk = externalKeyConfigured();
  const external = s?.provider === "anthropic" && s.external_allowed;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-sm">Nhà cung cấp AI cho {ctx.org.name}</CardTitle>
          <CardDescription>
            Mặc định hệ thống dùng bộ phân tích nội bộ và không gửi dữ liệu ra ngoài. Chỉ chủ sở hữu tổ chức mới được ủy quyền dùng dịch vụ
            AI bên ngoài; tư vấn viên LH không thể bật thay khách hàng.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {ctx.role === "owner" ? (
            <AiSettingsForm
              orgId={ctx.org.id}
              keyConfigured={keyOk}
              defaults={{
                provider: s?.provider ?? "local",
                model: s?.model ?? null,
                external_allowed: !!s?.external_allowed,
                authorization_note: s?.authorization_note ?? null,
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Chỉ chủ sở hữu tổ chức được thay đổi cấu hình này.</p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Trạng thái hiện tại</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          <DetailRow label="Nhà cung cấp">{external ? `Claude (Anthropic) · ${s?.model || "claude-opus-5-5"}` : "Bộ phân tích nội bộ"}</DetailRow>
          <DetailRow label="Gửi dữ liệu ra ngoài">{external ? (keyOk ? "Có" : "Đã ủy quyền, chờ khóa máy chủ") : "Không"}</DetailRow>
          {external && (
            <>
              <DetailRow label="Người ủy quyền">
                {who?.full_name ?? "—"} · {fmtDateTime(s?.authorized_at)}
              </DetailRow>
              <DetailRow label="Phạm vi">{s?.authorization_note}</DetailRow>
            </>
          )}
          <DetailRow label="Khóa máy chủ">{keyOk ? "Đã cấu hình" : "Chưa cấu hình"}</DetailRow>
        </CardContent>
      </Card>
    </div>
  );
}
