import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { PembayaranRepository } from "./pembayaran.repository.js";
import { PembayaranService } from "./pembayaran.service.js";
import { PembayaranController } from "./pembayaran.controller.js";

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

const TAG_WEBHOOK_PEMBAYARAN = ["Webhook Pembayaran"];

// ==========================================================
// SCHEMA WEBHOOK PEMBAYARAN
// ==========================================================

// POST /payments/webhook
const schemaWebhookPembayaran: SchemaDokumentasi = {
  tags: TAG_WEBHOOK_PEMBAYARAN,
  summary: "Menerima notifikasi webhook pembayaran",
  description:
    "Menerima notifikasi perubahan status transaksi dari penyedia layanan pembayaran dan meneruskannya ke controller untuk diproses.",
};

// ==========================================================
// ROUTE WEBHOOK PEMBAYARAN
// ==========================================================

// Mendaftarkan endpoint webhook pembayaran.
const webhookRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository pembayaran.
  const repository = new PembayaranRepository(fastify.prisma);

  // Menginisialisasi service pembayaran.
  const service = new PembayaranService(repository);

  // Menginisialisasi controller pembayaran.
  const controller = new PembayaranController(service);

  // ========================================================
  // 2. WEBHOOK PEMBAYARAN
  // ========================================================

  // POST /payments/webhook
  fastify.post(
    "/payments/webhook",
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: "1 minute",
        },
      },

      schema: schemaWebhookPembayaran,
    },
    controller.prosesWebhook.bind(controller),
  );

  // ========================================================
  // 3. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Webhook pembayaran berhasil didaftarkan.",
  );

  done();
};

export default webhookRoutes;
