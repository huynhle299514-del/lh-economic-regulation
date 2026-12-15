import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "evidence", href: "evidence", vi: "Bằng chứng", en: "Evidence" },
  { key: "documents", href: "documents", vi: "Tài liệu", en: "Documents" },
];

export function EvidenceTabs({ slug, active }: { slug: string; active: string }) {
  return (
    <div className="mb-4 flex gap-1 border-b" role="tablist">
      {TABS.map((t) => (
        <Link
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          href={`/${slug}/${t.href}`}
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm",
            active === t.key ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.vi} <span className="text-xs opacity-60">{t.en}</span>
        </Link>
      ))}
    </div>
  );
}
