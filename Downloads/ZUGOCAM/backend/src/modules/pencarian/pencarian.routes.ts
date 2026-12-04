import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { PencarianService } from "./pencarian.service.js";

import {
  pencarianQuerySchema,
  saranPencarianQuerySchema,
} from "./pencarian.schema.js";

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

const TAG_PENCARIAN = ["Pencarian"];

// ==========================================================
// SCHEMA SARAN PENCARIAN
// ==========================================================

// GET /search/suggestions?q=kamera
const schemaSaranPencarian: SchemaDokumentasi = {
  tags: TAG_PENCARIAN,
  summary: "Mengambil saran pencarian produk",
  description:
    "Mengambil rekomendasi atau saran kata kunci pencarian berdasarkan teks yang dimasukkan pengguna.",

  querystring: {
    type: "object",

    properties: {
      q: {
        type: "string",
        description: "Kata kunci untuk mendapatkan saran pencarian.",
      },
    },
  },

  response: {
    400: {
      description: "Parameter saran pencarian tidak valid.",
      type: "object",
      properties: {
        success: {
          type: "boolean",
          const: false,
        },
        message: {
          type: "string",
        },
        errors: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: {
                type: "string",
              },
              message: {
                type: "string",
              },
            },
          },
        },
      },
    },
  },
};

// ==========================================================
// SCHEMA PENCARIAN PRODUK
// ==========================================================

// GET /search?q=kamera&page=1&limit=12
const schemaPencarianProduk: SchemaDokumentasi = {
  tags: TAG_PENCARIAN,
  summary: "Melakukan pencarian produk",
  description:
    "Mencari produk berdasarkan kata kunci dan menampilkan hasil pencarian dengan dukungan pagination.",

  querystring: {
    type: "object",

    properties: {
      q: {
        type: "string",
        description: "Kata kunci pencarian produk.",
      },

      page: {
        type: "integer",
        description: "Nomor halaman hasil pencarian.",
      },

      limit: {
        type: "integer",
        description: "Jumlah produk yang ditampilkan dalam satu halaman.",
      },
    },
  },

  response: {
    400: {
      description: "Parameter pencarian tidak valid.",
      type: "object",
      properties: {
        success: {
          type: "boolean",
          const: false,
        },
        message: {
          type: "string",
        },
        errors: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: {
                type: "string",
              },
              message: {
                type: "string",
              },
            },
          },
        },
      },
    },
  },
};

// ==========================================================
// ROUTE PENCARIAN PRODUK
// ==========================================================

// Mendaftarkan seluruh endpoint pencarian produk.
const pencarianRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI SERVICE
  // ========================================================

  // Menginisialisasi service pencarian produk.
  const pencarianService = new PencarianService();

  // ========================================================
  // 2. SARAN PENCARIAN
  // ========================================================

  // GET /search/suggestions?q=kamera
  fastify.get(
    "/suggestions",
    {
      schema: schemaSaranPencarian,
    },
    async (request, reply) => {
      // Memvalidasi query menggunakan Zod.
      const validasi = saranPencarianQuerySchema.safeParse(
        request.query,
      );

      // Mengembalikan detail kesalahan validasi.
      if (!validasi.success) {
        return reply.code(400).send({
          success: false,
          message: "Parameter saran pencarian tidak valid.",
          errors: validasi.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      // Mengambil saran pencarian melalui service.
      const hasil = await pencarianService.saran(validasi.data);

      return reply.code(200).send({
        success: true,
        message: "Saran pencarian berhasil diambil.",
        ...hasil,
      });
    },
  );

  // ========================================================
  // 3. PENCARIAN PRODUK
  // ========================================================

  // GET /search?q=kamera&page=1&limit=12
  fastify.get(
    "/",
    {
      schema: schemaPencarianProduk,
    },
    async (request, reply) => {
      // Memvalidasi query menggunakan Zod.
      const validasi = pencarianQuerySchema.safeParse(
        request.query,
      );

      // Mengembalikan detail kesalahan validasi.
      if (!validasi.success) {
        return reply.code(400).send({
          success: false,
          message: "Parameter pencarian tidak valid.",
          errors: validasi.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      // Melakukan pencarian produk melalui service.
      const hasil = await pencarianService.cari(validasi.data);

      return reply.code(200).send({
        success: true,
        message: "Pencarian produk berhasil.",
        ...hasil,
      });
    },
  );

  // ========================================================
  // 4. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route pencarian produk berhasil didaftarkan.",
  );

  done();
};

export default pencarianRoutes;
