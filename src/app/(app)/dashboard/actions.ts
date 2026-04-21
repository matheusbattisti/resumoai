"use server";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { load } from "cheerio";
import OpenAI from "openai";
import { SummaryInputType, SummaryStatus } from "@prisma/client";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const MIN_SOURCE_TEXT_LENGTH = 100;
const OPENAI_TIMEOUT_MS = 30000;
const URL_FETCH_TIMEOUT_MS = 15000;
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_SOURCE_TEXT_CHARACTERS = 50000;
const MAX_URL_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_URL_REDIRECTS = 5;

export type SummaryInputKind = "TEXT" | "URL" | "DOCUMENT";

export type GeneratedSummary = {
  id: string;
  inputType: SummaryInputKind;
  title: string;
  summaryText: string;
  keyPoints: string[];
  actionItems: string[];
  sourceUrl: string | null;
  documentName: string | null;
  notice: string | null;
};

export type SummaryActionState = {
  error: string | null;
  summary: GeneratedSummary | null;
};

type SummaryRecord = {
  id: string;
};

type OpenAISummaryPayload = {
  title: string;
  summary: string;
  keyPoints: string[];
  actionItems: string[];
};

type PreparedSummarySource = {
  inputType: SummaryInputType;
  sourceText: string;
  sourceUrl: string | null;
  documentName: string | null;
  documentMimeType: string | null;
  notice: string | null;
};

class SummarySourceError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "SummarySourceError";
  }
}

export async function generateSummaryAction(
  _prevState: SummaryActionState,
  formData: FormData,
): Promise<SummaryActionState> {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      error: "Sua sessao expirou. Entre novamente para gerar um resumo.",
      summary: null,
    };
  }

  if (!process.env.OPENAI_API_KEY) {
    return {
      error: "A chave da OpenAI nao esta configurada no ambiente.",
      summary: null,
    };
  }

  let preparedSource: PreparedSummarySource;

  try {
    preparedSource = await prepareSummarySource(formData);
  } catch (error) {
    return {
      error: getSummaryErrorMessage(error),
      summary: null,
    };
  }

  let summaryRecord: SummaryRecord;

  try {
    summaryRecord = await prisma.summary.create({
      data: {
        userId: session.user.id,
        inputType: preparedSource.inputType,
        status: SummaryStatus.PROCESSING,
        sourceText: preparedSource.sourceText,
        sourceUrl: preparedSource.sourceUrl,
        documentName: preparedSource.documentName,
        documentMimeType: preparedSource.documentMimeType,
      },
      select: {
        id: true,
      },
    });
  } catch {
    return {
      error: "Nao foi possivel salvar o pedido de resumo agora. Tente novamente.",
      summary: null,
    };
  }

  try {
    const payload = await requestSummaryFromOpenAI(preparedSource.sourceText);

    const savedSummary = await prisma.summary.update({
      where: { id: summaryRecord.id },
      data: {
        title: payload.title,
        status: SummaryStatus.COMPLETED,
        summaryText: payload.summary,
        keyPoints: payload.keyPoints,
        actionItems: payload.actionItems,
        errorMessage: null,
      },
    });

    return {
      error: null,
      summary: {
        id: savedSummary.id,
        inputType: preparedSource.inputType,
        title: payload.title,
        summaryText: payload.summary,
        keyPoints: payload.keyPoints,
        actionItems: payload.actionItems,
        sourceUrl: preparedSource.sourceUrl,
        documentName: preparedSource.documentName,
        notice: preparedSource.notice,
      },
    };
  } catch (error) {
    const message = getSummaryErrorMessage(error);

    await markSummaryAsFailed(summaryRecord.id, message);

    return {
      error: message,
      summary: null,
    };
  }
}

async function prepareSummarySource(formData: FormData): Promise<PreparedSummarySource> {
  const inputType = formData.get("inputType");

  switch (inputType) {
    case SummaryInputType.TEXT:
      return prepareTextSource(formData);
    case SummaryInputType.URL:
      return prepareUrlSource(formData);
    case SummaryInputType.DOCUMENT:
      return prepareDocumentSource(formData);
    default:
      throw new SummarySourceError("INVALID_INPUT_TYPE");
  }
}

