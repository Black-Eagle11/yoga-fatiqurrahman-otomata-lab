import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatUlasanSchema,
  daftarUlasanAdminQuerySchema,
  daftarUlasanProdukQuerySchema,
  ubahPublikasiUlasanSchema,
  ubahUlasanSchema,
  ulasanParamsSchema,
  ulasanProdukParamsSchema,
} from "./ulasan.schema.js";

import { UlasanService } from "./ulasan.service.js";

// ==========================================================
// IDENTITAS PENGGUNA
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
// FACTORY CONTROLLER ULASAN
// ==========================================================

export function createUlasanController(
  service: UlasanService,
) {
  return {
    // ======================================================
    // 1. DAFTAR ULASAN PUBLIK PRODUK
    // ======================================================

    daftarPublik: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = ulasanProdukParamsSchema.parse(
        request.params,
      );

      const query = daftarUlasanProdukQuerySchema.parse(
        request.query,
      );

      const hasil = await service.daftarPublik(
        params.productId,
        query,
      );

      return reply.code(200).send({
        success: true,
        message: "Daftar ulasan produk berhasil diambil.",
        data: {
          product: hasil.product,
          reviews: hasil.data,
          summary: hasil.summary,
        },
        meta: hasil.meta,
        requestId: request.id,
      });
    },

    // ======================================================
    // 2. DAFTAR ULASAN PELANGGAN
    // ======================================================

    daftarSaya: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const query = daftarUlasanProdukQuerySchema.parse(
        request.query,
      );

      const userId = ambilUserId(request);

      const hasil = await service.daftarSaya(
        userId,
        query,
      );

      return reply.code(200).send({
        success: true,
        message: "Daftar ulasan Anda berhasil diambil.",
        data: hasil.data,
        meta: hasil.meta,
        requestId: request.id,
      });
    },

    // ======================================================
    // 3. MEMBUAT ULASAN
    // ======================================================

    buat: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const body = buatUlasanSchema.parse(request.body);

      const userId = ambilUserId(request);

      const ulasan = await service.buat(
        userId,
        body,
      );

      return reply.code(201).send({
        success: true,
        message: "Ulasan produk berhasil dibuat.",
        data: ulasan,
        requestId: request.id,
      });
    },

    // ======================================================
    // 4. MEMPERBARUI ULASAN
    // ======================================================

    ubah: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = ulasanParamsSchema.parse(
        request.params,
      );

      const body = ubahUlasanSchema.parse(
        request.body,
      );

      const userId = ambilUserId(request);

      const ulasan = await service.ubah(
        userId,
        params.reviewId,
        body,
      );

      return reply.code(200).send({
        success: true,
        message: "Ulasan produk berhasil diperbarui.",
        data: ulasan,
        requestId: request.id,
      });
    },

    // ======================================================
    // 5. MENGHAPUS ULASAN PELANGGAN
    // ======================================================

    hapus: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = ulasanParamsSchema.parse(
        request.params,
      );

      const userId = ambilUserId(request);

      const hasil = await service.hapus(
        userId,
        params.reviewId,
      );

      return reply.code(200).send({
        success: true,
        message: "Ulasan produk berhasil dihapus.",
        data: hasil,
        requestId: request.id,
      });
    },

    // ======================================================
    // 6. DAFTAR ULASAN ADMINISTRATOR
    // ======================================================

    daftarAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const query = daftarUlasanAdminQuerySchema.parse(
        request.query,
      );

      const hasil = await service.daftarAdmin(query);

      return reply.code(200).send({
        success: true,
        message: "Daftar ulasan administrator berhasil diambil.",
        data: hasil.data,
        pagination: hasil.meta,
        requestId: request.id,
      });
    },

    // ======================================================
    // 7. DETAIL ULASAN ADMINISTRATOR
    // ======================================================

    detailAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = ulasanParamsSchema.parse(
        request.params,
      );

      const ulasan = await service.detailAdmin(
        params.reviewId,
      );

      return reply.code(200).send({
        success: true,
        message: "Detail ulasan berhasil diambil.",
        data: ulasan,
        requestId: request.id,
      });
    },

    // ======================================================
    // 8. MODERASI PUBLIKASI ULASAN
    // ======================================================

    ubahPublikasiAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = ulasanParamsSchema.parse(
        request.params,
      );

      const body = ubahPublikasiUlasanSchema.parse(
        request.body,
      );

      const ulasan = await service.ubahPublikasiAdmin(
        params.reviewId,
        body,
      );

      return reply.code(200).send({
        success: true,
        message: body.isPublished
          ? "Ulasan berhasil dipublikasikan."
          : "Ulasan berhasil disembunyikan.",
        data: ulasan,
        requestId: request.id,
      });
    },

    // ======================================================
    // 9. MENGHAPUS ULASAN ADMINISTRATOR
    // ======================================================

    hapusAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = ulasanParamsSchema.parse(
        request.params,
      );

      const hasil = await service.hapusAdmin(
        params.reviewId,
      );

      return reply.code(200).send({
        success: true,
        message: "Ulasan berhasil dihapus administrator.",
        data: hasil,
        requestId: request.id,
      });
    },
  };
}

export default createUlasanController;
