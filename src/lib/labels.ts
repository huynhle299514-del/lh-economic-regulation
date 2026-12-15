// Vietnamese-first labels with English secondary terms (PRODUCT_MASTER_SPEC §9).
// Codes stay in English in the database; the UI renders these labels.
import type { BadgeTone } from "@/components/ui/badge";

export type Label = { vi: string; en: string; tone?: BadgeTone; hint?: string };
export type LabelMap = Record<string, Label>;

export const roles: LabelMap = {
  owner: { vi: "Chủ sở hữu", en: "Owner" },
  admin: { vi: "Quản trị viên", en: "Admin" },
  editor: { vi: "Biên tập", en: "Editor" },
  viewer: { vi: "Chỉ xem", en: "Viewer" },
  consultant: { vi: "Tư vấn LH", en: "Consultant" },
};

export const resourceStatus: LabelMap = {
  active: { vi: "Đang dùng", en: "Active", tone: "green" },
  at_risk: { vi: "Có rủi ro", en: "At risk", tone: "amber" },
  inactive: { vi: "Không hoạt động", en: "Inactive", tone: "neutral" },
  retired: { vi: "Đã loại bỏ", en: "Retired", tone: "neutral" },
};

export const levels: Record<number, string> = {
  1: "Rất thấp",
  2: "Thấp",
  3: "Trung bình",
  4: "Cao",
  5: "Rất cao",
};

export const dependencyTypes: LabelMap = {
  supplies: { vi: "Được cung cấp bởi", en: "Supplied by" },
  operates: { vi: "Được vận hành bởi", en: "Operated by" },
  stores: { vi: "Được lưu giữ tại", en: "Stored at" },
  sells_through: { vi: "Bán qua", en: "Sells through" },
  knows: { vi: "Phụ thuộc hiểu biết của", en: "Relies on knowledge of" },
  hosts: { vi: "Dựa trên", en: "Hosted on" },
  approves: { vi: "Cần phê duyệt qua", en: "Approved through" },
  finances: { vi: "Được tài trợ bởi", en: "Financed by" },
  other: { vi: "Phụ thuộc khác", en: "Other" },
};

export const evidenceSource: LabelMap = {
  document: { vi: "Tài liệu", en: "Document" },
  data_record: { vi: "Số liệu / bản ghi", en: "Data record" },
  observation: { vi: "Quan sát trực tiếp", en: "Observation" },
  interview: { vi: "Phỏng vấn", en: "Interview" },
  meeting: { vi: "Cuộc họp", en: "Meeting" },
  system_export: { vi: "Xuất từ hệ thống", en: "System export" },
  knowledge_record: { vi: "Bản ghi tri thức", en: "Knowledge record" },
};

export const verification: LabelMap = {
  unverified: { vi: "Chưa xác minh", en: "Unverified", tone: "amber" },
  verified: { vi: "Đã xác minh", en: "Verified", tone: "green" },
  disputed: { vi: "Đang tranh luận", en: "Disputed", tone: "red" },
  superseded: { vi: "Đã thay thế", en: "Superseded", tone: "neutral" },
};

export const basis: LabelMap = {
  actual: { vi: "Thực tế", en: "Actual", tone: "green" },
  estimate: { vi: "Ước tính", en: "Estimate", tone: "amber" },
  forecast: { vi: "Dự báo", en: "Forecast", tone: "violet" },
};

export const findingKind: LabelMap = {
  risk: { vi: "Rủi ro", en: "Risk" },
  dependency: { vi: "Phụ thuộc", en: "Dependency" },
  concentration: { vi: "Tập trung", en: "Concentration" },
  bottleneck: { vi: "Điểm nghẽn", en: "Bottleneck" },
  duplicate_information: { vi: "Thông tin trùng lặp", en: "Duplicate information" },
  outdated_document: { vi: "Tài liệu lỗi thời", en: "Outdated document" },
  unused_resource: { vi: "Nguồn lực nhàn rỗi", en: "Unused resource" },
  process_delay: { vi: "Chậm trễ quy trình", en: "Process delay" },
  department_imbalance: { vi: "Mất cân đối phòng ban", en: "Department imbalance" },
  gap: { vi: "Khoảng trống", en: "Gap" },
  observation: { vi: "Quan sát", en: "Observation" },
};

