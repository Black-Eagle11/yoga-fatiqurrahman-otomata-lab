
import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { authorize } from "../../shared/hooks/authorize.js";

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
  consumes?: string[];
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_PEMBAYARAN_QRIS_ADMIN = [
  "Admin - Pembayaran QRIS",
];

// ==========================================================
// SCHEMA KONFIGURASI QRIS ADMIN
// ==========================================================

// GET /admin/payments/qris/configuration
const schemaAmbilKonfigurasiQris: SchemaDokumentasi = {
  tags: TAG_PEMBAYARAN_QRIS_ADMIN,

  summary: "Mengambil konfigurasi QRIS merchant",

  description:
    "Mengambil konfigurasi QRIS statis merchant yang digunakan untuk pembayaran pelanggan.",
};

// ==========================================================
// SCHEMA PEMBARUAN KONFIGURASI QRIS
// ==========================================================

// PATCH /admin/payments/qris/configuration
const schemaUbahKonfigurasiQris: SchemaDokumentasi = {
  tags: TAG_PEMBAYARAN_QRIS_ADMIN,

  summary: "Memperbarui konfigurasi QRIS merchant",

  body: {
    type: "object",

    additionalProperties: false,

    minProperties: 1,

    properties: {
      merchantName: {
        type: "string",
        minLength: 2,
        maxLength: 120,
      },

      providerName: {
        type: ["string", "null"],
        maxLength: 100,
      },

      instructions: {
        type: ["string", "null"],
        maxLength: 5000,
      },

      isActive: {
        type: "boolean",
      },
    },
  },
};

// ==========================================================
// SCHEMA UPLOAD GAMBAR QRIS
// ==========================================================

// POST /admin/payments/qris/configuration/image
const schemaUnggahGambarQris: SchemaDokumentasi = {
  tags: TAG_PEMBAYARAN_QRIS_ADMIN,

  summary: "Mengunggah atau mengganti gambar QRIS merchant",

  description:
    "Mengunggah gambar QRIS resmi merchant dalam format PNG, JPEG, atau WEBP.",

  consumes: ["multipart/form-data"],

  body: {
    type: "object",

    additionalProperties: false,

    required: ["file"],

    properties: {
      file: {
        type: "string",
        format: "binary",
        description:
          "Gambar QRIS resmi merchant dalam format PNG, JPEG, atau WEBP.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER PEMBAYARAN QRIS
// ==========================================================

// POST /admin/payments/qris/:paymentId/verify
const schemaParameterPembayaranQris: SchemaDokumentasi = {
  tags: TAG_PEMBAYARAN_QRIS_ADMIN,

  summary: "Parameter verifikasi pembayaran QRIS",

  params: {
    type: "object",

    additionalProperties: false,

    required: ["paymentId"],

    properties: {
      paymentId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },

  body: {
    type: "object",

    additionalProperties: false,

    properties: {
      transactionReference: {
        type: "string",
        minLength: 1,
        maxLength: 191,
      },
    },
  },
};

// ==========================================================
// FACTORY ROUTE QRIS ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh route pembayaran QRIS administrator.
export const pembayaranQrisAdminRoutesPlugin: FastifyPluginAsync =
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
    // 5. AUTENTIKASI DAN OTORISASI ADMIN
    // ======================================================

    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 6. MENGAMBIL KONFIGURASI QRIS
    // ======================================================

    // GET /admin/payments/qris/configuration
    fastify.get(
      "/configuration",

      {
        preHandler,

        schema: schemaAmbilKonfigurasiQris,
      },

      controller.ambilKonfigurasiAdmin.bind(
        controller,
      ),
    );

    // ======================================================
    // 7. MEMPERBARUI INFORMASI QRIS
    // ======================================================

    // PATCH /admin/payments/qris/configuration
    fastify.patch(
      "/configuration",

      {
        preHandler,

        schema: schemaUbahKonfigurasiQris,
      },

      controller.ubahKonfigurasiAdmin.bind(
        controller,
      ),
    );

    // ======================================================
    // 8. MENGUNGGAH GAMBAR QRIS
    // ======================================================

    // POST /admin/payments/qris/configuration/image
    fastify.post(
      "/configuration/image",

      {
        preHandler,

        schema: schemaUnggahGambarQris,
      },

      controller.unggahGambarQris.bind(
        controller,
      ),
    );

    // ======================================================
    // 9. VERIFIKASI PEMBAYARAN QRIS
    // ======================================================

    // POST /admin/payments/qris/:paymentId/verify
    fastify.post<{
      Params: {
        paymentId: string;
      };
    }>(
      "/:paymentId/verify",

      {
        preHandler,

        schema: schemaParameterPembayaranQris,
      },

      controller.verifikasiPembayaran.bind(
        controller,
      ),
    );

    // ======================================================
    // 10. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route pembayaran QRIS administrator berhasil didaftarkan.",
    );
  };

// ==========================================================
// EKSPOR DEFAULT
// ==========================================================

export default pembayaranQrisAdminRoutesPlugin;
