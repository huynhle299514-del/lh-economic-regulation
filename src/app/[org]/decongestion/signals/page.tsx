import type { Metadata } from "next";
import { getOrgContext } from "@/lib/org";
import { PageHeader } from "@/components/common";
import { DecongestionTabs } from "@/features/findings/tabs";
import { SignalList } from "@/features/economic/signals";

export const metadata: Metadata = { title: "Tín hiệu từ dữ liệu" };

export default async function SignalsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: slug } = await params;
  const ctx = await getOrgContext(slug);
  return (
    <>
      <PageHeader
        title="Khơi thông & Tối ưu"
        en="Decongestion & Optimization"
        description="Tín hiệu từ dữ liệu mua bán, kho, công nợ, điểm nghẽn và chỉ số, ở cả năm nguyên lý. Ghi nhận một tín hiệu sẽ tạo phát hiện dạng giả thuyết và bằng chứng số liệu đi kèm."
      />
      <DecongestionTabs slug={slug} active="decongestion/signals" />
      <SignalList slug={slug} orgId={ctx.org.id} canWrite={ctx.canWrite} title="Tất cả tín hiệu" />
    </>
  );
}
