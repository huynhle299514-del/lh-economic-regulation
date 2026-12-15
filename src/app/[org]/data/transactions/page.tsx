import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Receipt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { CodeLink, EmptyState, StatusBadge } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { BasisBadge, Money } from "@/components/economic";
import { basis, txnStatus, txnType } from "@/lib/labels";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Mua hàng & Bán hàng" };

type SP = { type?: string; status?: string; basis?: string; from?: string; to?: string; open?: string; page?: string };
const PAGE = 50;

export default async function TransactionsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<SP> }) {
  const { org: slug } = await params;
  const sp = await searchParams;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const page = Math.max(1, Number(sp.page) || 1);
  let q = supabase
    .from("transactions")
    .select(
      "id, code, txn_type, document_date, due_date, settled_date, status, basis, total_amount, cost_amount, external_ref, data_origin, supplier:suppliers!transactions_organization_id_supplier_id_fkey(name), customer:customers!transactions_organization_id_customer_id_fkey(name)",
      { count: "exact" },
    )
    .eq("organization_id", ctx.org.id)
    .order("document_date", { ascending: false })
    .order("code", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.type === "purchase" || sp.type === "sale") q = q.eq("txn_type", sp.type);
  if (sp.status && sp.status in txnStatus) q = q.eq("status", sp.status);
  if (sp.basis && sp.basis in basis) q = q.eq("basis", sp.basis);
  if (sp.from) q = q.gte("document_date", sp.from);
  if (sp.to) q = q.lte("document_date", sp.to);
  if (sp.open === "1") q = q.is("settled_date", null).eq("status", "confirmed");
  const { data: rows, count, error } = await q;
  if (error) throw error;
  const filtered = !!(sp.type || sp.status || sp.basis || sp.from || sp.to || sp.open);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const qs = (p: number) => {
    const u = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "page" && v) as [string, string][]);
    u.set("page", String(p));
    return `?${u}`;
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <form className="flex flex-wrap items-center gap-2" role="search" aria-label="Lọc giao dịch">
          <Select name="type" defaultValue={sp.type ?? ""} className="w-auto max-w-60" aria-label="Loại">
            <option value="">Mua và bán</option>
            <option value="purchase">Mua hàng</option>
            <option value="sale">Bán hàng</option>
          </Select>
          <Select name="status" defaultValue={sp.status ?? ""} className="w-auto max-w-60" aria-label="Trạng thái">
            <option value="">Mọi trạng thái</option>
            {Object.entries(txnStatus).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
          </Select>
          <Select name="basis" defaultValue={sp.basis ?? ""} className="w-auto max-w-60" aria-label="Tính chất">
            <option value="">Thực tế và ước tính</option>
            {Object.entries(basis).map(([k, v]) => <option key={k} value={k}>{v.vi}</option>)}
          </Select>
          <Input type="date" name="from" defaultValue={sp.from} aria-label="Từ ngày" className="w-36" />
          <Input type="date" name="to" defaultValue={sp.to} aria-label="Đến ngày" className="w-36" />
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <input type="checkbox" name="open" value="1" defaultChecked={sp.open === "1"} /> Chưa thanh toán
          </label>
          <Button type="submit" variant="secondary">Lọc</Button>
        </form>
        {ctx.canWrite && (
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline"><Link href={`/${slug}/data/transactions/new?type=purchase`}><Plus /> Phiếu mua hàng</Link></Button>
            <Button asChild size="sm"><Link href={`/${slug}/data/transactions/new?type=sale`}><Plus /> Đơn bán hàng</Link></Button>
          </div>
        )}
      </div>

      {!rows?.length ? (
        <EmptyState
          icon={Receipt}
          title={filtered ? "Không có giao dịch phù hợp bộ lọc" : "Chưa có giao dịch mua bán"}
          description={filtered ? "Thử bỏ bớt điều kiện lọc." : "Ghi phiếu mua hàng và đơn bán hàng. Tồn kho, giá vốn, công nợ và chu kỳ tiền mặt được tính từ đây."}
          action={filtered ? <Button variant="outline" asChild><Link href={`/${slug}/data/transactions`}>Xóa bộ lọc</Link></Button> : undefined}
        />
      ) : (
        <Card>
          <Table>
            <THead>
              <TR><TH>Số</TH><TH>Loại</TH><TH>Ngày</TH><TH>Đối tác</TH><TH>Trạng thái</TH><TH className="text-right">Giá trị</TH><TH>Thanh toán</TH></TR>
            </THead>
            <TBody>
              {rows.map((t) => {
                const overdue = !t.settled_date && t.status === "confirmed" && t.due_date && t.due_date < today;
                return (
                  <TR key={t.id} className={t.status === "cancelled" ? "opacity-60" : undefined}>
                    <TD><CodeLink href={`/${slug}/data/transactions/${t.id}`} code={t.code} />{t.external_ref && <p className="text-[11px] text-muted-foreground">{t.external_ref}</p>}</TD>
                    <TD className="text-xs">{txnType[t.txn_type].vi}</TD>
                    <TD className="whitespace-nowrap text-xs">{fmtDate(t.document_date)}</TD>
                    <TD className="min-w-48">{t.supplier?.name ?? t.customer?.name}</TD>
                    <TD className="whitespace-nowrap">
                      <StatusBadge map={txnStatus} value={t.status} /> <BasisBadge basis={t.basis} />
                    </TD>
                    <TD className="text-right"><Money value={t.total_amount} basis={t.basis} /></TD>
                    <TD className="whitespace-nowrap text-xs">
                      {t.settled_date ? `Đã TT ${fmtDate(t.settled_date)}` : overdue ? <Badge tone="red">Quá hạn từ {fmtDate(t.due_date)}</Badge> : t.due_date ? `Hạn ${fmtDate(t.due_date)}` : "—"}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          <div className="flex items-center justify-between border-t px-4 py-2 text-sm text-muted-foreground">
            <span>{count} giao dịch</span>
            <span className="flex gap-2">
              {page > 1 && <Link className="underline" href={qs(page - 1)}>Trang trước</Link>}
              <span>Trang {page}/{Math.max(1, Math.ceil((count ?? 0) / PAGE))}</span>
              {page * PAGE < (count ?? 0) && <Link className="underline" href={qs(page + 1)}>Trang sau</Link>}
            </span>
          </div>
        </Card>
      )}
    </>
  );
}
