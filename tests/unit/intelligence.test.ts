import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { checkCandidate, checkClaim } from "@/features/intelligence/validate";
import { classifyLocal, extractLocal, findDates, type DocInput } from "@/features/intelligence/documents";
import { AnthropicProvider, redact } from "@/features/intelligence/providers/anthropic";
import { selectProvider } from "@/features/intelligence/providers";
import type { Candidate } from "@/features/intelligence/types";

const doc = (o: Partial<DocInput>): DocInput => ({
  id: "00000000-0000-0000-0000-000000000001",
  code: "TL-0001",
  title: "Tài liệu",
  description: null,
  file_name: null,
  category: null,
  document_date: null,
  valid_until: null,
  ...o,
});
const src = [{ type: "supplier" as const, id: "s1" }];

describe("evidence guard", () => {
  it("accepts figures written the Vietnamese way", () => {
    const r = checkClaim({
      text: 'NCC-0003 "Thép Miền Nam" chiếm 73,4% giá trị mua nhóm "Thép" trong 180 ngày (1.234.567 ₫ trên tổng 1.682.000 ₫).',
      sources: src,
      figures: { code: "NCC-0003", name: "Thép Miền Nam", scope: "Thép", share: 0.7340, amount: 1234567, scope_total: 1682000, days: 180 },
    });
    expect(r).toEqual({ ok: true, problems: [] });
  });

  it("rejects an invented number, date, code or quote, and a claim without a source", () => {
    const figures = { code: "KQ-0002", expected: 190, actual: 78 };
    expect(checkClaim({ text: "KQ-0002: kỳ vọng 190, thực tế 95.", sources: src, figures }).problems).toContain("number:95");
    expect(checkClaim({ text: "KQ-0002 đo ngày 01/02/2026: 78.", sources: src, figures }).problems).toContain("date:01/02/2026");
    expect(checkClaim({ text: "KQ-0009 đạt 78.", sources: src, figures }).problems).toContain("code:KQ-0009");
    expect(checkClaim({ text: 'KQ-0002 "vượt mục tiêu" 78.', sources: src, figures }).problems).toContain("quote:vượt mục tiêu");
    expect(checkClaim({ text: "KQ-0002 đạt 78.", sources: [], figures }).problems).toContain("no_source");
  });

  it("names copied from records may carry their own digits", () => {
    const r = checkClaim({
      text: 'NL-0012 "Kho Dĩ An (1.200 m²)" phụ thuộc NL-0008 (mức 4/5).',
      sources: src,
      figures: { a: "NL-0012", b: "NL-0008", a_name: "Kho Dĩ An (1.200 m²)", strength: 4, max: 5 },
    });
    expect(r.ok).toBe(true);
  });

  it("drops failing claims and keeps the rest; drops the candidate if nothing is left", () => {
    const c: Candidate = {
      analysis: "historical",
      fingerprint: "x",
      title: "Doanh thu giảm 21,7%",
      claims: [
        { text: "Giảm 21,7%.", sources: src, figures: { change: 0.217 } },
        { text: "Do mất 3 khách hàng lớn.", sources: src, figures: { change: 0.217 } },
      ],
      proposal: { action: "finding", finding_kind: "observation", principle: 15, severity: 2 },
    };
    const r = checkCandidate(c);
    expect(r.dropped).toBe(1);
    expect(r.candidate?.claims).toHaveLength(1);
    expect(checkCandidate({ ...c, claims: [c.claims[1]] }).candidate).toBeNull();
  });
});

