export default function ConfiguracoesPage() {
  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.24em] text-zinc-500">
          Configuracoes
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
          Preferencias da conta
        </h1>
        <p className="max-w-2xl text-sm text-zinc-400 sm:text-base">
          Placeholder para as configuracoes de perfil, conta e preferencia de uso.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        {[
          "Perfil",
          "Plano e faturamento",
          "Preferencias de resumo",
          "Seguranca",
        ].map((item) => (
          <div
            key={item}
            className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6"
          >
            <h2 className="text-lg font-medium text-zinc-100">{item}</h2>
            <p className="mt-3 text-sm text-zinc-400">Placeholder de configuracao.</p>
          </div>
        ))}
      </div>
    </section>
  );
}
