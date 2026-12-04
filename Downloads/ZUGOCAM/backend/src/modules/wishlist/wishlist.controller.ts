import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  idProdukWishlistParamsSchema,
  tambahItemWishlistSchema,
} from "./wishlist.schema.js";

import type {
  IdProdukWishlistParams,
} from "./wishlist.schema.js";

import { WishlistService } from "./wishlist.service.js";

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
// CONTROLLER WISHLIST
// ==========================================================

export class WishlistController {
  constructor(
    private readonly service: WishlistService,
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
  // 1. MENGAMBIL WISHLIST
  // ========================================================

  // GET /wishlist
  async ambilWishlist(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    const data = await this.service.ambilWishlist(
      userId,
    );

    return reply.code(200).send({
      success: true,
      message: "Wishlist berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 2. MENAMBAHKAN PRODUK KE WISHLIST
  // ========================================================

  // POST /wishlist/items
  async tambahItem(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = tambahItemWishlistSchema.safeParse(
      request.body,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Data penambahan produk ke wishlist tidak valid.",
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
      message: "Produk berhasil ditambahkan ke wishlist.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. MENGHAPUS PRODUK DARI WISHLIST
  // ========================================================

  // DELETE /wishlist/items/:productId
  async hapusItem(
    request: FastifyRequest<{
      Params: IdProdukWishlistParams;
    }>,
    reply: FastifyReply,
  ) {
    const validasi =
      idProdukWishlistParamsSchema.safeParse(
        request.params,
      );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter produk wishlist tidak valid.",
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
      message: "Produk berhasil dihapus dari wishlist.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. MENGOSONGKAN WISHLIST
  // ========================================================

  // DELETE /wishlist
  async kosongkanWishlist(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    const data = await this.service.kosongkanWishlist(
      userId,
    );

    return reply.code(200).send({
      success: true,
      message: "Wishlist berhasil dikosongkan.",
      data,
      requestId: request.id,
    });
  }
}

export default WishlistController;
