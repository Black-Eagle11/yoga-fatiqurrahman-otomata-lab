import type {
  FastifyPluginAsync,
  FastifyRequest,
  FastifySchema,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { authenticate } from "../../shared/hooks/authenticate.js";

import {
  buatPesananSchema,
  daftarPesananQuerySchema,
  referensiPesananParamsSchema,
} from "./pesanan.schema.js";

import { PesananService } from "./pesanan.service.js";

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

const TAG_PESANAN = ["Pesanan"];

// ==========================================================
// PENGAMBILAN IDENTITAS PENGGUNA
// ==========================================================

// Mengambil ID pengguna yang sudah terautentikasi.
function ambilUserId(request: FastifyRequest): string {
  const userId = request.user?.sub;

  if (
    typeof userId !== "string" ||
    userId.trim().length === 0
  ) {
    throw new AppError(
      "Identitas pengguna tidak valid.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  return userId;
}

// ==========================================================
// SCHEMA PEMBUATAN PESANAN
// ==========================================================

// POST /orders
const schemaBuatPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN,
  summary: "Membuat pesanan baru",
  description:
    "Membuat pesanan baru berdasarkan data checkout pengguna yang sedang login. Data checkout divalidasi menggunakan skema Zod sebelum diproses oleh layanan pesanan.",
};

// ==========================================================
// SCHEMA DAFTAR PESANAN
// ==========================================================

// GET /orders
const schemaDaftarPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN,
  summary: "Mengambil daftar pesanan pelanggan",
  description:
    "Mengambil daftar pesanan milik pengguna yang sedang login. Parameter pencarian dan pagination divalidasi menggunakan skema Zod.",
};

// ==========================================================
// SCHEMA PARAMETER REFERENSI PESANAN
// ==========================================================

// Schema parameter referensi pesanan yang digunakan bersama.
const schemaParamsReferensiPesanan = {
  type: "object",
  additionalProperties: false,

  required: ["reference"],

  properties: {
    reference: {
      type: "string",
      description: "Referensi unik pesanan pelanggan.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DETAIL PESANAN
// ==========================================================

// GET /orders/:reference
const schemaDetailPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN,
  summary: "Mengambil detail pesanan pelanggan",
  description:
    "Mengambil detail pesanan berdasarkan referensi pesanan milik pengguna yang sedang login.",
  params: schemaParamsReferensiPesanan,
};

// ==========================================================
// SCHEMA PEMBATALAN PESANAN
// ==========================================================

// PATCH /orders/:reference/cancel
const schemaBatalkanPesanan: SchemaDokumentasi = {
  tags: TAG_PESANAN,
  summary: "Membatalkan pesanan pelanggan",
  description:
    "Membatalkan pesanan milik pengguna yang sedang login sesuai aturan pembatalan pesanan pada layanan pesanan.",
  params: schemaParamsReferensiPesanan,
};

// ==========================================================
// ROUTE PESANAN PELANGGAN
// ==========================================================

// Mendaftarkan REST API pesanan pelanggan.
const pesananRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI SERVICE
  // ========================================================

  // Menginisialisasi service pesanan.
  const service = new PesananService(fastify.prisma);

  // Memastikan seluruh endpoint memerlukan autentikasi.
  const preHandler = [authenticate];

  // ========================================================
  // 2. MEMBUAT PESANAN
  // ========================================================

  // POST /orders
  // Membuat pesanan baru.
  fastify.post(
    "/",
    {
      preHandler,
      schema: schemaBuatPesanan,
    },
    async (request, reply) => {
      // Memvalidasi data checkout menggunakan Zod.
      const validasi = buatPesananSchema.safeParse(request.body);

      if (!validasi.success) {
        throw new AppError(
          "Data checkout tidak valid.",
          {
            statusCode: 400,
            code: "ORDER_VALIDATION_ERROR",
            details: validasi.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          },
        );
      }

      // Mengambil identitas pengguna yang terautentikasi.
      const userId = ambilUserId(request);

      // Membuat pesanan melalui service.
      const hasil = await service.buat(
        userId,
        validasi.data,
      );

      return reply.code(201).send({
        success: true,
        message: "Pesanan berhasil dibuat.",
        data: hasil,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 3. DAFTAR PESANAN PELANGGAN
  // ========================================================

  // GET /orders
  // Mengambil daftar pesanan milik pelanggan.
  fastify.get(
    "/",
    {
      preHandler,
      schema: schemaDaftarPesanan,
    },
    async (request, reply) => {
      // Memvalidasi parameter query menggunakan Zod.
      const validasi = daftarPesananQuerySchema.safeParse(
        request.query,
      );

      if (!validasi.success) {
        throw new AppError(
          "Parameter daftar pesanan tidak valid.",
          {
            statusCode: 400,
            code: "ORDER_QUERY_VALIDATION_ERROR",
            details: validasi.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          },
        );
      }

      // Mengambil identitas pengguna yang terautentikasi.
      const userId = ambilUserId(request);

      // Mengambil daftar pesanan melalui service.
      const hasil = await service.daftar(
        userId,
        validasi.data,
      );

      return reply.code(200).send({
        success: true,
        message: "Daftar pesanan berhasil diambil.",
        data: hasil.data,
        meta: hasil.meta,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 4. DETAIL PESANAN PELANGGAN
  // ========================================================

  // GET /orders/:reference
  // Mengambil detail pesanan milik pelanggan.
  fastify.get<{
    Params: {
      reference: string;
    };
  }>(
    "/:reference",
    {
      preHandler,
      schema: schemaDetailPesanan,
    },
    async (request, reply) => {
      // Memvalidasi parameter referensi menggunakan Zod.
      const validasi = referensiPesananParamsSchema.safeParse(
        request.params,
      );

      if (!validasi.success) {
        throw new AppError(
          "Referensi pesanan tidak valid.",
          {
            statusCode: 400,
            code: "ORDER_REFERENCE_INVALID",
            details: validasi.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          },
        );
      }

      // Mengambil identitas pengguna yang terautentikasi.
      const userId = ambilUserId(request);

      // Mengambil detail pesanan melalui service.
      const hasil = await service.detail(
        userId,
        validasi.data.reference,
      );

      return reply.code(200).send({
        success: true,
        message: "Detail pesanan berhasil diambil.",
        data: hasil,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 5. MEMBATALKAN PESANAN
  // ========================================================

  // PATCH /orders/:reference/cancel
  // Membatalkan pesanan yang masih PENDING.
  fastify.patch<{
    Params: {
      reference: string;
    };
  }>(
    "/:reference/cancel",
    {
      preHandler,
      schema: schemaBatalkanPesanan,
    },
    async (request, reply) => {
      // Memvalidasi parameter referensi menggunakan Zod.
      const validasi = referensiPesananParamsSchema.safeParse(
        request.params,
      );

      if (!validasi.success) {
        throw new AppError(
          "Referensi pesanan tidak valid.",
          {
            statusCode: 400,
            code: "ORDER_REFERENCE_INVALID",
            details: validasi.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          },
        );
      }

      // Mengambil identitas pengguna yang terautentikasi.
      const userId = ambilUserId(request);

      // Membatalkan pesanan melalui service.
      const hasil = await service.batalkan(
        userId,
        validasi.data.reference,
      );

      return reply.code(200).send({
        success: true,
        message: "Pesanan berhasil dibatalkan.",
        data: hasil,
        requestId: request.id,
      });
    },
  );

  // ========================================================
  // 6. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route pesanan pelanggan berhasil didaftarkan.",
  );
};

export default pesananRoutes;
