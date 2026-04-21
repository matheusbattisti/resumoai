import { AuthForms } from "@/components/auth/auth-forms";
import { Brand } from "@/components/shared/brand";

import { loginAction, registerAction } from "./actions";

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-zinc-950 px-6 py-12 text-zinc-100">
      <section className="mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-6xl flex-col justify-center gap-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <Brand />
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Autenticacao
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-100 sm:text-4xl">
              Entre ou crie sua conta
            </h1>
            <p className="mx-auto max-w-2xl text-sm text-zinc-400 sm:text-base">
              Use credenciais locais para acessar o dashboard protegido do ResumoAI.
            </p>
          </div>
        </div>

        <AuthForms loginAction={loginAction} registerAction={registerAction} />
      </section>
    </main>
  );
}
