
import { z } from "zod";

// ==========================================================
// BATAS VALIDASI
// ==========================================================

const BATAS_VALIDASI = {
  ID_PESANAN: 40,
  ID_PEMBAYARAN: 30,

  NAMA_MERCHANT: 120,
  NAMA_PROVIDER: 100,

  INSTRUKSI: 5000,

  REFERENSI_TRANSAKSI: 191,
} as const;

// ==========================================================
// VALIDASI PARAMETER PESANAN
// ==========================================================

export const parameterPesananQrisSchema = z.strictObject({
  orderNumber: z
    .string()
    .trim()
    .min(1, "Nomor pesanan wajib diisi.")
    .max(
      BATAS_VALIDASI.ID_PESANAN,
      "Nomor pesanan terlalu panjang.",
    ),
});

// ==========================================================
// VALIDASI PARAMETER PEMBAYARAN
// ==========================================================

export const parameterPembayaranQrisSchema = z.strictObject({
  paymentId: z
    .string()
    .trim()
    .min(1, "ID pembayaran wajib diisi.")
    .max(
      BATAS_VALIDASI.ID_PEMBAYARAN,
      "ID pembayaran terlalu panjang.",
    ),
});

// ==========================================================
// VALIDASI PEMBARUAN KONFIGURASI QRIS
// ==========================================================

export const ubahKonfigurasiQrisSchema = z
  .strictObject({
    merchantName: z
      .string()
      .trim()
      .min(2, "Nama merchant minimal dua karakter.")
      .max(
        BATAS_VALIDASI.NAMA_MERCHANT,
        "Nama merchant terlalu panjang.",
      )
      .optional(),

    providerName: z
      .string()
      .trim()
      .min(1, "Nama bank atau provider tidak boleh kosong.")
      .max(
        BATAS_VALIDASI.NAMA_PROVIDER,
        "Nama bank atau provider terlalu panjang.",
      )
      .nullable()
      .optional(),

    instructions: z
      .string()
      .trim()
      .min(1, "Instruksi tidak boleh kosong.")
      .max(
        BATAS_VALIDASI.INSTRUKSI,
        "Instruksi pembayaran terlalu panjang.",
      )
      .nullable()
      .optional(),

    isActive: z.boolean().optional(),
  })
  .refine(
    (value) =>
      Object.values(value).some(
        (item) => item !== undefined,
      ),
    {
      message: "Minimal satu konfigurasi harus diperbarui.",
    },
  );

// ==========================================================
// VALIDASI VERIFIKASI PEMBAYARAN QRIS
// ==========================================================

export const verifikasiPembayaranQrisSchema = z.strictObject({
  // Referensi transaksi dapat diambil dari dashboard merchant.
  // Tidak menggantikan pemeriksaan transaksi sebenarnya.
  transactionReference: z
    .string()
    .trim()
    .min(1, "Referensi transaksi tidak boleh kosong.")
    .max(
      BATAS_VALIDASI.REFERENSI_TRANSAKSI,
      "Referensi transaksi terlalu panjang.",
    )
    .optional(),
});

// ==========================================================
// TIPE INPUT HASIL VALIDASI
// ==========================================================

export type ParameterPesananQrisInput = z.infer<
  typeof parameterPesananQrisSchema
>;

export type ParameterPembayaranQrisInput = z.infer<
  typeof parameterPembayaranQrisSchema
>;

export type UbahKonfigurasiQrisInput = z.infer<
  typeof ubahKonfigurasiQrisSchema
>;

export type VerifikasiPembayaranQrisInput = z.infer<
  typeof verifikasiPembayaranQrisSchema
>;
