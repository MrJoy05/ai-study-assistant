import type { SavedMaterial, StudyResult } from "@/types/study";

export const savedMaterialsKey = "ai-study-assistant:saved-materials";
export const materialsUpdatedEvent = "study-materials-updated";

function createMaterialId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}

function folderForMode(mode: StudyResult["mode"]) {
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

export function readSavedMaterials() {
  if (typeof window === "undefined") {
    return [] as SavedMaterial[];
  }

  try {
    const raw = window.localStorage.getItem(savedMaterialsKey);
    const parsed = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is SavedMaterial =>
      Boolean(item?.id && item?.title && item?.answer && item?.createdAt)
    );
  } catch (error) {
    console.error("Saved materials could not be read", error);
    window.localStorage.removeItem(savedMaterialsKey);
    return [];
  }
}

export function saveGeneratedMaterial({
  result,
  question,
  documentId
}: {
  result: StudyResult;
  question: string;
  documentId?: string;
}) {
  if (typeof window === "undefined") {
    throw new Error("Local storage is only available in the browser.");
  }

  const material: SavedMaterial = {
    ...result,
    id: createMaterialId(),
    question,
    documentId,
    createdAt: new Date().toISOString(),
    folder: folderForMode(result.mode)
  };
  const nextMaterials = [material, ...readSavedMaterials()].slice(0, 80);

  window.localStorage.setItem(savedMaterialsKey, JSON.stringify(nextMaterials));
  window.dispatchEvent(new CustomEvent(materialsUpdatedEvent));

  return material;
}
