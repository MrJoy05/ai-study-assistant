import { NextResponse } from "next/server";
import { completeStudyPrompt } from "@/lib/gemini";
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
import { searchChunks } from "@/lib/vector-store";
import type { MindMapData, StudyMode, StudyResult } from "@/types/study";

export const runtime = "nodejs";

const validModes: StudyMode[] = [
  "summary",
  "quiz",
  "mindmap",
  "explain",
  "simple",
  "flashcards"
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
    const chunks = await searchChunks(
      searchText,
      body.documentId,
      modeConfigs[body.mode].chunkLimit
    );

    if (!chunks.length) {
      return NextResponse.json(
        { error: "Primero sube un PDF para construir el contexto de estudio." },
        { status: 400 }
      );
    }

    const trimmedChunks = trimChunksForMode(body.mode, chunks);
    const prompt = buildStudyPrompt({
      mode: body.mode,
      question: body.question ?? "",
      chunks: trimmedChunks
    });
    const rawAnswer = await completeStudyPrompt({
      prompt,
      maxOutputTokens: modeConfigs[body.mode].maxOutputTokens,
      responseMimeType: body.mode === "mindmap" ? "application/json" : undefined
    });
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

    return NextResponse.json(result);
  } catch (error) {
    console.error("Study generation failed", error);
    const message =
      error instanceof Error ? error.message : "No se pudo generar la respuesta.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
