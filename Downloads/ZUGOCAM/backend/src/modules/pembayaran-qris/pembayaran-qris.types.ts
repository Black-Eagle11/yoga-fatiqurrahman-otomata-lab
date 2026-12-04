
import type {
  OrderStatus,
  Prisma,
} from "../../generated/prisma/client.js";

// ==========================================================
// KONSTANTA KONFIGURASI QRIS
// ==========================================================

// Konfigurasi QRIS hanya menggunakan satu record utama.
export const ID_KONFIGURASI_QRIS = "utama" as const;

// Nama merchant default sebelum diubah administrator.
export const NAMA_MERCHANT_QRIS_DEFAULT = "ZUGOCAM";

// Instruksi pembayaran default untuk pelanggan.
export const INSTRUKSI_QRIS_DEFAULT =
  "Pindai QRIS resmi ZUGOCAM menggunakan aplikasi bank atau e-wallet. Masukkan nominal pembayaran yang sesuai dengan total pesanan, lalu selesaikan pembayaran.";

// ==========================================================
// KONSTANTA MIME TYPE QRIS
// ==========================================================

export const MIME_TYPE_GAMBAR_QRIS = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type QrisImageMimeType =
  (typeof MIME_TYPE_GAMBAR_QRIS)[number];

// ==========================================================
// TIPE CALLBACK KONFIRMASI RESERVASI STOK
// ==========================================================

// Callback digunakan untuk mengonfirmasi reservasi stok
// dalam transaksi database yang sama dengan pembayaran.
export type KonfirmasiReservasiQris = (
  transaction: Prisma.TransactionClient,
  orderId: string,
) => Promise<number>;

// ==========================================================
// TIPE DETAIL KONFIGURASI QRIS PUBLIK
// ==========================================================

export interface KonfigurasiQrisPublik {
  merchantName: string;
  providerName: string | null;
  imageUrl: string;
  instructions: string | null;
}

// ==========================================================
// TIPE DETAIL PEMBAYARAN QRIS
// ==========================================================

export interface DetailInstruksiPembayaranQris {
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    total: string;
  };

  payment: {
    id: string;
    provider: string;
    method: string | null;
    status: string;
    amount: string;
  };

  qris: KonfigurasiQrisPublik | null;

  expiresAt: string | null;

  isPaid: boolean;
}

// ==========================================================
// TIPE HASIL VERIFIKASI PEMBAYARAN
// ==========================================================

export interface HasilVerifikasiPembayaranQris {
  paymentId: string;
  orderNumber: string;

  paymentStatus: "PAID";

  orderStatus: OrderStatus;

  amount: string;

  paidAt: string | null;

  alreadyPaid: boolean;
}

// ==========================================================
// TIPE DATA GAMBAR QRIS
// ==========================================================

export interface MetadataGambarQris {
  key: string;
  publicUrl: string;
  originalName: string;
  mimeType: QrisImageMimeType;
  size: number;
}
