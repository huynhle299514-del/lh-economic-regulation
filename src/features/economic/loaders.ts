import "server-only";
import type { Supabase } from "@/lib/supabase/server";

export async function resourceOptions(supabase: Supabase, orgId: string) {
  const { data } = await supabase.from("resources").select("id, code, name").eq("organization_id", orgId).is("archived_at", null).order("code");
  return (data ?? []).map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }));
}

export async function productOptions(supabase: Supabase, orgId: string) {
  const { data } = await supabase
    .from("products")
    .select("id, code, sku, name, unit, standard_cost, list_price")
    .eq("organization_id", orgId)
    .is("archived_at", null)
    .order("name");
  return (data ?? []).map((p) => ({
    value: p.id,
    label: `${p.sku ?? p.code} · ${p.name} (${p.unit})`,
    unit: p.unit,
    cost: p.standard_cost,
    price: p.list_price,
  }));
}

export async function warehouseOptions(supabase: Supabase, orgId: string) {
  const { data } = await supabase.from("warehouses").select("id, name").eq("organization_id", orgId).is("archived_at", null).order("name");
  return (data ?? []).map((w) => ({ value: w.id, label: w.name }));
}

export async function partyOptions(supabase: Supabase, orgId: string, type: "purchase" | "sale") {
  const table = type === "purchase" ? "suppliers" : "customers";
  const termCol = type === "purchase" ? "payment_terms_days" : "credit_terms_days";
  const { data } = await supabase.from(table).select(`id, code, name, ${termCol}`).eq("organization_id", orgId).is("archived_at", null).order("name");
  const rows = (data ?? []) as unknown as { id: string; code: string; name: string; [k: string]: unknown }[];
  return {
    options: rows.map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` })),
    terms: Object.fromEntries(rows.map((r) => [r.id, Number(r[termCol] ?? 0)])),
  };
}

export async function evidenceOptions(supabase: Supabase, orgId: string) {
  const { data } = await supabase.from("evidence").select("id, code, title").eq("organization_id", orgId).is("archived_at", null).order("code");
  return (data ?? []).map((e) => ({ value: e.id, label: `${e.code} · ${e.title}` }));
}
