
import { Prisma } from "../../generated/prisma/client.js";

import { env } from "../../config/environment.js";

import { AppError } from "../../shared/errors/app-error.js";

import type {
  StorageProvider,
  UploadFileInput,
} from "../../integrations/storage/storage-provider.js";

import type { StokService } from "../stok/stok.service.js";

import { PembayaranQrisRepository } from "./pembayaran-qris.repository.js";

import {
  ID_KONFIGURASI_QRIS,
  INSTRUKSI_QRIS_DEFAULT,
  MIME_TYPE_GAMBAR_QRIS,
  NAMA_MERCHANT_QRIS_DEFAULT,
} from "./pembayaran-qris.types.js";

import type {
  QrisImageMimeType,
  DetailInstruksiPembayaranQris,
  MetadataGambarQris,
} from "./pembayaran-qris.types.js";

import type {
  UbahKonfigurasiQrisInput,
  VerifikasiPembayaranQrisInput,
} from "./pembayaran-qris.schema.js";

// ==========================================================
// KONSTANTA VALIDASI GAMBAR
// ==========================================================

const BATAS_GAMBAR_QRIS = {
  NAMA_FILE: 255,
  UKURAN_MAKSIMUM_UNSIGNED: 4_294_967_295,
} as const;

// ==========================================================
// MENDETEKSI MIME TYPE DARI ISI FILE
// ==========================================================

function deteksiMimeTypeGambar(
  buffer: Buffer,
): QrisImageMimeType | null {
  // PNG memiliki signature delapan byte.
  const signaturePng = Buffer.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
  ]);

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(signaturePng)
  ) {
    return "image/png";
  }

  // JPEG memiliki signature FF D8 FF.
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  // WEBP menggunakan struktur RIFF dan WEBP.
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

// ==========================================================
// SERIALISASI DETAIL KONFIGURASI QRIS
// ==========================================================

function serialisasiKonfigurasiPublik(
  konfigurasi: {
    merchantName: string;
    providerName: string | null;
    publicUrl: string;
    instructions: string | null;
  },
) {
  return {
    merchantName: konfigurasi.merchantName,
    providerName: konfigurasi.providerName,
    imageUrl: konfigurasi.publicUrl,
    instructions: konfigurasi.instructions,
  };
}

// ==========================================================
// SERVICE PEMBAYARAN QRIS
// ==========================================================

export class PembayaranQrisService {
  constructor(
    private readonly repository: PembayaranQrisRepository,
    private readonly storage: StorageProvider,
    private readonly stokService: StokService,
  ) {}

  // ========================================================
  // 1. MENGAMBIL KONFIGURASI QRIS ADMIN
  // ========================================================

  ambilKonfigurasiAdmin() {
    return this.repository.cariKonfigurasi();
  }

  // ========================================================
  // 2. MENGAMBIL KONFIGURASI QRIS PUBLIK
  // ========================================================

  async ambilKonfigurasiPublik() {
    const konfigurasi =
      await this.repository.cariKonfigurasi();

    if (!konfigurasi?.isActive) {
      throw new AppError(
        "Metode pembayaran QRIS sedang tidak tersedia.",
        503,
        "QRIS_NOT_AVAILABLE",
      );
    }

    return serialisasiKonfigurasiPublik(
      konfigurasi,
    );
  }

  // ========================================================
  // 3. MEMPERBARUI INFORMASI KONFIGURASI QRIS
  // ========================================================

  async ubahKonfigurasi(
    userId: string,
    input: UbahKonfigurasiQrisInput,
  ) {
    const konfigurasi =
      await this.repository.cariKonfigurasi();

    if (!konfigurasi) {
      throw new AppError(
        "Gambar QRIS harus diunggah sebelum konfigurasi diperbarui.",
        404,
        "QRIS_CONFIGURATION_NOT_FOUND",
      );
    }

    return this.repository.ubahKonfigurasi(
      userId,
      input,
    );
  }

  // ========================================================
  // 4. MEMVALIDASI GAMBAR QRIS
  // ========================================================

