const dateFmt = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
const dateTimeFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
});
const numFmt = new Intl.NumberFormat("vi-VN");

export function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  const d = v.length === 10 ? new Date(v + "T00:00:00+07:00") : new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : dateFmt.format(d);
}
export function fmtDateTime(v: string | null | undefined) {
  if (!v) return "—";
  return dateTimeFmt.format(new Date(v));
}
export function fmtNumber(v: number | string | null | undefined) {
  if (v === null || v === undefined || v === "") return "—";
  return numFmt.format(Number(v));
}
export function fmtVnd(v: number | string | null | undefined) {
  if (v === null || v === undefined || v === "") return "Chưa có dữ liệu";
  return numFmt.format(Number(v)) + " ₫";
}
export function daysSince(v: string) {
  return Math.floor((Date.now() - new Date(v).getTime()) / 86_400_000);
}
