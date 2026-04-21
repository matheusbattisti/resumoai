"use client";

import type { ChangeEvent, DragEvent } from "react";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import {
  FileUp,
  Globe,
  Link as LinkIcon,
  LoaderCircle,
  Sparkles,
  Type,
} from "lucide-react";

import {
  type SummaryActionState,
  type SummaryInputKind,
} from "@/app/(app)/dashboard/actions";

const MIN_SOURCE_TEXT_LENGTH = 100;
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const EMPTY_SUMMARY_STATE: SummaryActionState = {
  error: null,
  summary: null,
};
const INPUT_TABS: Array<{
  value: SummaryInputKind;
  label: string;
  icon: typeof Type;
}> = [
  { value: "TEXT", label: "Texto", icon: Type },
  { value: "URL", label: "URL", icon: Globe },
  { value: "DOCUMENT", label: "Documento", icon: FileUp },
];

type SummaryWorkspaceProps = {
  generateSummaryAction: (
    state: SummaryActionState,
    formData: FormData,
  ) => Promise<SummaryActionState>;
};

export function SummaryWorkspace({ generateSummaryAction }: SummaryWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<SummaryInputKind>("TEXT");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [viewState, setViewState] = useState<SummaryActionState>(EMPTY_SUMMARY_STATE);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [actionState, formAction, isPending] = useActionState(
    generateSummaryAction,
    EMPTY_SUMMARY_STATE,
  );

  useEffect(() => {
    setViewState(actionState);
  }, [actionState]);

  const textCharacterCount = useMemo(() => text.trim().length, [text]);
  const hasMinimumTextLength = textCharacterCount >= MIN_SOURCE_TEXT_LENGTH;
  const fileValidationMessage = getFileValidationMessage(selectedFile);
  const canSubmit =
    activeTab === "TEXT"
      ? hasMinimumTextLength
      : activeTab === "URL"
        ? url.trim().length > 0
        : Boolean(selectedFile) && !fileValidationMessage;
  const hasResult = Boolean(viewState.summary);

  function clearError() {
    setViewState((currentState) =>
      currentState.error ? { ...currentState, error: null } : currentState,
    );
  }

  function handleTabChange(tab: SummaryInputKind) {
    setActiveTab(tab);
    clearError();
  }

  function handleClear() {
    setText("");
    setUrl("");
    setSelectedFile(null);
    setIsDragOver(false);
    setViewState(EMPTY_SUMMARY_STATE);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function syncSelectedFile(file: File | null) {
    setSelectedFile(file);
    clearError();

    if (!fileInputRef.current) {
      return;
    }

    if (!file) {
      fileInputRef.current.value = "";
      return;
    }

    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInputRef.current.files = transfer.files;
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    syncSelectedFile(file);
  }

  function handleFileDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragOver(false);

    const file = event.dataTransfer.files?.[0] ?? null;

    if (file) {
      syncSelectedFile(file);
    }
  }

  return (
    <section className="space-y-8">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.24em] text-zinc-500">
          Dashboard
        </p>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
            Resumir conteudo com IA
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-zinc-400 sm:text-base">
            Envie texto, uma URL publica ou um documento para gerar um titulo, um resumo estruturado, pontos-chave e action items sugeridos.
          </p>
        </div>
      </header>

      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-2xl shadow-black/20">
        <div className="mb-6 flex flex-wrap gap-3">
          {INPUT_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.value;

            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleTabChange(tab.value)}
                className={[
                  "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-medium transition",
                  isActive
                    ? "border-zinc-700 bg-zinc-100 text-zinc-950"
                    : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100",
                ].join(" ")}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="inputType" value={activeTab} />

          {activeTab === "TEXT" ? (
            <label className="block space-y-3">
              <span className="text-sm font-medium text-zinc-200">Texto original</span>
              <textarea
                name="sourceText"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  clearError();
                }}
                placeholder="Cole seu texto aqui..."
                rows={14}
                disabled={isPending}
                className="min-h-72 w-full resize-y rounded-3xl border border-zinc-800 bg-zinc-950 px-5 py-4 text-sm text-zinc-100 outline-none transition placeholder:text-zinc-500 focus:border-zinc-700 disabled:cursor-not-allowed disabled:opacity-70"
              />
            </label>
          ) : null}

          {activeTab === "URL" ? (
            <label className="block space-y-3">
              <span className="text-sm font-medium text-zinc-200">URL da pagina</span>
              <input
                name="sourceUrl"
                type="url"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  clearError();
                }}
                placeholder="https://exemplo.com/artigo"
                disabled={isPending}
                className="w-full rounded-3xl border border-zinc-800 bg-zinc-950 px-5 py-4 text-sm text-zinc-100 outline-none transition placeholder:text-zinc-500 focus:border-zinc-700 disabled:cursor-not-allowed disabled:opacity-70"
              />
            </label>
          ) : null}

          {activeTab === "DOCUMENT" ? (
            <div className="space-y-4">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleFileDrop}
                className={[
                  "rounded-3xl border border-dashed px-6 py-10 text-center transition",
                  isDragOver
                    ? "border-zinc-500 bg-zinc-800/80"
                    : "border-zinc-700 bg-zinc-950/80",
                ].join(" ")}
              >
                <div className="mx-auto flex max-w-xl flex-col items-center gap-3">
                  <div className="rounded-full border border-zinc-700 bg-zinc-900 p-3 text-zinc-200">
                    <FileUp className="h-5 w-5" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-base font-medium text-zinc-100">
                      Arraste um arquivo aqui ou selecione no computador
                    </p>
                    <p className="text-sm text-zinc-400">
                      Aceitamos PDF, DOCX, TXT e MD com ate 10MB.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800"
                  >
                    Selecionar documento
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  name="document"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                  onChange={handleFileChange}
                  disabled={isPending}
                  className="hidden"
                />
              </div>

              {selectedFile ? (
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-300">
                  <p className="font-medium text-zinc-100">{selectedFile.name}</p>
                  <p className="mt-1 text-zinc-400">{formatFileSize(selectedFile.size)}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              {activeTab === "TEXT" ? (
                <>
                  <p className="text-sm text-zinc-400">{textCharacterCount} caracteres</p>
                  {!hasMinimumTextLength && text.trim().length > 0 ? (
                    <p className="text-sm text-amber-300">
                      Use pelo menos 100 caracteres para habilitar o resumo.
                    </p>
                  ) : null}
                </>
              ) : null}

              {activeTab === "URL" ? (
                <p className="text-sm text-zinc-400">
                  Cole uma pagina publica para extrair o conteudo principal automaticamente.
                </p>
              ) : null}

              {activeTab === "DOCUMENT" ? (
                <>
                  <p className="text-sm text-zinc-400">
                    PDFs escaneados podem nao conter texto extraivel.
                  </p>
                  {fileValidationMessage ? (
                    <p className="text-sm text-amber-300">{fileValidationMessage}</p>
                  ) : null}
                </>
              ) : null}

              {viewState.error ? (
                <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {viewState.error}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {(hasResult || text.length > 0 || url.length > 0 || selectedFile) && !isPending ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-2xl border border-zinc-700 bg-zinc-950 px-5 py-3 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800"
                >
                  Limpar e fazer novo resumo
                </button>
              ) : null}

              <button
                type="submit"
                disabled={!canSubmit || isPending}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-zinc-100 px-5 py-3 text-sm font-medium text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isPending ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Gerando resumo...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Resumir
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {viewState.summary ? (
        <section className="space-y-4">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              Resultado
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">
                {viewState.summary.title}
              </h2>
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-zinc-300">
                {getInputTypeLabel(viewState.summary.inputType)}
              </span>
            </div>

            {viewState.summary.sourceUrl ? (
              <a
                href={viewState.summary.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-zinc-100"
              >
                <LinkIcon className="h-4 w-4" />
                {viewState.summary.sourceUrl}
              </a>
            ) : null}

            {viewState.summary.documentName ? (
              <p className="text-sm text-zinc-400">Documento: {viewState.summary.documentName}</p>
            ) : null}

            {viewState.summary.notice ? (
              <p className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                {viewState.summary.notice}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <article className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
              <h3 className="text-lg font-medium text-zinc-100">Resumo</h3>
              <div className="mt-4 space-y-4 text-sm leading-7 text-zinc-300">
                {viewState.summary.summaryText
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
              </div>
            </article>

            <article className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
              <h3 className="text-lg font-medium text-zinc-100">Pontos-chave</h3>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-zinc-300">
                {viewState.summary.keyPoints.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-zinc-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
              <h3 className="text-lg font-medium text-zinc-100">Action Items</h3>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-zinc-300">
                {viewState.summary.actionItems.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-zinc-100" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>
      ) : null}
    </section>
  );
}

function getInputTypeLabel(inputType: SummaryInputKind) {
  switch (inputType) {
    case "TEXT":
      return "Texto";
    case "URL":
      return "URL";
    case "DOCUMENT":
      return "Documento";
  }
}

function getFileValidationMessage(file: File | null) {
  if (!file) {
    return null;
  }

  const fileName = file.name.toLowerCase();
  const isSupported = [".pdf", ".docx", ".txt", ".md"].some((extension) =>
    fileName.endsWith(extension),
  );

  if (!isSupported) {
    return "Formato nao suportado. Envie PDF, DOCX, TXT ou MD.";
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return "O documento excede o limite de 10MB.";
  }

  return null;
}

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
