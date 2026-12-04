
import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { PerbandinganProdukService } from "./perbandingan-produk.service.js";

import {
  perbandinganProdukQuerySchema,
} from "./perbandingan-produk.schema.js";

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

const TAG_PERBANDINGAN_PRODUK: string[] = [
  "Perbandingan Produk",
];

// ==========================================================
// SCHEMA PERBANDINGAN PRODUK
// ==========================================================

// GET /product-comparison?ids=produk1,produk2

const schemaPerbandinganProduk: SchemaDokumentasi = {
  tags: TAG_PERBANDINGAN_PRODUK,

  summary: "Membandingkan beberapa produk",

  description:
    "Membandingkan dua sampai empat produk aktif berdasarkan informasi katalog, harga, stok, kategori, dimensi, masa garansi, dan spesifikasi produk. Urutan produk mengikuti urutan ID yang dikirimkan melalui query parameter ids.",

  querystring: {
    type: "object",
    additionalProperties: false,

    required: ["ids"],

    properties: {
      ids: {
        type: "string",
        minLength: 1,
        maxLength: 123,

        description:
          "Daftar 2 sampai 4 ID produk yang dipisahkan dengan koma.",
      },
    },
  },
};

// ==========================================================
// ROUTE PERBANDINGAN PRODUK
// ==========================================================

const perbandinganProdukRoutes: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI SERVICE
    // ======================================================

    const service = new PerbandinganProdukService(
      fastify.prisma,
    );

    // ======================================================
    // 2. MELAKUKAN PERBANDINGAN PRODUK
    // ======================================================

    // GET /product-comparison?ids=produk1,produk2
    fastify.get(
      "/",
      {
        schema: schemaPerbandinganProduk,
      },

      async (request, reply) => {
        // Memvalidasi query menggunakan Zod.
        const validasi =
          perbandinganProdukQuerySchema.safeParse(
            request.query,
          );

        // Mengembalikan detail kesalahan validasi.
        if (!validasi.success) {
          return reply.code(400).send({
            success: false,

            message:
              "Parameter perbandingan produk tidak valid.",

            errors: validasi.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),

            requestId: request.id,
          });
        }

        // Melakukan perbandingan melalui service.
        const hasil = await service.bandingkan(
          validasi.data,
        );

        return reply.code(200).send({
          success: true,

          message:
            "Perbandingan produk berhasil dilakukan.",

          data: hasil,

          requestId: request.id,
        });
      },
    );

    // ======================================================
    // 3. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route perbandingan produk berhasil didaftarkan.",
    );
  };

export default perbandinganProdukRoutes;
