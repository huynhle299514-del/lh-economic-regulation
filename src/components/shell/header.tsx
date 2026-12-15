"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronsUpDown, LogOut, Menu, Plus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarNav } from "./sidebar";
import type { NavMode } from "./nav";
import { Brand } from "./brand";

type OrgLite = { id: string; name: string; slug: string; is_demo: boolean; kind?: string };

const MODE_LABEL: Partial<Record<NavMode, { vi: string; tone: "navy" | "violet" | "green" }>> = {
  consultancy: { vi: "Chế độ tư vấn LH", tone: "navy" },
  consultant: { vi: "Tư vấn viên LH", tone: "violet" },
  client: { vi: "Chế độ chủ doanh nghiệp", tone: "green" },
};

export function Header({
  org,
  orgs,
  user,
  roleLabel,
  mode = "business",
  signOutAction,
}: {
  mode?: NavMode;
  org: OrgLite;
  orgs: OrgLite[];
  user: { name: string; email: string };
  roleLabel: string;
  signOutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-5">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Mở menu">
            <Menu />
          </Button>
        </DialogTrigger>
        <DialogContent side="left" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <Brand />
          <SidebarNav slug={org.slug} mode={mode} onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="max-w-[60vw] justify-between gap-2 px-2 sm:max-w-md">
            <span className="truncate font-semibold">{org.name}</span>
            <ChevronsUpDown className="opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuLabel>Chuyển tổ chức</DropdownMenuLabel>
          {orgs.map((o) => (
            <DropdownMenuItem key={o.id} asChild>
              <Link href={`/${o.slug}/overview`}>
                <Check className={o.id === org.id ? "size-4" : "size-4 opacity-0"} />
                <span className="flex-1 truncate">{o.name}</span>
                {o.is_demo && <Badge tone="amber">Mẫu</Badge>}
                {o.kind === "consultancy" && <Badge tone="navy">LH</Badge>}
              </Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/onboarding">
              <Plus className="size-4" /> Tạo tổ chức / dữ liệu mẫu
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {MODE_LABEL[mode] && (
        <Badge tone={MODE_LABEL[mode]!.tone} className="hidden sm:inline-flex">
          {MODE_LABEL[mode]!.vi}
        </Badge>
      )}
      {org.is_demo && (
        <Badge tone="amber" className="hidden sm:inline-flex">
          Dữ liệu mẫu · Demo data
        </Badge>
      )}

      <div className="ml-auto">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2">
              <UserRound />
              <span className="hidden max-w-40 truncate sm:inline">{user.name}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>
              <span className="block text-foreground">{user.name}</span>
              <span className="block">{user.email}</span>
              <span className="mt-1 block">Vai trò: {roleLabel}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/account/password">Đổi mật khẩu</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <form action={signOutAction} className="w-full">
                <button type="submit" className="flex w-full items-center gap-2">
                  <LogOut className="size-4" /> Đăng xuất
                </button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
