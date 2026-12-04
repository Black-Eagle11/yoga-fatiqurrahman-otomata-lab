import type { Content } from "@google/genai";

import { GEMINI_MODEL, getGeminiClient } from "../../config/gemini.js";

import { AppError } from "../../shared/errors/app-error.js";

import type { AiChatInput } from "./ai.schema.js";

import type { HasilChatAi } from "./ai.types.js";

import { KonteksProdukService } from "./konteks-produk.service.js";

import { buatPromptPencarianEza } from "./prompts/eza-pencarian.prompt.js";

import { buatPromptSpesifikasiEza } from "./prompts/eza-spesifikasi.prompt.js";

const BATAS_RIWAYAT = 10;
const BATAS_TOKEN_KELUARAN = 900;

// Mengubah riwayat percakapan ke format Gemini.
function buatRiwayatGemini(input: AiChatInput): Content[] {
  return input.history.slice(-BATAS_RIWAYAT).map((pesan): Content => ({
    role: pesan.role === "assistant" ? "model" : "user",
    parts: [
      {
        text: pesan.content.trim(),
      },
    ],
  }));
}

// Menentukan konteks produk berdasarkan mode Eza.
async function buatKonteksAi(
  input: AiChatInput,
  konteksProduk: KonteksProdukService,
): Promise<{
  products: HasilChatAi["products"];
  systemInstruction: string;
}> {
  if (input.mode === "pencarian") {
    const products = await konteksProduk.cariProdukRelevan(input.message);

    return {
      products,
      systemInstruction: buatPromptPencarianEza(products),
    };
  }

  const productSlug = input.productSlug;

  if (!productSlug) {
    throw new AppError(
      "Produk untuk analisis spesifikasi belum dipilih.",
      400,
      "AI_PRODUCT_REQUIRED",
    );
  }

  const product = await konteksProduk.ambilDetailProduk(productSlug);

  return {
    products: [product],
    systemInstruction: buatPromptSpesifikasiEza(product),
  };
}

// Service utama asisten AI Eza.
export class AiService {
  constructor(private readonly konteksProduk = new KonteksProdukService()) {}

  // Memproses percakapan sesuai mode yang dipilih.
  async chat(input: AiChatInput): Promise<HasilChatAi> {
    // Memeriksa konfigurasi Gemini.
    const client = getGeminiClient();

    // Mengambil informasi produk dari katalog.
    const konteks = await buatKonteksAi(input, this.konteksProduk);

    const contents: Content[] = [
      ...buatRiwayatGemini(input),
      {
        role: "user",
        parts: [
          {
            text: input.message.trim(),
          },
        ],
      },
    ];

    try {
      const response = await client.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: konteks.systemInstruction,
          temperature: 0.45,
          maxOutputTokens: BATAS_TOKEN_KELUARAN,
        },
      });

      const answer = response.text?.trim();

      if (!answer) {
        throw new AppError(
          "Eza belum berhasil menghasilkan jawaban.",
          502,
          "AI_EMPTY_RESPONSE",
        );
      }

      return {
        mode: input.mode,
        answer,
        products: konteks.products,
      };
    } catch (error) {
      // Mempertahankan error yang sudah memiliki kode aplikasi.
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        "Eza sedang mengalami gangguan. Silakan coba kembali.",
        503,
        "AI_PROVIDER_UNAVAILABLE",
      );
    }
  }
}

export default AiService;
