
import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { ReturRefundController } from "./retur-refund.controller.js";
import { ReturRefundRepository } from "./retur-refund.repository.js";
import { ReturRefundService } from "./retur-refund.service.js";

import {
  DAFTAR_STATUS_RETUR,
} from "./retur-refund.schema.js";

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

const TAG_RETUR = ["Retur dan Refund"];

// ==========================================================
// SCHEMA DAFTAR RETUR PELANGGAN
// ==========================================================

const schemaDaftarRetur: SchemaDokumentasi = {
  tags: TAG_RETUR,
  summary: "Mengambil daftar permintaan retur pelanggan",
  description:
    "Mengambil daftar permintaan retur milik pelanggan yang sedang login dengan dukungan pagination dan filter status.",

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
// SCHEMA NOMOR RETUR
// ==========================================================

const schemaNomorRetur: SchemaDokumentasi = {
  tags: TAG_RETUR,
  summary: "Parameter nomor retur",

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
// SCHEMA PENGAJUAN RETUR
// ==========================================================

const schemaBuatRetur: SchemaDokumentasi = {
  tags: TAG_RETUR,
  summary: "Mengajukan permintaan retur atau refund",
  description:
    "Pelanggan dapat mengajukan pengembalian barang dan dana atau pengembalian dana saja.",

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "orderId",
      "requestType",
      "reason",
      "description",
      "items",
    ],

    properties: {
      orderId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      requestType: {
        type: "string",
        enum: [
          "RETURN_AND_REFUND",
          "REFUND_ONLY",
        ],
      },

      reason: {
        type: "string",
        enum: [
          "DAMAGED",
          "DEFECTIVE",
          "WRONG_ITEM",
          "INCOMPLETE_ORDER",
          "NOT_AS_DESCRIBED",
          "OTHER",
        ],
      },

      description: {
        type: "string",
        minLength: 10,
        maxLength: 5000,
      },

      items: {
        type: "array",
        minItems: 1,
        maxItems: 50,

        items: {
          type: "object",
          additionalProperties: false,
          required: ["orderItemId", "quantity"],

          properties: {
            orderItemId: {
              type: "string",
              minLength: 1,
              maxLength: 30,
            },

            quantity: {
              type: "integer",
              minimum: 1,
              maximum: 100,
            },
          },
        },
      },
    },
  },
};

// ==========================================================
// SCHEMA UPLOAD LAMPIRAN
// ==========================================================

const schemaUnggahLampiran: SchemaDokumentasi = {
  tags: TAG_RETUR,
  summary: "Mengunggah lampiran bukti retur",
  description:
    "Mengunggah satu foto atau dokumen PDF sebagai bukti pengajuan retur melalui multipart/form-data.",
};

// ==========================================================
// SCHEMA PENGIRIMAN BARANG RETUR
// ==========================================================

const schemaKirimBarangRetur: SchemaDokumentasi = {
  tags: TAG_RETUR,
  summary: "Mengirim informasi pengiriman barang retur",
  description:
    "Pelanggan mengirimkan nama kurir dan nomor resi untuk barang yang dikembalikan.",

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
    required: [
      "returnCourier",
      "returnTrackingNumber",
    ],

    properties: {
      returnCourier: {
        type: "string",
        minLength: 2,
        maxLength: 100,
      },

      returnTrackingNumber: {
        type: "string",
        minLength: 3,
        maxLength: 191,
      },
    },
  },
};

// ==========================================================
// ROUTE RETUR PELANGGAN
// ==========================================================

export const returRefundRoutesPlugin: FastifyPluginAsync =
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
    // 2. MIDDLEWARE AUTENTIKASI
    // ======================================================

    const preHandler: preHandlerHookHandler[] = [
      authenticate,
    ];

    // ======================================================
    // 3. DAFTAR RETUR PELANGGAN
    // ======================================================

    // GET /returns
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarRetur,
      },
      controller.daftarPelanggan.bind(controller),
    );

    // ======================================================
    // 4. MENGAJUKAN RETUR
    // ======================================================

    // POST /returns
    fastify.post(
      "/",
      {
        preHandler,
        schema: schemaBuatRetur,
      },
      controller.buatPelanggan.bind(controller),
    );

    // ======================================================
    // 5. DETAIL RETUR PELANGGAN
    // ======================================================

    // GET /returns/:returnNumber
    fastify.get(
      "/:returnNumber",
      {
        preHandler,
        schema: schemaNomorRetur,
      },
      controller.detailPelanggan.bind(controller),
    );

    // ======================================================
    // 6. MEMBATALKAN RETUR
    // ======================================================

    // PATCH /returns/:returnNumber/cancel
    fastify.patch(
      "/:returnNumber/cancel",
      {
        preHandler,
        schema: schemaNomorRetur,
      },
      controller.batalkanPelanggan.bind(controller),
    );

    // ======================================================
    // 7. MENGIRIM INFORMASI PENGIRIMAN BARANG RETUR
    // ======================================================

    // PATCH /returns/:returnNumber/shipping
    fastify.patch(
      "/:returnNumber/shipping",
      {
        preHandler,
        schema: schemaKirimBarangRetur,
      },
      controller.kirimBarangPelanggan.bind(controller),
    );

    // ======================================================
    // 8. MENGUNGGAH LAMPIRAN
    // ======================================================

    // POST /returns/:returnNumber/attachments
    fastify.post(
      "/:returnNumber/attachments",
      {
        preHandler,
        schema: {
          ...schemaNomorRetur,
          ...schemaUnggahLampiran,
        },
      },
      controller.unggahLampiranPelanggan.bind(controller),
    );

    // ======================================================
    // 9. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route retur dan refund pelanggan berhasil didaftarkan.",
    );
  };

export default returRefundRoutesPlugin;
