import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NotAvailable, PageHeader } from "@/components/common";
import { principles } from "@/lib/labels";

export function ComingModule({
  slug,
  principle,
  title,
  en,
  metrics,
  needs,
}: {
  slug: string;
  principle: number;
  title: string;
  en: string;
  metrics: string[];
  needs: string;
}) {
  const p = principles[principle];
  return (
    <>
      <PageHeader
        title={title}
        en={en}
        description={
          <>
            <span className="font-medium">Nguyên lý {p.code} · {p.han}.</span> {p.question}
          </>
        }
      />
      <div className="mb-4 rounded-md border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        Module này cần dữ liệu {needs}, sẽ được bổ sung ở Giai đoạn 2. Hệ thống không hiển thị số ước đoán khi chưa có dữ liệu.
      </div>
      <Card>
        <CardHeader><CardTitle>Chỉ số sẽ có</CardTitle></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map((m) => (
            <div key={m} className="rounded-md border p-3">
              <p className="text-sm">{m}</p>
              <NotAvailable />
            </div>
          ))}
        </CardContent>
      </Card>
      <p className="mt-4 text-sm text-muted-foreground">
        Trong lúc chờ, bạn có thể ghi nhận các vấn đề liên quan như một{" "}
        <Link className="text-primary hover:underline" href={`/${slug}/findings/new`}>phát hiện</Link> kèm bằng chứng.
      </p>
    </>
  );
}
