import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { dataFilePath } from "@/lib/data-dir";
import type { SavedMaterial, StudyMode, StudyResult } from "@/types/study";

type MaterialFile = {
  materials: SavedMaterial[];
};

const materialPath = dataFilePath("study-materials.json");
const maxMaterials = 200;

function folderForMode(mode: StudyMode) {
  if (mode === "mindmap") {
    return "Mapas mentales";
  }

  if (mode === "flashcards") {
    return "Flashcards";
  }

  if (mode === "math") {
    return "Matematicas";
  }

  return "Material generado";
}

async function ensureMaterialStore() {
  await mkdir(path.dirname(materialPath), { recursive: true });

  try {
    await readFile(materialPath, "utf-8");
  } catch {
    await writeFile(
      materialPath,
      JSON.stringify({ materials: [] }, null, 2),
      "utf-8"
    );
  }
}

export async function listLocalMaterials() {
  await ensureMaterialStore();

  try {
    const raw = await readFile(materialPath, "utf-8");
    const parsed = JSON.parse(raw) as MaterialFile;
    return Array.isArray(parsed.materials) ? parsed.materials : [];
  } catch {
    return [];
  }
}

async function writeLocalMaterials(materials: SavedMaterial[]) {
  await ensureMaterialStore();
  await writeFile(
    materialPath,
    JSON.stringify({ materials: materials.slice(0, maxMaterials) }, null, 2),
    "utf-8"
  );
}

export async function saveLocalMaterial({
  result,
  question,
  documentId
}: {
  result: StudyResult;
  question: string;
  documentId?: string;
}) {
  const material: SavedMaterial = {
    ...result,
    id: crypto.randomUUID(),
    question,
    documentId,
    createdAt: new Date().toISOString(),
    folder: folderForMode(result.mode)
  };
  const current = await listLocalMaterials();
  const next = [
    material,
    ...current.filter(
      (item) =>
        !(
          item.documentId === documentId &&
          item.mode === result.mode &&
          item.question.trim() === question.trim() &&
          item.answer === result.answer
        )
    )
  ];

  await writeLocalMaterials(next);

  return material;
}
