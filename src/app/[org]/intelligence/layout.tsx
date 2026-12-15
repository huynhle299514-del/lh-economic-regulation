import { PageHeader } from "@/components/common";
import { SubNav } from "@/components/sub-nav";

export default async function IntelligenceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const base = `/${slug}/intelligence`;
  return (
    <>
      <PageHeader
        title="Phân tích AI"
        en="AI Intelligence"
        description="AI chỉ đưa ra giả thuyết. Mỗi nhận định trích dẫn bản ghi nguồn; mọi con số được đối chiếu với dữ liệu đã lưu trước khi hiển thị. Không có gợi ý nào trở thành chính thức khi chưa được người có thẩm quyền duyệt."
      />
      <SubNav
        label="Phân tích AI"
        items={[
          { href: base, label: "Gợi ý" },
          { href: `${base}/runs`, label: "Nhật ký phân tích" },
          { href: `${base}/settings`, label: "Cấu hình AI" },
        ]}
      />
      {children}
    </>
  );
}
