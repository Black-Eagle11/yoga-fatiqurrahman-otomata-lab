
import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { FaqService } from "./faq.service.js";

import {
  buatFaqSchema,
  daftarFaqAdminQuerySchema,
  daftarFaqPublikQuerySchema,
  faqIdParamsSchema,
  ubahFaqSchema,
} from "./faq.schema.js";

// ==========================================================
// IDENTITAS ADMINISTRATOR
// ==========================================================

// Mengambil ID administrator dari JWT yang sudah diverifikasi.
function ambilIdAdmin(request: FastifyRequest): string {
  const adminId = request.user.sub;

  if (
    typeof adminId !== "string" ||
    adminId.trim().length === 0
  ) {
    throw new AppError(
      "Identitas administrator tidak valid.",
      401,
      "ADMIN_AUTHENTICATION_REQUIRED",
    );
  }

  return adminId;
}

// ==========================================================
// CONTROLLER FAQ
// ==========================================================

export class FaqController {
  constructor(
    private readonly service: FaqService,
  ) {}

  // ========================================================
  // 1. DAFTAR FAQ PUBLIK
  // ========================================================

  async daftarPublik(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const query = daftarFaqPublikQuerySchema.parse(
      request.query,
    );

    const hasil = await this.service.daftarPublik(query);

    return reply.code(200).send({
      success: true,
      message: "Daftar FAQ berhasil diambil.",

      data: {
        faqs: hasil.faqs,
      },

      meta: {
        pagination: hasil.pagination,
      },

      requestId: request.id,
    });
  }

  // ========================================================
  // 2. DAFTAR KATEGORI FAQ PUBLIK
  // ========================================================

  async daftarKategori(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const kategori = await this.service.daftarKategori();

    return reply.code(200).send({
      success: true,
      message: "Daftar kategori FAQ berhasil diambil.",
      data: kategori,
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. DETAIL FAQ PUBLIK
  // ========================================================

  async detailPublik(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const params = faqIdParamsSchema.parse(
      request.params,
    );

    const faq = await this.service.detailPublik(
      params.faqId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail FAQ berhasil diambil.",
      data: faq,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. DAFTAR FAQ ADMIN
  // ========================================================

  async daftarAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const query = daftarFaqAdminQuerySchema.parse(
      request.query,
    );

    const hasil = await this.service.daftarAdmin(query);

    return reply.code(200).send({
      success: true,
      message: "Daftar FAQ administrator berhasil diambil.",

      data: {
        faqs: hasil.faqs,
      },

      meta: {
        pagination: hasil.pagination,
      },

      requestId: request.id,
    });
  }

  // ========================================================
  // 5. DETAIL FAQ ADMIN
  // ========================================================

  async detailAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const params = faqIdParamsSchema.parse(
      request.params,
    );

    const faq = await this.service.detailAdmin(
      params.faqId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail FAQ administrator berhasil diambil.",
      data: faq,
      requestId: request.id,
    });
  }

  // ========================================================
  // 6. MEMBUAT FAQ
  // ========================================================

  async buat(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdAdmin(request);

    const input = buatFaqSchema.parse(
      request.body,
    );

    const faq = await this.service.buat(
      input,
      adminId,
    );

    request.log.info(
      {
        faqId: faq.id,
        adminId,
        status: faq.status,
      },
      "FAQ baru berhasil dibuat.",
    );

    return reply.code(201).send({
      success: true,
      message: "FAQ berhasil dibuat.",
      data: faq,
      requestId: request.id,
    });
  }

  // ========================================================
  // 7. MEMPERBARUI FAQ
  // ========================================================

  async ubah(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdAdmin(request);

    const params = faqIdParamsSchema.parse(
      request.params,
    );

    const input = ubahFaqSchema.parse(
      request.body,
    );

    const faq = await this.service.ubah(
      params.faqId,
      input,
      adminId,
    );

    request.log.info(
      {
        faqId: params.faqId,
        adminId,
        status: faq.status,
      },
      "FAQ berhasil diperbarui.",
    );

    return reply.code(200).send({
      success: true,
      message: "FAQ berhasil diperbarui.",
      data: faq,
      requestId: request.id,
    });
  }

  // ========================================================
  // 8. MENGHAPUS FAQ
  // ========================================================

  async hapus(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdAdmin(request);

    const params = faqIdParamsSchema.parse(
      request.params,
    );

    const hasil = await this.service.hapus(
      params.faqId,
    );

    request.log.info(
      {
        faqId: params.faqId,
        adminId,
      },
      "FAQ berhasil dihapus.",
    );

    return reply.code(200).send({
      success: true,
      message: "FAQ berhasil dihapus.",
      data: hasil,
      requestId: request.id,
    });
  }
}

export default FaqController;
