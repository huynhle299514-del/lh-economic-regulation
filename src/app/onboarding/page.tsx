import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, Building2, FlaskConical, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getMyOrganizations, getUser } from "@/lib/org";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { roles } from "@/lib/labels";
import { CreateConsultancyForm, CreateOrgForm, DemoButton, AcceptInvite } from "./onboarding-forms";
import { signOut } from "../(auth)/actions";

export const metadata: Metadata = { title: "Bắt đầu" };

export default async function Onboarding() {
  const user = await getUser();
  const orgs = await getMyOrganizations();
  const supabase = await createClient();
  const { data: invites } = await supabase
    .from("organization_invitations")
    .select("id, role, organization_id, created_at")
    .is("accepted_at", null)
    .is("revoked_at", null);

  return (
    <main className="mx-auto max-w-3xl p-6 py-10">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">LH Economic Regulation System</p>
          <h1 className="mt-1 text-2xl font-semibold">Xin chào, {user.name}</h1>
          <p className="text-sm text-muted-foreground">Tạo tổ chức của bạn hoặc mở dữ liệu mẫu để làm quen.</p>
        </div>
        <form action={signOut}>
          <button className="text-sm text-muted-foreground hover:underline">Đăng xuất</button>
        </form>
      </div>

      {invites && invites.length > 0 && (
        <Card className="mb-6 border-sky-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="size-4" /> Lời mời đang chờ
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {invites.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                <span>
                  Bạn được mời tham gia với vai trò <b>{roles[i.role]?.vi ?? i.role}</b>
                </span>
                <AcceptInvite id={i.id} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="size-4" /> Tạo tổ chức
            </CardTitle>
            <CardDescription>Dữ liệu thật của doanh nghiệp bạn. Bạn sẽ là Chủ sở hữu.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateOrgForm />
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="size-4" /> Mở dữ liệu mẫu
            </CardTitle>
            <CardDescription>
              Một doanh nghiệp phân phối vật liệu xây dựng giả định với nguồn lực, bằng chứng, phát hiện và quyết định mẫu.
              Dữ liệu mẫu nằm trong tổ chức riêng, không trộn với dữ liệu thật.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DemoButton />
          </CardContent>
        </Card>
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="size-4" /> Không gian tư vấn LH Services
            </CardTitle>
            <CardDescription>
              Dành cho đội ngũ tư vấn: quản lý khách hàng tiềm năng, khách hàng, năm gói dịch vụ và dự án. Dữ liệu của mỗi khách
              hàng nằm trong không gian riêng của khách hàng đó; tư vấn viên chỉ có quyền truy cập trong thời gian dự án.
            </CardDescription>
          </CardHeader>
          <CardContent className="max-w-md">
            <CreateConsultancyForm />
          </CardContent>
        </Card>
      </div>

      {orgs.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold">Tổ chức của bạn</h2>
          <div className="grid gap-2">
            {orgs.map((o) => (
              <Link
                key={o.id}
                href={`/${o.slug}/overview`}
                className="flex items-center justify-between rounded-md border bg-card p-3 text-sm hover:bg-muted"
              >
                <span className="font-medium">{o.name}</span>
                <span className="flex gap-2">
                  {o.is_demo && <Badge tone="amber">Dữ liệu mẫu</Badge>}
                  {o.kind === "consultancy" && <Badge tone="navy">LH</Badge>}
                  <Badge>{roles[o.role]?.vi}</Badge>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
