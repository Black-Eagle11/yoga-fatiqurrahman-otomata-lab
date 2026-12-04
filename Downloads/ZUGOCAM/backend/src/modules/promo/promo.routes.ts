import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { PromoRepository } from "./promo.repository.js";
import { PromoService } from "./promo.service.js";
import { PromoController } from "./promo.controller.js";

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

const TAG_PROMO = ["Promo"];

// ==========================================================
// SCHEMA DAFTAR PROMO PUBLIK
// ==========================================================

// GET /promos
const schemaDaftarPromo: SchemaDokumentasi = {
  tags: TAG_PROMO,
  summary: "Mengambil daftar promo publik",
  description:
    "Mengambil daftar promo yang disediakan untuk ditampilkan kepada pengguna melalui katalog promo publik.",
};

// ==========================================================
// SCHEMA VALIDASI KODE PROMO
// ==========================================================

// POST /promos/validate
const schemaValidasiKodePromo: SchemaDokumentasi = {
  tags: TAG_PROMO,
  summary: "Memvalidasi kode promo",
  description:
    "Memeriksa validitas kode promo melalui layanan promo sebelum digunakan dalam proses transaksi.",
};

// ==========================================================
// ROUTE PROMO PUBLIK
// ==========================================================

// Mendaftarkan seluruh route promo publik.
const promoRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository promo.
  const repository = new PromoRepository(fastify.prisma);

  // Menginisialisasi service promo.
  const service = new PromoService(repository);

  // Menginisialisasi controller promo.
  const controller = new PromoController(service);

  // ========================================================
  // 2. DAFTAR PROMO PUBLIK
  // ========================================================

  // GET /promos
  fastify.get(
    "/",
    {
      schema: schemaDaftarPromo,
    },
    controller.daftarPublik.bind(controller),
  );

  // ========================================================
  // 3. VALIDASI KODE PROMO
  // ========================================================

  // POST /promos/validate
  fastify.post(
    "/validate",
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: "1 minute",
        },
      },

      schema: schemaValidasiKodePromo,
    },
    controller.validasiKode.bind(controller),
  );

  // ========================================================
  // 4. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route promo publik berhasil didaftarkan.",
  );

  done();
};

export default promoRoutes;