export const assertion: LabelMap = {
  fact: { vi: "Sự thật", en: "Fact", tone: "green", hint: "Có bằng chứng đã xác minh" },
  hypothesis: { vi: "Giả thuyết", en: "Hypothesis", tone: "amber", hint: "Cần kiểm chứng thêm" },
  interpretation: { vi: "Diễn giải", en: "Interpretation", tone: "blue", hint: "Nhận định dựa trên bằng chứng" },
};

export const findingStatus: LabelMap = {
  detected: { vi: "Phát hiện", en: "Detected", tone: "neutral" },
  analyzed: { vi: "Đã phân tích", en: "Analyzed", tone: "blue" },
  approved: { vi: "Đã duyệt", en: "Approved", tone: "violet" },
  in_progress: { vi: "Đang xử lý", en: "In progress", tone: "amber" },
  verified: { vi: "Đã kiểm chứng", en: "Verified", tone: "green" },
  closed: { vi: "Đã đóng", en: "Closed", tone: "neutral" },
};
export const FINDING_STEPS = ["detected", "analyzed", "approved", "in_progress", "verified", "closed"] as const;

export const recommendationStatus: LabelMap = {
  proposed: { vi: "Đề xuất", en: "Proposed", tone: "neutral" },
  accepted: { vi: "Đã chấp nhận", en: "Accepted", tone: "blue" },
  rejected: { vi: "Từ chối", en: "Rejected", tone: "red" },
  in_progress: { vi: "Đang thực hiện", en: "In progress", tone: "amber" },
  done: { vi: "Hoàn thành", en: "Done", tone: "green" },
  cancelled: { vi: "Đã hủy", en: "Cancelled", tone: "neutral" },
};

export const decisionStatus: LabelMap = {
  draft: { vi: "Dự thảo", en: "Draft", tone: "neutral" },
  decided: { vi: "Đã quyết định", en: "Decided", tone: "blue" },
  implementing: { vi: "Đang triển khai", en: "Implementing", tone: "amber" },
  completed: { vi: "Hoàn tất", en: "Completed", tone: "green" },
  reversed: { vi: "Đã đảo ngược", en: "Reversed", tone: "red" },
};

export const outcomeVerification: LabelMap = {
  unverified: { vi: "Chưa kiểm chứng", en: "Unverified", tone: "amber" },
  verified: { vi: "Kết quả đã kiểm chứng", en: "Verified outcome", tone: "green" },
  disputed: { vi: "Đang tranh luận", en: "Disputed", tone: "red" },
};

export const effort: LabelMap = {
  low: { vi: "Thấp", en: "Low" },
  medium: { vi: "Trung bình", en: "Medium" },
  high: { vi: "Cao", en: "High" },
};

export const docTypes: LabelMap = {
  file: { vi: "Tệp", en: "File" },
  spreadsheet: { vi: "Bảng tính", en: "Spreadsheet" },
  link: { vi: "Liên kết", en: "Link" },
  note: { vi: "Ghi chú", en: "Note" },
  record: { vi: "Bản ghi", en: "Record" },
  paper_reference: { vi: "Hồ sơ giấy", en: "Paper reference" },
};

export const employmentStatus: LabelMap = {
  active: { vi: "Đang làm việc", en: "Active", tone: "green" },
  on_leave: { vi: "Tạm nghỉ", en: "On leave", tone: "amber" },
  left: { vi: "Đã nghỉ việc", en: "Left", tone: "neutral" },
};

