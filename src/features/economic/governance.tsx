import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BasisBadge, Money, Pct } from "@/components/economic";
import { fmtNumber } from "@/lib/format";

/** Strategic resource governance: where purchases and revenue are concentrated (180 days, actual). */
export async function ConcentrationPanel({ slug, orgId, demo }: { slug: string; orgId: string; demo: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("concentration", { p_org: orgId, p_days: 180 });
  if (!data?.length) return null;
  const top = new Map<string, (typeof data)[number]>();
  for (const r of data.filter((x) => x.kind === "supplier")) {
    const cur = top.get(r.scope);
    if (!cur || Number(r.share) > Number(cur.share)) top.set(r.scope, r);
  }
  const suppliers = [...top.values()].sort((a, b) => Number(b.scope_share_of_total) - Number(a.scope_share_of_total));
  const customers = data.filter((x) => x.kind === "customer").sort((a, b) => Number(b.share) - Number(a.share)).slice(0, 5);
  const Row = ({ r, label }: { r: (typeof data)[number]; label: React.ReactNode }) => (
    <li className="flex items-center justify-between gap-2 py-1 text-sm">
      <span className="min-w-0">
        {label}
        {r.resource_id ? (
          <Link className="ml-1 text-xs text-primary hover:underline" href={`/${slug}/resources/${r.resource_id}`}>(nguồn lực)</Link>
        ) : (
          <span className="ml-1 text-xs text-amber-700">(chưa gắn nguồn lực)</span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <Money value={r.amount} className="text-xs text-muted-foreground" />
        <Badge tone={Number(r.share) >= 0.7 ? "red" : Number(r.share) >= 0.3 ? "amber" : "neutral"}><Pct value={Number(r.share) * 100} /></Badge>
      </span>
    </li>
  );
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Mức độ tập trung nhà cung cấp và khách hàng</CardTitle>
        <CardDescription>
          Tính từ giao dịch thực tế 180 ngày <BasisBadge basis="actual" demo={demo} />. Nhà cung cấp hoặc khách hàng chiếm tỷ trọng lớn là nguồn lực chiến lược cần quản trị.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Nhà cung cấp lớn nhất theo nhóm hàng</p>
          <ul className="divide-y">
            {suppliers.map((r) => (
              <Row key={r.scope} r={r} label={<><b>{r.scope}</b> ({fmtNumber(Math.round(Number(r.scope_share_of_total) * 100))}% giá trị nhập): {r.name}</>} />
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Khách hàng lớn nhất theo doanh thu</p>
          <ul className="divide-y">
            {customers.map((r) => <Row key={r.party_id} r={r} label={r.name} />)}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

/** On a resource page: the business records linked to this resource and their figures. */
export async function LinkedBusinessData({ slug, orgId, resourceId }: { slug: string; orgId: string; resourceId: string }) {
  const supabase = await createClient();
  const [{ data: sup }, { data: cus }, { data: prod }, { data: wh }, { data: conc }, { data: pos }] = await Promise.all([
    supabase.from("suppliers").select("id, name").eq("organization_id", orgId).eq("resource_id", resourceId),
    supabase.from("customers").select("id, name").eq("organization_id", orgId).eq("resource_id", resourceId),
    supabase.from("products").select("id, name, unit").eq("organization_id", orgId).eq("resource_id", resourceId),
    supabase.from("warehouses").select("id, name").eq("organization_id", orgId).eq("resource_id", resourceId),
    supabase.rpc("concentration", { p_org: orgId, p_days: 180 }),
    supabase.from("v_inventory_position").select("product_id, warehouse_id, on_hand, value").eq("organization_id", orgId),
  ]);
  const items: { key: string; label: string; detail: React.ReactNode; href: string }[] = [];
  for (const s of sup ?? []) {
    const rows = (conc ?? []).filter((c) => c.kind === "supplier" && c.party_id === s.id);
    const amount = rows.reduce((a, c) => a + Number(c.amount), 0);
    items.push({ key: s.id, label: `Nhà cung cấp: ${s.name}`, href: `/${slug}/data/suppliers`, detail: <>Mua 180 ngày: <Money value={amount || null} />{rows.map((r) => <span key={r.scope} className="ml-2 text-xs">{r.scope}: <Pct value={Number(r.share) * 100} /></span>)}</> });
  }
  for (const c of cus ?? []) {
    const r = (conc ?? []).find((x) => x.kind === "customer" && x.party_id === c.id);
    items.push({ key: c.id, label: `Khách hàng: ${c.name}`, href: `/${slug}/data/customers`, detail: <>Doanh thu 180 ngày: <Money value={r?.amount ?? null} />{r && <> (<Pct value={Number(r.share) * 100} /> tổng)</>}</> });
  }
  for (const p of prod ?? []) {
    const ps = (pos ?? []).filter((x) => x.product_id === p.id);
    items.push({ key: p.id, label: `Sản phẩm: ${p.name}`, href: `/${slug}/data/products`, detail: <>Tồn {fmtNumber(ps.reduce((a, x) => a + Number(x.on_hand), 0))} {p.unit} · <Money value={ps.reduce((a, x) => a + Number(x.value), 0)} /></> });
  }
  for (const w of wh ?? []) {
    const ps = (pos ?? []).filter((x) => x.warehouse_id === w.id);
    items.push({ key: w.id, label: `Kho: ${w.name}`, href: `/${slug}/data/warehouses`, detail: <>Giá trị tồn <Money value={ps.reduce((a, x) => a + Number(x.value), 0)} /></> });
  }
  if (!items.length) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Dữ liệu kinh doanh liên kết</CardTitle><CardDescription>Số liệu thực tế từ sổ mua bán và kho</CardDescription></CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {items.map((i) => (
          <div key={i.key} className="rounded-md border p-2">
            <Link className="font-medium hover:underline" href={i.href}>{i.label}</Link>
            <p className="text-muted-foreground">{i.detail}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
