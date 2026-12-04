import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { StokController } from "./stok.controller.js";
import { StokRepository } from "./stok.repository.js";
import { StokService } from "./stok.service.js";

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

const TAG_STOK_ADMIN = ["Admin - Stok"];

// ==========================================================
// SCHEMA DAFTAR STOK
// ==========================================================

const schemaDaftarStok: SchemaDokumentasi = {
  tags: TAG_STOK_ADMIN,
  summary: "Mengambil daftar stok produk",
  description:
    "Mengambil daftar stok produk dengan dukungan pencarian, pagination, dan filter kondisi stok.",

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
        default: 20,
      },

      search: {
        type: "string",
        maxLength: 100,
      },

      status: {
        type: "string",
        enum: [
          "ALL",
          "AVAILABLE",
          "LOW_STOCK",
          "OUT_OF_STOCK",
        ],
        default: "ALL",
      },

      batasStokRendah: {
        type: "integer",
        minimum: 0,
        maximum: 2_147_483_647,
        default: 5,
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER PRODUK
// ==========================================================

const schemaParamsProduk: SchemaDokumentasi = {
  tags: TAG_STOK_ADMIN,
  summary: "Parameter ID produk",

  params: {
    type: "object",
    additionalProperties: false,

    required: ["productId"],

    properties: {
      productId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },
};

// ==========================================================
// SCHEMA RIWAYAT PERGERAKAN STOK
// ==========================================================

const schemaDaftarPergerakan: SchemaDokumentasi = {
  tags: TAG_STOK_ADMIN,
  summary: "Mengambil riwayat pergerakan stok",
  description:
    "Mengambil riwayat perubahan stok suatu produk berdasarkan waktu terbaru.",

  params: {
    type: "object",
    additionalProperties: false,

    required: ["productId"],

    properties: {
      productId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },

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
        default: 20,
      },

      type: {
        type: "string",
        enum: [
          "ADJUSTMENT_IN",
          "ADJUSTMENT_OUT",
          "ORDER_RESERVED",
          "ORDER_RELEASED",
        ],
      },
    },
  },
};

// ==========================================================
// SCHEMA PENYESUAIAN STOK
// ==========================================================

const schemaUbahStok: SchemaDokumentasi = {
  tags: TAG_STOK_ADMIN,
  summary: "Melakukan penyesuaian stok produk",
  description:
    "Menambah, mengurangi, atau menetapkan jumlah stok. Setiap perubahan disimpan pada riwayat pergerakan stok.",

  params: {
    type: "object",
    additionalProperties: false,

    required: ["productId"],

    properties: {
      productId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "action",
      "quantity",
      "reason",
    ],

    properties: {
      action: {
        type: "string",
        enum: ["IN", "OUT", "SET"],
      },

      quantity: {
        type: "integer",
        minimum: 0,
        maximum: 2_147_483_647,
      },

      reason: {
        type: "string",
        minLength: 3,
        maxLength: 500,
      },
    },
  },
};

// ==========================================================
// ROUTE ADMINISTRATOR MANAJEMEN STOK
// ==========================================================

export const stokAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    const repository = new StokRepository(
      fastify.prisma,
    );

    const service = new StokService(
      repository,
      fastify.prisma,
    );

    const controller = new StokController(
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
    // 3. DAFTAR STOK
    // ======================================================

    // GET /admin/stocks
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarStok,
      },
      controller.daftar.bind(controller),
    );

    // ======================================================
    // 4. DETAIL STOK
    // ======================================================

    // GET /admin/stocks/:productId
    fastify.get<{
      Params: {
        productId: string;
      };
    }>(
      "/:productId",
      {
        preHandler,
        schema: schemaParamsProduk,
      },
      controller.detail.bind(controller),
    );

    // ======================================================
    // 5. RIWAYAT PERGERAKAN STOK
    // ======================================================

    // GET /admin/stocks/:productId/movements
    fastify.get<{
      Params: {
        productId: string;
      };
    }>(
      "/:productId/movements",
      {
        preHandler,
        schema: schemaDaftarPergerakan,
      },
      controller.daftarPergerakan.bind(controller),
    );

    // ======================================================
    // 6. PENYESUAIAN STOK
    // ======================================================

    // POST /admin/stocks/:productId/adjustments
    fastify.post<{
      Params: {
        productId: string;
      };
    }>(
      "/:productId/adjustments",
      {
        preHandler,
        schema: schemaUbahStok,
      },
      controller.ubahStok.bind(controller),
    );

    // ======================================================
    // 7. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route manajemen stok administrator berhasil didaftarkan.",
    );
  };

export default stokAdminRoutesPlugin;