function prepareTextSource(formData: FormData): PreparedSummarySource {
  const sourceText = formData.get("sourceText");

  if (typeof sourceText !== "string") {
    throw new SummarySourceError("TEXT_REQUIRED");
  }

  const normalizedSourceText = normalizeText(sourceText);

  if (normalizedSourceText.length < MIN_SOURCE_TEXT_LENGTH) {
    throw new SummarySourceError("TEXT_TOO_SHORT");
  }

  const finalizedSource = finalizeSourceText(normalizedSourceText, SummaryInputType.TEXT);

  return {
    inputType: SummaryInputType.TEXT,
    sourceText: finalizedSource.text,
    sourceUrl: null,
    documentName: null,
    documentMimeType: null,
    notice: finalizedSource.notice,
  };
}

async function prepareUrlSource(formData: FormData): Promise<PreparedSummarySource> {
  const sourceUrl = formData.get("sourceUrl");

  if (typeof sourceUrl !== "string") {
    throw new SummarySourceError("URL_REQUIRED");
  }

  const normalizedUrl = sourceUrl.trim();

  if (!normalizedUrl) {
    throw new SummarySourceError("URL_REQUIRED");
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    throw new SummarySourceError("URL_INVALID");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new SummarySourceError("URL_INVALID");
  }

  const extractedUrl = await extractTextFromUrl(parsedUrl);

  if (extractedUrl.text.length < MIN_SOURCE_TEXT_LENGTH) {
    throw new SummarySourceError("URL_NO_CONTENT");
  }

  const finalizedSource = finalizeSourceText(extractedUrl.text, SummaryInputType.URL);

  return {
    inputType: SummaryInputType.URL,
    sourceText: finalizedSource.text,
    sourceUrl: extractedUrl.url,
    documentName: null,
    documentMimeType: null,
    notice: finalizedSource.notice,
  };
}

async function prepareDocumentSource(formData: FormData): Promise<PreparedSummarySource> {
  const documentFile = formData.get("document");

  if (!(documentFile instanceof File) || documentFile.size === 0) {
    throw new SummarySourceError("DOCUMENT_REQUIRED");
  }

  if (documentFile.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new SummarySourceError("DOCUMENT_TOO_LARGE");
  }

  const detectedType = getDocumentType(documentFile);

  if (!detectedType) {
    throw new SummarySourceError("DOCUMENT_UNSUPPORTED");
  }

  let sourceText: string;

  try {
    sourceText = await extractTextFromDocument(documentFile, detectedType);
  } catch (error) {
    if (error instanceof SummarySourceError) {
      throw error;
    }

    throw new SummarySourceError(
      detectedType === "pdf" ? "PDF_EXTRACTION_FAILED" : "DOCUMENT_EXTRACTION_FAILED",
    );
  }

  if (!sourceText) {
    throw new SummarySourceError(
      detectedType === "pdf" ? "PDF_SCANNED" : "DOCUMENT_NO_TEXT",
    );
  }

  const normalizedSourceText = normalizeText(sourceText);

  if (!normalizedSourceText) {
    throw new SummarySourceError(
      detectedType === "pdf" ? "PDF_SCANNED" : "DOCUMENT_NO_TEXT",
    );
  }

  const finalizedSource = finalizeSourceText(normalizedSourceText, SummaryInputType.DOCUMENT);

  if (finalizedSource.text.length < MIN_SOURCE_TEXT_LENGTH) {
    throw new SummarySourceError("DOCUMENT_TOO_SHORT");
  }

  return {
    inputType: SummaryInputType.DOCUMENT,
    sourceText: finalizedSource.text,
    sourceUrl: null,
    documentName: documentFile.name,
    documentMimeType: documentFile.type || getMimeTypeFromDocumentType(detectedType),
    notice: finalizedSource.notice,
  };
}

