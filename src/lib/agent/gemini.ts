import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum diisi di .env.local");
  }
  return new GoogleGenAI({ apiKey });
}

export async function askGemini(prompt: string) {
  const response = await getGemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
  });
  return response.text ?? "";
}