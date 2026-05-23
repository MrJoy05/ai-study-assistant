import { NextResponse } from "next/server";
import { chunkText } from "@/lib/chunk-text";
import {
  accessTokenFromRequest,
  isNhostAuthExpiredError,
  isNhostSchemaError,
  isServerNhostConfigured,
  listNhostDocuments,
  saveNhostDocument
} from "@/lib/nhost-db";
import { extractPdfText } from "@/lib/pdf";
import {
  addDocument,
  findDocumentByFingerprint,
  listDocuments
} from "@/lib/vector-store";
import type { DocumentRecord, StudyChunk } from "@/types/study";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const accessToken = accessTokenFromRequest(request);

  if (accessToken && isServerNhostConfigured()) {
    try {
      const documents = await listNhostDocuments(accessToken);
      return NextResponse.json({ documents });
    } catch (error) {
      if (isNhostSchemaError(error)) {
        console.warn("Nhost schema is not ready; using local document store.");
      } else if (isNhostAuthExpiredError(error)) {
        console.warn("Nhost session expired; using local document store.");
      } else {
        console.error("Nhost document list failed, falling back to local store", error);
      }
    }
  }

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

    let existingDocument: DocumentRecord | null = null;

    try {
      existingDocument = await findDocumentByFingerprint({
        name: file.name,
        characterCount: text.length
      });
    } catch (error) {
      console.error("Local document duplicate check failed", error);
    }

    if (existingDocument) {
      return NextResponse.json({
        document: existingDocument,
        reused: true
      });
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

    const accessToken = accessTokenFromRequest(request);

    if (accessToken && isServerNhostConfigured()) {
      try {
        await saveNhostDocument({
          accessToken,
          document,
          chunks: documentChunks
        });
      } catch (error) {
        if (isNhostSchemaError(error)) {
          console.warn("Nhost schema is not ready; document kept locally.");
        } else if (isNhostAuthExpiredError(error)) {
          console.warn("Nhost session expired; document kept locally.");
        } else {
          console.error("Nhost document save failed, local copy preserved", error);
        }
      }
    }

    try {
      await addDocument(document, documentChunks);
    } catch (error) {
      console.error("Local document fallback save failed", error);
    }

    return NextResponse.json({ document });
  } catch (error) {
    console.error("PDF ingestion failed", error);
    const message =
      error instanceof Error ? error.message : "Error al procesar el PDF.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
