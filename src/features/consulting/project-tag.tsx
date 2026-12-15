import Link from "next/link";
import { Briefcase } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { OrgContext } from "@/lib/org";
import { VisibilityBadge } from "./ui";

/** Shows, on a chain record, the consulting project it belongs to. */
export async function ProjectTag({ ctx, projectId, visibility }: { ctx: OrgContext; projectId: string | null; visibility?: string | null }) {
  if (!projectId) return null;
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("id, code, name").eq("id", projectId).maybeSingle();
  if (!p) return null;
  const href = ctx.isConsultant ? `/${ctx.org.slug}/projects/${p.id}` : `/${ctx.org.slug}/portal`;
  return (
    <p className="-mt-3 mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Briefcase className="size-3.5" /> Thuộc dự án tư vấn{" "}
      <Link href={href} className="text-primary hover:underline">{p.code} · {p.name}</Link>
      <VisibilityBadge value={visibility} />
      {!ctx.isConsultant && !ctx.canEditDiagnostics && <span>· Hồ sơ chẩn đoán: chỉ xem</span>}
    </p>
  );
}
