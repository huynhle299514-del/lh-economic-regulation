import {
  BarChart3,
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
  { href: "reports", vi: "Báo cáo", en: "Reports", icon: FileText },
  { href: "settings", vi: "Cài đặt", en: "Settings", icon: Settings },
];

export const CHART_ICON = BarChart3;
