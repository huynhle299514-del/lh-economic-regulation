import {
  BarChart3,
  Briefcase,
  ClipboardCheck,
  Handshake,
  Package,
  UserPlus,
  FolderKanban,
  Database,
  Boxes,
  FileSearch,
  FileText,
  Gavel,
  Hourglass,
  LayoutDashboard,
  Network,
  Scale,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; vi: string; en: string; icon: LucideIcon; principle?: number; match?: string[] };

export const NAV: NavItem[] = [
  { href: "overview", vi: "Tổng quan", en: "Overview", icon: LayoutDashboard },
  { href: "resources", vi: "Nguồn lực chiến lược", en: "Strategic Resources", icon: Network, principle: 13 },
  { href: "organization", vi: "Tổ chức & Trách nhiệm", en: "Organization & Accountability", icon: Users, principle: 14 },
  { href: "market", vi: "Thị trường & Cân bằng", en: "Market & Equilibrium", icon: Scale, principle: 15 },
  { href: "timing", vi: "Tích lũy & Thời điểm", en: "Accumulation & Timing", icon: Hourglass, principle: 16 },
  {
    href: "decongestion",
    vi: "Khơi thông & Tối ưu",
    en: "Decongestion & Optimization",
    icon: Boxes,
    principle: 17,
    match: ["findings", "recommendations"],
  },
  { href: "evidence", vi: "Thông tin & Bằng chứng", en: "Information & Evidence", icon: FileSearch, match: ["documents"] },
  { href: "data", vi: "Dữ liệu kinh doanh", en: "Business Data", icon: Database },
  { href: "decisions", vi: "Quyết định", en: "Decisions", icon: Gavel },
  { href: "intelligence", vi: "Phân tích AI", en: "AI Intelligence", icon: Sparkles },
  { href: "reports", vi: "Báo cáo", en: "Reports", icon: FileText },
  { href: "settings", vi: "Cài đặt", en: "Settings", icon: Settings },
];

/** LH Services workspace (Consultant Mode, spec §9: items 11–14). */
export const NAV_CONSULTANCY: NavItem[] = [
  { href: "overview", vi: "Trung tâm điều hành", en: "LH Command Center", icon: LayoutDashboard },
  { href: "leads", vi: "Khách hàng tiềm năng", en: "Leads", icon: UserPlus },
  { href: "clients", vi: "Khách hàng", en: "Clients", icon: Handshake },
  { href: "packages", vi: "Gói dịch vụ", en: "Service Packages", icon: Package },
  { href: "projects", vi: "Dự án", en: "Projects", icon: Briefcase },
  { href: "audits", vi: "Không gian kiểm toán", en: "Audit Workspace", icon: ClipboardCheck },
  { href: "settings", vi: "Cài đặt", en: "Settings", icon: Settings },
];

const PROJECTS_ITEM: NavItem = { href: "projects", vi: "Dự án tư vấn", en: "Consulting Projects", icon: FolderKanban };
const PORTAL_ITEM: NavItem = { href: "portal", vi: "Dự án cùng LH", en: "Client Portal", icon: Briefcase };

export type NavMode = "consultancy" | "consultant" | "client" | "business";

export function navFor(mode: NavMode): NavItem[] {
  if (mode === "consultancy") return NAV_CONSULTANCY;
  if (mode === "consultant") return [NAV[0], PROJECTS_ITEM, ...NAV.slice(1)];
  if (mode === "client") return [NAV[0], PORTAL_ITEM, ...NAV.slice(1)];
  return NAV;
}

export const CHART_ICON = BarChart3;
