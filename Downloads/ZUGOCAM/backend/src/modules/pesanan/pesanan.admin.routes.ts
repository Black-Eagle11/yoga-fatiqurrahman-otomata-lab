import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { PesananRepository } from "./pesanan.repository.js";
import { createPesananController } from "./pesanan.controller.js";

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
// KONSTANTA PESANAN
// ==========================================================

// Daftar status pesanan yang diperbolehkan.
const STATUS_PESANAN = [
  "PENDING",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
] as const;

// Tag dokumentasi Swagger.
const TAG_PESANAN_ADMIN = ["Admin - Pesanan"];

// ==========================================================
// SCHEMA DAFTAR PESANAN
// ==========================================================

// GET /admin/orders
const schemaDaftarPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN_ADMIN,
  summary: "Mengambil daftar pesanan administrator",
  description:
    "Mengambil daftar pesanan untuk keperluan pengelolaan administrator, dengan dukungan pagination, pencarian, dan filter status pesanan.",

  querystring: {
    type: "object",
    additionalProperties: false,

    properties: {
      page: {
        type: "integer",
        minimum: 1,
        maximum: 1_000_000,
        default: 1,
        description: "Nomor halaman daftar pesanan.",
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 100,
        default: 10,
        description: "Jumlah pesanan yang ditampilkan dalam satu halaman.",
      },

      search: {
        type: "string",
        maxLength: 100,
        description:
          "Kata kunci pencarian pesanan, sesuai implementasi filter repository.",
      },

      status: {
        type: "string",
        enum: [...STATUS_PESANAN],
        description: "Filter berdasarkan status pesanan.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER NOMOR PESANAN
// ==========================================================

// Schema parameter nomor pesanan yang digunakan bersama.
const schemaParamsNomorPesanan = {
  type: "object",
  additionalProperties: false,

  required: ["orderNumber"],

  properties: {
    orderNumber: {
      type: "string",
      minLength: 1,
      maxLength: 40,
      description: "Nomor unik pesanan.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DETAIL PESANAN
// ==========================================================

// GET /admin/orders/:orderNumber
const schemaDetailPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN_ADMIN,
  summary: "Mengambil detail pesanan administrator",
  description:
    "Mengambil informasi detail pesanan berdasarkan nomor pesanan.",

  params: schemaParamsNomorPesanan,
};

// ==========================================================
// SCHEMA PEMBARUAN STATUS PESANAN
// ==========================================================

// PATCH /admin/orders/:orderNumber/status
const schemaUbahStatusPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN_ADMIN,
  summary: "Memperbarui status pesanan",
  description:
    "Memperbarui status pesanan berdasarkan nomor pesanan menggunakan salah satu status yang diperbolehkan.",

  params: schemaParamsNomorPesanan,

  body: {
    type: "object",
    additionalProperties: false,

    required: ["status"],

    properties: {
      status: {
        type: "string",
        enum: [...STATUS_PESANAN],
        description: "Status baru pesanan.",
      },
    },
  },
};

// ==========================================================
// PLUGIN ROUTE PESANAN ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh route pesanan administrator.
export const pesananAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    // Menginisialisasi repository pesanan.
    const repository = new PesananRepository(fastify.prisma);

    // Menginisialisasi controller pesanan.
    const controller = createPesananController(repository);

    // ======================================================
    // 2. MIDDLEWARE AUTENTIKASI DAN OTORISASI
    // ======================================================

    // Memastikan pengguna sudah login dan memiliki role ADMIN.
    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 3. DAFTAR PESANAN ADMINISTRATOR
    // ======================================================

    // GET /admin/orders
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarPesanan,
      },
      controller.listAdmin,
    );

    // ======================================================
    // 4. DETAIL PESANAN ADMINISTRATOR
    // ======================================================

    // GET /admin/orders/:orderNumber
    fastify.get<{
      Params: {
        orderNumber: string;
      };
    }>(
      "/:orderNumber",
      {
        preHandler,
        schema: schemaDetailPesanan,
      },
      controller.getAdminByOrderNumber,
    );

    // ======================================================
    // 5. MEMPERBARUI STATUS PESANAN
    // ======================================================

    // PATCH /admin/orders/:orderNumber/status
    fastify.patch<{
      Params: {
        orderNumber: string;
      };
    }>(
      "/:orderNumber/status",
      {
        preHandler,
        schema: schemaUbahStatusPesanan,
      },
      controller.updateStatus,
    );

    // ======================================================
    // 6. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route pesanan administrator berhasil didaftarkan.",
    );
  };
