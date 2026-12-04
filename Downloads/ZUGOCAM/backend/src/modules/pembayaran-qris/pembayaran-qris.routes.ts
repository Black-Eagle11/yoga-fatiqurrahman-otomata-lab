
import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { StokRepository } from "../stok/stok.repository.js";
import { StokService } from "../stok/stok.service.js";

import { PembayaranQrisRepository } from "./pembayaran-qris.repository.js";

import { PembayaranQrisService } from "./pembayaran-qris.service.js";

import { PembayaranQrisController } from "./pembayaran-qris.controller.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// SCHEMA INSTRUKSI PEMBAYARAN QRIS
// ==========================================================

const schemaInstruksiPembayaranQris: SchemaDokumentasi = {
  tags: ["Pembayaran QRIS"],

  summary: "Mengambil instruksi pembayaran QRIS",

  description:
    "Mengambil gambar QRIS merchant resmi dan nominal pembayaran untuk pesanan milik pengguna yang sedang login.",

  params: {
    type: "object",

    additionalProperties: false,

    required: ["orderNumber"],

    properties: {
      orderNumber: {
        type: "string",
        minLength: 1,
        maxLength: 40,
      },
    },
  },

  response: {
    200: {
      description: "Instruksi pembayaran berhasil diambil.",

      type: "object",

      properties: {
        success: {
          type: "boolean",
        },

        message: {
          type: "string",
        },

        data: {
          type: "object",
          additionalProperties: true,
        },

        requestId: {
          type: "string",
        },
      },
    },
  },
};

// ==========================================================
// ROUTE PEMBAYARAN QRIS PELANGGAN
// ==========================================================

// Mendaftarkan seluruh route pembayaran QRIS pelanggan.
const pembayaranQrisRoutes: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI REPOSITORY
    // ======================================================

    const repository =
      new PembayaranQrisRepository(
        fastify.prisma,
      );

    // ======================================================
    // 2. INISIALISASI MANAJEMEN STOK
    // ======================================================

    // Menggunakan repository dan service stok yang sudah ada.
    const stokRepository =
      new StokRepository(fastify.prisma);

    const stokService =
      new StokService(
        stokRepository,
        fastify.prisma,
      );

    // ======================================================
    // 3. INISIALISASI SERVICE QRIS
    // ======================================================

    const service =
      new PembayaranQrisService(
        repository,
        fastify.storage,
        stokService,
      );

    // ======================================================
    // 4. INISIALISASI CONTROLLER
    // ======================================================

    const controller =
      new PembayaranQrisController(service);

    // ======================================================
    // 5. AUTENTIKASI PELANGGAN
    // ======================================================

    const preHandler = [
      authenticate,
    ];

    // ======================================================
    // 6. INSTRUKSI PEMBAYARAN QRIS
    // ======================================================

    // GET /payments/qris/:orderNumber
    fastify.get<{
      Params: {
        orderNumber: string;
      };
    }>(
      "/:orderNumber",

      {
        preHandler,

        schema: schemaInstruksiPembayaranQris,
      },

      controller.ambilInstruksiPembayaran.bind(
        controller,
      ),
    );

    // ======================================================
    // 7. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route pembayaran QRIS pelanggan berhasil didaftarkan.",
    );
  };

// ==========================================================
// EKSPOR DEFAULT
// ==========================================================

export default pembayaranQrisRoutes;
