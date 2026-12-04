 import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { authorize } from "../../shared/hooks/authorize.js";

import {
  PengirimanController,
  buatServicePengiriman,
} from "./pengiriman.controller.js";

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

const TAG_PENGIRIMAN_ADMIN = [
  "Admin - Pengiriman",
];

// ==========================================================
// STATUS PENGIRIMAN
// ==========================================================

const STATUS_PENGIRIMAN = [
  "PENDING",
  "BOOKED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RETURNED",
  "CANCELLED",
  "FAILED",
] as const;

// ==========================================================
// SCHEMA DAFTAR PENGIRIMAN ADMIN
// ==========================================================

// GET /admin/shipping
const schemaDaftarPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN_ADMIN,
  summary: "Mengambil daftar seluruh pengiriman",
  description:
    "Mengambil seluruh data pengiriman ZUGOCAM dengan dukungan pagination, pencarian, dan filter status.",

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
        enum: [...STATUS_PENGIRIMAN],
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER PENGIRIMAN
// ==========================================================

const schemaParamsPengiriman = {
  type: "object",
  additionalProperties: false,

  required: ["shippingId"],

  properties: {
    shippingId: {
      type: "string",
      minLength: 1,
      maxLength: 30,
      description: "ID pengiriman ZUGOCAM.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DETAIL PENGIRIMAN ADMIN
// ==========================================================

// GET /admin/shipping/:shippingId
const schemaDetailPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN_ADMIN,
  summary: "Mengambil detail pengiriman administrator",
  description:
    "Mengambil seluruh informasi pengiriman berdasarkan ID pengiriman.",

  params: schemaParamsPengiriman,
};

// ==========================================================
// SCHEMA PEMBUATAN PENGIRIMAN
// ==========================================================

// POST /admin/shipping
const schemaBuatPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN_ADMIN,
  summary: "Membuat order pengiriman melalui Biteship",
  description:
    "Membuat order pengiriman untuk pesanan yang telah diproses. Tarif akan diverifikasi kembali sebelum order dibuat.",

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "orderNumber",
      "courierCompany",
      "courierType",
    ],

    properties: {
      orderNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },

      courierCompany: {
        type: "string",
        minLength: 2,
        maxLength: 40,
      },

      courierType: {
        type: "string",
        minLength: 1,
        maxLength: 100,
      },

      deliveryType: {
        type: "string",
        enum: ["now", "scheduled"],
        default: "now",
      },

      collectionMethod: {
        type: "string",
        enum: ["pickup", "drop_off"],
      },

      destinationAreaId: {
        type: "string",
        minLength: 1,
        maxLength: 100,
      },

      destinationPostalCode: {
        type: "string",
        pattern: String.raw`^\d{5}$`,
      },

      insuranceValue: {
        type: "integer",
        minimum: 1,
      },

      deliveryDate: {
        type: "string",
        format: "date",
      },

      deliveryTime: {
        type: "string",
        pattern: String.raw`^(?:[01]\d|2[0-3]):[0-5]\d$`,
      },

      note: {
        type: "string",
        maxLength: 1000,
      },
    },
  },
};

// ==========================================================
// SCHEMA TRACKING PENGIRIMAN ADMIN
// ==========================================================

// GET /admin/shipping/:shippingId/tracking
const schemaTrackingPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN_ADMIN,
  summary: "Memperbarui tracking pengiriman administrator",
  description:
    "Mengambil tracking terbaru melalui Biteship untuk pengiriman yang dipilih.",

  params: schemaParamsPengiriman,
};

// ==========================================================
// SCHEMA PEMBATALAN PENGIRIMAN
// ==========================================================

// POST /admin/shipping/:shippingId/cancel
const schemaBatalkanPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN_ADMIN,
  summary: "Membatalkan pengiriman",
  description:
    "Mengajukan pembatalan order pengiriman kepada Biteship.",

  params: schemaParamsPengiriman,

  body: {
    type: "object",
    additionalProperties: false,

    properties: {
      reason: {
        type: "string",
        maxLength: 1000,
      },
    },
  },
};

// ==========================================================
// ROUTE ADMINISTRATOR PENGIRIMAN
// ==========================================================

export const pengirimanAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    const service = buatServicePengiriman(fastify);

    const controller = new PengirimanController(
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
    // 3. DAFTAR PENGIRIMAN
    // ======================================================

    // GET /admin/shipping
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarPengiriman,
      },
      controller.daftarAdmin.bind(controller),
    );

    // ======================================================
    // 4. MEMBUAT ORDER PENGIRIMAN
    // ======================================================

    // POST /admin/shipping
    fastify.post(
      "/",
      {
        preHandler,
        schema: schemaBuatPengiriman,
      },
      controller.buat.bind(controller),
    );

    // ======================================================
    // 5. TRACKING PENGIRIMAN
    // ======================================================

    // GET /admin/shipping/:shippingId/tracking
    fastify.get<{
      Params: {
        shippingId: string;
      };
    }>(
      "/:shippingId/tracking",
      {
        preHandler,
        schema: schemaTrackingPengiriman,
      },
      controller.lacakAdmin.bind(controller),
    );

    // ======================================================
    // 6. MEMBATALKAN PENGIRIMAN
    // ======================================================

    // POST /admin/shipping/:shippingId/cancel
    fastify.post<{
      Params: {
        shippingId: string;
      };
    }>(
      "/:shippingId/cancel",
      {
        preHandler,
        schema: schemaBatalkanPengiriman,
      },
      controller.batalkan.bind(controller),
    );

    // ======================================================
    // 7. DETAIL PENGIRIMAN
    // ======================================================

    // GET /admin/shipping/:shippingId
    fastify.get<{
      Params: {
        shippingId: string;
      };
    }>(
      "/:shippingId",
      {
        preHandler,
        schema: schemaDetailPengiriman,
      },
      controller.detailAdmin.bind(controller),
    );

    // ======================================================
    // 8. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route pengiriman administrator berhasil didaftarkan.",
    );
  };

export default pengirimanAdminRoutesPlugin;
