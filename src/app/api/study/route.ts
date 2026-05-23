import { NextResponse } from "next/server";
import { completeStudyPrompt } from "@/lib/gemini";
import { saveLocalMaterial } from "@/lib/material-store";
import {
  accessTokenFromRequest,
  isNhostAuthExpiredError,
  isNhostSchemaError,
  isServerNhostConfigured,
  loadNhostChunks,
  saveNhostStudyMaterial
} from "@/lib/nhost-db";
import {
  buildStudyPrompt,
  buildFallbackMindMap,
  getSearchText,
  markdownFromMindMap,
  modeConfigs,
  parseMindMap,
  titleForMode,
  trimChunksForMode
} from "@/lib/study-prompts";
import {
  buildStudyCacheKey,
  getCachedStudyResult,
  setCachedStudyResult
} from "@/lib/study-cache";
import { searchChunks } from "@/lib/vector-store";
import { searchProvidedChunks } from "@/lib/vector-store";
import type { MindMapData, StudyChunk, StudyMode, StudyResult } from "@/types/study";

export const runtime = "nodejs";

const validModes: StudyMode[] = [
  "summary",
  "quiz",
  "mindmap",
  "explain",
  "simple",
  "flashcards",
  "math"
];

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      mode?: StudyMode;
      question?: string;
      documentId?: string;
    };

    if (!body.mode || !validModes.includes(body.mode)) {
      return NextResponse.json({ error: "Selecciona un modo valido." }, { status: 400 });
    }

    const searchText = getSearchText(body.mode, body.question ?? "");
    const accessToken = accessTokenFromRequest(request);
    let chunks: Array<StudyChunk & { score: number }> = [];

    if (accessToken && isServerNhostConfigured()) {
      try {
        const nhostChunks = await loadNhostChunks({
          accessToken,
          documentId: body.documentId
        });
        chunks = searchProvidedChunks(
          nhostChunks,
          searchText,
          body.documentId,
          modeConfigs[body.mode].chunkLimit
        );
      } catch (error) {
        if (isNhostSchemaError(error)) {
          console.warn("Nhost schema is not ready; using local chunks.");
        } else if (isNhostAuthExpiredError(error)) {
          console.warn("Nhost session expired; using local chunks.");
        } else {
          console.error("Nhost chunk load failed, falling back to local store", error);
        }
      }
    }

    if (!chunks.length) {
      chunks = await searchChunks(
        searchText,
        body.documentId,
        modeConfigs[body.mode].chunkLimit
      );
    }

    if (!chunks.length) {
      return NextResponse.json(
        { error: "Primero sube un PDF para construir el contexto de estudio." },
        { status: 400 }
      );
    }

    const trimmedChunks = trimChunksForMode(body.mode, chunks);
    const cacheKey = buildStudyCacheKey({
      mode: body.mode,
      question: body.question ?? "",
      documentId: body.documentId,
      chunks: trimmedChunks
    });
    const cachedResult = await getCachedStudyResult(cacheKey);

    if (cachedResult) {
      return NextResponse.json({
        ...cachedResult,
        cached: true
      });
    }

    const prompt = buildStudyPrompt({
      mode: body.mode,
      question: body.question ?? "",
      chunks: trimmedChunks
    });
    let rawAnswer = await completeStudyPrompt({
      prompt,
      maxOutputTokens: modeConfigs[body.mode].maxOutputTokens,
      responseMimeType: body.mode === "mindmap" ? "application/json" : undefined
    });

    if (body.mode !== "mindmap" && rawAnswer.length < 450) {
      rawAnswer = await completeStudyPrompt({
        prompt: `${prompt}

La respuesta anterior fue demasiado corta o incompleta. Genera una version mas completa, con secciones claras y frases terminadas. Mantente fiel al contexto y evita relleno.`,
        maxOutputTokens: modeConfigs[body.mode].maxOutputTokens,
        responseMimeType: undefined
      });
    }

    let answer = rawAnswer;
    let mindMap: MindMapData | undefined;

    if (body.mode === "mindmap") {
      try {
        mindMap = parseMindMap(rawAnswer);
        answer = markdownFromMindMap(mindMap);
      } catch {
        mindMap = buildFallbackMindMap({
          question: body.question ?? "",
          chunks: trimmedChunks
        });
        answer = markdownFromMindMap(mindMap);
      }
    }

    const result: StudyResult = {
      mode: body.mode,
      title: titleForMode(body.mode),
      answer,
      mindMap,
      sources: trimmedChunks.map((chunk) => ({
        documentName: chunk.documentName,
        chunkIndex: chunk.chunkIndex,
        preview: chunk.text.slice(0, 180)
      }))
    };

    await setCachedStudyResult(cacheKey, result);
    await saveLocalMaterial({
      result,
      question: body.question ?? "",
      documentId: body.documentId
    });

    if (accessToken && isServerNhostConfigured()) {
      try {
        await saveNhostStudyMaterial({
          accessToken,
          documentId: body.documentId,
          mode: body.mode,
          question: body.question ?? "",
          result
        });
      } catch (error) {
        if (isNhostSchemaError(error)) {
          console.warn("Nhost schema is not ready; material kept locally.");
        } else if (isNhostAuthExpiredError(error)) {
          console.warn("Nhost session expired; material kept locally.");
        } else {
          console.error("Nhost study material save failed", error);
        }
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Study generation failed", error);
    const message =
      error instanceof Error ? error.message : "No se pudo generar la respuesta.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
