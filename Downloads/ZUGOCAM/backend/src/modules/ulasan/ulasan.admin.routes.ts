import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { authorize } from "../../shared/hooks/authorize.js";

import { UlasanRepository } from "./ulasan.repository.js";

import { UlasanService } from "./ulasan.service.js";

import { createUlasanController } from "./ulasan.controller.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

// Metadata tambahan untuk dokumentasi Swagger.
type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
  security?: Array<Record<string, string[]>>;
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_ULASAN_ADMIN = ["Admin - Ulasan"];

// ==========================================================
// SCHEMA DAFTAR ULASAN ADMIN
// ==========================================================

// GET /admin/reviews
const schemaDaftarUlasanAdmin: SchemaDokumentasi = {
  tags: TAG_ULASAN_ADMIN,
  summary: "Mengambil daftar ulasan administrator",
  description:
    "Mengambil seluruh ulasan produk dengan dukungan pagination, pencarian, filter produk, rating, dan status publikasi.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  querystring: {
    type: "object",
    additionalProperties: false,

    properties: {
      page: {
        type: "integer",
        minimum: 1,
        maximum: 1_000_000,
        default: 1,
        description: "Nomor halaman ulasan.",
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 100,
        default: 10,
        description: "Jumlah ulasan dalam satu halaman.",
      },

      search: {
        type: "string",
        maxLength: 100,
        description:
          "Pencarian berdasarkan judul, komentar, produk, SKU, pelanggan, email, atau nomor pesanan.",
      },

      productId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
        description: "Filter berdasarkan ID produk.",
      },

      rating: {
        type: "integer",
        minimum: 1,
        maximum: 5,
        description: "Filter berdasarkan rating produk.",
      },

      isPublished: {
        type: "boolean",
        description: "Filter berdasarkan status publikasi.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER ULASAN
// ==========================================================

// Parameter ID ulasan yang digunakan bersama.
const schemaParamsUlasan = {
  type: "object",
  additionalProperties: false,

  required: ["reviewId"],

  properties: {
    reviewId: {
      type: "string",
      minLength: 1,
      maxLength: 30,
      description: "ID unik ulasan produk.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DETAIL ULASAN ADMIN
// ==========================================================

// GET /admin/reviews/:reviewId
const schemaDetailUlasanAdmin: SchemaDokumentasi = {
  tags: TAG_ULASAN_ADMIN,
  summary: "Mengambil detail ulasan administrator",
  description:
    "Mengambil informasi lengkap ulasan, produk, pelanggan, dan item pesanan sebagai bukti pembelian.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  params: schemaParamsUlasan,
};

// ==========================================================
// SCHEMA MODERASI PUBLIKASI ULASAN
// ==========================================================

// PATCH /admin/reviews/:reviewId/publication
const schemaUbahPublikasiUlasan: SchemaDokumentasi = {
  tags: TAG_ULASAN_ADMIN,
  summary: "Mengubah status publikasi ulasan",
  description:
    "Mempublikasikan atau menyembunyikan ulasan produk tanpa menghapus data ulasan.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  params: schemaParamsUlasan,

  body: {
    type: "object",
    additionalProperties: false,

    required: ["isPublished"],

    properties: {
      isPublished: {
        type: "boolean",
        description:
          "True untuk mempublikasikan dan false untuk menyembunyikan ulasan.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PENGHAPUSAN ULASAN ADMIN
// ==========================================================

// DELETE /admin/reviews/:reviewId
const schemaHapusUlasanAdmin: SchemaDokumentasi = {
  tags: TAG_ULASAN_ADMIN,
  summary: "Menghapus ulasan produk",
  description:
    "Menghapus ulasan produk yang dipilih administrator.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  params: schemaParamsUlasan,
};

// ==========================================================
// ROUTE ULASAN ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh REST API ulasan administrator.
export const ulasanAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    // Menginisialisasi repository ulasan.
    const repository = new UlasanRepository(
      fastify.prisma,
    );

    // Menginisialisasi service ulasan.
    const service = new UlasanService(repository);

    // Menginisialisasi controller ulasan.
    const controller = createUlasanController(service);

    // ======================================================
    // 2. MIDDLEWARE AUTENTIKASI DAN OTORISASI
    // ======================================================

    // Memastikan pengguna sudah login dan memiliki role ADMIN.
    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 3. DAFTAR ULASAN ADMINISTRATOR
    // ======================================================

    // GET /admin/reviews
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarUlasanAdmin,
      },
      controller.daftarAdmin,
    );

    // ======================================================
    // 4. DETAIL ULASAN ADMINISTRATOR
    // ======================================================

    // GET /admin/reviews/:reviewId
    fastify.get<{
      Params: {
        reviewId: string;
      };
    }>(
      "/:reviewId",
      {
        preHandler,
        schema: schemaDetailUlasanAdmin,
      },
      controller.detailAdmin,
    );

    // ======================================================
    // 5. MODERASI PUBLIKASI ULASAN
    // ======================================================

    // PATCH /admin/reviews/:reviewId/publication
    fastify.patch<{
      Params: {
        reviewId: string;
      };
    }>(
      "/:reviewId/publication",
      {
        preHandler,
        schema: schemaUbahPublikasiUlasan,
      },
      controller.ubahPublikasiAdmin,
    );

    // ======================================================
    // 6. MENGHAPUS ULASAN ADMINISTRATOR
    // ======================================================

    // DELETE /admin/reviews/:reviewId
    fastify.delete<{
      Params: {
        reviewId: string;
      };
    }>(
      "/:reviewId",
      {
        preHandler,
        schema: schemaHapusUlasanAdmin,
      },
      controller.hapusAdmin,
    );

    // ======================================================
    // 7. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route ulasan administrator berhasil didaftarkan.",
    );
  };

export default ulasanAdminRoutesPlugin;
