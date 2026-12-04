import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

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

const TAG_PENGIRIMAN = ["Pengiriman"];

// ==========================================================
// SCHEMA PENCARIAN AREA
// ==========================================================

// GET /shipping/areas
const schemaCariArea: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN,
  summary: "Mencari area tujuan pengiriman",
  description:
    "Mencari area berdasarkan kata kunci wilayah melalui Maps API Biteship.",

  querystring: {
    type: "object",
    additionalProperties: false,

    required: ["input"],

    properties: {
      input: {
        type: "string",
        minLength: 2,
        maxLength: 200,
        description: "Nama wilayah yang ingin dicari.",
      },

      countries: {
        type: "string",
        default: "ID",
        description: "Kode negara ISO dua huruf.",
      },

      type: {
        type: "string",
        enum: ["single", "multiple"],
        default: "single",
        description: "Jenis hasil pencarian area.",
      },
    },
  },
};

// ==========================================================
// SCHEMA CEK TARIF
// ==========================================================

// POST /shipping/rates
const schemaCekTarif: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN,
  summary: "Menghitung tarif pengiriman",
  description:
    "Menghitung pilihan tarif kurir berdasarkan alamat tujuan dan produk yang tersedia pada database ZUGOCAM.",

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "addressId",
      "couriers",
      "items",
    ],

    properties: {
      addressId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      couriers: {
        type: "array",
        minItems: 1,
        maxItems: 10,

        items: {
          type: "string",
          minLength: 2,
          maxLength: 40,
        },
      },

      items: {
        type: "array",
        minItems: 1,
        maxItems: 50,

        items: {
          type: "object",
          additionalProperties: false,

          required: [
            "productId",
            "quantity",
          ],

          properties: {
            productId: {
              type: "string",
              minLength: 1,
              maxLength: 30,
            },

            quantity: {
              type: "integer",
              minimum: 1,
              maximum: 1000,
            },
          },
        },
      },

      insuranceValue: {
        type: "integer",
        minimum: 1,
      },
    },
  },
};

// ==========================================================
// SCHEMA DAFTAR PENGIRIMAN
// ==========================================================

// GET /shipping
const schemaDaftarPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN,
  summary: "Mengambil daftar pengiriman pelanggan",
  description:
    "Mengambil pengiriman milik pengguna yang sedang login dengan dukungan pagination, pencarian, dan filter status.",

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
        enum: [
          "PENDING",
          "BOOKED",
          "PICKUP_SCHEDULED",
          "PICKED_UP",
          "IN_TRANSIT",
          "DELIVERED",
          "RETURNED",
          "CANCELLED",
          "FAILED",
        ],
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER ID PENGIRIMAN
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
// SCHEMA DETAIL PENGIRIMAN
// ==========================================================

// GET /shipping/:shippingId
const schemaDetailPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN,
  summary: "Mengambil detail pengiriman pelanggan",
  description:
    "Mengambil detail pengiriman berdasarkan ID yang dimiliki pengguna yang sedang login.",

  params: schemaParamsPengiriman,
};

// ==========================================================
// SCHEMA TRACKING
// ==========================================================

// GET /shipping/:shippingId/tracking
const schemaTrackingPengiriman: SchemaDokumentasi = {
  tags: TAG_PENGIRIMAN,
  summary: "Memperbarui informasi tracking pengiriman",
  description:
    "Mengambil informasi tracking terbaru dari Biteship dan memperbarui status pengiriman internal.",
  params: schemaParamsPengiriman,
};

// ==========================================================
// ROUTE PENGIRIMAN PELANGGAN
// ==========================================================

const pengirimanRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  const service = buatServicePengiriman(fastify);

  const controller = new PengirimanController(
    service,
  );

  // Seluruh endpoint pelanggan wajib memiliki sesi valid.
  const preHandler: preHandlerHookHandler[] = [
    authenticate,
  ];

  // ========================================================
  // 2. PENCARIAN AREA PENGIRIMAN
  // ========================================================

  // GET /shipping/areas
  fastify.get(
    "/areas",
    {
      preHandler,
      schema: schemaCariArea,
    },
    controller.cariArea.bind(controller),
  );

  // ========================================================
  // 3. CEK ONGKOS KIRIM
  // ========================================================

  // POST /shipping/rates
  fastify.post(
    "/rates",
    {
      preHandler,
      schema: schemaCekTarif,
    },
    controller.cekTarif.bind(controller),
  );

  // ========================================================
  // 4. DAFTAR PENGIRIMAN
  // ========================================================

  // GET /shipping
  fastify.get(
    "/",
    {
      preHandler,
      schema: schemaDaftarPengiriman,
    },
    controller.daftar.bind(controller),
  );

  // ========================================================
  // 5. TRACKING PENGIRIMAN
  // ========================================================

  // GET /shipping/:shippingId/tracking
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
    controller.lacak.bind(controller),
  );

  // ========================================================
  // 6. DETAIL PENGIRIMAN
  // ========================================================

  // GET /shipping/:shippingId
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
    controller.detail.bind(controller),
  );

  // ========================================================
  // 7. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route pengiriman pelanggan berhasil didaftarkan.",
  );
};

export default pengirimanRoutes;
