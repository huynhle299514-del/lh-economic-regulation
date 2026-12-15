import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { docText, extractionCandidate, findDates, type DocInput } from "../documents";
import { DOC_CATEGORIES, DOC_CATEGORY_LABEL, type Candidate, type Claim, type DocCategory, type Figures } from "../types";
import { checkCandidate } from "../validate";
import type { AIProvider, SentSummary } from "./types";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

/** Removes contact details and long identifiers before text leaves the app. */
export function redact(text: string): { text: string; n: number } {
  let n = 0;
  const out = text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, () => (n++, "[email]"))
    .replace(/\b\d{10,}\b/g, () => (n++, "[mã số]"))
    .replace(/(\+?84|0)[\s.-]?\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g, () => (n++, "[số điện thoại]"));
  return { text: out, n };
}

const SYSTEM = [
  "Bạn là trợ lý phân tích cho tư vấn viên quản trị doanh nghiệp Việt Nam.",
  "Chỉ dùng thông tin có trong dữ liệu được cung cấp. Không suy đoán, không thêm số liệu, giao dịch, ngày tháng hay tên mới.",
  "Nếu dữ liệu không đủ để kết luận, trả về 'none' hoặc bỏ qua mục đó.",
  "Trả lời bằng tiếng Việt, ngắn gọn.",
].join("\n");

const ClassifySchema = z.object({
  items: z.array(
    z.object({
      ref: z.string(),
      category: z.enum([...DOC_CATEGORIES, "none"]),
      confidence: z.number(),
      quote: z.string(),
    }),
  ),
});
const ExtractSchema = z.object({
  items: z.array(
    z.object({
      ref: z.string(),
      field: z.enum(["document_date", "valid_until"]),
      date: z.string(),
      quote: z.string(),
    }),
  ),
});
const ComposeSchema = z.object({
  title: z.string(),
  claims: z.array(z.object({ text: z.string(), facts: z.array(z.string()) })),
});

export class AnthropicProvider implements AIProvider {
  readonly id = "anthropic" as const;
  readonly external = true;
  readonly label: string;
  private client: Anthropic;
  private summary: SentSummary = { calls: 0, items: 0, characters: 0, redactions: 0, fields: [] };

  constructor(
    opts: { apiKey: string; baseURL?: string },
    readonly model: string = DEFAULT_ANTHROPIC_MODEL,
  ) {
    this.client = new Anthropic({ apiKey: opts.apiKey, baseURL: opts.baseURL, maxRetries: 2, timeout: 120_000 });
    this.label = `Claude (Anthropic, ${model}) — dữ liệu được gửi ra ngoài theo ủy quyền của chủ doanh nghiệp`;
  }

  sent() {
    return this.summary;
  }

  private note(fields: string[], items: number, chars: number, redactions: number) {
    this.summary.calls++;
    this.summary.items += items;
    this.summary.characters += chars;
    this.summary.redactions += redactions;
    for (const f of fields) if (!this.summary.fields.includes(f)) this.summary.fields.push(f);
  }

