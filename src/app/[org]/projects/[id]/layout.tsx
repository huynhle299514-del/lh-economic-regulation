import { getOrgContext } from "@/lib/org";
import { PageHeader, StatusBadge } from "@/components/common";
import { SubNav } from "@/components/sub-nav";
import { projectStatus } from "@/lib/labels";
import { getProject, requireConsultantWorkspace } from "@/features/consulting/data";
import { StageStepper } from "@/features/consulting/ui";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string; id: string }> }) {
  const { org: slug, id } = await params;
  const ctx = await getOrgContext(slug);
  requireConsultantWorkspace(ctx);
  const p = await getProject(ctx.org.id, id);
  const base = `/${slug}/projects/${id}`;
  const tabs = [
    { href: base, label: "Tổng quan" },
    { href: `${base}/tasks`, label: "Nhiệm vụ" },
    ...(p.package?.includes_audit ? [{ href: `${base}/audit`, label: "Kiểm toán" }] : []),
    { href: `${base}/records`, label: "Hồ sơ liên kết" },
    { href: `${base}/deliverables`, label: "Sản phẩm bàn giao" },
    { href: `${base}/reports`, label: "Báo cáo chẩn đoán" },
  ];
  return (
    <>
      <PageHeader
        title={p.name}
        en={`${p.code} · ${p.package?.code}`}
        description={<span className="inline-flex flex-wrap items-center gap-2">{p.client?.name} · {p.package?.name} <StatusBadge map={projectStatus} value={p.status} /></span>}
      />
      <div className="mb-4 print:hidden"><StageStepper stage={p.stage} /></div>
      <div className="print:hidden"><SubNav items={tabs} label="Mục của dự án" /></div>
      {children}
    </>
  );
}
