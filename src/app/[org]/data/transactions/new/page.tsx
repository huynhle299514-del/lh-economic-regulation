import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";
import { TransactionForm } from "@/features/economic/forms";
import { partyOptions, productOptions, warehouseOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Ghi giao dịch" };

export default async function NewTransaction({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ type?: string }> }) {
  const { org: slug } = await params;
  const { type } = await searchParams;
  if (type !== "purchase" && type !== "sale") notFound();
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const [parties, products, warehouses, opts] = await Promise.all([
    partyOptions(supabase, ctx.org.id, type),
    productOptions(supabase, ctx.org.id),
    warehouseOptions(supabase, ctx.org.id),
    loadOptions(supabase, ctx.org.id),
  ]);
  const missing = [
    !parties.options.length && (type === "purchase" ? "nhà cung cấp" : "khách hàng"),
    !products.length && "sản phẩm",
    !warehouses.length && "kho",
  ].filter(Boolean) as string[];
  const party = type === "purchase" ? "suppliers" : "customers";

  return (
    <Card>
      <CardHeader><CardTitle>{type === "purchase" ? "Phiếu mua hàng mới" : "Đơn bán hàng mới"}</CardTitle></CardHeader>
      <CardContent>
        {missing.length ? (
          <EmptyState
            title={`Cần có ${missing.join(", ")} trước`}
            description="Giao dịch luôn gắn với đối tác, sản phẩm và kho có thật trong danh mục."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {!parties.options.length && <Button asChild variant="outline"><Link href={`/${slug}/data/${party}`}>Thêm {type === "purchase" ? "nhà cung cấp" : "khách hàng"}</Link></Button>}
                {!products.length && <Button asChild variant="outline"><Link href={`/${slug}/data/products`}>Thêm sản phẩm</Link></Button>}
                {!warehouses.length && <Button asChild variant="outline"><Link href={`/${slug}/data/warehouses`}>Thêm kho</Link></Button>}
              </div>
            }
          />
        ) : (
          <TransactionForm
            orgId={ctx.org.id}
            type={type}
            parties={parties.options}
            terms={parties.terms}
            products={products}
            warehouses={warehouses}
            departments={opts.departments}
          />
        )}
      </CardContent>
    </Card>
  );
}