  private validasiGambarQris(
    file: UploadFileInput,
  ): QrisImageMimeType {
    if (!Buffer.isBuffer(file.buffer)) {
      throw new AppError(
        "Data gambar QRIS tidak valid.",
        400,
        "QRIS_FILE_INVALID",
      );
    }

    if (file.buffer.length === 0) {
      throw new AppError(
        "Gambar QRIS tidak boleh kosong.",
        400,
        "QRIS_FILE_EMPTY",
      );
    }

    if (
      file.buffer.length >
      env.STORAGE_MAX_FILE_SIZE
    ) {
      throw new AppError(
        "Ukuran gambar QRIS melebihi batas upload.",
        413,
        "QRIS_FILE_TOO_LARGE",
      );
    }

    if (
      file.buffer.length >
      BATAS_GAMBAR_QRIS.UKURAN_MAKSIMUM_UNSIGNED
    ) {
      throw new AppError(
        "Ukuran gambar QRIS melebihi kapasitas penyimpanan.",
        413,
        "QRIS_FILE_SIZE_OUT_OF_RANGE",
      );
    }

    if (
      !file.originalName ||
      file.originalName.trim().length === 0 ||
      file.originalName.length >
        BATAS_GAMBAR_QRIS.NAMA_FILE
    ) {
      throw new AppError(
        "Nama file gambar QRIS tidak valid.",
        422,
        "QRIS_FILE_NAME_INVALID",
      );
    }

    // Memastikan MIME type benar-benar didukung.
    if (
      !MIME_TYPE_GAMBAR_QRIS.includes(
        file.mimetype as QrisImageMimeType,
      )
    ) {
      throw new AppError(
        "Format gambar QRIS harus PNG, JPEG, atau WEBP.",
        415,
        "QRIS_FILE_TYPE_NOT_SUPPORTED",
      );
    }

    // Memeriksa signature file, bukan hanya MIME dari request.
    const mimeTypeSebenarnya =
      deteksiMimeTypeGambar(file.buffer);

    if (
      !mimeTypeSebenarnya ||
      mimeTypeSebenarnya !== file.mimetype
    ) {
      throw new AppError(
        "Isi gambar tidak sesuai dengan format file yang dikirim.",
        415,
        "QRIS_FILE_SIGNATURE_INVALID",
      );
    }

    return mimeTypeSebenarnya;
  }

  // ========================================================
  // 5. MENGHAPUS FILE STORAGE DENGAN AMAN
  // ========================================================

  private async hapusFileStorage(
    storageKey: string,
  ): Promise<void> {
    try {
      await this.storage.delete(storageKey);
    } catch {
      // Kegagalan penghapusan file lama tidak boleh
      // membatalkan konfigurasi QRIS yang sudah tersimpan.
    }
  }

  // ========================================================
  // 6. MENGUNGGAH GAMBAR QRIS
  // ========================================================