async function extractTextFromUrl(url: URL) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), URL_FETCH_TIMEOUT_MS);

  try {
    const response = await fetchUrlWithRedirects(url, controller.signal);

    if (!response.ok) {
      throw new SummarySourceError("URL_UNREACHABLE");
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    const contentLength = Number(response.headers.get("content-length") ?? "0");

    if (!isSupportedContentType(contentType)) {
      throw new SummarySourceError("URL_UNSUPPORTED_CONTENT");
    }

    if (contentLength > MAX_URL_RESPONSE_BYTES) {
      throw new SummarySourceError("URL_TOO_LARGE");
    }

    const body = await response.arrayBuffer();

    if (body.byteLength > MAX_URL_RESPONSE_BYTES) {
      throw new SummarySourceError("URL_TOO_LARGE");
    }

    const html = new TextDecoder().decode(body);
    const extractedText = extractMainTextFromHtml(html);

    if (!extractedText) {
      throw new SummarySourceError("URL_NO_CONTENT");
    }

    return {
      text: extractedText,
      url: response.url,
    };
  } catch (error) {
    if (error instanceof SummarySourceError) {
      throw error;
    }

    if (error instanceof Error && (error.name === "AbortError" || error.message.includes("aborted"))) {
      throw new SummarySourceError("URL_TIMEOUT");
    }

    throw new SummarySourceError("URL_UNREACHABLE");
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchUrlWithRedirects(initialUrl: URL, signal: AbortSignal) {
  let currentUrl = new URL(initialUrl.toString());

  for (let redirectCount = 0; redirectCount <= MAX_URL_REDIRECTS; redirectCount += 1) {
    await assertSafeRemoteUrl(currentUrl);

    const response = await fetch(currentUrl, {
      signal,
      headers: {
        "User-Agent": "ResumoAI/1.0 (+https://localhost)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9",
      },
      redirect: "manual",
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");

      if (!location) {
        throw new SummarySourceError("URL_UNREACHABLE");
      }

      currentUrl = new URL(location, currentUrl);
      continue;
    }

    return response;
  }

  throw new SummarySourceError("URL_TOO_MANY_REDIRECTS");
}

async function assertSafeRemoteUrl(url: URL) {
  if (url.username || url.password) {
    throw new SummarySourceError("URL_INVALID");
  }

  const normalizedHostname = url.hostname.toLowerCase();

  if (isBlockedHostname(normalizedHostname)) {
    throw new SummarySourceError("URL_PRIVATE_HOST");
  }

  const directIpVersion = isIP(normalizedHostname);

  if (directIpVersion && isPrivateIpAddress(normalizedHostname)) {
    throw new SummarySourceError("URL_PRIVATE_HOST");
  }

  if (!directIpVersion) {
    let addresses;

    try {
      addresses = await lookup(normalizedHostname, { all: true, verbatim: true });
    } catch {
      throw new SummarySourceError("URL_UNREACHABLE");
    }

    if (addresses.length === 0) {
      throw new SummarySourceError("URL_UNREACHABLE");
    }

    if (addresses.some(({ address }) => isPrivateIpAddress(address))) {
      throw new SummarySourceError("URL_PRIVATE_HOST");
    }
  }
}

function isBlockedHostname(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  );
}

function isPrivateIpAddress(address: string) {
  if (address.includes(":")) {
    const normalized = address.toLowerCase();

    return (
      normalized === "::1" ||
      normalized === "::" ||
      normalized.startsWith("fe80:") ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      (normalized.startsWith("::ffff:") &&
        isPrivateIpv4Address(normalized.replace("::ffff:", "")))
    );
  }

  return isPrivateIpv4Address(address);
}

function isPrivateIpv4Address(address: string) {
  const octets = address.split(".").map((part) => Number(part));

  if (octets.length !== 4 || octets.some((part) => Number.isNaN(part))) {
    return false;
  }

  const [first, second] = octets;

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19))
  );
}

function isSupportedContentType(contentType: string) {
  return (
    contentType.includes("text/html") ||
    contentType.includes("application/xhtml+xml") ||
    contentType.includes("text/plain")
  );
}

function extractMainTextFromHtml(html: string) {
  const $ = load(html);

  $(
    [
      "script",
      "style",
      "noscript",
      "svg",
      "img",
      "video",
      "audio",
      "iframe",
      "canvas",
      "header",
      "footer",
      "nav",
      "aside",
      "form",
      "button",
      "input",
      "select",
      "textarea",
      "[role='banner']",
      "[role='navigation']",
      "[role='contentinfo']",
      ".cookie",
      ".cookies",
      ".newsletter",
      ".sidebar",
    ].join(", "),
  ).remove();

  const candidates = [
    $("main").first().text(),
    $("article").first().text(),
    $("[role='main']").first().text(),
    $("body").text(),
  ];

  for (const candidate of candidates) {
    const normalized = normalizeText(candidate);

    if (normalized.length >= MIN_SOURCE_TEXT_LENGTH) {
      return normalized;
    }
  }

  return "";
}

