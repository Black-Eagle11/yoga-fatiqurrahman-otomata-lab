import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  idProdukKeranjangParamsSchema,
  tambahItemKeranjangSchema,
  ubahKuantitasKeranjangSchema,
} from "./keranjang.schema.js";

import { KeranjangService } from "./keranjang.service.js";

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
// CONTROLLER KERANJANG
// ==========================================================

export class KeranjangController {
  constructor(
    private readonly service: KeranjangService,
  ) {}

  // ========================================================
  // IDENTITAS PENGGUNA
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
        "Identitas pengguna tidak valid.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    return userId;
  }

  // ========================================================
  // 1. MENGAMBIL KERANJANG
  // ========================================================

  // GET /cart
  async ambilKeranjang(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    const data = await this.service.ambilKeranjang(
      userId,
    );

    return reply.code(200).send({
      success: true,
      message: "Keranjang berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 2. MENAMBAHKAN ITEM KERANJANG
  // ========================================================

  // POST /cart/items
  async tambahItem(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi =
      tambahItemKeranjangSchema.safeParse(
        request.body,
      );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Data penambahan item keranjang tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = this.ambilUserId(request);

    const data = await this.service.tambahItem(
      userId,
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Produk berhasil ditambahkan ke keranjang.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. MENGUBAH KUANTITAS ITEM
  // ========================================================

  // PATCH /cart/items/:productId
  async ubahKuantitas(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasiParams =
      idProdukKeranjangParamsSchema.safeParse(
        request.params,
      );

    const validasiBody =
      ubahKuantitasKeranjangSchema.safeParse(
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
        message: "Data perubahan kuantitas tidak valid.",
        errors,
        requestId: request.id,
      });
    }

    const userId = this.ambilUserId(request);

    const data = await this.service.ubahKuantitas(
      userId,
      validasiParams.data.productId,
      validasiBody.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Kuantitas produk berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. MENGHAPUS ITEM KERANJANG
  // ========================================================

  // DELETE /cart/items/:productId
  async hapusItem(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi =
      idProdukKeranjangParamsSchema.safeParse(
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

    const userId = this.ambilUserId(request);

    const data = await this.service.hapusItem(
      userId,
      validasi.data.productId,
    );

    return reply.code(200).send({
      success: true,
      message: "Produk berhasil dihapus dari keranjang.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 5. MENGOSONGKAN KERANJANG
  // ========================================================

  // DELETE /cart
  async kosongkanKeranjang(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    const data =
      await this.service.kosongkanKeranjang(
        userId,
      );

    return reply.code(200).send({
      success: true,
      message: "Keranjang berhasil dikosongkan.",
      data,
      requestId: request.id,
    });
  }
}

export default KeranjangController;