  async unggahGambarQris(
    userId: string,
    file: UploadFileInput,
  ) {
    if (!userId || userId.trim().length === 0) {
      throw new AppError(
        "Identitas administrator tidak valid.",
        401,
        "QRIS_ADMIN_ID_INVALID",
      );
    }

    const mimeType = this.validasiGambarQris(file);

    // Mengambil konfigurasi lama untuk mempertahankan metadata.
    const konfigurasiLama =
      await this.repository.cariKonfigurasi();

    // Menyimpan gambar baru melalui StorageProvider.
    const fileTersimpan =
      await this.storage.upload({
        buffer: file.buffer,
        originalName: file.originalName.trim(),
        mimetype: mimeType,
      });

    const metadataGambar: MetadataGambarQris = {
      key: fileTersimpan.key,
      publicUrl: fileTersimpan.publicUrl,
      originalName: fileTersimpan.originalName,
      mimeType,
      size: fileTersimpan.size,
    };

    if (
      !Number.isSafeInteger(metadataGambar.size) ||
      metadataGambar.size <= 0 ||
      metadataGambar.size >
        BATAS_GAMBAR_QRIS.UKURAN_MAKSIMUM_UNSIGNED
    ) {
      await this.hapusFileStorage(
        metadataGambar.key,
      );

      throw new AppError(
        "Metadata ukuran gambar dari penyimpanan tidak valid.",
        422,
        "QRIS_STORED_FILE_INVALID",
      );
    }

    // ======================================================
    // MENYIAPKAN DATA KONFIGURASI BARU
    // ======================================================

    const dataBuat:
      Prisma.QrisConfigurationUncheckedCreateInput = {
        id: ID_KONFIGURASI_QRIS,

        merchantName:
          konfigurasiLama?.merchantName ??
          NAMA_MERCHANT_QRIS_DEFAULT,

        providerName:
          konfigurasiLama?.providerName ?? null,

        storageKey: metadataGambar.key,
        publicUrl: metadataGambar.publicUrl,
        originalName: metadataGambar.originalName,
        mimeType: metadataGambar.mimeType,
        sizeBytes: metadataGambar.size,

        instructions:
          konfigurasiLama?.instructions ??
          INSTRUKSI_QRIS_DEFAULT,

        isActive: konfigurasiLama?.isActive ?? true,

        createdById: userId,
        updatedById: userId,
      };

    // ======================================================
    // MENYIAPKAN DATA PEMBARUAN GAMBAR
    // ======================================================

    const dataUbah:
      Prisma.QrisConfigurationUncheckedUpdateInput = {
        storageKey: metadataGambar.key,
        publicUrl: metadataGambar.publicUrl,
        originalName: metadataGambar.originalName,
        mimeType: metadataGambar.mimeType,
        sizeBytes: metadataGambar.size,

        updatedById: userId,
      };

    // ======================================================
    // MENYIMPAN KONFIGURASI KE DATABASE
    // ======================================================

    let hasilPenyimpanan:
      Awaited<
        ReturnType<
          PembayaranQrisRepository["simpanGambarQris"]
        >
      >;

    try {
      hasilPenyimpanan =
        await this.repository.simpanGambarQris(
          dataBuat,
          dataUbah,
        );
    } catch (error) {
      // Menghapus gambar baru apabila database gagal diperbarui.
      await this.hapusFileStorage(
        metadataGambar.key,
      );

      throw error;
    }

    // ======================================================
    // MEMBERSIHKAN FILE GAMBAR LAMA
    // ======================================================

    if (
      konfigurasiLama?.storageKey &&
      konfigurasiLama.storageKey !==
        hasilPenyimpanan.storageKey
    ) {
      await this.hapusFileStorage(
        konfigurasiLama.storageKey,
      );
    }

    return hasilPenyimpanan;
  }

  // ========================================================
  // 7. MENGAMBIL INSTRUKSI PEMBAYARAN PELANGGAN
  // ========================================================