export const principles: Record<number, { code: string; han: string; vi: string; en: string; question: string; module: string }> = {
  13: { code: "13", han: "鹽鐵專賣，管山海", vi: "Quản trị nguồn lực chiến lược", en: "Strategic Resource Governance", question: "Nguồn lực nào nếu gián đoạn sẽ làm cả doanh nghiệp tổn thương?", module: "resources" },
  14: { code: "14", han: "牽之以利，語之以害", vi: "Khuyến khích & trách nhiệm", en: "Incentive & Accountability", question: "Vì sao mọi người làm theo hệ thống, và điều gì xảy ra nếu không?", module: "organization" },
  15: { code: "15", han: "平準價格，調通民利", vi: "Cân bằng thị trường & nguồn lực", en: "Market & Resource Equilibrium", question: "Doanh nghiệp thiếu nguồn lực, hay nguồn lực đang phân bổ sai?", module: "market" },
  16: { code: "16", han: "以重藏輕", vi: "Tích lũy & thời điểm", en: "Strategic Accumulation & Timing", question: "Nên giữ gì, giữ bao lâu, khi nào chuyển thành tiền hoặc năng lực?", module: "timing" },
  17: { code: "17", han: "散淤積，調盈虛", vi: "Khơi thông & tái cân bằng", en: "Decongestion & Rebalancing", question: "Nguồn lực đang ứ đọng ở đâu mà không tạo ra giá trị tương ứng?", module: "decongestion" },
};

export const industries = [
  "Phân phối vật liệu xây dựng",
  "Thương mại – bán buôn",
  "Bán lẻ",
  "Sản xuất",
  "Chế biến thực phẩm",
  "Dịch vụ",
  "Logistics – vận tải",
  "Nông nghiệp",
  "Xây dựng",
  "Khác",
];
export const sizes = ["1-9", "10-49", "50-99", "100-249", "250+"];

export function label(map: LabelMap, key: string | null | undefined): Label {
  if (!key) return { vi: "—", en: "" };
  return map[key] ?? { vi: key, en: key };
}

