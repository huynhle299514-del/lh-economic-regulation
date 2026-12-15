import { PageHeader } from "@/components/common";
import { SubNav } from "@/components/sub-nav";

export default async function DataLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const base = `/${org}/data`;
  return (
    <>
      <PageHeader
        title="Dữ liệu kinh doanh"
        en="Business Data"
        description="Chứng từ mua bán, tồn kho và danh mục là nguồn cho mọi chỉ số kinh tế. Chỉ số chỉ dùng giao dịch Thực tế đã ghi nhận; số ước tính và dự báo được tách riêng."
      />
      <SubNav
        label="Dữ liệu kinh doanh"
        items={[
          { href: `${base}/transactions`, label: "Mua hàng & Bán hàng" },
          { href: `${base}/inventory`, label: "Tồn kho" },
          { href: `${base}/products`, label: "Sản phẩm" },
          { href: `${base}/suppliers`, label: "Nhà cung cấp" },
          { href: `${base}/customers`, label: "Khách hàng" },
          { href: `${base}/warehouses`, label: "Kho" },
          { href: `${base}/financials`, label: "Số liệu tài chính" },
        ]}
      />
      {children}
    </>
  );
}
