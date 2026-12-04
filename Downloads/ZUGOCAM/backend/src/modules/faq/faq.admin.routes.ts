
import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { FaqController } from "./faq.controller.js";
import { FaqRepository } from "./faq.repository.js";
import { FaqService } from "./faq.service.js";

import {
  DAFTAR_STATUS_FAQ,
} from "./faq.schema.js";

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

const TAG_FAQ_ADMIN = ["Admin - FAQ"];

// ==========================================================
// SCHEMA DAFTAR FAQ ADMIN
// ==========================================================

const schemaDaftarFaqAdmin: SchemaDokumentasi = {
  tags: TAG_FAQ_ADMIN,
  summary: "Mengambil daftar FAQ administrator",
  description:
    "Mengambil seluruh FAQ termasuk draft, FAQ yang sudah diterbitkan, dan FAQ yang diarsipkan. Mendukung pagination, pencarian, kategori, dan filter status.",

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
        default: 10,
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

      status: {
        type: "string",
        enum: [...DAFTAR_STATUS_FAQ],
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER FAQ
// ==========================================================

const schemaParamsFaq: SchemaDokumentasi = {
  tags: TAG_FAQ_ADMIN,
  summary: "Parameter ID FAQ",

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
// SCHEMA PEMBUATAN FAQ
// ==========================================================

const schemaBuatFaq: SchemaDokumentasi = {
  tags: TAG_FAQ_ADMIN,
  summary: "Membuat FAQ baru",
  description:
    "Administrator membuat pertanyaan dan jawaban FAQ, menentukan kategori, urutan, serta status publikasi.",

  body: {
    type: "object",
    additionalProperties: false,
    required: ["question", "answer"],

    properties: {
      category: {
        anyOf: [
          {
            type: "string",
            minLength: 1,
            maxLength: 100,
          },
          {
            type: "null",
          },
        ],
      },

      question: {
        type: "string",
        minLength: 1,
        maxLength: 500,
      },

      answer: {
        type: "string",
        minLength: 1,
        maxLength: 20_000,
      },

      sortOrder: {
        type: "integer",
        minimum: 0,
        maximum: 2_147_483_647,
        default: 0,
      },

      status: {
        type: "string",
        enum: [...DAFTAR_STATUS_FAQ],
        default: "DRAFT",
      },
    },
  },
};

// ==========================================================
// SCHEMA PERUBAHAN FAQ
// ==========================================================

const schemaUbahFaq: SchemaDokumentasi = {
  tags: TAG_FAQ_ADMIN,
  summary: "Memperbarui FAQ",
  description:
    "Administrator memperbarui kategori, pertanyaan, jawaban, urutan, atau status publikasi FAQ.",

  params: schemaParamsFaq.params,

  body: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,

    properties: {
      category: {
        anyOf: [
          {
            type: "string",
            minLength: 1,
            maxLength: 100,
          },
          {
            type: "null",
          },
        ],
      },

      question: {
        type: "string",
        minLength: 1,
        maxLength: 500,
      },

      answer: {
        type: "string",
        minLength: 1,
        maxLength: 20_000,
      },

      sortOrder: {
        type: "integer",
        minimum: 0,
        maximum: 2_147_483_647,
      },

      status: {
        type: "string",
        enum: [...DAFTAR_STATUS_FAQ],
      },
    },
  },
};

// ==========================================================
// ROUTE FAQ ADMINISTRATOR
// ==========================================================

export const faqAdminRoutesPlugin: FastifyPluginAsync =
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
    // 2. MIDDLEWARE OTORISASI ADMIN
    // ======================================================

    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 3. DAFTAR FAQ ADMIN
    // ======================================================

    // GET /admin/faqs
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarFaqAdmin,
      },
      controller.daftarAdmin.bind(controller),
    );

    // ======================================================
    // 4. DETAIL FAQ ADMIN
    // ======================================================

    // GET /admin/faqs/:faqId
    fastify.get(
      "/:faqId",
      {
        preHandler,
        schema: schemaParamsFaq,
      },
      controller.detailAdmin.bind(controller),
    );

    // ======================================================
    // 5. MEMBUAT FAQ
    // ======================================================

    // POST /admin/faqs
    fastify.post(
      "/",
      {
        preHandler,
        schema: schemaBuatFaq,
      },
      controller.buat.bind(controller),
    );

    // ======================================================
    // 6. MEMPERBARUI FAQ
    // ======================================================

    // PATCH /admin/faqs/:faqId
    fastify.patch(
      "/:faqId",
      {
        preHandler,
        schema: schemaUbahFaq,
      },
      controller.ubah.bind(controller),
    );

    // ======================================================
    // 7. MENGHAPUS FAQ
    // ======================================================

    // DELETE /admin/faqs/:faqId
    fastify.delete(
      "/:faqId",
      {
        preHandler,
        schema: schemaParamsFaq,
      },
      controller.hapus.bind(controller),
    );

    // ======================================================
    // 8. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route FAQ administrator berhasil didaftarkan.",
    );
  };

export default faqAdminRoutesPlugin;
