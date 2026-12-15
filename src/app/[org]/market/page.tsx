import type { Metadata } from "next";
import { ComingModule } from "@/components/coming-module";

export const metadata: Metadata = { title: "Thị trường & Cân bằng" };

export default async function MarketPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  return (
    <ComingModule
      slug={org}
      principle={15}
      title="Thị trường & Cân bằng"
      en="Market & Resource Equilibrium"
      needs="sản phẩm, tồn kho, mua hàng và bán hàng"
      metrics={["Tổng giá trị tồn kho", "Tồn kho theo nhóm", "Hàng chậm luân chuyển", "Hàng luân chuyển nhanh", "Thiếu hàng", "Xu hướng mua hàng", "Xu hướng bán hàng", "Biên lợi nhuận gộp", "Vòng quay tồn kho"]}
    />
  );
}
