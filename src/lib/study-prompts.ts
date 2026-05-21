import type { MindMapData, StudyChunk, StudyMode } from "@/types/study";

type ModeConfig = {
  title: string;
  fallbackQuery: string;
  chunkLimit: number;
  chunkChars: number;
  maxOutputTokens: number;
};

export const modeConfigs: Record<StudyMode, ModeConfig> = {
  summary: {
    title: "Resumen inteligente",
    fallbackQuery: "ideas principales definiciones conceptos conclusiones",
    chunkLimit: 5,
    chunkChars: 850,
    maxOutputTokens: 800
  },
  quiz: {
    title: "Quiz de repaso",
    fallbackQuery: "conceptos importantes definiciones ejemplos preguntas examen",
    chunkLimit: 5,
    chunkChars: 800,
    maxOutputTokens: 950
  },
  mindmap: {
    title: "Mapa mental visual",
    fallbackQuery: "tema central conceptos categorias relaciones ejemplos",
    chunkLimit: 4,
    chunkChars: 450,
    maxOutputTokens: 700
  },
  explain: {
    title: "Explicacion guiada",
    fallbackQuery: "tema definicion funcionamiento ejemplo importancia",
    chunkLimit: 4,
    chunkChars: 850,
    maxOutputTokens: 850
  },
  simple: {
    title: "Explicame simple",
    fallbackQuery: "concepto principal definicion ejemplo simple",
    chunkLimit: 3,
    chunkChars: 650,
    maxOutputTokens: 550
  },
  flashcards: {
    title: "Flashcards IA",
    fallbackQuery: "conceptos clave definiciones datos importantes",
    chunkLimit: 5,
    chunkChars: 750,
    maxOutputTokens: 900
  }
};

const taskInstructions: Record<StudyMode, string> = {
  summary:
    "Devuelve Markdown con: Idea central, 5 puntos clave, detalles que no debo olvidar y mini plan de repaso.",
  quiz:
    "Devuelve 6 preguntas: 4 opcion multiple y 2 respuesta corta. Incluye respuesta y explicacion breve.",
  mindmap:
    'Devuelve SOLO JSON valido. Forma exacta: {"central":"tema","branches":[{"title":"rama","children":["subtema","subtema"]}]}. Maximo 4 ramas, 3 hijos por rama, textos de 2 a 5 palabras.',
  explain:
    "Explica como tutor: definicion, como funciona, ejemplo y errores comunes. Se breve.",
  simple:
    "Explica como si fuera mi primera vez. Usa una analogia cotidiana y 3 bullets de repaso.",
  flashcards:
    "Devuelve 10 flashcards en Markdown. Formato: **Frente:** pregunta / **Reverso:** respuesta corta."
};

export function getSearchText(mode: StudyMode, question: string) {
  return question.trim() || modeConfigs[mode].fallbackQuery;
}

export function trimChunksForMode(
  mode: StudyMode,
  chunks: Array<StudyChunk & { score: number }>
) {
  const config = modeConfigs[mode];
  return chunks.slice(0, config.chunkLimit).map((chunk) => ({
    ...chunk,
    text:
      chunk.text.length > config.chunkChars
        ? `${chunk.text.slice(0, config.chunkChars)}...`
        : chunk.text
  }));
}

export function buildStudyPrompt({
  mode,
  question,
  chunks
}: {
  mode: StudyMode;
  question: string;
  chunks: Array<StudyChunk & { score: number }>;
}) {
  const context = chunks
    .map(
      (chunk, index) =>
        `F${index + 1} ${chunk.documentName} chunk ${chunk.chunkIndex}:\n${chunk.text}`
    )
    .join("\n---\n");

  return `
Tarea: ${taskInstructions[mode]}
Tema del estudiante: ${question || "contenido principal del PDF"}
Contexto:
${context}
Reglas: no inventes, no repitas contexto, se conciso y util para estudiar.
`.trim();
}

export function titleForMode(mode: StudyMode) {
  return modeConfigs[mode].title;
}

export function markdownFromMindMap(map: MindMapData) {
  const branches = map.branches
    .map(
      (branch) =>
        `- **${branch.title}**\n${branch.children
          .map((child) => `  - ${child}`)
          .join("\n")}`
    )
    .join("\n");

  return `## ${map.central}\n\n${branches}`;
}

export function parseMindMap(raw: string): MindMapData {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(jsonMatch?.[0] ?? raw) as MindMapData;
  const branches = (parsed.branches || [])
    .slice(0, 4)
    .map((branch) => ({
      title: String(branch.title || "Rama").slice(0, 50),
      children: (branch.children || [])
        .slice(0, 3)
        .map((child) => String(child).slice(0, 55))
        .filter(Boolean)
    }))
    .filter((branch) => branch.title && branch.children.length);

  if (!parsed.central || !branches.length) {
    throw new Error("Mind map JSON is incomplete.");
  }

  return {
    central: String(parsed.central || "Tema central").slice(0, 80),
    branches
  };
}

const stopWords = new Set([
  "para",
  "como",
  "con",
  "del",
  "las",
  "los",
  "una",
  "uno",
  "por",
  "que",
  "son",
  "este",
  "esta",
  "entre",
  "sobre",
  "tambien",
  "puede",
  "pueden",
  "cada",
  "donde",
  "cuando",
  "desde",
  "hasta",
  "redes",
  "neuronales"
]);

function keywordsFrom(text: string, limit = 10) {
  const counts = new Map<string, number>();
  const tokens = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/i)
    .filter((token) => token.length > 3 && !stopWords.has(token));

  for (const token of tokens) {
    counts.set(token, (counts.get(token) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([token]) => token)
    .slice(0, limit);
}

function titleCase(value: string) {
  return value
    .split(" ")
    .map((word) => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`)
    .join(" ");
}

export function buildFallbackMindMap({
  question,
  chunks
}: {
  question: string;
  chunks: Array<StudyChunk & { score: number }>;
}): MindMapData {
  const allText = chunks.map((chunk) => chunk.text).join(" ");
  const central =
    question.trim().slice(0, 60) ||
    titleCase(keywordsFrom(allText, 3).join(" ")) ||
    "Tema central";
  const globalKeywords = keywordsFrom(allText, 24);
  const branches = chunks.slice(0, 4).map((chunk, index) => {
    const chunkKeywords = keywordsFrom(chunk.text, 6);
    const title = titleCase(
      chunkKeywords[0] || globalKeywords[index] || `Rama ${index + 1}`
    );
    const children = [...chunkKeywords.slice(1), ...globalKeywords]
      .filter((keyword) => keyword !== chunkKeywords[0])
      .slice(0, 3)
      .map(titleCase);

    return {
      title,
      children: children.length ? children : ["Concepto clave", "Ejemplo", "Repaso"]
    };
  });

  return {
    central,
    branches
  };
}
