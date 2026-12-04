
import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { FaqController } from "./faq.controller.js";
import { FaqRepository } from "./faq.repository.js";
import { FaqService } from "./faq.service.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_FAQ = ["FAQ"];

// ==========================================================
// SCHEMA DAFTAR FAQ PUBLIK
// ==========================================================

const schemaDaftarFaq: SchemaDokumentasi = {
  tags: TAG_FAQ,
  summary: "Mengambil daftar FAQ publik",
  description:
    "Mengambil daftar pertanyaan dan jawaban FAQ yang sudah diterbitkan dengan dukungan pagination, pencarian, pengurutan, dan filter kategori.",

  querystring: {
    type: "object",
    additionalProperties: false,

    properties: {
      page: {
        type: "integer",
        minimum: 1,
        maximum: 1_000_000,
        default: 1,
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 50,
        default: 20,
      },

      q: {
        type: "string",
        maxLength: 100,
      },

      category: {
        type: "string",
        minLength: 1,
        maxLength: 100,
      },

      sort: {
        type: "string",
        enum: ["urutan", "terbaru", "terlama"],
        default: "urutan",
      },
    },
  },
};

// ==========================================================
// SCHEMA KATEGORI FAQ
// ==========================================================

const schemaKategoriFaq: SchemaDokumentasi = {
  tags: TAG_FAQ,
  summary: "Mengambil kategori FAQ publik",
  description:
    "Mengambil daftar kategori unik dari FAQ yang sudah diterbitkan.",
};

// ==========================================================
// SCHEMA DETAIL FAQ PUBLIK
// ==========================================================

const schemaDetailFaq: SchemaDokumentasi = {
  tags: TAG_FAQ,
  summary: "Mengambil detail FAQ publik",
  description:
    "Mengambil pertanyaan dan jawaban FAQ berdasarkan ID. FAQ yang belum diterbitkan tidak dapat diakses publik.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["faqId"],

    properties: {
      faqId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },
};

// ==========================================================
// ROUTE FAQ PUBLIK
// ==========================================================

export const faqRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    const repository = new FaqRepository(
      fastify.prisma,
    );

    const service = new FaqService(repository);

    const controller = new FaqController(service);

    // ======================================================
    // 2. DAFTAR FAQ PUBLIK
    // ======================================================

    // GET /faqs
    fastify.get(
      "/",
      {
        schema: schemaDaftarFaq,
      },
      controller.daftarPublik.bind(controller),
    );

    // ======================================================
    // 3. DAFTAR KATEGORI FAQ
    // ======================================================

    // GET /faqs/categories
    // Didaftarkan sebelum route parameter FAQ.
    fastify.get(
      "/categories",
      {
        schema: schemaKategoriFaq,
      },
      controller.daftarKategori.bind(controller),
    );

    // ======================================================
    // 4. DETAIL FAQ PUBLIK
    // ======================================================

    // GET /faqs/:faqId
    fastify.get(
      "/:faqId",
      {
        schema: schemaDetailFaq,
      },
      controller.detailPublik.bind(controller),
    );

    // ======================================================
    // 5. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route FAQ publik berhasil didaftarkan.",
    );
  };

export default faqRoutesPlugin;
