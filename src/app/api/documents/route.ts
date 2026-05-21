import { NextResponse } from "next/server";
import { chunkText } from "@/lib/chunk-text";
import { extractPdfText } from "@/lib/pdf";
import { addDocument, listDocuments } from "@/lib/vector-store";
import type { DocumentRecord, StudyChunk } from "@/types/study";

export const runtime = "nodejs";

export async function GET() {
  const documents = await listDocuments();
  return NextResponse.json({ documents });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Sube un archivo PDF valido." },
        { status: 400 }
      );
    }

    if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
      return NextResponse.json(
        { error: "El archivo debe ser PDF." },
        { status: 400 }
      );
    }

    const { text } = await extractPdfText(file);
    const chunks = chunkText(text);

    if (!chunks.length) {
      return NextResponse.json(
        { error: "No se pudo extraer texto suficiente del PDF." },
        { status: 422 }
      );
    }

    const documentId = crypto.randomUUID();
    const document: DocumentRecord = {
      id: documentId,
      name: file.name,
      createdAt: new Date().toISOString(),
      chunkCount: chunks.length,
      characterCount: text.length
    };

    const documentChunks: StudyChunk[] = chunks.map((chunk, index) => ({
      id: crypto.randomUUID(),
      documentId,
      documentName: file.name,
      chunkIndex: index + 1,
      text: chunk
    }));

    await addDocument(document, documentChunks);

    return NextResponse.json({ document });
  } catch (error) {
    console.error("PDF ingestion failed", error);
    const message =
      error instanceof Error ? error.message : "Error al procesar el PDF.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
