"use client";

import {
  Archive,
  BookOpen,
  Brain,
  Calculator,
  FileText,
  Gift,
  Layers3,
  Loader2,
  MessageSquareText,
  Network,
  Paperclip,
  Send,
  Sparkles,
  UserCircle
} from "lucide-react";
import Link from "next/link";
import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { AppModal } from "@/components/AppModal";
import { AuthPanel } from "@/components/AuthPanel";
import { DonationPanel } from "@/components/DonationPanel";
import { IntroAnimation } from "@/components/IntroAnimation";
import { LoadingBanner } from "@/components/InlineLoader";
import { MindMapImage } from "@/components/MindMapImage";
import { saveGeneratedMaterial } from "@/lib/material-storage";
import { isNhostConfigured, nhost } from "@/lib/nhost";
import type { NhostSession } from "@/types/nhost";
import type { DocumentRecord, StudyMode, StudyResult } from "@/types/study";

const modes: Array<{
  id: StudyMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "summary", label: "Resumen", icon: FileText },
  { id: "quiz", label: "Quiz", icon: Brain },
  { id: "mindmap", label: "Mapa mental", icon: Network },
  { id: "explain", label: "Explicar", icon: MessageSquareText },
  { id: "simple", label: "Simple", icon: Sparkles },
  { id: "flashcards", label: "Flashcards", icon: Layers3 },
  { id: "math", label: "Matematicas", icon: Calculator }
];

const anonymousUseKey = "ai-study-assistant:anonymous-generation-used";

function isSessionFresh(session: NhostSession | null, marginSeconds = 60) {
  const expiresAt = session?.decodedToken?.exp;

  if (!session?.accessToken) {
    return false;
  }

  if (!expiresAt) {
    return true;
  }

  return expiresAt * 1000 > Date.now() + marginSeconds * 1000;
}

