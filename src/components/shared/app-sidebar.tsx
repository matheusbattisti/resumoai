"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutDashboard, LogOut, Settings } from "lucide-react";

import { cn } from "@/lib/utils";
import { Brand } from "@/components/shared/brand";

type AppSidebarProps = {
  user: {
    name?: string | null;
    email?: string | null;
  };
  logoutAction: () => Promise<void>;
};

const navigationItems = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    match: (pathname: string) => pathname === "/dashboard",
  },
  {
    href: "/dashboard/historico",
    label: "Historico",
    icon: FileText,
    match: (pathname: string) => pathname.startsWith("/dashboard/historico"),
  },
  {
    href: "/dashboard/configuracoes",
    label: "Configuracoes",
    icon: Settings,
    match: (pathname: string) => pathname.startsWith("/dashboard/configuracoes"),
  },
];

export function AppSidebar({ user, logoutAction }: AppSidebarProps) {
  const pathname = usePathname();
  const displayName = user.name?.trim() || user.email?.split("@")[0] || "Usuario";
  const displayEmail = user.email?.trim() || "Sem email";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <aside className="fixed inset-y-0 left-0 flex w-72 flex-col border-r border-zinc-800 bg-zinc-900 px-5 py-6">
      <div className="border-b border-zinc-800 pb-6">
        <Link href="/dashboard" className="inline-flex">
          <Brand
            className="w-full px-5 py-3"
            textClassName="text-3xl sm:text-3xl"
          />
        </Link>
      </div>

      <nav className="mt-6 flex-1 space-y-2">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.match(pathname);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors",
                isActive
                  ? "border-zinc-700 bg-zinc-800 text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                  : "border-transparent text-zinc-400 hover:border-zinc-800 hover:bg-zinc-800/60 hover:text-zinc-100",
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className={cn("h-4 w-4", isActive ? "text-zinc-100" : "text-zinc-500")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 rounded-3xl border border-zinc-800 bg-zinc-950/70 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-sm font-semibold text-zinc-100">
            {initials || "U"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-100">{displayName}</p>
            <p className="truncate text-xs text-zinc-400">{displayEmail}</p>
          </div>
        </div>

        <form action={logoutAction} className="mt-4">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
