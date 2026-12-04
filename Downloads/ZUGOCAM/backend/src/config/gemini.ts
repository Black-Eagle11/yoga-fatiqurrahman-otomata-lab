import { GoogleGenAI } from "@google/genai";

import { AppError } from "../shared/errors/app-error.js";

// Model default Eza.
export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";

// Menyimpan satu instance client selama proses backend aktif.
let geminiClient: GoogleGenAI | null = null;

// Mengambil client Gemini secara lazy agar backend tetap bisa
// menyala ketika API key belum dikonfigurasi.
export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new AppError(
      "Layanan Eza belum dikonfigurasi. GEMINI_API_KEY belum tersedia.",
      503,
      "AI_NOT_CONFIGURED",
    );
  }

  // Membuat client hanya ketika belum tersedia.
  geminiClient ??= new GoogleGenAI({
    apiKey,
  });

  return geminiClient;
}
