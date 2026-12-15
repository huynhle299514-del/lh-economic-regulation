import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { loadOptions } from "@/lib/options";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TransactionForm } from "@/features/economic/forms";
import { partyOptions, productOptions, warehouseOptions } from "@/features/economic/loaders";

export const metadata: Metadata = { title: "Sửa giao dịch" };

export default async function EditTransaction({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  if (!ctx.canWrite) notFound();
  const supabase = await createClient();
  const { data: txn } = await supabase.from("transactions").select("*").eq("id", id).eq("organization_id", ctx.org.id).maybeSingle();
  if (!txn) notFound();
  const type = txn.txn_type as "purchase" | "sale";
  const [{ data: lines }, parties, products, warehouses, opts] = await Promise.all([
    supabase.from("transaction_lines").select("*").eq("transaction_id", id).order("created_at"),
    partyOptions(supabase, ctx.org.id, type),
    productOptions(supabase, ctx.org.id),
    warehouseOptions(supabase, ctx.org.id),
    loadOptions(supabase, ctx.org.id),
  ]);
  return (
    <Card>
      <CardHeader><CardTitle>Sửa {txn.code}</CardTitle></CardHeader>
      <CardContent>
        <TransactionForm
          orgId={ctx.org.id}
          type={type}
          txn={txn}
          lines={lines ?? []}
          parties={parties.options}
          terms={parties.terms}
          products={products}
          warehouses={warehouses}
          departments={opts.departments}
        />
      </CardContent>
    </Card>
  );
}
