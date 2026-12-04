import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { NewsletterRepository } from "./newsletter.repository.js";
import { NewsletterService } from "./newsletter.service.js";
import { NewsletterController } from "./newsletter.controller.js";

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

const TAG_NEWSLETTER = ["Newsletter"];

// ==========================================================
// SCHEMA PENDAFTARAN NEWSLETTER
// ==========================================================

// POST /newsletter
const schemaLanggananNewsletter: SchemaDokumentasi = {
  tags: TAG_NEWSLETTER,
  summary: "Mendaftarkan langganan newsletter",
  description:
    "Mendaftarkan alamat email pengguna untuk menerima informasi, berita, dan pembaruan dari ZUGOCAM.",
};

// ==========================================================
// ROUTE NEWSLETTER
// ==========================================================

// Registrasi seluruh endpoint newsletter.
const newsletterRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository newsletter.
  const repository = new NewsletterRepository(fastify.prisma);

  // Menginisialisasi service newsletter.
  const service = new NewsletterService(repository);

  // Menginisialisasi controller newsletter.
  const controller = new NewsletterController(service);

  // ========================================================
  // 2. PENDAFTARAN NEWSLETTER
  // ========================================================

  // POST /newsletter
  fastify.post(
    "/",
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "15 minutes",
        },
      },

      schema: schemaLanggananNewsletter,
    },
    controller.langganan.bind(controller),
  );

  // ========================================================
  // 3. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route newsletter berhasil didaftarkan.",
  );

  done();
};

export default newsletterRoutes;
