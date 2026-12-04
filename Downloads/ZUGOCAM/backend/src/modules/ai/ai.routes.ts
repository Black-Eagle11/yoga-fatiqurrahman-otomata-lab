import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { aiChatSchema } from "./ai.schema.js";

import { AiService } from "./ai.service.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

// Metadata tambahan untuk dokumentasi Swagger.
type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// KONSTANTA AI
// ==========================================================

// Batas penggunaan endpoint AI.
const BATAS_REQUEST_AI = 10;
const JENDELA_RATE_LIMIT = 60_000;

// Tag dokumentasi Swagger.
const TAG_AI = ["Asisten AI"];

// ==========================================================
// SCHEMA PERCAKAPAN AI
// ==========================================================

// POST /api/v1/ai/chat
const schemaChatAI: SchemaDokumentasi = {
  tags: TAG_AI,
  summary: "Mengirim pesan kepada asisten AI Eza",
  description:
    "Memproses pesan pengguna melalui asisten AI Eza sesuai mode percakapan yang dikirimkan. Input divalidasi menggunakan skema Zod sebelum diteruskan ke layanan AI.",
};

// ==========================================================
// ROUTE ASISTEN AI
// ==========================================================

// Mendaftarkan endpoint percakapan asisten Eza.
const aiRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI SERVICE
  // ========================================================

  // Service AI tidak membutuhkan dependency tambahan.
  const aiService = new AiService();

  // ========================================================
  // 2. PERCAKAPAN ASISTEN AI
  // ========================================================

  // POST /api/v1/ai/chat
  fastify.post(
    "/chat",
    {
      config: {
        rateLimit: {
          max: BATAS_REQUEST_AI,
          timeWindow: JENDELA_RATE_LIMIT,
        },
      },

      schema: schemaChatAI,
    },
    async (request, reply) => {
      // Memvalidasi seluruh input percakapan.
      const validasi = aiChatSchema.safeParse(request.body);

      if (!validasi.success) {
        throw new AppError(
          "Pesan atau parameter AI tidak valid.",
          {
            statusCode: 400,
            code: "AI_VALIDATION_ERROR",
            details: validasi.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          },
        );
      }

      // Memproses percakapan sesuai mode yang diminta.
      const hasil = await aiService.chat(validasi.data);

      // Mengembalikan jawaban Eza kepada frontend.
      return reply.code(200).send({
        success: true,
        message: "Eza berhasil memberikan jawaban.",
        data: hasil,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 3. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route asisten AI Eza berhasil didaftarkan.",
  );
};

export default aiRoutes;