// ---------------------------------------------------------------------------
// Phase 2: economic regulation
// ---------------------------------------------------------------------------
export const txnType: LabelMap = {
  purchase: { vi: "Mua hàng", en: "Purchase" },
  sale: { vi: "Bán hàng", en: "Sale" },
};
export const txnStatus: LabelMap = {
  draft: { vi: "Nháp", en: "Draft", tone: "neutral" },
  confirmed: { vi: "Đã ghi nhận", en: "Confirmed", tone: "green" },
  cancelled: { vi: "Đã hủy", en: "Cancelled", tone: "red" },
};
export const segments: LabelMap = {
  contractor: { vi: "Nhà thầu", en: "Contractor" },
  retailer: { vi: "Cửa hàng / đại lý", en: "Retailer" },
  developer: { vi: "Chủ đầu tư", en: "Developer" },
  individual: { vi: "Khách lẻ", en: "Individual" },
  other: { vi: "Khác", en: "Other" },
};
export const movementReason: LabelMap = {
  opening: { vi: "Số dư đầu kỳ", en: "Opening" },
  purchase: { vi: "Nhập mua", en: "Purchase" },
  sale: { vi: "Xuất bán", en: "Sale" },
  adjustment: { vi: "Điều chỉnh kiểm kê", en: "Adjustment" },
  return: { vi: "Hàng trả lại", en: "Return" },
};
export const financialMetric: LabelMap = {
  revenue: { vi: "Doanh thu", en: "Revenue" },
  cogs: { vi: "Giá vốn hàng bán", en: "COGS" },
  purchases: { vi: "Giá trị mua hàng", en: "Purchases" },
  accounts_receivable: { vi: "Phải thu khách hàng", en: "Accounts receivable" },
  accounts_payable: { vi: "Phải trả nhà cung cấp", en: "Accounts payable" },
  inventory_value: { vi: "Giá trị tồn kho", en: "Inventory value" },
  cash: { vi: "Tiền mặt và tiền gửi", en: "Cash" },
  operating_expense: { vi: "Chi phí vận hành", en: "Operating expense" },
};
export const bottleneckArea: LabelMap = {
  approval: { vi: "Phê duyệt", en: "Approval" },
  capacity: { vi: "Công suất", en: "Capacity" },
  information: { vi: "Thông tin", en: "Information" },
  inventory: { vi: "Tồn kho", en: "Inventory" },
  cash: { vi: "Dòng tiền", en: "Cash" },
  people: { vi: "Con người", en: "People" },
  process: { vi: "Quy trình", en: "Process" },
  supplier: { vi: "Nhà cung cấp", en: "Supplier" },
  customer: { vi: "Khách hàng", en: "Customer" },
  other: { vi: "Khác", en: "Other" },
};
export const bottleneckStatus: LabelMap = {
  open: { vi: "Đang nghẽn", en: "Open", tone: "red" },
  monitoring: { vi: "Đang theo dõi", en: "Monitoring", tone: "amber" },
  resolved: { vi: "Đã khơi thông", en: "Resolved", tone: "green" },
};
export const raci: LabelMap = {
  R: { vi: "Thực hiện", en: "Responsible", tone: "blue" },
  A: { vi: "Chịu trách nhiệm cuối", en: "Accountable", tone: "navy" },
  C: { vi: "Được tham vấn", en: "Consulted", tone: "violet" },
  I: { vi: "Được thông báo", en: "Informed", tone: "neutral" },
};
export const kpiDirection: LabelMap = {
  higher_better: { vi: "Càng cao càng tốt", en: "Higher is better" },
  lower_better: { vi: "Càng thấp càng tốt", en: "Lower is better" },
};
export const kpiFrequency: LabelMap = {
  weekly: { vi: "Hằng tuần", en: "Weekly" },
  monthly: { vi: "Hằng tháng", en: "Monthly" },
  quarterly: { vi: "Hằng quý", en: "Quarterly" },
};
export const recommendationKind: LabelMap = {
  general: { vi: "Chung", en: "General" },
  rebalancing: { vi: "Tái cân bằng nguồn lực", en: "Resource rebalancing", tone: "violet" },
  procurement_timing: { vi: "Thời điểm mua hàng", en: "Procurement timing", tone: "blue" },
  collection: { vi: "Thu hồi công nợ", en: "Collection", tone: "amber" },
  pricing: { vi: "Giá bán", en: "Pricing" },
  process: { vi: "Quy trình", en: "Process" },
};
export const signalRule: LabelMap = {
  shortage: { vi: "Thiếu hàng", en: "Shortage" },
  slow_stock: { vi: "Tồn kho lâu", en: "Slow stock" },
  supplier_concentration: { vi: "Phụ thuộc nhà cung cấp", en: "Supplier concentration" },
  customer_concentration: { vi: "Tập trung doanh thu", en: "Customer concentration" },
  overdue_receivable: { vi: "Công nợ quá hạn", en: "Overdue receivable" },
  negative_margin: { vi: "Bán dưới giá vốn", en: "Negative margin" },
  bottleneck: { vi: "Điểm nghẽn", en: "Bottleneck" },
  kpi_off_target: { vi: "Chỉ số chưa đạt", en: "KPI off target" },
};

// ---------------------------------------------------------------------------
// Phase 3: LH consulting operations
// ---------------------------------------------------------------------------
export const leadStage: LabelMap = {
  new: { vi: "Mới", en: "New", tone: "neutral" },
  contacted: { vi: "Đã liên hệ", en: "Contacted", tone: "blue" },
  qualified: { vi: "Đủ điều kiện", en: "Qualified", tone: "violet" },
  proposal: { vi: "Đã gửi đề xuất", en: "Proposal", tone: "amber" },
  won: { vi: "Đã ký", en: "Won", tone: "green" },
  lost: { vi: "Không thành", en: "Lost", tone: "red" },
};
export const LEAD_PIPELINE = ["new", "contacted", "qualified", "proposal"] as const;

export const leadSource: LabelMap = {
  referral: { vi: "Giới thiệu", en: "Referral" },
  website: { vi: "Website", en: "Website" },
  event: { vi: "Sự kiện", en: "Event" },
  social: { vi: "Mạng xã hội", en: "Social" },
  partner: { vi: "Đối tác", en: "Partner" },
  outbound: { vi: "Chủ động tiếp cận", en: "Outbound" },
  other: { vi: "Khác", en: "Other" },
};