async function extractTextFromDocument(documentFile: File, documentType: SupportedDocumentType) {
  const arrayBuffer = await documentFile.arrayBuffer();

  switch (documentType) {
    case "pdf": {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(arrayBuffer) });

      try {
        const result = await parser.getText();
        return result.text;
      } catch (error) {
        if (error instanceof Error) {
          const message = error.message.toLowerCase();

          if (message.includes("password") || message.includes("encrypted")) {
            throw new SummarySourceError("PDF_PROTECTED");
          }
        }

        throw new SummarySourceError("PDF_EXTRACTION_FAILED");
      } finally {
        await parser.destroy().catch(() => undefined);
      }
    }
    case "docx": {
      const mammoth = (await import("mammoth")) as {
        extractRawText: (input: { buffer: Buffer }) => Promise<{ value: string }>;
      };
      const result = await mammoth.extractRawText({ buffer: Buffer.from(arrayBuffer) });
      return result.value;
    }
    case "txt":
    case "md":
      return Buffer.from(arrayBuffer).toString("utf8");
  }
}

type SupportedDocumentType = "pdf" | "docx" | "txt" | "md";

function getDocumentType(documentFile: File): SupportedDocumentType | null {
  const fileName = documentFile.name.toLowerCase();
  const mimeType = documentFile.type.toLowerCase();

  if (fileName.endsWith(".pdf") || mimeType === "application/pdf") {
    return "pdf";
  }

  if (
    fileName.endsWith(".docx") ||
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }

  if (fileName.endsWith(".txt") || mimeType === "text/plain") {
    return "txt";
  }

  if (fileName.endsWith(".md") || mimeType === "text/markdown" || mimeType === "text/x-markdown") {
    return "md";
  }

  return null;
}

function getMimeTypeFromDocumentType(documentType: SupportedDocumentType) {
  switch (documentType) {
    case "pdf":
      return "application/pdf";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "txt":
      return "text/plain";
    case "md":
      return "text/markdown";
  }
}

function normalizeText(value: string) {
  return value
    .replace(/\r/g, "")
    .replace(/\t/g, " ")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

function finalizeSourceText(sourceText: string, inputType: SummaryInputType) {
  if (sourceText.length <= MAX_SOURCE_TEXT_CHARACTERS) {
    return {
      text: sourceText,
      notice: null,
    };
  }

  const noticeByInputType: Record<SummaryInputType, string> = {
    [SummaryInputType.TEXT]:
      "O texto era muito longo e foi truncado para os primeiros 50 mil caracteres.",
    [SummaryInputType.URL]:
      "A pagina era muito longa e foi truncada para os primeiros 50 mil caracteres.",
    [SummaryInputType.DOCUMENT]:
      "O documento era muito longo e foi truncado para os primeiros 50 mil caracteres.",
  };

  return {
    text: sourceText.slice(0, MAX_SOURCE_TEXT_CHARACTERS).trim(),
    notice: noticeByInputType[inputType],
  };
}

async function markSummaryAsFailed(summaryId: string, errorMessage: string) {
  try {
    await prisma.summary.update({
      where: { id: summaryId },
      data: {
        status: SummaryStatus.FAILED,
        errorMessage,
      },
    });
  } catch {
    // Keep the original generation error as the user-facing result.
  }
}

async function requestSummaryFromOpenAI(sourceText: string): Promise<OpenAISummaryPayload> {
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OPENAI_TIMEOUT_MS);

  try {
    const completion = await client.chat.completions.create(
      {
        model: "gpt-4o-mini",
        response_format: {
          type: "json_object",
        },
        messages: [
          {
            role: "system",
            content:
              "Voce resume textos em portugues do Brasil. Responda apenas em JSON valido com as chaves title, summary, keyPoints e actionItems. O title deve ser curto. O summary deve ter 2 ou 3 paragrafos. keyPoints deve conter de 5 a 8 strings. actionItems deve conter de 3 a 5 strings. Nao invente fatos fora do texto fornecido.",
          },
          {
            role: "user",
            content: sourceText,
          },
        ],
      },
      {
        signal: controller.signal,
      },
    );

    const rawContent = completion.choices[0]?.message?.content;

    if (!rawContent) {
      throw new Error("EMPTY_OPENAI_RESPONSE");
    }

    const parsedPayload = JSON.parse(rawContent) as unknown;

    return validateSummaryPayload(parsedPayload);
  } finally {
    clearTimeout(timeoutId);
  }
}

