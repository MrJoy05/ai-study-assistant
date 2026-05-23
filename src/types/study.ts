export type StudyMode =
  | "summary"
  | "quiz"
  | "mindmap"
  | "explain"
  | "simple"
  | "flashcards"
  | "math";

export type DocumentRecord = {
  id: string;
  name: string;
  createdAt: string;
  chunkCount: number;
  characterCount: number;
};

export type StudyChunk = {
  id: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  text: string;
};

export type MindMapData = {
  central: string;
  branches: Array<{
    title: string;
    children: string[];
  }>;
};

export type StudyResult = {
  mode: StudyMode;
  title: string;
  answer: string;
  mindMap?: MindMapData;
  sources: Array<{
    documentName: string;
    chunkIndex: number;
    preview: string;
  }>;
};

export type SavedMaterial = StudyResult & {
  id: string;
  question: string;
  documentId?: string;
  createdAt: string;
  folder: string;
};
