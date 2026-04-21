import { SummaryInputType, SummaryStatus, type Prisma } from "@prisma/client";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function HistoricoPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  let summaries: Awaited<ReturnType<typeof getCompletedSummaries>> = [];
  let historyError: string | null = null;

  try {
    summaries = await getCompletedSummaries(session.user.id);
  } catch {
    historyError = "Nao foi possivel carregar seu historico agora. Tente novamente em instantes.";
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.24em] text-zinc-500">
          Historico
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
          Historico de resumos
        </h1>
        <p className="max-w-2xl text-sm text-zinc-400 sm:text-base">
          Revise os resumos ja gerados, com origem do conteudo e um preview rapido do resultado salvo.
        </p>
      </header>

      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        {historyError ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-12 text-center text-sm text-red-200">
            {historyError}
          </div>
        ) : summaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/50 px-4 py-12 text-center text-sm text-zinc-400">
            Voce ainda nao tem resumos salvos.
          </div>
        ) : (
          <div className="space-y-4">
            {summaries.map((summary) => {
              const keyPoints = toStringArray(summary.keyPoints);
              const actionItems = toStringArray(summary.actionItems);

              return (
                <article
                  key={summary.id}
                  className="rounded-3xl border border-zinc-800 bg-zinc-950/70 p-6"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-xl font-semibold tracking-tight text-zinc-100">
                          {summary.title || "Resumo sem titulo"}
                        </h2>
                        <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-zinc-300">
                          {getInputTypeLabel(summary.inputType)}
                        </span>
                      </div>

                      <p className="text-sm text-zinc-500">
                        {formatDate(summary.createdAt)}
                      </p>

                      {summary.sourceUrl ? (
                        <a
                          href={summary.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-full truncate text-sm text-zinc-400 transition hover:text-zinc-100"
                        >
                          {summary.sourceUrl}
                        </a>
                      ) : null}

                      {summary.documentName ? (
                        <p className="text-sm text-zinc-400">
                          Documento: {summary.documentName}
                        </p>
                      ) : null}

                      <p className="max-w-3xl text-sm leading-7 text-zinc-300">
                        {truncate(summary.summaryText || "Resumo indisponivel.", 320)}
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:w-[24rem] lg:grid-cols-1 xl:w-[28rem] xl:grid-cols-2">
                      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                        <h3 className="text-sm font-medium text-zinc-100">Pontos-chave</h3>
                        <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                          {keyPoints.slice(0, 3).map((item, index) => (
                            <li key={`${summary.id}-key-point-${index}`} className="flex gap-2">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                        <h3 className="text-sm font-medium text-zinc-100">Action Items</h3>
                        <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                          {actionItems.slice(0, 3).map((item, index) => (
                            <li key={`${summary.id}-action-item-${index}`} className="flex gap-2">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-100" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

async function getCompletedSummaries(userId: string) {
  return prisma.summary.findMany({
    where: {
      userId,
      status: SummaryStatus.COMPLETED,
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      title: true,
      inputType: true,
      sourceUrl: true,
      documentName: true,
      summaryText: true,
      keyPoints: true,
      actionItems: true,
      createdAt: true,
    },
  });
}

function getInputTypeLabel(inputType: SummaryInputType) {
  switch (inputType) {
    case SummaryInputType.TEXT:
      return "Texto";
    case SummaryInputType.URL:
      return "URL";
    case SummaryInputType.DOCUMENT:
      return "Documento";
  }
}

function toStringArray(value: Prisma.JsonValue | null): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength).trimEnd()}...`;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
