import { createHash } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { dataFilePath } from "@/lib/data-dir";
import type { StudyChunk, StudyMode, StudyResult } from "@/types/study";

type CacheEntry = {
  key: string;
  createdAt: string;
  result: StudyResult;
};

type CacheFile = {
  entries: CacheEntry[];
};

const cachePath = dataFilePath("study-cache.json");
const maxCacheEntries = 120;

async function ensureCache() {
  await mkdir(path.dirname(cachePath), { recursive: true });

  try {
    await readFile(cachePath, "utf-8");
  } catch {
    await writeFile(cachePath, JSON.stringify({ entries: [] }, null, 2), "utf-8");
  }
}

async function readCache(): Promise<CacheFile> {
  await ensureCache();

  try {
    const raw = await readFile(cachePath, "utf-8");
    const parsed = JSON.parse(raw) as CacheFile;

    return Array.isArray(parsed.entries) ? parsed : { entries: [] };
  } catch {
    return { entries: [] };
  }
}

async function writeCache(cache: CacheFile) {
  await ensureCache();
  await writeFile(cachePath, JSON.stringify(cache, null, 2), "utf-8");
}

export function buildStudyCacheKey({
  mode,
  question,
  documentId,
  chunks
}: {
  mode: StudyMode;
  question: string;
  documentId?: string;
  chunks: Array<StudyChunk & { score: number }>;
}) {
  const sourceSignature = chunks
    .map((chunk) => `${chunk.id}:${chunk.chunkIndex}:${chunk.text.length}`)
    .join("|");

  return createHash("sha256")
    .update(
      JSON.stringify({
        mode,
        question: question.trim().toLowerCase(),
        documentId: documentId || "all",
        sourceSignature
      })
    )
    .digest("hex");
}

export async function getCachedStudyResult(key: string) {
  const cache = await readCache();
  return cache.entries.find((entry) => entry.key === key)?.result ?? null;
}

export async function setCachedStudyResult(key: string, result: StudyResult) {
  const cache = await readCache();
  const nextEntries = [
    {
      key,
      createdAt: new Date().toISOString(),
      result
    },
    ...cache.entries.filter((entry) => entry.key !== key)
  ].slice(0, maxCacheEntries);

  await writeCache({ entries: nextEntries });
}