  async ambilInstruksiPembayaran(
    userId: string,
    orderNumber: string,
  ): Promise<DetailInstruksiPembayaranQris> {
    const pesanan =
      await this.repository.cariPesananUntukPembayaran(
        orderNumber,
        userId,
      );

    if (!pesanan) {
      throw new AppError(
        "Pesanan tidak ditemukan.",
        404,
        "QRIS_ORDER_NOT_FOUND",
      );
    }

    const pembayaran = pesanan.payments[0] ?? null;

    if (!pembayaran) {
      throw new AppError(
        "Pembayaran QRIS untuk pesanan tidak ditemukan.",
        404,
        "QRIS_PAYMENT_NOT_FOUND",
      );
    }

    // Memastikan transaksi benar-benar menggunakan QRIS manual.
    if (
      pembayaran.provider !== "MANUAL" ||
      pembayaran.method !== "QRIS_MANUAL"
    ) {
      throw new AppError(
        "Transaksi ini bukan pembayaran QRIS manual.",
        409,
        "QRIS_PAYMENT_METHOD_INVALID",
      );
    }

    // Memastikan nominal pembayaran sesuai dengan total pesanan.
    if (!pembayaran.amount.equals(pesanan.total)) {
      throw new AppError(
        "Nominal pembayaran tidak sesuai dengan total pesanan.",
        409,
        "QRIS_PAYMENT_AMOUNT_MISMATCH",
      );
    }

    // Pembayaran yang sudah lunas tidak memerlukan QRIS lagi.
    if (pembayaran.status === "PAID") {
      if (pesanan.status === "PENDING") {
        throw new AppError(
          "Status pembayaran dan pesanan tidak konsisten. Periksa transaksi administrator.",
          409,
          "QRIS_PAYMENT_ORDER_INCONSISTENT",
        );
      }

      return {
        order: {
          id: pesanan.id,
          orderNumber: pesanan.orderNumber,
          status: pesanan.status,
          total: pesanan.total.toString(),
        },

        payment: {
          id: pembayaran.id,
          provider: pembayaran.provider,
          method: pembayaran.method,
          status: pembayaran.status,
          amount: pembayaran.amount.toString(),
        },

        qris: null,

        expiresAt:
          pembayaran.expiredAt?.toISOString() ?? null,

        isPaid: true,
      };
    }

    if (pembayaran.status !== "PENDING") {
      throw new AppError(
        "Pembayaran tidak dapat dilanjutkan dengan status saat ini.",
        409,
        "QRIS_PAYMENT_NOT_PAYABLE",
      );
    }

    if (pesanan.status !== "PENDING") {
      throw new AppError(
        "Pesanan tidak dapat dibayar dengan status saat ini.",
        409,
        "QRIS_ORDER_NOT_PAYABLE",
      );
    }

    // ======================================================
    // MEMERIKSA MASA RESERVASI STOK
    // ======================================================

    const daftarReservasi =
      pesanan.stockReservations;

    if (daftarReservasi.length === 0) {
      throw new AppError(
        "Reservasi stok pesanan tidak ditemukan atau sudah berakhir.",
        409,
        "QRIS_STOCK_RESERVATION_NOT_FOUND",
      );
    }

    const daftarBatasWaktu = [
      ...daftarReservasi.map(
        (reservasi) => reservasi.expiresAt,
      ),

      ...(pembayaran.expiredAt
        ? [pembayaran.expiredAt]
        : []),
    ];

    // Memastikan batas waktu pertama tersedia.
    const batasWaktuAwal = daftarBatasWaktu[0];

    if (!batasWaktuAwal) {
      throw new AppError(
        "Batas waktu reservasi stok tidak tersedia.",
        409,
        "QRIS_STOCK_EXPIRY_NOT_FOUND",
      );
    }

    // Mengambil waktu kedaluwarsa paling awal.
    // Nilai awal reduce menggunakan batas waktu pertama.
    const batasWaktuPembayaran =
      daftarBatasWaktu.slice(1).reduce(
        (batasTerdekat, waktu) =>
          waktu < batasTerdekat
            ? waktu
            : batasTerdekat,
        batasWaktuAwal,
      );

    if (batasWaktuPembayaran <= new Date()) {
      throw new AppError(
        "Waktu pembayaran telah berakhir.",
        410,
        "QRIS_PAYMENT_EXPIRED",
      );
    }

    // ======================================================
    // MENGAMBIL QRIS MERCHANT AKTIF
    // ======================================================

    const konfigurasi =
      await this.repository.cariKonfigurasi();

    if (!konfigurasi?.isActive) {
      throw new AppError(
        "Metode pembayaran QRIS sedang tidak tersedia.",
        503,
        "QRIS_NOT_AVAILABLE",
      );
    }

    // ======================================================
    // MEMBENTUK RESPONS PEMBAYARAN
    // ======================================================

    return {
      order: {
        id: pesanan.id,
        orderNumber: pesanan.orderNumber,
        status: pesanan.status,
        total: pesanan.total.toString(),
      },

      payment: {
        id: pembayaran.id,
        provider: pembayaran.provider,
        method: pembayaran.method,
        status: pembayaran.status,
        amount: pembayaran.amount.toString(),
      },

      qris: serialisasiKonfigurasiPublik(
        konfigurasi,
      ),

      expiresAt:
        batasWaktuPembayaran.toISOString(),

      isPaid: false,
    };
  }

  // ========================================================
  // 8. VERIFIKASI PEMBAYARAN OLEH ADMINISTRATOR
  // ========================================================

  verifikasiPembayaran(
    paymentId: string,
    input: VerifikasiPembayaranQrisInput,
  ) {
    return this.repository.verifikasiPembayaranQris(
      paymentId,
      input.transactionReference,

      // Reservasi stok dikonfirmasi dalam transaksi pembayaran.
      (transaction, orderId) =>
        this.stokService.konfirmasiReservasiPesanan(
          transaction,
          orderId,
        ),
    );
  }
}

// ==========================================================
// EKSPOR DEFAULT
// ==========================================================

export default PembayaranQrisService;
