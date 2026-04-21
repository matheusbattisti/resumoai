"use client";

import { useActionState } from "react";

import type { AuthActionState } from "@/app/(public)/login/actions";

const initialState: AuthActionState = {
  error: null,
};

type AuthFormsProps = {
  loginAction: (
    state: AuthActionState,
    formData: FormData,
  ) => Promise<AuthActionState>;
  registerAction: (
    state: AuthActionState,
    formData: FormData,
  ) => Promise<AuthActionState>;
};

export function AuthForms({ loginAction, registerAction }: AuthFormsProps) {
  const [loginState, loginFormAction, isLoginPending] = useActionState(
    loginAction,
    initialState,
  );
  const [registerState, registerFormAction, isRegisterPending] = useActionState(
    registerAction,
    initialState,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl shadow-black/20">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
            Login
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Entrar na conta
          </h2>
          <p className="text-sm text-zinc-400">
            Acesse o painel para visualizar seus resumos e configuracoes.
          </p>
        </div>

        <form action={loginFormAction} className="mt-6 space-y-4">
          <AuthField label="Email" name="email" type="email" autoComplete="email" />
          <AuthField
            label="Senha"
            name="password"
            type="password"
            autoComplete="current-password"
          />
          {loginState.error ? (
            <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {loginState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={isLoginPending}
            className="w-full rounded-2xl bg-zinc-100 px-4 py-3 text-sm font-medium text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoginPending ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </section>

      <section
        id="cadastro"
        className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl shadow-black/20"
      >
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
            Cadastro
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Criar nova conta
          </h2>
          <p className="text-sm text-zinc-400">
            Comece com uma conta gratuita para gerar seus primeiros resumos.
          </p>
        </div>

        <form action={registerFormAction} className="mt-6 space-y-4">
          <AuthField label="Nome" name="name" type="text" autoComplete="name" />
          <AuthField label="Email" name="email" type="email" autoComplete="email" />
          <AuthField
            label="Senha"
            name="password"
            type="password"
            autoComplete="new-password"
          />
          {registerState.error ? (
            <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {registerState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={isRegisterPending}
            className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isRegisterPending ? "Criando conta..." : "Criar conta"}
          </button>
        </form>
      </section>
    </div>
  );
}

type AuthFieldProps = {
  label: string;
  name: string;
  type: string;
  autoComplete: string;
};

function AuthField({ label, name, type, autoComplete }: AuthFieldProps) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-zinc-200">{label}</span>
      <input
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        className="w-full rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 outline-none transition placeholder:text-zinc-500 focus:border-zinc-700"
      />
    </label>
  );
}
