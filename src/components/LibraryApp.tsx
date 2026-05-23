"use client";

import { Folder, ImageDown, Layers3, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { MindMapImage } from "@/components/MindMapImage";
import {
  materialsUpdatedEvent,
  readSavedMaterials
} from "@/lib/material-storage";
import { isNhostConfigured, nhost } from "@/lib/nhost";
import type { NhostSession } from "@/types/nhost";
import type { SavedMaterial } from "@/types/study";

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

export function LibraryApp() {
  const [materials, setMaterials] = useState<SavedMaterial[]>([]);
  const [selectedFolder, setSelectedFolder] = useState("Todos");
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState("");

  const loadMaterials = useCallback(async () => {
    const localMaterials = readSavedMaterials();
    setMaterials(localMaterials);
    setRemoteError("");

    let currentSession: NhostSession | null = null;

    if (isNhostConfigured) {
      try {
        currentSession = (await nhost.refreshSession(60)) as NhostSession | null;
      } catch (error) {
        console.warn("Nhost session refresh failed", error);
        nhost.clearSession();
      }
    }

    const accessToken = currentSession?.accessToken;
    setIsLoadingRemote(true);

    try {
      const response = await fetch("/api/materials", {
        headers:
          isSessionFresh(currentSession) && accessToken
            ? {
                Authorization: `Bearer ${accessToken}`
              }
            : undefined
      });
      const data = (await response.json()) as {
        materials?: SavedMaterial[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "No se pudo cargar Nhost.");
      }

      const remoteMaterials = data.materials ?? [];
      const seen = new Set<string>();
      const merged = [...localMaterials, ...remoteMaterials].filter((item) => {
        const key = item.id || `${item.title}-${item.createdAt}`;

        if (seen.has(key)) {
          return false;
        }

        seen.add(key);
        return true;
      });

      setMaterials(merged);
    } catch (error) {
      console.error("Remote materials could not be loaded", error);
      setRemoteError(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar materiales remotos."
      );
    } finally {
      setIsLoadingRemote(false);
    }
  }, []);

  useEffect(() => {
    void loadMaterials();

    window.addEventListener(materialsUpdatedEvent, loadMaterials);
    window.addEventListener("storage", loadMaterials);

    return () => {
      window.removeEventListener(materialsUpdatedEvent, loadMaterials);
      window.removeEventListener("storage", loadMaterials);
    };
  }, [loadMaterials]);

  const folders = useMemo(
    () => ["Todos", ...Array.from(new Set(materials.map((item) => item.folder)))],
    [materials]
  );
  const visibleMaterials =
    selectedFolder === "Todos"
      ? materials
      : materials.filter((item) => item.folder === selectedFolder);

  return (
    <main className="min-h-screen bg-cyber-bg px-4 py-6 text-cyber-text">
      <section className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.25em] text-cyber-cyan">
              Biblioteca
            </p>
            <h1 className="text-3xl font-black">Material generado</h1>
          </div>
          <Link
            className="rounded-md border border-white/10 px-4 py-2 text-sm font-bold text-cyber-muted transition hover:border-cyber-cyan/60 hover:text-cyber-cyan"
            href="/"
          >
            Volver
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-cyber-muted">
          <span>
            {materials.length} material{materials.length === 1 ? "" : "es"} guardado
            {materials.length === 1 ? "" : "s"}
          </span>
          <button
            className="inline-flex min-h-9 items-center gap-2 rounded-md border border-white/10 px-3 text-xs font-bold transition hover:border-cyber-cyan/60 hover:text-cyber-cyan"
            disabled={isLoadingRemote}
            onClick={() => void loadMaterials()}
            type="button"
          >
            <RefreshCw className={`h-4 w-4 ${isLoadingRemote ? "animate-spin" : ""}`} />
            Actualizar
          </button>
        </div>

        {remoteError ? (
          <div className="mt-4 rounded-md border border-cyber-pink/30 bg-cyber-pink/10 p-3 text-sm font-bold text-cyber-pink">
            {remoteError}
          </div>
        ) : null}

        <div className="mt-6 grid gap-5 lg:grid-cols-[240px_1fr]">
          <aside className="minimal-card h-fit p-4 lg:sticky lg:top-6">
            <p className="text-xs font-black uppercase tracking-wide text-cyber-muted">
              Carpetas
            </p>
            <div className="mt-3 grid gap-2">
              {folders.map((folder) => (
                <button
                  className={`flex min-h-10 items-center gap-2 rounded-md px-3 text-left text-sm font-bold transition ${
                    selectedFolder === folder
                      ? "bg-cyber-cyan text-[#061015]"
                      : "text-cyber-muted hover:bg-white/[0.05] hover:text-cyber-text"
                  }`}
                  key={folder}
                  onClick={() => setSelectedFolder(folder)}
                  type="button"
                >
                  <Folder className="h-4 w-4" />
                  {folder}
                </button>
              ))}
            </div>
          </aside>

          <section className="grid gap-4">
            {!visibleMaterials.length ? (
              <div className="minimal-card grid min-h-64 place-items-center p-6 text-center text-cyber-muted">
                <div>
                  <Layers3 className="mx-auto mb-3 h-10 w-10 text-cyber-cyan" />
                  <p className="font-bold text-cyber-text">Sin materiales aun</p>
                  <p className="mt-1 text-sm">
                    Genera resumenes, mapas o flashcards para verlos aqui.
                  </p>
                </div>
              </div>
            ) : null}

            {visibleMaterials.map((material) => (
              <article className="minimal-card overflow-hidden p-4" key={material.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-cyber-muted">
                      {material.folder}
                    </p>
                    <h2 className="mt-1 text-xl font-black">{material.title}</h2>
                    <p className="mt-1 text-xs text-cyber-muted">
                      {new Date(material.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {material.mindMap ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-cyber-mint/25 px-3 py-1 text-xs font-bold text-cyber-mint">
                      <ImageDown className="h-4 w-4" />
                      Imagen
                    </span>
                  ) : null}
                </div>
                {material.question ? (
                  <p className="mt-3 rounded-md bg-cyber-cyan px-3 py-2 text-sm font-bold text-[#061015]">
                    {material.question}
                  </p>
                ) : null}
                {material.mindMap ? (
                  <div className="mx-auto max-w-4xl">
                    <MindMapImage compact map={material.mindMap} />
                  </div>
                ) : null}
                <div className="study-markdown mt-3 text-sm leading-7 text-cyber-muted">
                  <ReactMarkdown>{material.answer}</ReactMarkdown>
                </div>
              </article>
            ))}
          </section>
        </div>
      </section>
      <p className="fixed bottom-3 left-4 z-20 rounded-full border border-white/10 bg-[#080d18]/80 px-3 py-1 text-xs font-bold text-cyber-muted backdrop-blur">
        © 2026 Alexander Alegria
      </p>
    </main>
  );
}
