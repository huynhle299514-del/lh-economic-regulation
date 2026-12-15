import { z } from "zod";

/** VND amounts are whole numbers; accept "1.250.000", "1,250,000" or "1250000". */
export function parseMoney(s: string | null | undefined): number | null {
  const t = (s ?? "").trim();
  if (!t) return null;
  if (!/^-?[\d.,\s]+$/.test(t)) return NaN;
  const neg = t.startsWith("-");
  const n = Number(t.replace(/[^\d]/g, ""));
  return neg ? -n : n;
}

/**
 * Quantities may have decimals. Vietnamese style "1.234,5" and plain "1234.5"
 * are both accepted; a lone "." followed by three digits is read as thousands.
 */
export function parseQty(s: string | null | undefined): number | null {
  let t = (s ?? "").trim().replace(/\s/g, "");
  if (!t) return null;
  if (!/^-?[\d.,]+$/.test(t)) return NaN;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) ?? []).length > 1 || /\.\d{3}$/.test(t)) t = t.replace(/\./g, "");
  return Number(t);
}

export const moneyField = (msg = "Nhập số tiền hợp lệ (VD: 1.250.000).") =>
  z
    .string()
    .optional()
    .default("")
    .refine((v) => !Number.isNaN(parseMoney(v)), msg);

export const qtyField = (msg = "Nhập số lượng hợp lệ.") =>
  z
    .string()
    .optional()
    .default("")
    .refine((v) => !Number.isNaN(parseQty(v)), msg);

export const optUuid = z.union([z.literal(""), z.string().uuid()]).optional().default("");
export const optText = (max = 2000) => z.string().trim().max(max).optional().default("");
export const optDate = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ.")]).optional().default("");
export const basisEnum = z.enum(["actual", "estimate", "forecast"]);
