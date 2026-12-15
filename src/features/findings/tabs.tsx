import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "decongestion", vi: "Bảng cải tiến", en: "Improvement board" },
  { key: "findings", vi: "Phát hiện", en: "Findings" },
  { key: "recommendations", vi: "Khuyến nghị", en: "Recommendations" },
  { key: "decongestion/bottlenecks", vi: "Điểm nghẽn", en: "Bottlenecks" },
  { key: "decongestion/rebalancing", vi: "Tái cân bằng", en: "Rebalancing" },
  { key: "decongestion/signals", vi: "Tín hiệu dữ liệu", en: "Data signals" },
];

export function DecongestionTabs({ slug, active }: { slug: string; active: string }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b" role="tablist">
      {TABS.map((t) => (
        <Link
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          href={`/${slug}/${t.key}`}
          className={cn(
            "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm",
            active === t.key ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.vi} <span className="text-xs opacity-60">{t.en}</span>
        </Link>
      ))}
    </div>
  );
}
