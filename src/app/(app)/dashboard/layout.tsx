import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AppSidebar } from "@/components/shared/app-sidebar";

import { logoutAction } from "@/app/(public)/login/actions";

type DashboardLayoutProps = {
  children: ReactNode;
};

export default async function DashboardLayout({ children }: DashboardLayoutProps) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <AppSidebar
        user={{
          name: session.user.name,
          email: session.user.email,
        }}
        logoutAction={logoutAction}
      />
      <main className="min-h-screen pl-72">
        <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-8 py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
