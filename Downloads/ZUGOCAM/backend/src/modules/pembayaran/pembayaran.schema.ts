import type { PaymentStatus } from "../../generated/prisma/client.js";

import { z } from "zod";

// Batas field mengikuti model Payment Prisma.
const BATAS_ID_PESANAN = 30;
const BATAS_ORDER_ID_MIDTRANS = 50;
const BATAS_TRANSACTION_ID = 191;
const BATAS_PAYMENT_METHOD = 50;
const BATAS_SNAP_TOKEN = 500;
const BATAS_REDIRECT_URL = 1000;

// Validasi ID pesanan untuk pembuatan pembayaran.
export const buatPembayaranSchema = z.strictObject({
  orderId: z
    .string()
    .trim()
    .min(1, "ID pesanan wajib diisi.")
    .max(BATAS_ID_PESANAN, "ID pesanan terlalu panjang."),
});

// Validasi status code notifikasi Midtrans.
const statusCodeMidtransSchema = z
  .union([z.string(), z.number().int()])
  .transform(String)
  .pipe(z.string().regex(/^\d{3}$/, "Status code Midtrans tidak valid."));

// Validasi nominal notifikasi Midtrans.
// String asli dipertahankan agar signature tidak berubah.
const nominalMidtransSchema = z
  .union([z.string(), z.number().nonnegative()])
  .transform(String)
  .pipe(
    z
      .string()
      .regex(
        /^(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/,
        "Format nominal Midtrans tidak valid.",
      ),
  );

// Validasi notifikasi webhook Midtrans.
// Loose object mempertahankan field tambahan dari Midtrans.
export const notifikasiMidtransSchema = z.looseObject({
  order_id: z
    .string()
    .min(1, "Order ID wajib diisi.")
    .max(BATAS_ORDER_ID_MIDTRANS, "Order ID terlalu panjang."),

  status_code: statusCodeMidtransSchema,

  gross_amount: nominalMidtransSchema,

  signature_key: z.string().regex(/^[a-f0-9]{128}$/i, "Signature tidak valid."),

  transaction_status: z
    .string()
    .trim()
    .min(1, "Status transaksi wajib diisi.")
    .max(40),

  transaction_id: z.string().min(1).max(BATAS_TRANSACTION_ID).optional(),

  payment_type: z.string().min(1).max(BATAS_PAYMENT_METHOD).optional(),

  fraud_status: z.string().min(1).max(40).optional(),
});

// Validasi respons Midtrans Snap.
// URL harus valid dan menggunakan HTTPS.
const redirectUrlSchema = z
  .string()
  .max(BATAS_REDIRECT_URL, "URL pembayaran terlalu panjang.")
  .pipe(
    z.url({
      error: "URL pembayaran tidak valid.",
    }),
  )
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "URL pembayaran harus menggunakan HTTPS.");

// Mempertahankan field tambahan apabila diberikan oleh respons API.
export const midtransSnapResponseSchema = z.looseObject({
  token: z
    .string()
    .min(1, "Snap token tidak boleh kosong.")
    .max(BATAS_SNAP_TOKEN),

  redirect_url: redirectUrlSchema,
});

// Tipe input pembuatan pembayaran.
export type BuatPembayaranInput = z.infer<typeof buatPembayaranSchema>;

// Tipe input notifikasi Midtrans.
export type NotifikasiMidtransInput = z.infer<typeof notifikasiMidtransSchema>;

// Tipe respons Midtrans Snap.
export type MidtransSnapResponse = z.infer<typeof midtransSnapResponseSchema>;

// Status pembayaran mengikuti enum database Prisma.
export type StatusPembayaran = PaymentStatus;
