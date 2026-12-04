import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  daftarRiwayatStokQuerySchema,
  daftarStokQuerySchema,
  idProdukParamsSchema,
  ubahStokSchema,
} from "./stok.schema.js";

import { StokService } from "./stok.service.js";

// ==========================================================
// TIPE VALIDASI
// ==========================================================

type IssueValidasi = {
  path: readonly PropertyKey[];
  message: string;
};

// ==========================================================
// RESPONS VALIDASI
// ==========================================================

function responsValidasi(
  reply: FastifyReply,
  request: FastifyRequest,
  message: string,
  issues: readonly IssueValidasi[],
): FastifyReply {
  return reply.code(400).send({
    success: false,
    message,
    errors: issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
    requestId: request.id,
  });
}

// ==========================================================
// CONTROLLER MANAJEMEN STOK
// ==========================================================

export class StokController {
  constructor(
    private readonly service: StokService,
  ) {}

  // ========================================================
  // IDENTITAS ADMINISTRATOR
  // ========================================================

  private ambilUserId(
    request: FastifyRequest,
  ): string {
    const userId = request.user?.sub;

    if (
      typeof userId !== "string" ||
      userId.trim().length === 0
    ) {
      throw new AppError(
        "Identitas administrator tidak valid.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    return userId;
  }

  // ========================================================
  // 1. DAFTAR STOK PRODUK
  // ========================================================

  // GET /admin/stocks
  async daftar(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = daftarStokQuerySchema.safeParse(
      request.query,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter daftar stok tidak valid.",
        validasi.error.issues,
      );
    }

    const data = await this.service.daftar(
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar stok produk berhasil diambil.",
      data: data.items,
      pagination: data.pagination,
      requestId: request.id,
    });
  }

  // ========================================================
  // 2. DETAIL STOK PRODUK
  // ========================================================

  // GET /admin/stocks/:productId
  async detail(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = idProdukParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter produk tidak valid.",
        validasi.error.issues,
      );
    }

    const data = await this.service.detail(
      validasi.data.productId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail stok produk berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. RIWAYAT PERGERAKAN STOK
  // ========================================================

  // GET /admin/stocks/:productId/movements
  async daftarPergerakan(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasiParams =
      idProdukParamsSchema.safeParse(
        request.params,
      );

    const validasiQuery =
      daftarRiwayatStokQuerySchema.safeParse(
        request.query,
      );

    if (
      !validasiParams.success ||
      !validasiQuery.success
    ) {
      const errors: Array<{
        field: string;
        message: string;
      }> = [];

      if (!validasiParams.success) {
        errors.push(
          ...validasiParams.error.issues.map(
            (issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            }),
          ),
        );
      }

      if (!validasiQuery.success) {
        errors.push(
          ...validasiQuery.error.issues.map(
            (issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            }),
          ),
        );
      }

      return reply.code(400).send({
        success: false,
        message: "Parameter riwayat stok tidak valid.",
        errors,
        requestId: request.id,
      });
    }

    const data = await this.service.daftarPergerakan(
      validasiParams.data.productId,
      validasiQuery.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Riwayat pergerakan stok berhasil diambil.",
      data: data.items,
      pagination: data.pagination,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. PENYESUAIAN STOK
  // ========================================================

  // POST /admin/stocks/:productId/adjustments
  async ubahStok(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasiParams =
      idProdukParamsSchema.safeParse(
        request.params,
      );

    const validasiBody = ubahStokSchema.safeParse(
      request.body,
    );

    if (
      !validasiParams.success ||
      !validasiBody.success
    ) {
      const errors: Array<{
        field: string;
        message: string;
      }> = [];

      if (!validasiParams.success) {
        errors.push(
          ...validasiParams.error.issues.map(
            (issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            }),
          ),
        );
      }

      if (!validasiBody.success) {
        errors.push(
          ...validasiBody.error.issues.map(
            (issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            }),
          ),
        );
      }

      return reply.code(400).send({
        success: false,
        message: "Data penyesuaian stok tidak valid.",
        errors,
        requestId: request.id,
      });
    }

    const userId = this.ambilUserId(request);

    const data = await this.service.ubahStok(
      validasiParams.data.productId,
      userId,
      validasiBody.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Stok produk berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }
}

export default StokController;
