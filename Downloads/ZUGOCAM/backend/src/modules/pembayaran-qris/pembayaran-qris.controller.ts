
import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import type {
  UploadFileInput,
} from "../../integrations/storage/storage-provider.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  parameterPembayaranQrisSchema,
  parameterPesananQrisSchema,
  ubahKonfigurasiQrisSchema,
  verifikasiPembayaranQrisSchema,
} from "./pembayaran-qris.schema.js";

import { PembayaranQrisService } from "./pembayaran-qris.service.js";

// ==========================================================
// TIPE PARAMETER ROUTE
// ==========================================================

interface ParameterPesanan {
  orderNumber: string;
}

interface ParameterPembayaran {
  paymentId: string;
}

// ==========================================================
// CONTROLLER PEMBAYARAN QRIS
// ==========================================================

export class PembayaranQrisController {
  constructor(
    private readonly service: PembayaranQrisService,
  ) {}

  // ========================================================
  // 1. IDENTITAS PENGGUNA
  // ========================================================

  // Mengambil dan memvalidasi ID pengguna dari sesi autentikasi.
  private ambilUserId(
    request: FastifyRequest,
  ): string {
    const userId = request.user.sub;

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
  // 2. FORMAT ERROR VALIDASI
  // ========================================================

  // Mengubah error Zod menjadi respons API yang konsisten.
  private kirimErrorValidasi(
    reply: FastifyReply,
    request: FastifyRequest,
    message: string,
    issues: readonly {
      path: PropertyKey[];
      message: string;
    }[],
  ) {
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

  // ========================================================
  // 3. INSTRUKSI PEMBAYARAN QRIS PELANGGAN
  // ========================================================

  async ambilInstruksiPembayaran(
    request: FastifyRequest<{
      Params: ParameterPesanan;
    }>,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    // Memvalidasi nomor pesanan.
    const validasi = parameterPesananQrisSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return this.kirimErrorValidasi(
        reply,
        request,
        "Parameter pesanan tidak valid.",
        validasi.error.issues,
      );
    }

    const data =
      await this.service.ambilInstruksiPembayaran(
        userId,
        validasi.data.orderNumber,
      );

    return reply.code(200).send({
      success: true,
      message: "Instruksi pembayaran QRIS berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. MENGAMBIL KONFIGURASI QRIS ADMIN
  // ========================================================

  async ambilKonfigurasiAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    // Memastikan administrator memiliki sesi yang valid.
    // ID pengguna tidak perlu disimpan karena tidak digunakan.
    this.ambilUserId(request);

    const data =
      await this.service.ambilKonfigurasiAdmin();

    return reply.code(200).send({
      success: true,
      message: "Konfigurasi QRIS berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 5. MEMPERBARUI KONFIGURASI QRIS ADMIN
  // ========================================================

  async ubahKonfigurasiAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    // Memastikan data yang dikirim sesuai dengan schema.
    const validasi =
      ubahKonfigurasiQrisSchema.safeParse(
        request.body,
      );

    if (!validasi.success) {
      return this.kirimErrorValidasi(
        reply,
        request,
        "Data konfigurasi QRIS tidak valid.",
        validasi.error.issues,
      );
    }

    const data =
      await this.service.ubahKonfigurasi(
        userId,
        validasi.data,
      );

    return reply.code(200).send({
      success: true,
      message: "Konfigurasi QRIS berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 6. MENGUNGGAH GAMBAR QRIS ADMIN
  // ========================================================

  async unggahGambarQris(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const userId = this.ambilUserId(request);

    // Mengambil satu file dari multipart/form-data.
    const file = await request.file();

    if (!file) {
      throw new AppError(
        "File gambar QRIS wajib diunggah.",
        400,
        "QRIS_FILE_REQUIRED",
      );
    }

    // Memastikan nama field multipart sesuai kontrak API.
    if (file.fieldname !== "file") {
      throw new AppError(
        "Nama field upload harus menggunakan file.",
        400,
        "QRIS_FILE_FIELD_INVALID",
      );
    }

    // Membaca seluruh isi file ke buffer.
    // Batas ukuran mengikuti konfigurasi multipart.
    const buffer = await file.toBuffer();

    const inputFile: UploadFileInput = {
      buffer,
      originalName: file.filename,
      mimetype: file.mimetype,
    };

    const data =
      await this.service.unggahGambarQris(
        userId,
        inputFile,
      );

    return reply.code(200).send({
      success: true,
      message: "Gambar QRIS berhasil diunggah.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 7. VERIFIKASI PEMBAYARAN QRIS ADMIN
  // ========================================================

  async verifikasiPembayaran(
    request: FastifyRequest<{
      Params: ParameterPembayaran;
    }>,
    reply: FastifyReply,
  ) {
    // Memastikan administrator memiliki identitas sesi.
    // Hasilnya tidak perlu disimpan karena belum digunakan.
    this.ambilUserId(request);

    // Memvalidasi ID pembayaran.
    const validasiParameter =
      parameterPembayaranQrisSchema.safeParse(
        request.params,
      );

    if (!validasiParameter.success) {
      return this.kirimErrorValidasi(
        reply,
        request,
        "Parameter pembayaran tidak valid.",
        validasiParameter.error.issues,
      );
    }

    // Body boleh kosong apabila referensi transaksi tidak digunakan.
    const validasiBody =
      verifikasiPembayaranQrisSchema.safeParse(
        request.body ?? {},
      );

    if (!validasiBody.success) {
      return this.kirimErrorValidasi(
        reply,
        request,
        "Data verifikasi pembayaran tidak valid.",
        validasiBody.error.issues,
      );
    }

    const data =
      await this.service.verifikasiPembayaran(
        validasiParameter.data.paymentId,
        validasiBody.data,
      );

    return reply.code(200).send({
      success: true,

      message: data.alreadyPaid
        ? "Pembayaran QRIS sebelumnya sudah dikonfirmasi."
        : "Pembayaran QRIS berhasil diverifikasi.",

      data,

      requestId: request.id,
    });
  }
}

// ==========================================================
// EKSPOR DEFAULT
// ==========================================================

export default PembayaranQrisController;
