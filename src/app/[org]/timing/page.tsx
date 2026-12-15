import type { Metadata } from "next";
import { ComingModule } from "@/components/coming-module";

export const metadata: Metadata = { title: "Tích lũy & Thời điểm" };

export default async function TimingPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  return (
    <ComingModule
      slug={org}
      principle={16}
      title="Tích lũy & Thời điểm"
      en="Strategic Accumulation & Timing"
      needs="tồn kho, công nợ phải thu, phải trả và dòng tiền"
      metrics={["Số ngày tồn kho (DIO)", "Số ngày thu tiền (DSO)", "Số ngày trả tiền (DPO)", "Chu kỳ chuyển đổi tiền mặt (CCC)", "Tuổi tồn kho", "Vốn bị khóa trong tồn kho"]}
    />
  );
}
