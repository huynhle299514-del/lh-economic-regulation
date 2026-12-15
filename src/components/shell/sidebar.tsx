"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { navFor, type NavMode } from "./nav";

export function SidebarNav({ slug, mode = "business", onNavigate }: { slug: string; mode?: NavMode; onNavigate?: () => void }) {
  const pathname = usePathname();
  const section = pathname.split("/")[2] ?? "";
  return (
    <nav className="flex flex-col gap-0.5 p-2" aria-label="Điều hướng chính">
      {navFor(mode).map((item) => {
        const active = section === item.href || item.match?.includes(section);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={`/${slug}/${item.href}`}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-start gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
              active ? "bg-sidebar-active text-white" : "text-sidebar-foreground hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="mt-0.5 size-4 shrink-0 opacity-80" />
            <span className="min-w-0 leading-tight">
              <span className="block">{item.vi}</span>
              <span className="block text-[10.5px] text-slate-400 group-hover:text-slate-300">
                {item.principle ? `Nguyên lý ${item.principle} · ` : ""}
                {item.en}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