  private async ask<S extends z.ZodType>(schema: S, prompt: string): Promise<z.infer<S>> {
    const res = await this.client.beta.messages.parse({
      model: this.model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") throw new Error("Mô hình từ chối yêu cầu.");
    if (res.stop_reason === "max_tokens") throw new Error("Phản hồi của mô hình bị cắt ngắn.");
    if (!res.parsed_output) throw new Error("Không đọc được phản hồi của mô hình.");
    return res.parsed_output as z.infer<S>;
  }

  private prepare(docs: DocInput[]) {
    let redactions = 0;
    const items = docs.map((d, i) => {
      const r = redact(docText(d));
      redactions += r.n;
      return { ref: `D${i + 1}`, doc: d, text: r.text };
    });
    return { items, redactions, chars: items.reduce((s, x) => s + x.text.length, 0) };
  }

  async classify(docs: DocInput[]): Promise<Candidate[]> {
    const todo = docs.filter((d) => !d.category).slice(0, 60);
    if (todo.length === 0) return [];
    const { items, redactions, chars } = this.prepare(todo);
    this.note(["documents.title", "documents.description", "documents.file_name"], items.length, chars, redactions);
    const out = await this.ask(
      ClassifySchema,
      [
        `Phân loại từng tài liệu vào một trong các loại: ${DOC_CATEGORIES.map((c) => `${c} (${DOC_CATEGORY_LABEL[c]})`).join(", ")}.`,
        "Với mỗi tài liệu, 'quote' phải là một đoạn chép NGUYÊN VĂN từ nội dung tài liệu đó cho thấy loại. Không chắc thì category = 'none'.",
        "",
        ...items.map((x) => `${x.ref}: ${x.text}`),
      ].join("\n"),
    );
    const byRef = new Map(items.map((x) => [x.ref, x]));
    const result: Candidate[] = [];
    for (const it of out.items) {
      const src = byRef.get(it.ref);
      const quote = it.quote.trim();
      if (!src || it.category === "none" || !quote || !src.text.includes(quote)) continue;
      const cat = it.category as DocCategory;
      const label = DOC_CATEGORY_LABEL[cat];
      const d = src.doc;
      result.push({
        analysis: "classification",
        fingerprint: `classification:${d.id}:${cat}`,
        title: `Phân loại ${d.code} là "${label}"`,
        confidence: Math.max(0, Math.min(1, Math.round(it.confidence * 100) / 100)),
        severity: 1,
        claims: [
          {
            text: `${d.code} có đoạn "${quote}", phù hợp với loại "${label}".`,
            sources: [{ type: "document", id: d.id }],
            figures: { code: d.code, title: d.title, quote, label },
          },
        ],
        proposal: { action: "classify", document_id: d.id, category: cat },
        provider: this.id,
        model: this.model,
      });
    }
    return result;
  }

  async extract(docs: DocInput[]): Promise<Candidate[]> {
    const todo = docs.filter((d) => !d.document_date || !d.valid_until).slice(0, 60);
    if (todo.length === 0) return [];
    const { items, redactions, chars } = this.prepare(todo);
    this.note(["documents.title", "documents.description", "documents.file_name"], items.length, chars, redactions);
    const out = await this.ask(
      ExtractSchema,
      [
        "Tìm ngày lập (document_date) và ngày hết hiệu lực (valid_until) được GHI RÕ trong nội dung từng tài liệu.",
        "'date' theo dạng YYYY-MM-DD; 'quote' là đoạn chép nguyên văn chứa ngày đó. Không có thì bỏ qua.",
        "",
        ...items.map((x) => `${x.ref}: ${x.text}`),
      ].join("\n"),
    );
    const byRef = new Map(items.map((x) => [x.ref, x]));
    const picks = new Map<string, { doc: DocInput; found: { iso: string; quote: string; field: "document_date" | "valid_until" }[] }>();
    for (const it of out.items) {
      const src = byRef.get(it.ref);
      const quote = it.quote.trim();
      if (!src || !quote || !src.text.includes(quote)) continue;
      // The date must really be written in the quoted text.
      if (!findDates(quote).some((f) => f.iso === it.date)) continue;
      if (it.field === "document_date" && src.doc.document_date) continue;
      if (it.field === "valid_until" && src.doc.valid_until) continue;
      const entry = picks.get(src.doc.id) ?? { doc: src.doc, found: [] };
      if (!entry.found.some((f) => f.field === it.field)) entry.found.push({ iso: it.date, quote, field: it.field });
      picks.set(src.doc.id, entry);
    }
    return [...picks.values()].map((p) => ({ ...extractionCandidate(p.doc, p.found, this.id), provider: this.id, model: this.model }));
  }

  async compose(c: Candidate): Promise<Candidate> {
    const facts = c.claims.map((cl, i) => {
      const r = redact(cl.text);
      return { ref: `F${i + 1}`, claim: cl, text: r.text, n: r.n };
    });
    this.note(
      ["claims.text"],
      facts.length,
      facts.reduce((s, f) => s + f.text.length, 0),
      facts.reduce((s, f) => s + f.n, 0),
    );
    const task =
      c.analysis === "recommendation"
        ? "Viết một khuyến nghị hành động cho tư vấn viên: tiêu đề ngắn và 2–4 câu nhận định."
        : "Viết đoạn tóm tắt điều hành cho báo cáo chẩn đoán: tiêu đề ngắn và 3–5 câu nhận định.";
    const out = await this.ask(
      ComposeSchema,
      [
        task,
        "Mỗi câu phải ghi các mã dữ kiện (F1, F2…) mà nó dựa vào trong 'facts'.",
        "Mọi con số, ngày tháng, mã hồ sơ và tên phải chép đúng như trong dữ kiện được trích. Không thêm thông tin mới.",
        "",
        ...facts.map((f) => `${f.ref}: ${f.text}`),
      ].join("\n"),
    );
    const byRef = new Map(facts.map((f) => [f.ref, f.claim]));
    const claims: Claim[] = [];
    for (const cl of out.claims) {
      const cited = cl.facts.map((r) => byRef.get(r)).filter((x): x is Claim => !!x);
      if (cited.length === 0) continue;
      const figures: Figures = Object.assign({}, ...cited.map((x) => x.figures));
      const seen = new Set<string>();
      const sources = cited.flatMap((x) => x.sources).filter((s) => (seen.has(s.type + s.id) ? false : (seen.add(s.type + s.id), true)));
      claims.push({ text: cl.text.trim(), sources, figures });
    }
    const allowed = new Set(c.claims.flatMap((x) => x.sources).map((s) => s.type + s.id));
    const next: Candidate = { ...c, title: out.title.trim() || c.title, claims, provider: this.id, model: this.model };
    const checked = checkCandidate(next, (s) => allowed.has(s.type + s.id));
    if (!checked.candidate || checked.dropped > 0) return c; // anything unsupported: keep the rule-based wording
    const composed = checked.candidate;
    if (composed.proposal.action === "recommendation") {
      composed.proposal = {
        ...composed.proposal,
        title: composed.title.slice(0, 300),
        description: `${composed.claims.map((x) => x.text).join(" ")} Nội dung do AI gợi ý, cần tư vấn viên rà soát trước khi áp dụng.`,
      };
    }
    return composed;
  }
}