export const projectStage: LabelMap = {
  discovery: { vi: "Khám phá", en: "Discovery", tone: "neutral" },
  diagnosis: { vi: "Chẩn đoán", en: "Diagnosis", tone: "blue" },
  architecture: { vi: "Kiến trúc", en: "Architecture", tone: "violet" },
  implementation: { vi: "Triển khai", en: "Implementation", tone: "amber" },
  verification: { vi: "Kiểm chứng", en: "Verification", tone: "green" },
  handover: { vi: "Bàn giao", en: "Handover", tone: "green" },
};
export const PROJECT_STAGES = ["discovery", "diagnosis", "architecture", "implementation", "verification", "handover"] as const;

export const projectStatus: LabelMap = {
  active: { vi: "Đang thực hiện", en: "Active", tone: "blue" },
  on_hold: { vi: "Tạm dừng", en: "On hold", tone: "amber" },
  closed: { vi: "Đã bàn giao", en: "Closed", tone: "green" },
  cancelled: { vi: "Đã hủy", en: "Cancelled", tone: "neutral" },
};

export const clientStatus: LabelMap = {
  active: { vi: "Đang phục vụ", en: "Active", tone: "green" },
  inactive: { vi: "Không có dự án mở", en: "Inactive", tone: "neutral" },
};

export const taskStatus: LabelMap = {
  todo: { vi: "Cần làm", en: "To do", tone: "neutral" },
  in_progress: { vi: "Đang làm", en: "In progress", tone: "blue" },
  blocked: { vi: "Bị chặn", en: "Blocked", tone: "red" },
  done: { vi: "Xong", en: "Done", tone: "green" },
};

export const deliverableStatus: LabelMap = {
  planned: { vi: "Kế hoạch", en: "Planned", tone: "neutral" },
  in_progress: { vi: "Đang làm", en: "In progress", tone: "blue" },
  submitted: { vi: "Đã gửi khách", en: "Submitted", tone: "amber", hint: "Chờ khách hàng nghiệm thu" },
  accepted: { vi: "Đã nghiệm thu", en: "Accepted", tone: "green" },
  waived: { vi: "Miễn trừ", en: "Waived", tone: "neutral" },
};

export const auditStepStatus: LabelMap = {
  not_started: { vi: "Chưa bắt đầu", en: "Not started", tone: "neutral" },
  in_progress: { vi: "Đang làm", en: "In progress", tone: "blue" },
  done: { vi: "Hoàn thành", en: "Done", tone: "green" },
  skipped: { vi: "Bỏ qua", en: "Skipped", tone: "neutral" },
};

export const meetingKind: LabelMap = {
  interview: { vi: "Phỏng vấn", en: "Interview" },
  workshop: { vi: "Hội thảo", en: "Workshop" },
  observation: { vi: "Quan sát tại chỗ", en: "Observation" },
  review: { vi: "Rà soát", en: "Review" },
  handover: { vi: "Bàn giao", en: "Handover" },
};

export const reportStatus: LabelMap = {
  draft: { vi: "Bản nháp", en: "Draft", tone: "neutral" },
  published: { vi: "Đã phát hành", en: "Published", tone: "green" },
  superseded: { vi: "Đã thay thế", en: "Superseded", tone: "neutral" },
};

export const accessAction: LabelMap = {
  view: { vi: "Xem trang", en: "View" },
  grant: { vi: "Cấp quyền", en: "Grant", tone: "blue" },
  revoke: { vi: "Thu hồi quyền", en: "Revoke", tone: "amber" },
  handover: { vi: "Bàn giao", en: "Handover", tone: "green" },
};

export const visibility: LabelMap = {
  client: { vi: "Khách hàng xem được", en: "Shared with client", tone: "green" },
  internal: { vi: "Nội bộ tư vấn", en: "Consultant only", tone: "violet" },
};