function validateSummaryPayload(payload: unknown): OpenAISummaryPayload {
  if (!payload || typeof payload !== "object") {
    throw new Error("INVALID_OPENAI_RESPONSE");
  }

  const candidate = payload as Record<string, unknown>;
  const title = typeof candidate.title === "string" ? candidate.title.trim() : "";
  const summary = typeof candidate.summary === "string" ? candidate.summary.trim() : "";
  const keyPoints = toStringArray(candidate.keyPoints);
  const actionItems = toStringArray(candidate.actionItems);

  if (!title || !summary) {
    throw new Error("INVALID_OPENAI_RESPONSE");
  }

  if (keyPoints.length < 5 || keyPoints.length > 8) {
    throw new Error("INVALID_OPENAI_RESPONSE");
  }

  if (actionItems.length < 3 || actionItems.length > 5) {
    throw new Error("INVALID_OPENAI_RESPONSE");
  }

  return {
    title,
    summary,
    keyPoints,
    actionItems,
  };
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function getSummaryErrorMessage(error: unknown) {
  if (error instanceof SummarySourceError) {
    switch (error.code) {
      case "INVALID_INPUT_TYPE":
        return "Selecione um tipo de entrada valido para gerar o resumo.";
      case "TEXT_REQUIRED":
        return "Cole um texto para resumir.";
      case "TEXT_TOO_SHORT":
        return "O texto precisa ter pelo menos 100 caracteres.";
      case "URL_REQUIRED":
        return "Cole uma URL para resumir o conteudo da pagina.";
      case "URL_INVALID":
        return "Use uma URL valida com http:// ou https://.";
      case "URL_TIMEOUT":
        return "O site demorou demais para responder. Tente novamente.";
      case "URL_PRIVATE_HOST":
        return "Essa URL aponta para um endereco privado ou local e nao pode ser acessada.";
      case "URL_UNREACHABLE":
        return "Nao foi possivel acessar essa URL agora. Verifique se o site esta no ar.";
      case "URL_TOO_MANY_REDIRECTS":
        return "Essa URL redirecionou muitas vezes e nao pode ser processada.";
      case "URL_TOO_LARGE":
        return "Essa pagina e grande demais para ser processada agora.";
      case "URL_UNSUPPORTED_CONTENT":
        return "Essa URL nao retornou uma pagina HTML ou texto compativel para resumo.";
      case "URL_NO_CONTENT":
        return "Nao encontramos conteudo suficiente nessa pagina para gerar um resumo.";
      case "DOCUMENT_REQUIRED":
        return "Selecione um documento para resumir.";
      case "DOCUMENT_TOO_LARGE":
        return "O documento excede o limite de 10MB.";
      case "DOCUMENT_UNSUPPORTED":
        return "Formato nao suportado. Envie PDF, DOCX, TXT ou MD.";
      case "DOCUMENT_NO_TEXT":
        return "Nao foi possivel extrair texto desse documento.";
      case "DOCUMENT_EXTRACTION_FAILED":
        return "Nao foi possivel ler esse documento. Verifique se o arquivo nao esta corrompido.";
      case "DOCUMENT_TOO_SHORT":
        return "O documento precisa ter pelo menos 100 caracteres extraiveis.";
      case "PDF_SCANNED":
        return "Esse PDF parece ser escaneado ou sem texto selecionavel. Nao foi possivel extrair conteudo.";
      case "PDF_PROTECTED":
        return "Esse PDF esta protegido por senha ou criptografia e nao pode ser lido agora.";
      case "PDF_EXTRACTION_FAILED":
        return "Nao foi possivel extrair texto desse PDF. Verifique se ele nao esta corrompido ou se e um PDF de imagem.";
    }
  }

  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.message.includes("aborted"))
  ) {
    return "A geracao demorou mais que o esperado. Tente novamente.";
  }

  if (error instanceof Error) {
    if (error.message === "INVALID_OPENAI_RESPONSE" || error.message === "EMPTY_OPENAI_RESPONSE") {
      return "A IA retornou uma resposta invalida. Tente novamente.";
    }

    if (error.message.includes("fetch") || error.message.includes("API") || error.message.includes("503")) {
      return "A OpenAI esta indisponivel no momento. Tente novamente em instantes.";
    }
  }

  return "Nao foi possivel gerar o resumo agora. Tente novamente.";
}
