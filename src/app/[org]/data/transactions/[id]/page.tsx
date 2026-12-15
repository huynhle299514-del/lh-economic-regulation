import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getOrgContext } from "@/lib/org";
import { DetailRow, StatusBadge } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmAction, InlineAction } from "@/components/forms";
import { BasisBadge, Money, Pct } from "@/components/economic";
import { txnStatus, txnType } from "@/lib/labels";
import { fmtDate, fmtNumber } from "@/lib/format";
import { SettleDialog } from "@/features/economic/forms";
import { deleteRecord, setTransactionStatus } from "@/features/economic/actions";

export const metadata: Metadata = { title: "Chi tiết giao dịch" };

export default async function TransactionDetail({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  const supabase = await createClient();
  const { data: t } = await supabase
    .from("transactions")
    .select("*, supplier:suppliers!transactions_organization_id_supplier_id_fkey(name, payment_terms_days), customer:customers!transactions_organization_id_customer_id_fkey(name, credit_terms_days), department:departments!transactions_organization_id_department_id_fkey(name)")
    .eq("id", id)
    .eq("organization_id", ctx.org.id)
    .maybeSingle();
  if (!t) notFound();
  const { data: lines } = await supabase
    .from("transaction_lines")
    .select("*, product:products!transaction_lines_organization_id_product_id_fkey(code, sku, name, unit), warehouse:warehouses!transaction_lines_organization_id_warehouse_id_fkey(name)")
    .eq("transaction_id", id)
    .order("created_at");
  const sale = t.txn_type === "sale";
  const margin = Number(t.total_amount) - Number(t.cost_amount);
  const moves = t.status === "confirmed" && t.basis === "actual";

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>
              <span className="font-mono">{t.code}</span> · {txnType[t.txn_type].vi} · {t.supplier?.name ?? t.customer?.name}
            </CardTitle>
            <p className="mt-1 flex flex-wrap gap-1.5">
              <StatusBadge map={txnStatus} value={t.status} />
              <BasisBadge basis={t.basis} />
              {t.data_origin === "seed" && <BasisBadge basis={null} demo />}
            </p>
          </div>
          {ctx.canWrite && (
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline"><Link href={`/${slug}/data/transactions/${id}/edit`}><Pencil /> Sửa</Link></Button>
              {t.status === "confirmed" && t.basis === "actual" && <SettleDialog orgId={ctx.org.id} id={id} current={t.settled_date} type={t.txn_type} />}
              {t.status === "draft" && <InlineAction action={setTransactionStatus} fields={{ organization_id: ctx.org.id, id, status: "confirmed" }}>Ghi nhận</InlineAction>}
              {t.status !== "cancelled" && (
                <ConfirmAction
                  action={setTransactionStatus}
                  fields={{ organization_id: ctx.org.id, id, status: "cancelled" }}
                  title={`Hủy ${t.code}?`}
                  description="Giao dịch vẫn được lưu để đối chiếu nhưng không còn tính vào tồn kho và chỉ số."
                  confirmLabel="Hủy giao dịch"
                  destructive
                  trigger={<Button size="sm" variant="outline">Hủy giao dịch</Button>}
                />
              )}
              {ctx.canGovern && (
                <ConfirmAction
                  action={deleteRecord}
                  fields={{ organization_id: ctx.org.id, table: "transactions", id, redirect_to: "data/transactions" }}
                  title={`Xóa vĩnh viễn ${t.code}?`}
                  description="Xóa cả các dòng hàng và biến động tồn kho của giao dịch. Nên dùng Hủy để giữ lịch sử."
                  confirmLabel="Xóa vĩnh viễn"
                  destructive
                  trigger={<Button size="icon" variant="ghost" aria-label="Xóa giao dịch"><Trash2 /></Button>}
                />
              )}
            </div>
          )}
        </CardHeader>
        <CardContent className="px-0">
          <Table>
            <THead>
              <TR><TH>Sản phẩm</TH><TH>Kho</TH><TH className="text-right">Số lượng</TH><TH className="text-right">Đơn giá</TH><TH className="text-right">Thành tiền</TH>{sale && <TH className="text-right">Giá vốn</TH>}</TR>
            </THead>
            <TBody>
              {(lines ?? []).map((l) => (
                <TR key={l.id}>
                  <TD><span className="font-mono text-xs text-muted-foreground">{l.product?.sku ?? l.product?.code}</span> {l.product?.name}</TD>
                  <TD className="text-xs">{l.warehouse?.name}</TD>
                  <TD className="text-right tabular-nums">{fmtNumber(l.quantity)} {l.product?.unit}</TD>
                  <TD className="text-right"><Money value={l.unit_price} basis={t.basis} /></TD>
                  <TD className="text-right"><Money value={l.amount} basis={t.basis} /></TD>
                  {sale && <TD className="text-right"><Money value={l.cost_amount} basis={t.basis} /></TD>}
                </TR>
              ))}
              <TR>
                <TD colSpan={4} className="text-right font-medium">Tổng cộng</TD>
                <TD className="text-right font-semibold"><Money value={t.total_amount} basis={t.basis} /></TD>
                {sale && <TD className="text-right"><Money value={t.cost_amount} basis={t.basis} /></TD>}
              </TR>
            </TBody>
          </Table>
          <p className="px-4 pt-3 text-xs text-muted-foreground">
            {moves
              ? sale
                ? "Giá vốn tính theo bình quân gia quyền tại thời điểm ghi đơn. Hàng đã được trừ khỏi tồn kho."
                : "Hàng đã được cộng vào tồn kho theo giá mua."
              : "Giao dịch này không làm thay đổi tồn kho vì không phải giao dịch Thực tế, Đã ghi nhận."}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Thông tin chứng từ</CardTitle></CardHeader>
        <CardContent>
          <dl>
            <DetailRow label="Ngày chứng từ">{fmtDate(t.document_date)}</DetailRow>
            <DetailRow label="Số hóa đơn / phiếu">{t.external_ref}</DetailRow>
            <DetailRow label="Hạn thanh toán">{fmtDate(t.due_date)}</DetailRow>
            <DetailRow label="Đã thanh toán">{t.settled_date ? fmtDate(t.settled_date) : "Chưa"}</DetailRow>
            <DetailRow label="Bộ phận">{t.department?.name}</DetailRow>
            {sale && <DetailRow label="Lãi gộp">{<><Money value={margin} basis={t.basis} /> {Number(t.total_amount) > 0 && <span className="text-xs text-muted-foreground">(<Pct value={(margin / Number(t.total_amount)) * 100} />)</span>}</>}</DetailRow>}
            <DetailRow label="Ghi chú">{t.notes}</DetailRow>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
