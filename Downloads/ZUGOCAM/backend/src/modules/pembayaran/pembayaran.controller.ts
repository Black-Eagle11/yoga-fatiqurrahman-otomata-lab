import type { FastifyReply, FastifyRequest } from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatPembayaranSchema,
  notifikasiMidtransSchema,
} from "./pembayaran.schema.js";

import { PembayaranService } from "./pembayaran.service.js";

export class PembayaranController {
  constructor(private readonly service: PembayaranService) {}

  async buatPembayaran(request: FastifyRequest, reply: FastifyReply) {
    const userId = request.user.sub;

    if (!userId) {
      throw new AppError(
        "Identitas pengguna tidak valid.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    const validasi = buatPembayaranSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data pembayaran tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const data = await this.service.buatPembayaran(userId, validasi.data);

    return reply.code(201).send({
      success: true,
      message: "Transaksi pembayaran berhasil dibuat.",
      data,
      requestId: request.id,
    });
  }

  async prosesWebhook(request: FastifyRequest, reply: FastifyReply) {
    const validasi = notifikasiMidtransSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Format notifikasi Midtrans tidak valid.",
        requestId: request.id,
      });
    }

    const data = await this.service.prosesNotifikasi(validasi.data);

    return reply.code(200).send({
      success: true,
      message: "Notifikasi pembayaran berhasil diproses.",
      data,
      requestId: request.id,
    });
  }
}
