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
    chunkLimit: 6,
    chunkChars: 1100,
    maxOutputTokens: 1300
  },
  quiz: {
    title: "Quiz de repaso",
    fallbackQuery: "conceptos importantes definiciones ejemplos preguntas examen",
    chunkLimit: 6,
    chunkChars: 1050,
    maxOutputTokens: 1400
  },
  mindmap: {
    title: "Mapa mental visual",
    fallbackQuery: "tema central conceptos categorias relaciones ejemplos",
    chunkLimit: 5,
    chunkChars: 650,
    maxOutputTokens: 900
  },
  explain: {
    title: "Explicacion guiada",
    fallbackQuery: "tema definicion funcionamiento ejemplo importancia",
    chunkLimit: 6,
    chunkChars: 1200,
    maxOutputTokens: 1500
  },
  simple: {
    title: "Explicame simple",
    fallbackQuery: "concepto principal definicion ejemplo simple",
    chunkLimit: 5,
    chunkChars: 900,
    maxOutputTokens: 1050
  },
  flashcards: {
    title: "Flashcards IA",
    fallbackQuery: "conceptos clave definiciones datos importantes",
    chunkLimit: 6,
    chunkChars: 1000,
    maxOutputTokens: 1400
  },
  math: {
    title: "Modo matematicas",
    fallbackQuery: "formulas ejercicios procedimiento pasos resultado",
    chunkLimit: 6,
    chunkChars: 1050,
    maxOutputTokens: 1400
  }
};

const taskInstructions: Record<StudyMode, string> = {
  summary:
    "Devuelve Markdown completo pero compacto con: 1) Idea central, 2) Resumen en 2-3 parrafos, 3) 7-10 puntos clave, 4) Datos o detalles que no debo olvidar, 5) Mini plan de repaso. Si el documento es una cotizacion, contrato o guia no academica, resume objetivo, alcance, costos/responsabilidades y puntos criticos.",
  quiz:
    "Devuelve 10 preguntas en Markdown: 6 de opcion multiple, 2 verdadero/falso y 2 de respuesta corta. En cada una incluye respuesta correcta y una explicacion de 1-2 lineas basada en el contexto.",
  mindmap:
    'Devuelve SOLO JSON valido. Forma exacta: {"central":"tema","branches":[{"title":"rama","children":["subtema","subtema"]}]}. Usa 4 a 6 ramas cuando haya informacion suficiente, 3 a 4 hijos por rama, textos de 2 a 6 palabras.',
  explain:
    "Explica como tutor en Markdown. Incluye: 1) Que es o de que trata, 2) Como funciona o como se organiza, 3) Desglose de partes importantes, 4) Ejemplo aplicado al documento, 5) Riesgos, dudas o puntos a revisar, 6) Resumen final en bullets. No dejes frases incompletas.",
  simple:
    "Explica como si fuera mi primera vez, con lenguaje sencillo. Incluye una analogia cotidiana, explicacion paso a paso, ejemplo concreto y 5 bullets de repaso. Mantente claro, no infantil.",
  flashcards:
    "Devuelve 12 flashcards en Markdown. Formato por tarjeta: **Frente:** pregunta clara / **Reverso:** respuesta util de 1-3 lineas. Cubre definiciones, datos, relaciones, advertencias y detalles importantes.",
  math:
    "Resuelve o explica en modo matematicas. Usa pasos numerados, formulas en texto claro, sustitucion de datos si existen, verificacion de unidades, interpretacion del resultado y una respuesta final. Si no hay ejercicio numerico, extrae cantidades, costos, porcentajes o relaciones del documento y explicalas."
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
Reglas: responde en Markdown salvo cuando se pida JSON. Usa solo el contexto. Si falta informacion, dilo claramente. Desarrolla lo suficiente para que sea util; evita relleno. No cortes frases ni termines con oraciones incompletas.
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
