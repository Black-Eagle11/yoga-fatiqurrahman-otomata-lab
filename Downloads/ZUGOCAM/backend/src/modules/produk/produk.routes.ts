import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import {
  daftarProdukSchema,
  detailProdukSchema,
} from "./produk.schema.js";

import { ProdukService } from "./produk.service.js";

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

const TAG_PRODUK = ["Produk"];

// ==========================================================
// SCHEMA DAFTAR PRODUK
// ==========================================================

// GET /api/v1/products
const schemaDaftarProduk: SchemaDokumentasi = {
  tags: TAG_PRODUK,
  summary: "Mengambil daftar produk",
  description:
    "Mengambil daftar katalog produk yang aktif dan tersedia untuk ditampilkan kepada pengunjung.",
};

// ==========================================================
// SCHEMA DETAIL PRODUK
// ==========================================================

// GET /api/v1/products/:slug
const schemaDetailProduk: SchemaDokumentasi = {
  tags: TAG_PRODUK,
  summary: "Mengambil detail produk",
  description:
    "Mengambil informasi detail produk aktif berdasarkan slug produk.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["slug"],

    properties: {
      slug: {
        type: "string",
        minLength: 1,
        description: "Slug unik produk yang ingin ditampilkan.",
      },
    },
  },
};

// ==========================================================
// ROUTE KATALOG PRODUK PUBLIK
// ==========================================================

// Mendaftarkan route katalog produk publik.
const produkRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI SERVICE
  // ========================================================

  // Menginisialisasi service produk.
  const service = new ProdukService(fastify.prisma);

  // ========================================================
  // 2. DAFTAR PRODUK
  // ========================================================

  // GET /api/v1/products
  // Mengambil daftar produk aktif.
  fastify.get(
    "/",
    {
      schema: schemaDaftarProduk,
    },
    async (request, reply) => {
      // Memvalidasi query menggunakan Zod.
      const query = daftarProdukSchema.parse(request.query);

      // Mengambil daftar produk melalui service.
      const hasil = await service.daftar(query);

      return reply.code(200).send({
        success: true,
        message: "Daftar produk berhasil diambil.",
        data: hasil.items,
        meta: hasil.meta,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 3. DETAIL PRODUK
  // ========================================================

  // GET /api/v1/products/:slug
  // Mengambil detail produk aktif.
  fastify.get<{ Params: { slug: string } }>(
    "/:slug",
    {
      schema: schemaDetailProduk,
    },
    async (request, reply) => {
      // Memvalidasi parameter menggunakan Zod.
      const params = detailProdukSchema.parse(request.params);

      // Mengambil detail produk melalui service.
      const produk = await service.detail(params.slug);

      return reply.code(200).send({
        success: true,
        message: "Detail produk berhasil diambil.",
        data: {
          product: produk,
        },
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 4. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route katalog produk publik berhasil didaftarkan.",
  );
};

export default produkRoutes;
