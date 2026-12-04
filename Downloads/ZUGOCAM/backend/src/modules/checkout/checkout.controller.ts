import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatCheckoutSchema,
  ringkasanCheckoutQuerySchema,
  tarifPengirimanCheckoutSchema,
} from "./checkout.schema.js";

import type { CheckoutService } from "./checkout.service.js";

// ==========================================================
// CONTROLLER CHECKOUT
// ==========================================================

export class CheckoutController {
  constructor(
    private readonly service: CheckoutService,
  ) {}

  // ========================================================
  // 1. MENGAMBIL IDENTITAS PENGGUNA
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
  // 2. SERIALISASI ISSUE VALIDASI
  // ========================================================

  private serialisasiIssue(
    issues: readonly {
      path: readonly PropertyKey[];
      message: string;
    }[],
  ) {
    return issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
  }

  // ========================================================
  // 3. MENGAMBIL RINGKASAN CHECKOUT
  // ========================================================

  async ringkasan(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi =
      ringkasanCheckoutQuerySchema.safeParse(
        request.query,
      );

    if (!validasi.success) {
      throw new AppError(
        "Parameter ringkasan checkout tidak valid.",
        400,
        "CHECKOUT_QUERY_INVALID",
        this.serialisasiIssue(
          validasi.error.issues,
        ),
      );
    }

    const data = await this.service.ambilRingkasan(
      this.ambilUserId(request),
    );

    return reply.code(200).send({
      success: true,
      message: "Ringkasan checkout berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. MENGAMBIL TARIF PENGIRIMAN
  // ========================================================

  async daftarTarif(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi =
      tarifPengirimanCheckoutSchema.safeParse(
        request.body,
      );

    if (!validasi.success) {
      throw new AppError(
        "Data permintaan tarif pengiriman tidak valid.",
        400,
        "CHECKOUT_SHIPPING_VALIDATION_ERROR",
        this.serialisasiIssue(
          validasi.error.issues,
        ),
      );
    }

    const data = await this.service.daftarTarif(
      this.ambilUserId(request),
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Tarif pengiriman berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 5. MEMBUAT CHECKOUT
  // ========================================================

  async buat(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = buatCheckoutSchema.safeParse(
      request.body,
    );

    if (!validasi.success) {
      throw new AppError(
        "Data checkout tidak valid.",
        400,
        "CHECKOUT_VALIDATION_ERROR",
        this.serialisasiIssue(
          validasi.error.issues,
        ),
      );
    }

    const data = await this.service.buat(
      this.ambilUserId(request),
      validasi.data,
    );

    return reply.code(201).send({
      success: true,
      message: "Checkout berhasil diproses.",
      data,
      requestId: request.id,
    });
  }
}

export default CheckoutController;
