import { DOC_CATEGORY_LABEL, type Candidate, type DocCategory } from "./types";

/** Document fields the analyzers read. Only these leave the database, and only when a provider is authorized. */
export type DocInput = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  file_name: string | null;
  category: string | null;
  document_date: string | null;
  valid_until: string | null;
};

export function docText(d: Pick<DocInput, "title" | "description" | "file_name">): string {
  return [d.title, d.description, d.file_name].filter(Boolean).join(" — ");
}

export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}

const RULES: { category: DocCategory; words: string[] }[] = [
  { category: "contract", words: ["hop dong", "contract", "phu luc hop dong", "thoa thuan"] },
  { category: "invoice", words: ["hoa don", "invoice", "vat", "phieu thu", "phieu chi"] },
  { category: "quotation", words: ["bao gia", "quotation", "quote"] },
  { category: "price_list", words: ["bang gia", "price list", "don gia"] },
  { category: "policy", words: ["quy trinh", "quy dinh", "chinh sach", "sop", "huong dan", "noi quy", "policy", "procedure"] },
  { category: "report", words: ["bao cao", "report", "tong hop", "thong ke"] },
  { category: "hr", words: ["nhan su", "bang luong", "cham cong", "tuyen dung", "ho so nhan vien", "payroll"] },
  { category: "license", words: ["giay phep", "dang ky kinh doanh", "license", "chung nhan", "giay chung nhan"] },
  { category: "minutes", words: ["bien ban", "minutes", "ghi chu cuoc hop"] },
];

const hasWord = (hay: string, w: string) => new RegExp(`(^|[^a-z0-9])${w.replace(/ /g, "\\s+")}([^a-z0-9]|$)`).test(hay);

/** Rule-based classification: suggests a category only when a keyword is present; never guesses. */
export function classifyLocal(docs: DocInput[]): Candidate[] {
  const out: Candidate[] = [];
  for (const d of docs) {
    if (d.category) continue;
    const hay = fold(docText(d));
    const hits = RULES.map((r) => ({ r, w: r.words.find((w) => hasWord(hay, w)) })).filter((x) => x.w);
    if (hits.length === 0) continue;
    const { r, w } = hits[0];
    const label = DOC_CATEGORY_LABEL[r.category];
    out.push({
      analysis: "classification",
      fingerprint: `classification:${d.id}:${r.category}`,
      title: `Phân loại ${d.code} là "${label}"`,
      confidence: hits.length === 1 ? 0.8 : 0.6,
      severity: 1,
      body: hits.length > 1 ? `Cũng khớp với: ${hits.slice(1).map((h) => DOC_CATEGORY_LABEL[h.r.category]).join(", ")}.` : null,
      claims: [
        {
          text: `${d.code} "${d.title}" có từ khóa của loại "${label}".`,
          sources: [{ type: "document", id: d.id }],
          figures: { code: d.code, title: d.title, label, keyword: w ?? null },
        },
      ],
      proposal: { action: "classify", document_id: d.id, category: r.category },
    });
  }
  return out;
}

const DATE_RE = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})|(\d{4})-(\d{2})-(\d{2})/g;
const UNTIL_RE = /(hiệu lực đến|có hiệu lực tới|hết hạn|hết hiệu lực|đến ngày|valid until|expires?|expiry)\s*(ngày)?\s*:?\s*$/i;
const ISSUED_RE = /(ngày ký|ký ngày|ngày lập|lập ngày|ban hành ngày|ngày)\s*:?\s*$/i;

export function toIso(d: number, m: number, y: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
export const vnDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export type FoundDate = { iso: string; quote: string; field: "document_date" | "valid_until" };

export function findDates(text: string): FoundDate[] {
  const out: FoundDate[] = [];
  for (const m of text.matchAll(DATE_RE)) {
    const iso = m[1] ? toIso(+m[1], +m[2], +m[3]) : toIso(+m[6], +m[5], +m[4]);
    if (!iso) continue;
    const before = text.slice(Math.max(0, (m.index ?? 0) - 30), m.index);
    const until = before.match(UNTIL_RE);
    const issued = before.match(ISSUED_RE);
    const lead = until?.[0] ?? issued?.[0] ?? "";
    out.push({
      iso,
      quote: (lead + m[0]).trim(),
      field: until ? "valid_until" : "document_date",
    });
  }
  return out;
}

/** Rule-based extraction of dates written in the title/description/file name. Fills only empty fields. */
export function extractLocal(docs: DocInput[]): Candidate[] {
  const out: Candidate[] = [];
  for (const d of docs) {
    const found = findDates(docText(d));
    const issued = !d.document_date ? found.find((f) => f.field === "document_date") : undefined;
    const until = !d.valid_until ? found.find((f) => f.field === "valid_until") : undefined;
    const picks = [issued, until].filter((x): x is FoundDate => !!x);
    if (picks.length === 0) continue;
    out.push(extractionCandidate(d, picks, "local"));
  }
  return out;
}

export function extractionCandidate(d: DocInput, picks: FoundDate[], method: string): Candidate {
  const fieldLabel = (f: FoundDate["field"]) => (f === "valid_until" ? "ngày hết hiệu lực" : "ngày lập");
  return {
    analysis: "extraction",
    fingerprint: `extraction:${d.id}:${picks.map((p) => `${p.field}=${p.iso}`).join(",")}`,
    title: `Điền ${picks.map((p) => fieldLabel(p.field)).join(" và ")} cho ${d.code}`,
    confidence: method === "local" ? 0.75 : 0.7,
    severity: 1,
    claims: picks.map((p) => ({
      text: `${d.code} ghi "${p.quote}", gợi ý ${fieldLabel(p.field)} là ${vnDate(p.iso)}.`,
      sources: [{ type: "document" as const, id: d.id }],
      figures: { code: d.code, quote: p.quote, date: vnDate(p.iso) },
    })),
    proposal: {
      action: "extract",
      document_id: d.id,
      document_date: picks.find((p) => p.field === "document_date")?.iso ?? null,
      valid_until: picks.find((p) => p.field === "valid_until")?.iso ?? null,
    },
  };
}
