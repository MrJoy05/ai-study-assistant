import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { dataFilePath } from "@/lib/data-dir";
import type { DocumentRecord, StudyChunk } from "@/types/study";

type StoreFile = {
  documents: DocumentRecord[];
  chunks: StudyChunk[];
};

const storePath = dataFilePath("vector-store.json");

async function ensureStore() {
  await mkdir(path.dirname(storePath), { recursive: true });

  try {
    await readFile(storePath, "utf-8");
  } catch {
    await writeFile(
      storePath,
      JSON.stringify({ documents: [], chunks: [] }, null, 2),
      "utf-8"
    );
  }
}

export async function readStore(): Promise<StoreFile> {
  await ensureStore();
  const raw = await readFile(storePath, "utf-8");
  return JSON.parse(raw) as StoreFile;
}

export async function writeStore(store: StoreFile) {
  await ensureStore();
  await writeFile(storePath, JSON.stringify(store, null, 2), "utf-8");
}

export async function addDocument(
  document: DocumentRecord,
  chunks: StudyChunk[]
) {
  const store = await readStore();
  const withoutDocument = store.documents.filter((item) => item.id !== document.id);
  const withoutChunks = store.chunks.filter(
    (item) => item.documentId !== document.id
  );

  await writeStore({
    documents: [document, ...withoutDocument],
    chunks: [...withoutChunks, ...chunks]
  });
}

export async function findDocumentByFingerprint({
  name,
  characterCount
}: {
  name: string;
  characterCount: number;
}) {
  const store = await readStore();
  return (
    store.documents.find(
      (document) =>
        document.name === name && document.characterCount === characterCount
    ) ?? null
  );
}

export async function listDocuments() {
  const store = await readStore();
  return store.documents;
}

function tokenize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/i)
    .filter((token) => token.length > 2);
}

function scoreChunk(chunk: StudyChunk, queryTokens: string[]) {
  const chunkText = chunk.text.toLowerCase();
  const chunkTokenSet = new Set(tokenize(chunk.text));
  let score = 0;

  for (const token of queryTokens) {
    if (chunkTokenSet.has(token)) {
      score += 4;
    }

    if (chunkText.includes(token)) {
      score += 1;
    }
  }

  return score;
}

export async function searchChunks(query: string, documentId?: string, limit = 7) {
  const store = await readStore();
  return searchProvidedChunks(store.chunks, query, documentId, limit);
}

export function searchProvidedChunks(
  sourceChunks: StudyChunk[],
  query: string,
  documentId?: string,
  limit = 7
) {
  const queryTokens = tokenize(
    query || "ideas principales conceptos importantes definiciones ejemplos examen"
  );
  const chunks = sourceChunks.filter(
    (chunk) => !documentId || chunk.documentId === documentId
  );

  const ranked = chunks
    .map((chunk) => ({
      ...chunk,
      score: scoreChunk(chunk, queryTokens)
    }))
    .sort((a, b) => b.score - a.score);

  const hasKeywordMatches = ranked.some((chunk) => chunk.score > 0);
  return (
    hasKeywordMatches ? ranked : chunks.map((chunk) => ({ ...chunk, score: 0 }))
  ).slice(0, limit);
}
