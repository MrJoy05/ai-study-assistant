"use client";

import {
  BookOpen,
  Brain,
  FileText,
  Layers3,
  Loader2,
  MessageSquareText,
  Network,
  Sparkles,
  Upload
} from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { MindMapImage } from "@/components/MindMapImage";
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
  { id: "flashcards", label: "Flashcards", icon: Layers3 }
];

export function StudyApp() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDocument, setSelectedDocument] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<StudyMode>("summary");
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<StudyResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");

  const selectedDocumentRecord = useMemo(
    () => documents.find((document) => document.id === selectedDocument),
    [documents, selectedDocument]
  );

  async function loadDocuments() {
    const response = await fetch("/api/documents");
    const data = (await response.json()) as { documents: DocumentRecord[] };
    setDocuments(data.documents);
    setSelectedDocument((current) => current || data.documents[0]?.id || "");
  }

  useEffect(() => {
    void loadDocuments();
  }, []);

  async function uploadPdf() {
    if (!selectedFile) {
      setError("Elige un PDF primero.");
      return;
    }

    setError("");
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const response = await fetch("/api/documents", {
        method: "POST",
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

  async function generateStudyMaterial() {
    setError("");
    setIsGenerating(true);
    setResult(null);

    try {
      const response = await fetch("/api/study", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          mode,
          question,
          documentId: selectedDocument || undefined
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "No se pudo generar la respuesta.");
      }

      setResult(data as StudyResult);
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
    <main className="min-h-screen bg-paper">
      <section className="border-b border-ink/10 bg-[linear-gradient(120deg,#fbfaf7_0%,#f2f5ef_54%,#f8efe8_100%)]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-10">
          <div className="flex flex-col justify-center">
            <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-3 py-1 text-sm font-semibold text-lagoon">
              <BookOpen className="h-4 w-4" />
              AI Study Assistant
            </div>
            <h1 className="max-w-2xl text-4xl font-black leading-tight text-ink md:text-6xl">
              Estudia tus PDFs con IA sin gastar embeddings
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-ink/70 md:text-lg">
              Sube apuntes, lecturas o guias y convierte el contenido en
              resumenes, quizzes, mapas mentales, explicaciones simples y
              flashcards.
            </p>
          </div>

          <div className="grid gap-4 rounded-md border border-ink/10 bg-white p-4 shadow-soft">
            <label className="grid cursor-pointer place-items-center rounded-md border border-dashed border-lagoon/40 bg-lagoon/5 px-5 py-8 text-center transition hover:bg-lagoon/10">
              <Upload className="mb-3 h-9 w-9 text-lagoon" />
              <span className="text-lg font-bold text-ink">
                {selectedFile ? selectedFile.name : "Subir PDF"}
              </span>
              <span className="mt-1 text-sm text-ink/60">
                El texto se divide en chunks y se guarda localmente.
              </span>
              <input
                className="sr-only"
                type="file"
                accept="application/pdf"
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] ?? null)
                }
              />
            </label>

            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-coral px-4 font-bold text-white transition hover:bg-coral/90 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isUploading || !selectedFile}
              onClick={uploadPdf}
              type="button"
            >
              {isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
              Procesar PDF
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-5 py-6 lg:grid-cols-[320px_1fr] lg:px-8">
        <aside className="space-y-5">
          <div className="rounded-md border border-ink/10 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-ink/60">
              Documento
            </h2>
            <select
              className="mt-3 min-h-11 w-full rounded-md border border-ink/15 bg-white px-3 text-sm font-semibold text-ink"
              value={selectedDocument}
              onChange={(event) => setSelectedDocument(event.target.value)}
            >
              <option value="">Todos los PDFs</option>
              {documents.map((document) => (
                <option key={document.id} value={document.id}>
                  {document.name}
                </option>
              ))}
            </select>
            {selectedDocumentRecord ? (
              <div className="mt-3 rounded-md bg-moss/10 p-3 text-sm text-ink/70">
                <p className="font-bold text-ink">{selectedDocumentRecord.name}</p>
                <p>{selectedDocumentRecord.chunkCount} chunks indexados</p>
                <p>{selectedDocumentRecord.characterCount.toLocaleString()} caracteres</p>
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-ink/60">
                Aun no hay PDFs indexados. Sube uno para activar el asistente.
              </p>
            )}
          </div>

          <div className="rounded-md border border-ink/10 bg-white p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-ink/60">
              Modo
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {modes.map((item) => {
                const Icon = item.icon;
                const isActive = mode === item.id;
                return (
                  <button
                    className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border px-2 text-sm font-bold transition ${
                      isActive
                        ? "border-lagoon bg-lagoon text-white"
                        : "border-ink/10 bg-white text-ink hover:bg-ink/5"
                    }`}
                    key={item.id}
                    onClick={() => setMode(item.id)}
                    type="button"
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="rounded-md border border-ink/10 bg-white p-4 lg:p-5">
          <div className="grid gap-3">
            <label className="text-sm font-black uppercase tracking-wide text-ink/60">
              Tema o pregunta
            </label>
            <textarea
              className="min-h-32 resize-y rounded-md border border-ink/15 bg-paper p-4 leading-7 text-ink outline-none transition focus:border-lagoon focus:ring-4 focus:ring-lagoon/10"
              placeholder="Ejemplo: explicame la fotosintesis, haz un quiz del capitulo 2, crea flashcards sobre conceptos clave..."
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
            />
            <button
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-ink px-5 font-bold text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-60 md:w-fit"
              disabled={isGenerating}
              onClick={generateStudyMaterial}
              type="button"
            >
              {isGenerating ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Sparkles className="h-5 w-5" />
              )}
              Generar material
            </button>
          </div>

          {error ? (
            <div className="mt-5 rounded-md border border-coral/30 bg-coral/10 p-4 font-semibold text-coral">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="mt-6 border-t border-ink/10 pt-5">
              <h2 className="text-2xl font-black text-ink">{result.title}</h2>
              {result.mindMap ? <MindMapImage map={result.mindMap} /> : null}
              <article className="study-markdown mt-3 rounded-md bg-paper p-4 leading-7 text-ink/80">
                <ReactMarkdown>{result.answer}</ReactMarkdown>
              </article>

              <div className="mt-5">
                <h3 className="text-sm font-black uppercase tracking-wide text-ink/60">
                  Fragmentos usados
                </h3>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {result.sources.map((source) => (
                    <div
                      className="rounded-md border border-ink/10 bg-white p-3 text-sm text-ink/70"
                      key={`${source.documentName}-${source.chunkIndex}`}
                    >
                      <p className="font-bold text-ink">
                        {source.documentName} - chunk {source.chunkIndex}
                      </p>
                      <p className="mt-1 leading-6">{source.preview}...</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid min-h-64 place-items-center rounded-md border border-dashed border-ink/15 bg-paper p-6 text-center">
              <div>
                <Sparkles className="mx-auto mb-3 h-9 w-9 text-gold" />
                <p className="text-lg font-black text-ink">
                  Tu material de estudio aparecera aqui
                </p>
                <p className="mt-1 max-w-md text-sm leading-6 text-ink/60">
                  El asistente busca fragmentos relevantes del PDF y genera
                  respuestas con Gemini.
                </p>
              </div>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