describe("built-in document analyzers", () => {
  it("classifies only when a keyword is present", () => {
    const out = classifyLocal([
      doc({ id: "a", code: "TL-0001", title: "Hợp đồng mua thép 2027" }),
      doc({ id: "b", code: "TL-0002", title: "Ảnh kho" }),
      doc({ id: "c", code: "TL-0003", title: "Hợp đồng cũ", category: "contract" }),
    ]);
    expect(out.map((c) => c.proposal)).toEqual([{ action: "classify", document_id: "a", category: "contract" }]);
    for (const c of out) expect(checkCandidate(c).candidate).not.toBeNull();
  });

  it("extracts written dates into empty fields only", () => {
    expect(findDates("HĐ ký ngày 05/01/2027, hiệu lực đến 31/12/2027")).toEqual([
      { iso: "2027-01-05", quote: "ký ngày 05/01/2027", field: "document_date" },
      { iso: "2027-12-31", quote: "hiệu lực đến 31/12/2027", field: "valid_until" },
    ]);
    expect(findDates("31/02/2027")).toEqual([]);
    const out = extractLocal([
      doc({ title: "Hợp đồng ký ngày 05/01/2027, hiệu lực đến 31/12/2027", document_date: "2027-01-04" }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].proposal).toEqual({ action: "extract", document_id: doc({}).id, document_date: null, valid_until: "2027-12-31" });
    expect(checkCandidate(out[0]).candidate).not.toBeNull();
  });
});

describe("provider selection", () => {
  const env = { LH_AI_ANTHROPIC_API_KEY: "test-key" } as unknown as NodeJS.ProcessEnv;
  it("uses the built-in analyzer unless the owner authorized it and the server has a key", () => {
    expect(selectProvider(null, env).provider.id).toBe("local");
    expect(selectProvider({ provider: "anthropic", model: null, external_allowed: false, authorized_by: null }, env)).toMatchObject({
      note: "external_not_authorized",
    });
    const noKey = selectProvider({ provider: "anthropic", model: null, external_allowed: true, authorized_by: "u" }, {} as NodeJS.ProcessEnv);
    expect(noKey.provider.id).toBe("local");
    expect(noKey.note).toBe("external_key_missing");
    const ok = selectProvider({ provider: "anthropic", model: null, external_allowed: true, authorized_by: "u" }, env);
    expect(ok.provider).toMatchObject({ id: "anthropic", external: true, model: "claude-opus-5-5" });
  });

  it("redacts contact details and long identifiers", () => {
    expect(redact("Gửi a.b@cty.vn hoặc 0903 123 456, MST 0312345678")).toEqual({
      text: "Gửi [email] hoặc [số điện thoại], MST [mã số]",
      n: 3,
    });
  });
});

// A local stand-in for the Messages API: records requests and replies with scripted JSON.
let server: http.Server;
let baseURL = "";
const requests: Record<string, unknown>[] = [];
let reply: unknown = {};

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      requests.push({ url: req.url, headers: req.headers, body: JSON.parse(body) });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "msg_test",
          type: "message",
          role: "assistant",
          model: "claude-opus-5-5",
          content: [{ type: "text", text: JSON.stringify(reply) }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 10, output_tokens: 10 },
        }),
      );
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("external provider (Claude) through the evidence guard", () => {
  const docs = [
    doc({ id: "d1", code: "TL-0001", title: "Hợp đồng nguyên tắc với Thép Miền Nam", description: "Liên hệ ke.toan@thep.vn" }),
    doc({ id: "d2", code: "TL-0002", title: "Bảng kê tháng 11" }),
  ];

  it("sends redacted text with fallbacks on, and keeps only classifications backed by a real quote", async () => {
    const p = new AnthropicProvider({ apiKey: "k", baseURL });
    reply = {
      items: [
        { ref: "D1", category: "contract", confidence: 0.9, quote: "Hợp đồng nguyên tắc" },
        { ref: "D2", category: "invoice", confidence: 0.8, quote: "Hóa đơn VAT số 123" }, // not in the text
      ],
    };
    const out = await p.classify(docs);
    expect(out.map((c) => c.proposal)).toEqual([{ action: "classify", document_id: "d1", category: "contract" }]);
    expect(out[0]).toMatchObject({ provider: "anthropic", model: "claude-opus-5-5" });
    expect(checkCandidate(out[0]).candidate).not.toBeNull();
    const req = requests.at(-1) as { url: string; body: Record<string, unknown> };
    expect(req.url).toContain("/v1/messages");
    expect(req.body).toMatchObject({ model: "claude-opus-5-5", fallbacks: "default" });
    const sent = JSON.stringify(req.body.messages);
    expect(sent).not.toContain("ke.toan@thep.vn");
    expect(sent).not.toContain("d1"); // record ids stay inside the app
    expect(p.sent()).toMatchObject({ calls: 1, items: 2, redactions: 1 });
  });

  it("drops an extracted date that is not written in the quoted text", async () => {
    const p = new AnthropicProvider({ apiKey: "k", baseURL });
    reply = {
      items: [
        { ref: "D1", field: "valid_until", date: "2027-12-31", quote: "Hợp đồng nguyên tắc" },
      ],
    };
    expect(await p.extract(docs)).toEqual([]);
  });

  it("rewording that adds an unsupported number is discarded in favour of the rule-based text", async () => {
    const p = new AnthropicProvider({ apiKey: "k", baseURL });
    const base: Candidate = {
      analysis: "recommendation",
      fingerprint: "recommendation:f1",
      title: "Đa dạng hóa nguồn cung: Phụ thuộc NCC-0003",
      claims: [
        { text: 'PH-0001 "Phụ thuộc NCC-0003" có mức nghiêm trọng 4/5.', sources: [{ type: "finding", id: "f1" }], figures: { code: "PH-0001", title: "Phụ thuộc NCC-0003", severity: 4, max: 5 } },
      ],
      proposal: { action: "recommendation", finding_ids: ["f1"], title: "t", description: "d", rationale: "r", priority: 4, kind: "general" },
      provider: "local",
      model: "lh-rules-v1",
    };
    reply = { title: "Giảm phụ thuộc NCC-0003", claims: [{ text: "PH-0001 có thể giảm chi phí 15%.", facts: ["F1"] }] };
    expect(await p.compose(base)).toBe(base);

    reply = { title: "Giảm phụ thuộc NCC-0003", claims: [{ text: "PH-0001 có mức nghiêm trọng 4/5, cần thêm nhà cung cấp dự phòng.", facts: ["F1"] }] };
    const ok = await p.compose(base);
    expect(ok).toMatchObject({ provider: "anthropic", title: "Giảm phụ thuộc NCC-0003" });
    expect(ok.claims[0].sources).toEqual([{ type: "finding", id: "f1" }]);
    expect(ok.proposal).toMatchObject({ action: "recommendation", finding_ids: ["f1"], title: "Giảm phụ thuộc NCC-0003" });
  });
});
