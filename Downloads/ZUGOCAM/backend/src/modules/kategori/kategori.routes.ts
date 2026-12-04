import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import {
  daftarKategoriSchema,
  kategoriSlugSchema,
} from "./kategori.schema.js";

import { KategoriService } from "./kategori.service.js";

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

const TAG_KATEGORI = ["Kategori"];

// ==========================================================
// SCHEMA DAFTAR KATEGORI
// ==========================================================

// GET /api/v1/categories
const schemaDaftarKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI,
  summary: "Mengambil daftar kategori",
  description:
    "Mengambil daftar kategori produk yang tersedia untuk ditampilkan kepada pengunjung.",
};

// ==========================================================
// SCHEMA DETAIL KATEGORI
// ==========================================================

// GET /api/v1/categories/:slug
const schemaDetailKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI,
  summary: "Mengambil detail kategori",
  description:
    "Mengambil informasi detail kategori berdasarkan slug kategori.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["slug"],

    properties: {
      slug: {
        type: "string",
        description: "Slug kategori yang ingin ditampilkan.",
      },
    },
  },
};

// ==========================================================
// ROUTE KATEGORI PUBLIK
// ==========================================================

// Mendaftarkan seluruh route kategori publik.
const kategoriRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI SERVICE
  // ========================================================

  // Menginisialisasi service kategori.
  const service = new KategoriService(fastify.prisma);

  // ========================================================
  // 2. DAFTAR KATEGORI
  // ========================================================

  // GET /api/v1/categories
  // Mengambil daftar kategori.
  fastify.get(
    "/",
    {
      schema: schemaDaftarKategori,
    },
    async (request, reply) => {
      // Memvalidasi query menggunakan Zod.
      const query = daftarKategoriSchema.parse(request.query);

      // Mengambil daftar kategori melalui service.
      const hasil = await service.daftar(query);

      return reply.code(200).send({
        success: true,
        data: hasil.items,
        meta: hasil.meta,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 3. DETAIL KATEGORI
  // ========================================================

  // GET /api/v1/categories/:slug
  // Mengambil detail kategori.
  fastify.get<{ Params: { slug: string } }>(
    "/:slug",
    {
      schema: schemaDetailKategori,
    },
    async (request, reply) => {
      // Memvalidasi parameter menggunakan Zod.
      const params = kategoriSlugSchema.parse(request.params);

      // Mengambil detail kategori melalui service.
      const kategori = await service.detail(params);

      return reply.code(200).send({
        success: true,
        data: {
          category: kategori,
        },
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 4. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route kategori publik berhasil didaftarkan.",
  );

  done();
};

export default kategoriRoutes;
