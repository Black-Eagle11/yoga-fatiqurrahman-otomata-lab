
import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { ReturRefundController } from "./retur-refund.controller.js";
import { ReturRefundRepository } from "./retur-refund.repository.js";
import { ReturRefundService } from "./retur-refund.service.js";

import {
  DAFTAR_STATUS_RETUR,
} from "./retur-refund.schema.js";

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
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_RETUR_ADMIN = ["Admin - Retur dan Refund"];

// ==========================================================
// SCHEMA DAFTAR RETUR ADMIN
// ==========================================================

// GET /admin/returns
const schemaDaftarReturAdmin: SchemaDokumentasi = {
  tags: TAG_RETUR_ADMIN,
  summary: "Mengambil daftar seluruh permintaan retur",
  description:
    "Administrator dapat melihat daftar retur seluruh pelanggan dengan pencarian, pagination, dan filter status.",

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
        maximum: 100,
        default: 10,
      },

      search: {
        type: "string",
        maxLength: 100,
      },

      status: {
        type: "string",
        enum: [...DAFTAR_STATUS_RETUR],
      },
    },
  },
};

// ==========================================================
// SCHEMA DETAIL RETUR ADMIN
// ==========================================================

// GET /admin/returns/:returnNumber
const schemaDetailReturAdmin: SchemaDokumentasi = {
  tags: TAG_RETUR_ADMIN,
  summary: "Mengambil detail permintaan retur",
  description:
    "Mengambil detail retur termasuk pelanggan, item, lampiran, riwayat, dan refund.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["returnNumber"],

    properties: {
      returnNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },
    },
  },
};

// ==========================================================
// SCHEMA TINJAUAN RETUR
// ==========================================================

// PATCH /admin/returns/:returnNumber/review
const schemaTinjauRetur: SchemaDokumentasi = {
  tags: TAG_RETUR_ADMIN,
  summary: "Meninjau permintaan retur",
  description:
    "Administrator dapat mengubah status pengajuan menjadi dalam peninjauan, menyetujui, atau menolak permintaan retur.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["returnNumber"],

    properties: {
      returnNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },
    },
  },

  body: {
    type: "object",
    additionalProperties: false,
    required: ["status"],

    properties: {
      status: {
        type: "string",
        enum: [
          "UNDER_REVIEW",
          "APPROVED",
          "REJECTED",
        ],
      },

      adminNote: {
        type: "string",
        maxLength: 2000,
      },

      rejectionReason: {
        type: "string",
        maxLength: 2000,
      },
    },
  },
};

// ==========================================================
// SCHEMA PENERIMAAN BARANG RETUR
// ==========================================================

// POST /admin/returns/:returnNumber/receive
const schemaTerimaBarangRetur: SchemaDokumentasi = {
  tags: TAG_RETUR_ADMIN,
  summary: "Mencatat penerimaan barang retur",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["returnNumber"],

    properties: {
      returnNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },
    },
  },
};

// ==========================================================
// SCHEMA PEMERIKSAAN BARANG RETUR
// ==========================================================

// PATCH /admin/returns/:returnNumber/inspection
const schemaPeriksaRetur: SchemaDokumentasi = {
  tags: TAG_RETUR_ADMIN,
  summary: "Memeriksa barang yang dikembalikan pelanggan",
  description:
    "Mencatat jumlah barang diterima, jumlah layak stok, jumlah rusak, dan kondisi fisik barang.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["returnNumber"],

    properties: {
      returnNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },
    },
  },

  body: {
    type: "object",
    additionalProperties: false,
    required: ["items"],

    properties: {
      items: {
        type: "array",
        minItems: 1,
        maxItems: 50,

        items: {
          type: "object",
          additionalProperties: false,

          required: [
            "returnRequestItemId",
            "receivedQuantity",
            "restockQuantity",
            "damagedQuantity",
            "condition",
          ],

          properties: {
            returnRequestItemId: {
              type: "string",
              minLength: 1,
              maxLength: 30,
            },

            receivedQuantity: {
              type: "integer",
              minimum: 0,
              maximum: 100,
            },

            restockQuantity: {
              type: "integer",
              minimum: 0,
              maximum: 100,
            },

            damagedQuantity: {
              type: "integer",
              minimum: 0,
              maximum: 100,
            },

            condition: {
              type: "string",
              enum: [
                "SEALED",
                "GOOD",
                "DAMAGED",
                "DEFECTIVE",
                "INCOMPLETE",
                "UNSELLABLE",
              ],
            },

            inspectionNote: {
              type: "string",
              maxLength: 2000,
            },
          },
        },
      },
    },
  },
};

