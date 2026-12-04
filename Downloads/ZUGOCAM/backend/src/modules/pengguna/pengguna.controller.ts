import type { FastifyReply, FastifyRequest } from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatAlamatSchema,
  idAlamatParamsSchema,
  ubahAlamatSchema,
  ubahProfilSchema,
} from "./pengguna.schema.js";

import { PenggunaService } from "./pengguna.service.js";

export class PenggunaController {
  constructor(private readonly service: PenggunaService) {}

  private ambilUserId(request: FastifyRequest): string {
    const userId = request.user.sub;

    if (typeof userId !== "string" || !userId.trim()) {
      throw new AppError(
        "Identitas pengguna tidak valid.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    return userId;
  }

  async ambilProfil(request: FastifyRequest, reply: FastifyReply) {
    const data = await this.service.ambilProfil(this.ambilUserId(request));

    return reply.code(200).send({
      success: true,
      message: "Profil berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  async ubahProfil(request: FastifyRequest, reply: FastifyReply) {
    const validasi = ubahProfilSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data profil tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const data = await this.service.ubahProfil(
      this.ambilUserId(request),
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Profil berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  async daftarAlamat(request: FastifyRequest, reply: FastifyReply) {
    const data = await this.service.daftarAlamat(this.ambilUserId(request));

    return reply.code(200).send({
      success: true,
      message: "Alamat berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  async buatAlamat(request: FastifyRequest, reply: FastifyReply) {
    const validasi = buatAlamatSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data alamat tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const data = await this.service.buatAlamat(
      this.ambilUserId(request),
      validasi.data,
    );

    return reply.code(201).send({
      success: true,
      message: "Alamat berhasil ditambahkan.",
      data,
      requestId: request.id,
    });
  }

  async ubahAlamat(request: FastifyRequest, reply: FastifyReply) {
    const validasiParams = idAlamatParamsSchema.safeParse(request.params);

    const validasiBody = ubahAlamatSchema.safeParse(request.body);

    if (!validasiParams.success || !validasiBody.success) {
      return reply.code(400).send({
        success: false,
        message: "Data perubahan alamat tidak valid.",
        requestId: request.id,
      });
    }

    const data = await this.service.ubahAlamat(
      this.ambilUserId(request),
      validasiParams.data.addressId,
      validasiBody.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Alamat berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  async hapusAlamat(request: FastifyRequest, reply: FastifyReply) {
    const validasi = idAlamatParamsSchema.safeParse(request.params);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "ID alamat tidak valid.",
        requestId: request.id,
      });
    }

    const data = await this.service.hapusAlamat(
      this.ambilUserId(request),
      validasi.data.addressId,
    );

    return reply.code(200).send({
      success: true,
      message: "Alamat berhasil dihapus.",
      data,
      requestId: request.id,
    });
  }
}
