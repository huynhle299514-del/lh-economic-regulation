import { SubNav } from "@/components/sub-nav";

export function OrganizationTabs({ slug }: { slug: string }) {
  const base = `/${slug}/organization`;
  return (
    <SubNav
      label="Tổ chức và trách nhiệm"
      items={[
        { href: base, label: "Phòng ban & nhân sự" },
        { href: `${base}/processes`, label: "Quy trình & RACI" },
        { href: `${base}/kpis`, label: "Chỉ số KPI" },
      ]}
    />
  );
}