export function StudyApp() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocument, setSelectedDocument] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<StudyMode>("summary");
  const [question, setQuestion] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const [result, setResult] = useState<StudyResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [session, setSession] = useState<NhostSession | null>(null);
  const [anonymousUsed, setAnonymousUsed] = useState(false);
  const [pendingUpload, setPendingUpload] = useState(false);
  const [modal, setModal] = useState<
    | null
    | "important"
    | "account-reminder"
    | "privacy"
    | "confirm-upload"
    | "donation"
    | "account"
  >(null);

  const selectedDocumentRecord = useMemo(
    () => documents.find((document) => document.id === selectedDocument),
    [documents, selectedDocument]
  );
  const activeMode = modes.find((item) => item.id === mode) ?? modes[0];

  const refreshSessionIfNeeded = useCallback(async () => {
    if (!isNhostConfigured) {
      return null;
    }

    try {
      const nextSession = (await nhost.refreshSession(60)) as NhostSession | null;
      setSession(nextSession);
      return isSessionFresh(nextSession) ? nextSession : null;
    } catch (error) {
      console.warn("Nhost session refresh failed", error);
      nhost.clearSession();
      setSession(null);
      return null;
    }
  }, []);

  const loadDocuments = useCallback(async () => {
    const freshSession = await refreshSessionIfNeeded();
    const response = await fetch("/api/documents", {
      headers: freshSession?.accessToken
        ? {
            Authorization: `Bearer ${freshSession.accessToken}`
          }
        : undefined
    });
    const data = (await response.json()) as { documents: DocumentRecord[] };
    setDocuments(data.documents);
    setSelectedDocument((current) => current || data.documents[0]?.id || "");
  }, [refreshSessionIfNeeded]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    setAnonymousUsed(window.localStorage.getItem(anonymousUseKey) === "true");
  }, []);

  useEffect(() => {
    if (!isNhostConfigured) {
      return;
    }

    void refreshSessionIfNeeded();

    return nhost.sessionStorage.onChange((nextSession) => {
      setSession(nextSession as NhostSession | null);
    });
  }, [refreshSessionIfNeeded]);

  useEffect(() => {
    if (session?.accessToken) {
      setAnonymousUsed(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    const noticeSeen = window.sessionStorage.getItem("study-important-notice");
    if (!noticeSeen) {
      setModal("important");
      window.sessionStorage.setItem("study-important-notice", "true");
    }
  }, []);

  async function performUpload(fileToUpload = selectedFile) {
    if (!fileToUpload) {
      setError("Elige un PDF primero.");
      return;
    }

    setError("");
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", fileToUpload);
      const freshSession = await refreshSessionIfNeeded();
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: freshSession?.accessToken
          ? {
              Authorization: `Bearer ${freshSession.accessToken}`
            }
          : undefined,
        body: formData
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "No se pudo subir el PDF.");
      }

      setSelectedFile(null);
      await loadDocuments();
      setSelectedDocument(data.document.id);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "No se pudo procesar el PDF."
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileSelection(file: File | null) {
    setSelectedFile(file);

    if (!file) {
      return;
    }

    if (file.size > 2_000_000) {
      setPendingUpload(true);
      setModal("confirm-upload");
      return;
    }

    void performUpload(file);
  }

  async function generateStudyMaterial() {
    if (!selectedDocument && !documents.length) {
      setError("Sube o selecciona un PDF antes de generar material.");
      return;
    }

    if (!session?.accessToken && anonymousUsed) {
      setModal("account-reminder");
      return;
    }

    setError("");
    setIsGenerating(true);
    setResult(null);
    setSaveNotice("");
    setLastQuestion(question || activeMode.label);

    try {
      const freshSession = await refreshSessionIfNeeded();
      const response = await fetch("/api/study", {
        method: "POST",
        body: JSON.stringify({
          mode,
          question,
          documentId: selectedDocument || undefined
        }),
        headers: {
          "Content-Type": "application/json",
          ...(freshSession?.accessToken
            ? { Authorization: `Bearer ${freshSession.accessToken}` }
            : {})
        }
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "No se pudo generar la respuesta.");
      }

      const generated = data as StudyResult;
      setResult(generated);
      try {
        const saved = saveGeneratedMaterial({
          result: generated,
          question,
          documentId: selectedDocument || undefined
        });
        setSaveNotice(`Guardado en ${saved.folder}.`);
      } catch (storageError) {
        console.error("Local material save failed", storageError);
        setSaveNotice("Generado, pero no se pudo guardar en Biblioteca local.");
      }

      if (!freshSession?.accessToken) {
        window.localStorage.setItem(anonymousUseKey, "true");
        setAnonymousUsed(true);
        setModal("account-reminder");
      }
    } catch (generationError) {
      setError(
        generationError instanceof Error
          ? generationError.message
          : "No se pudo generar la respuesta."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <main className="min-h-screen bg-cyber-bg text-cyber-text">
      <IntroAnimation />
      <header className="fixed left-0 right-0 top-0 z-30 border-b border-white/10 bg-cyber-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-md border border-cyber-cyan/40 bg-cyber-cyan/10">
              <BookOpen className="h-5 w-5 text-cyber-cyan" />
            </div>
            <h1 className="text-lg font-black tracking-wide">AI Study Assistant</h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              className="hidden min-h-9 items-center gap-2 rounded-md border border-white/10 px-3 text-sm font-bold text-cyber-muted transition hover:border-cyber-cyan/50 hover:text-cyber-cyan sm:inline-flex"
              href="/library"
            >
              <Archive className="h-4 w-4" />
              Biblioteca
            </Link>
            <button
              className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-cyber-muted transition hover:border-cyber-cyan/50 hover:text-cyber-cyan"
              onClick={() => setModal("account")}
              type="button"
              aria-label="Cuenta"
            >
              <UserCircle className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-4 pb-8 pt-24">
        {!result && !isGenerating ? (
          <div className="mb-8 text-center">
            <p className="text-sm font-black uppercase tracking-[0.35em] text-cyber-cyan">
              Aprende con enfoque
            </p>
            <h2 className="mt-3 text-3xl font-black md:text-5xl">
              Que estudiamos hoy?
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-cyber-muted">
              Sube un PDF, elige un modo y genera material de estudio sin ruido.
            </p>
          </div>
        ) : null}

        <div className="w-full max-w-4xl">
          {selectedDocumentRecord ? (
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-xs text-cyber-muted">
              <span className="rounded-full border border-cyber-mint/25 bg-cyber-mint/10 px-3 py-1">
                {selectedDocumentRecord.name}
              </span>
              <span>{selectedDocumentRecord.chunkCount} chunks</span>
            </div>
          ) : null}

          {lastQuestion ? (
            <div className="mb-4 ml-auto max-w-2xl rounded-2xl bg-cyber-cyan px-4 py-3 text-sm font-semibold leading-7 text-[#061015]">
              {lastQuestion}
            </div>
          ) : null}

          {isUploading ? <LoadingBanner label="Procesando PDF..." /> : null}
          {isGenerating ? <LoadingBanner label="Generando material con IA..." /> : null}

          {error ? (
            <div className="mb-4 rounded-md border border-cyber-pink/30 bg-cyber-pink/10 p-4 font-semibold text-cyber-pink">
              {error}
            </div>
          ) : null}

          {saveNotice ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-cyber-mint/25 bg-cyber-mint/10 p-3 text-sm font-bold text-cyber-mint">
              <span>{saveNotice}</span>
              <Link
                className="rounded-md border border-cyber-mint/40 px-3 py-1 text-xs transition hover:border-cyber-cyan hover:text-cyber-cyan"
                href="/library"
              >
                Ver Biblioteca
              </Link>
            </div>
          ) : null}

          {result ? (
            <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.035] p-5">
              <h2 className="text-xl font-black">{result.title}</h2>
              {result.mindMap ? <MindMapImage map={result.mindMap} /> : null}
              <article className="study-markdown mt-3 leading-7 text-cyber-muted">
                <ReactMarkdown>{result.answer}</ReactMarkdown>
              </article>
              <details className="mt-4 rounded-md border border-white/10 p-3 text-sm text-cyber-muted">
                <summary className="cursor-pointer font-bold">Fragmentos usados</summary>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {result.sources.map((source) => (
                    <div
                      className="rounded-md bg-[#080d18] p-3"
                      key={`${source.documentName}-${source.chunkIndex}`}
                    >
                      <p className="font-bold text-cyber-text">
                        {source.documentName} - chunk {source.chunkIndex}
                      </p>
                      <p className="mt-1">{source.preview}...</p>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          ) : null}

          <div className="rounded-2xl border border-white/10 bg-[#111]/80 p-3 shadow-[0_18px_80px_rgba(0,0,0,0.38)]">
            <div className="grid grid-cols-[44px_1fr_44px] items-center gap-3">
              <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-white/10 text-cyber-muted transition hover:border-cyber-cyan/50 hover:text-cyber-cyan">
                <Paperclip className="h-5 w-5" />
                <input
                  className="sr-only"
                  type="file"
                  accept="application/pdf"
                  onChange={(event) =>
                    handleFileSelection(event.target.files?.[0] ?? null)
                  }
                />
              </label>
              <textarea
                className="min-h-11 w-full resize-none bg-transparent px-1 py-3 text-sm leading-6 text-cyber-text outline-none placeholder:text-cyber-muted"
                placeholder="Pregunta algo sobre tus apuntes..."
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <button
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cyber-cyan text-[#061015] transition hover:bg-cyber-mint disabled:opacity-50"
                disabled={isGenerating || (!session?.accessToken && anonymousUsed)}
                onClick={generateStudyMaterial}
                type="button"
                aria-label="Enviar"
              >
                {isGenerating ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </button>

              <div aria-hidden="true" />
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {modes.map((item) => {
                  const Icon = item.icon;
                  const isActive = mode === item.id;

                  return (
                    <button
                      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-bold transition ${
                        isActive
                          ? "border-cyber-cyan bg-cyber-cyan text-[#061015]"
                          : "border-white/10 text-cyber-muted hover:border-cyber-cyan/50 hover:text-cyber-text"
                      }`}
                      key={item.id}
                      onClick={() => setMode(item.id)}
                      type="button"
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <button
        className="fixed bottom-4 right-4 z-30 flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-2xl border border-cyber-pink/35 bg-[#111]/90 p-2 text-center text-[9px] font-black text-cyber-pink shadow-[0_20px_70px_rgba(0,0,0,0.45)] transition hover:border-cyber-cyan hover:text-cyber-cyan md:bottom-5 md:right-5 md:h-[124px] md:w-[124px] md:p-3 md:text-xs"
        onClick={() => setModal("donation")}
        type="button"
      >
        <Gift className="h-6 w-6" />
        Apoyar proyecto
      </button>

      <p className="fixed bottom-3 left-4 z-20 rounded-full border border-white/10 bg-[#080d18]/80 px-3 py-1 text-xs font-bold text-cyber-muted backdrop-blur">
        © 2026 Alexander Alegria
      </p>

      <AppModal
        isOpen={modal === "account"}
        onClose={() => setModal(null)}
        title="Cuenta"
      >
        <AuthPanel onSessionChange={setSession} />
      </AppModal>

      <AppModal
        isOpen={modal === "important"}
        onClose={() => setModal(null)}
        title="Aviso importante"
      >
        <p>
          Esta herramienta ayuda a estudiar, resumir y repasar. Verifica datos
          importantes con tus apuntes, profesores o fuentes oficiales.
        </p>
      </AppModal>

      <AppModal
        confirmLabel="Crear cuenta"
        isOpen={modal === "account-reminder"}
        onClose={() => setModal(null)}
        onConfirm={() => setModal("account")}
        title="Guarda tu progreso"
      >
        <p>
          Puedes probar una generacion sin cuenta. Para seguir usando la
          herramienta y guardar materiales, crea una cuenta.
        </p>
      </AppModal>

      <AppModal
        isOpen={modal === "confirm-upload"}
        confirmLabel="Procesar PDF"
        onClose={() => {
          setPendingUpload(false);
          setModal(null);
        }}
        onConfirm={() => {
          setModal(null);
          if (pendingUpload) {
            setPendingUpload(false);
            void performUpload();
          }
        }}
        title="Confirmar procesamiento"
      >
        <p>Este PDF es grande. El procesamiento puede tardar un poco.</p>
      </AppModal>

      <AppModal
        isOpen={modal === "donation"}
        onClose={() => setModal(null)}
        title="Apoyar AI Study Assistant"
      >
        <DonationPanel onSupportClick={() => undefined} />
      </AppModal>
    </main>
  );
}
