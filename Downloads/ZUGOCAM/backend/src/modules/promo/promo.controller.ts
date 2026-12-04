import type { FastifyReply, FastifyRequest } from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatPromoSchema,
  promoIdParamsSchema,
  promoQuerySchema,
  ubahPromoSchema,
  validasiPromoSchema,
} from "./promo.schema.js";

import type { PromoService } from "./promo.service.js";

// Bentuk issue yang diperlukan untuk respons validasi.
type DetailIssueValidasi = {
  path: readonly PropertyKey[];
  message: string;
};

// Mengubah issue Zod menjadi format respons API.
function serialisasiIssueValidasi(issues: readonly DetailIssueValidasi[]) {
  return issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}

export class PromoController {
  constructor(private readonly service: PromoService) {}

  // Mengambil identitas pengguna dari JWT.
  private ambilUserId(request: FastifyRequest): string {
    const userId = request.user.sub;

    if (typeof userId !== "string" || userId.trim().length === 0) {
      throw new AppError(
        "Identitas pengguna tidak valid.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    return userId;
  }

  // Mengambil daftar promo yang tersedia untuk publik.
  async daftarPublik(request: FastifyRequest, reply: FastifyReply) {
    const data = await this.service.daftarPublik();

    return reply.code(200).send({
      success: true,
      message: "Daftar promo berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // Memvalidasi kode promo pelanggan.
  async validasiKode(request: FastifyRequest, reply: FastifyReply) {
    const validasi = validasiPromoSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data validasi promo tidak valid.",
        errors: serialisasiIssueValidasi(validasi.error.issues),
        requestId: request.id,
      });
    }

    const data = await this.service.validasiKode(validasi.data);

    return reply.code(200).send({
      success: true,
      message: "Kode promo berhasil divalidasi.",
      data,
      requestId: request.id,
    });
  }

  // Mengambil daftar promo administrator.
  async daftarAdmin(request: FastifyRequest, reply: FastifyReply) {
    const validasi = promoQuerySchema.safeParse(request.query);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Parameter daftar promo tidak valid.",
        errors: serialisasiIssueValidasi(validasi.error.issues),
        requestId: request.id,
      });
    }

    const data = await this.service.daftarAdmin(
      this.ambilUserId(request),
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar promo administrator berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // Mengambil detail promo administrator.
  async detailAdmin(request: FastifyRequest, reply: FastifyReply) {
    const validasi = promoIdParamsSchema.safeParse(request.params);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "ID promo tidak valid.",
        errors: serialisasiIssueValidasi(validasi.error.issues),
        requestId: request.id,
      });
    }

    const data = await this.service.detailAdmin(
      this.ambilUserId(request),
      validasi.data.promoId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail promo berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // Membuat promo baru.
  async buat(request: FastifyRequest, reply: FastifyReply) {
    const validasi = buatPromoSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data pembuatan promo tidak valid.",
        errors: serialisasiIssueValidasi(validasi.error.issues),
        requestId: request.id,
      });
    }

    const data = await this.service.buat(
      this.ambilUserId(request),
      validasi.data,
    );

    return reply.code(201).send({
      success: true,
      message: "Promo berhasil dibuat.",
      data,
      requestId: request.id,
    });
  }

  // Memperbarui promo.
  async ubah(request: FastifyRequest, reply: FastifyReply) {
    const validasiParams = promoIdParamsSchema.safeParse(request.params);

    const validasiBody = ubahPromoSchema.safeParse(request.body);

    if (!validasiParams.success || !validasiBody.success) {
      const errors = [
        ...(validasiParams.success
          ? []
          : serialisasiIssueValidasi(validasiParams.error.issues)),
        ...(validasiBody.success
          ? []
          : serialisasiIssueValidasi(validasiBody.error.issues)),
      ];

      return reply.code(400).send({
        success: false,
        message: "Data perubahan promo tidak valid.",
        errors,
        requestId: request.id,
      });
    }

    const data = await this.service.ubah(
      this.ambilUserId(request),
      validasiParams.data.promoId,
      validasiBody.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Promo berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  // Menonaktifkan promo.
  async nonaktifkan(request: FastifyRequest, reply: FastifyReply) {
    const validasi = promoIdParamsSchema.safeParse(request.params);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "ID promo tidak valid.",
        errors: serialisasiIssueValidasi(validasi.error.issues),
        requestId: request.id,
      });
    }

    const data = await this.service.nonaktifkan(
      this.ambilUserId(request),
      validasi.data.promoId,
    );

    return reply.code(200).send({
      success: true,
      message: "Promo berhasil dinonaktifkan.",
      data,
      requestId: request.id,
    });
  }
}
