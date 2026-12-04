import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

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

const TAG_ULASAN = ["Ulasan Produk"];

// ==========================================================
// SCHEMA DAFTAR ULASAN PRODUK
// ==========================================================

// GET /reviews/products/:productId
const schemaDaftarUlasanProduk: SchemaDokumentasi = {
  tags: TAG_ULASAN,
  summary: "Mengambil daftar ulasan produk",
  description:
    "Mengambil ulasan produk yang sudah dipublikasikan, termasuk rata-rata rating, jumlah ulasan, dan distribusi rating.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["productId"],

    properties: {
      productId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
        description: "ID produk yang ingin dilihat ulasannya.",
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
        default: 1,
        description: "Nomor halaman ulasan.",
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 30,
        default: 10,
        description: "Jumlah ulasan per halaman.",
      },
    },
  },
};

// ==========================================================
// SCHEMA DAFTAR ULASAN PELANGGAN
// ==========================================================

// GET /reviews/me
const schemaDaftarUlasanSaya: SchemaDokumentasi = {
  tags: TAG_ULASAN,
  summary: "Mengambil ulasan milik pelanggan",
  description:
    "Mengambil daftar ulasan yang dibuat oleh pelanggan yang sedang login.",

  security: [
    {
      cookieAuth: [],
    },
  ],
};

// ==========================================================
// SCHEMA PEMBUATAN ULASAN
// ==========================================================

// POST /reviews
const schemaBuatUlasan: SchemaDokumentasi = {
  tags: TAG_ULASAN,
  summary: "Membuat ulasan produk",
  description:
    "Membuat ulasan berdasarkan item pesanan yang telah selesai dan menjadi milik pelanggan yang sedang login.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "orderItemId",
      "rating",
      "comment",
    ],

    properties: {
      orderItemId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
        description: "ID item pesanan sebagai bukti pembelian.",
      },

      rating: {
        type: "integer",
        minimum: 1,
        maximum: 5,
        description: "Rating produk dari 1 sampai 5.",
      },

      title: {
        type: ["string", "null"],
        minLength: 3,
        maxLength: 191,
        description: "Judul ulasan opsional.",
      },

      comment: {
        type: "string",
        minLength: 5,
        maxLength: 5000,
        description: "Isi ulasan produk.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER ULASAN
// ==========================================================

// Parameter ID ulasan.
const schemaParamsUlasan = {
  type: "object",
  additionalProperties: false,
  required: ["reviewId"],

  properties: {
    reviewId: {
      type: "string",
      minLength: 1,
      maxLength: 30,
      description: "ID ulasan yang ingin diproses.",
    },
  },
} as const;

// ==========================================================
// SCHEMA PEMBARUAN ULASAN
// ==========================================================

// PATCH /reviews/:reviewId
const schemaUbahUlasan: SchemaDokumentasi = {
  tags: TAG_ULASAN,
  summary: "Memperbarui ulasan produk",
  description:
    "Memperbarui rating, judul, atau komentar dari ulasan milik pelanggan yang sedang login.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  params: schemaParamsUlasan,

  body: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,

    properties: {
      rating: {
        type: "integer",
        minimum: 1,
        maximum: 5,
        description: "Rating baru dari 1 sampai 5.",
      },

      title: {
        type: ["string", "null"],
        minLength: 3,
        maxLength: 191,
        description: "Judul ulasan baru.",
      },

      comment: {
        type: "string",
        minLength: 5,
        maxLength: 5000,
        description: "Isi komentar baru.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PENGHAPUSAN ULASAN
// ==========================================================

// DELETE /reviews/:reviewId
const schemaHapusUlasan: SchemaDokumentasi = {
  tags: TAG_ULASAN,
  summary: "Menghapus ulasan produk",
  description:
    "Menghapus ulasan yang dimiliki oleh pelanggan yang sedang login.",

  security: [
    {
      cookieAuth: [],
    },
  ],

  params: schemaParamsUlasan,
};

// ==========================================================
// ROUTE ULASAN PELANGGAN
// ==========================================================

// Mendaftarkan seluruh REST API ulasan pelanggan.
export const ulasanRoutesPlugin: FastifyPluginAsync =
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

    // Middleware autentikasi pelanggan.
    const preHandler: preHandlerHookHandler[] = [
      authenticate,
    ];

    // ======================================================
    // 2. ULASAN PUBLIK PRODUK
    // ======================================================

    // GET /reviews/products/:productId
    fastify.get<{
      Params: {
        productId: string;
      };
    }>(
      "/products/:productId",
      {
        schema: schemaDaftarUlasanProduk,
      },
      controller.daftarPublik,
    );

    // ======================================================
    // 3. DAFTAR ULASAN PELANGGAN
    // ======================================================

    // GET /reviews/me
    fastify.get(
      "/me",
      {
        preHandler,
        schema: schemaDaftarUlasanSaya,
      },
      controller.daftarSaya,
    );

    // ======================================================
    // 4. MEMBUAT ULASAN
    // ======================================================

    // POST /reviews
    fastify.post(
      "/",
      {
        preHandler,
        schema: schemaBuatUlasan,
      },
      controller.buat,
    );

    // ======================================================
    // 5. MEMPERBARUI ULASAN
    // ======================================================

    // PATCH /reviews/:reviewId
    fastify.patch<{
      Params: {
        reviewId: string;
      };
    }>(
      "/:reviewId",
      {
        preHandler,
        schema: schemaUbahUlasan,
      },
      controller.ubah,
    );

    // ======================================================
    // 6. MENGHAPUS ULASAN
    // ======================================================

    // DELETE /reviews/:reviewId
    fastify.delete<{
      Params: {
        reviewId: string;
      };
    }>(
      "/:reviewId",
      {
        preHandler,
        schema: schemaHapusUlasan,
      },
      controller.hapus,
    );

    // ======================================================
    // 7. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route ulasan pelanggan berhasil didaftarkan.",
    );
  };

export default ulasanRoutesPlugin;
