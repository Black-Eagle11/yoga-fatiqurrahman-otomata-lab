import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { ArtikelRepository } from "./artikel.repository.js";
import { ArtikelService } from "./artikel.service.js";
import { ArtikelController } from "./artikel.controller.js";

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

const TAG_ARTIKEL = ["Artikel"];

// ==========================================================
// SCHEMA DAFTAR ARTIKEL PUBLIK
// ==========================================================

// GET /articles
const schemaDaftarArtikel: SchemaDokumentasi = {
  tags: TAG_ARTIKEL,
  summary: "Mengambil daftar artikel publik",
  description:
    "Mengambil daftar artikel yang tersedia untuk ditampilkan kepada pengunjung.",
};

// ==========================================================
// SCHEMA DAFTAR KATEGORI ARTIKEL
// ==========================================================

// GET /articles/categories
const schemaDaftarKategoriArtikel: SchemaDokumentasi = {
  tags: TAG_ARTIKEL,
  summary: "Mengambil daftar kategori artikel",
  description:
    "Mengambil daftar kategori yang digunakan untuk mengelompokkan artikel publik.",
};

// ==========================================================
// SCHEMA DETAIL ARTIKEL
// ==========================================================

// GET /articles/:slug
const schemaDetailArtikel: SchemaDokumentasi = {
  tags: TAG_ARTIKEL,
  summary: "Mengambil detail artikel",
  description:
    "Mengambil informasi detail artikel publik berdasarkan slug artikel.",

  params: {
    type: "object",
    additionalProperties: false,
    required: ["slug"],

    properties: {
      slug: {
        type: "string",
        minLength: 1,
        description: "Slug artikel yang ingin ditampilkan.",
      },
    },
  },
};

// ==========================================================
// ROUTE ARTIKEL PUBLIK
// ==========================================================

// Mendaftarkan seluruh route artikel publik.
const artikelRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository artikel.
  const repository = new ArtikelRepository(fastify.prisma);

  // Menginisialisasi service artikel.
  const service = new ArtikelService(repository);

  // Menginisialisasi controller artikel.
  const controller = new ArtikelController(service);

  // ========================================================
  // 2. DAFTAR ARTIKEL PUBLIK
  // ========================================================

  // GET /articles
  fastify.get(
    "/",
    {
      schema: schemaDaftarArtikel,
    },
    controller.daftarPublik.bind(controller),
  );

  // ========================================================
  // 3. DAFTAR KATEGORI ARTIKEL
  // ========================================================

  // GET /articles/categories
  // Route kategori harus berada sebelum route slug.
  fastify.get(
    "/categories",
    {
      schema: schemaDaftarKategoriArtikel,
    },
    controller.daftarKategori.bind(controller),
  );

  // ========================================================
  // 4. DETAIL ARTIKEL PUBLIK
  // ========================================================

  // GET /articles/:slug
  fastify.get<{ Params: { slug: string } }>(
    "/:slug",
    {
      schema: schemaDetailArtikel,
    },
    controller.detailPublik.bind(controller),
  );

  // ========================================================
  // 5. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route artikel publik berhasil didaftarkan.",
  );

  done();
};

export default artikelRoutes;
