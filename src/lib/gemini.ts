import { GoogleGenAI } from "@google/genai";

export const chatModel = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "Missing GEMINI_API_KEY. Add it to .env before using AI features."
    );
  }

  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
  });
}

export async function completeStudyPrompt({
  prompt,
  maxOutputTokens = 900,
  responseMimeType
}: {
  prompt: string;
  maxOutputTokens?: number;
  responseMimeType?: "application/json" | "text/plain";
}) {
  const gemini = getGeminiClient();
  const response = await gemini.models.generateContent({
    model: chatModel,
    contents: prompt,
    config: {
      temperature: 0.35,
      maxOutputTokens,
      responseMimeType,
      systemInstruction:
        "Eres un tutor de estudio claro y preciso. Responde en espanol. Usa solo el contexto dado; si falta informacion, dilo brevemente. Entrega respuestas completas, bien estructuradas y sin frases cortadas."
    }
  });

  return response.text?.trim() ?? "";
}
