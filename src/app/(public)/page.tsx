import Link from "next/link";

import { Brand } from "@/components/shared/brand";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
          <Brand />
          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-2xl border border-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100"
            >
              Login
            </Link>
            <Link
              href="/login#cadastro"
              className="rounded-2xl bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-white"
            >
              Registro
            </Link>
          </nav>
        </div>
      </header>

      <section className="px-6 py-12">
        <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-5xl flex-col items-center justify-center gap-8 text-center">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Landing page publica
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-zinc-100 sm:text-6xl">
              Resuma qualquer texto com IA
            </h1>
            <p className="mx-auto max-w-2xl text-base text-zinc-400 sm:text-lg">
              Transforme textos, links e documentos em resumos claros, acionaveis e prontos para consulta.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login#cadastro"
              className="rounded-2xl bg-zinc-100 px-5 py-3 text-sm font-medium text-zinc-950 transition hover:bg-white"
            >
              Criar conta gratis
            </Link>
            <Link
              href="/login"
              className="rounded-2xl border border-zinc-800 px-5 py-3 text-sm font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100"
            >
              Ja tenho conta
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