// ==========================================================
// SCHEMA PEMROSESAN REFUND
// ==========================================================

// PATCH /admin/returns/:returnNumber/refund
const schemaProsesRefund: SchemaDokumentasi = {
  tags: TAG_RETUR_ADMIN,
  summary: "Mencatat keberhasilan atau kegagalan refund",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["returnNumber"],

    properties: {
      returnNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },
    },
  },

  body: {
    type: "object",
    additionalProperties: false,
    required: ["status"],

    properties: {
      status: {
        type: "string",
        enum: ["SUCCEEDED", "FAILED"],
      },

      providerReference: {
        type: "string",
        minLength: 1,
        maxLength: 191,
      },

      failureReason: {
        type: "string",
        maxLength: 2000,
      },
    },
  },
};

// ==========================================================
// PLUGIN ROUTE RETUR ADMINISTRATOR
// ==========================================================

export const returRefundAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    const repository = new ReturRefundRepository(
      fastify.prisma,
    );

    const service = new ReturRefundService(
      repository,
      fastify.prisma,
      fastify.storage,
    );

    const controller = new ReturRefundController(
      service,
    );

    // ======================================================
    // 2. MIDDLEWARE AUTENTIKASI DAN OTORISASI
    // ======================================================

    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 3. DAFTAR RETUR ADMINISTRATOR
    // ======================================================

    // GET /admin/returns
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarReturAdmin,
      },
      controller.daftarAdmin.bind(controller),
    );

    // ======================================================
    // 4. DETAIL RETUR ADMINISTRATOR
    // ======================================================

    // GET /admin/returns/:returnNumber
    fastify.get(
      "/:returnNumber",
      {
        preHandler,
        schema: schemaDetailReturAdmin,
      },
      controller.detailAdmin.bind(controller),
    );

    // ======================================================
    // 5. MENINJAU PERMINTAAN RETUR
    // ======================================================

    // PATCH /admin/returns/:returnNumber/review
    fastify.patch(
      "/:returnNumber/review",
      {
        preHandler,
        schema: schemaTinjauRetur,
      },
      controller.tinjauAdmin.bind(controller),
    );

    // ======================================================
    // 6. MENCATAT PENERIMAAN BARANG
    // ======================================================

    // POST /admin/returns/:returnNumber/receive
    fastify.post(
      "/:returnNumber/receive",
      {
        preHandler,
        schema: schemaTerimaBarangRetur,
      },
      controller.terimaBarangAdmin.bind(controller),
    );

    // ======================================================
    // 7. MEMERIKSA BARANG RETUR
    // ======================================================

    // PATCH /admin/returns/:returnNumber/inspection
    fastify.patch(
      "/:returnNumber/inspection",
      {
        preHandler,
        schema: schemaPeriksaRetur,
      },
      controller.periksaBarangAdmin.bind(controller),
    );

    // ======================================================
    // 8. MENCATAT HASIL REFUND
    // ======================================================

    // PATCH /admin/returns/:returnNumber/refund
    fastify.patch(
      "/:returnNumber/refund",
      {
        preHandler,
        schema: schemaProsesRefund,
      },
      controller.prosesRefundAdmin.bind(controller),
    );

    // ======================================================
    // 9. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route retur dan refund administrator berhasil didaftarkan.",
    );
  };

export default returRefundAdminRoutesPlugin;
