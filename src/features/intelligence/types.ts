/** Shared types and labels for the AI Intelligence module (no server-only imports). */

export const ANALYSES = [
  "classification",
  "extraction",
  "duplicate",
  "missing_info",
  "dependency",
  "imbalance",
  "historical",
  "outcome",
  "recommendation",
  "report_summary",
] as const;
export type Analysis = (typeof ANALYSES)[number];

export const ANALYSIS_LABEL: Record<Analysis, { vi: string; en: string; hint: string }> = {
  classification: { vi: "Phân loại tài liệu", en: "Document classification", hint: "Gợi ý loại nghiệp vụ (hợp đồng, hóa đơn, báo giá…) từ tiêu đề và mô tả." },
  extraction: { vi: "Trích xuất thông tin", en: "Information extraction", hint: "Tìm ngày lập, ngày hết hiệu lực ghi trong tiêu đề hoặc mô tả tài liệu." },
  duplicate: { vi: "Phát hiện trùng lặp", en: "Duplicate detection", hint: "Tài liệu, nhà cung cấp, khách hàng, mặt hàng bị nhập trùng." },
  missing_info: { vi: "Thông tin còn thiếu", en: "Missing information", hint: "Hồ sơ thiếu mã số thuế, người phụ trách, mục tiêu KPI, bằng chứng…" },
  dependency: { vi: "Phụ thuộc NCC & khách hàng", en: "Supplier & customer dependency", hint: "Tập trung mua/bán vào một đối tác, điểm phụ thuộc đơn." },
  imbalance: { vi: "Mất cân đối tồn kho & nguồn lực", en: "Inventory & resource imbalance", hint: "Lệch tồn giữa các kho, dồn trách nhiệm vào một người." },
  historical: { vi: "So sánh theo thời gian", en: "Historical comparison", hint: "Doanh thu, mua hàng, KPI thay đổi mạnh so với kỳ trước." },
  outcome: { vi: "Phân tích kết quả", en: "Outcome analysis", hint: "Kết quả lệch kỳ vọng, quyết định chưa được đo kết quả." },
  recommendation: { vi: "Đề xuất khuyến nghị", en: "Recommendation generation", hint: "Khuyến nghị cho phát hiện đã có bằng chứng xác minh nhưng chưa có khuyến nghị." },
  report_summary: { vi: "Tóm tắt báo cáo chẩn đoán", en: "AI-assisted diagnostic report", hint: "Tóm tắt có trích dẫn cho bản nháp báo cáo chẩn đoán của dự án." },
};

export type SourceType =
  | "document" | "evidence" | "finding" | "recommendation" | "decision" | "outcome" | "resource"
  | "resource_dependency" | "transaction" | "supplier" | "customer" | "product" | "warehouse" | "kpi"
  | "kpi_value" | "financial_record" | "bottleneck" | "process" | "employee" | "report" | "project";

export type SourceRef = { type: SourceType; id: string };
export type Figures = Record<string, string | number | boolean | null>;

/** One factual statement. It must cite sources, and every figure in its text must come from `figures`. */
export type Claim = { text: string; sources: SourceRef[]; figures: Figures };

export type Proposal =
  | { action: "finding"; finding_kind: string; principle: number | null; severity: number }
  | { action: "recommendation"; finding_ids: string[]; title: string; description: string; rationale: string; priority: number; kind: string }
  | { action: "classify"; document_id: string; category: DocCategory }
  | { action: "extract"; document_id: string; document_date?: string | null; valid_until?: string | null }
  | { action: "report_summary"; report_id: string };

export type Candidate = {
  analysis: Analysis;
  fingerprint: string;
  title: string;
  body?: string | null;
  severity?: number | null;
  confidence?: number | null;
  claims: Claim[];
  proposal: Proposal;
  provider?: string;
  model?: string | null;
};

export const DOC_CATEGORIES = [
  "contract", "invoice", "quotation", "price_list", "policy", "report", "hr", "license", "minutes", "other",
] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];
export const DOC_CATEGORY_LABEL: Record<DocCategory, string> = {
  contract: "Hợp đồng",
  invoice: "Hóa đơn",
  quotation: "Báo giá",
  price_list: "Bảng giá",
  policy: "Quy trình/Quy định",
  report: "Báo cáo",
  hr: "Nhân sự",
  license: "Giấy phép/Pháp lý",
  minutes: "Biên bản",
  other: "Khác",
};

export const PROMPT_VERSION = "lh-ai-2026-12-v1";
