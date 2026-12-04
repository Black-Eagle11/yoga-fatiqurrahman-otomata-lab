import { Buffer } from "node:buffer";

import type {
  FastifyInstance,
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { PengirimanWebhookController } from "./pengiriman.controller.js";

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

const TAG_WEBHOOK_PENGIRIMAN = [
  "Webhook Pengiriman",
];

// ==========================================================
// SCHEMA WEBHOOK BITESHIP
// ==========================================================

// POST /webhooks/biteship
const schemaWebhookBiteship: SchemaDokumentasi = {
  tags: TAG_WEBHOOK_PENGIRIMAN,

  summary: "Menerima webhook pengiriman Biteship",

  description:
    "Menerima event order.status, order.price, dan order.waybill_id dari Biteship. Delivery ID digunakan untuk mencegah pemrosesan event yang sama lebih dari satu kali.",
};

// ==========================================================
// PARSER BODY WEBHOOK
// ==========================================================

// Mengubah body menjadi string tanpa memandang bentuk data awal.
function konversiBodyKeString(
  body: string | Buffer,
): string {
  return Buffer.isBuffer(body)
    ? body.toString("utf8")
    : body;
}

// Memproses JSON webhook dan menangani body kosong.
function parseBodyWebhook(
  body: string | Buffer,
  done: (
    error: Error | null,
    value?: unknown,
  ) => void,
): void {
  const bodyText = konversiBodyKeString(body);

  // Biteship menggunakan body kosong untuk verifikasi endpoint.
  if (bodyText.trim().length === 0) {
    done(null, null);
    return;
  }

  try {
    const data: unknown = JSON.parse(bodyText);

    done(null, data);
  } catch {
    done(
      new Error(
        "Body webhook harus menggunakan format JSON yang valid.",
      ),
    );
  }
}

// Biteship mengirim request verifikasi dengan body kosong.
// Parser khusus ini tidak mengubah parser JSON di luar plugin.
function daftarkanParserWebhook(
  fastify: FastifyInstance,
): void {
  fastify.removeContentTypeParser("application/json");

  fastify.addContentTypeParser(
    "application/json",
    {
      parseAs: "string",
    },

    (_request, body, done) => {
      // Memastikan body selalu berupa string sebelum diproses.
      const bodyText = konversiBodyKeString(body);

      parseBodyWebhook(bodyText, done);
    },
  );
}

// ==========================================================
// ROUTE WEBHOOK BITESHIP
// ==========================================================

const pengirimanWebhookRoutes: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. PARSER BODY
    // ======================================================

    daftarkanParserWebhook(fastify);

    // ======================================================
    // 2. INISIALISASI CONTROLLER
    // ======================================================

    const controller = new PengirimanWebhookController(
      fastify.prisma,
    );

    // ======================================================
    // 3. ENDPOINT WEBHOOK BITESHIP
    // ======================================================

    // POST /webhooks/biteship
    fastify.post(
      "/biteship",
      {
        bodyLimit: 64 * 1024,

        config: {
          rateLimit: {
            max: 60,
            timeWindow: "1 minute",
          },
        },

        schema: schemaWebhookBiteship,
      },

      controller.prosesWebhook.bind(controller),
    );

    // ======================================================
    // 4. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route webhook Biteship berhasil didaftarkan.",
    );
  };

export default pengirimanWebhookRoutes;
