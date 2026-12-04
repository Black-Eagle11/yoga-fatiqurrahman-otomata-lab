import { z } from "zod";

// ==========================================================
// BATAS VALIDASI
// ==========================================================

const BATAS_ID = 30;
const BATAS_KODE_KURIR = 30;
const BATAS_KODE_LAYANAN = 100;
const BATAS_KODE_PROMO = 50;
const BATAS_CATATAN = 900;
const BATAS_JUMLAH_KURIR = 10;

// ==========================================================
// VALIDASI ID
// ==========================================================

const idAlamatSchema = z
  .string()
  .trim()
  .min(1, "ID alamat wajib diisi.")
  .max(BATAS_ID, "ID alamat terlalu panjang.");

// ==========================================================
// VALIDASI KODE KURIR
// ==========================================================

const kodeKurirSchema = z
  .string()
  .trim()
  .min(2, "Kode kurir tidak valid.")
  .max(BATAS_KODE_KURIR, "Kode kurir terlalu panjang.")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "Kode kurir hanya boleh berisi huruf, angka, garis bawah, dan tanda hubung.",
  )
  .transform((value) => value.toLowerCase());

// ==========================================================
// VALIDASI KODE LAYANAN
// ==========================================================

const kodeLayananSchema = z
  .string()
  .trim()
  .min(1, "Kode layanan pengiriman wajib diisi.")
  .max(BATAS_KODE_LAYANAN, "Kode layanan terlalu panjang.")
  .regex(
    /^[a-zA-Z0-9_.-]+$/,
    "Kode layanan pengiriman tidak valid.",
  );

// ==========================================================
// VALIDASI METODE PEMBAYARAN
// ==========================================================

// MIDTRANS diproses melalui endpoint modul pembayaran.
// Metode lainnya menggunakan pembayaran manual.
export const metodePembayaranCheckoutSchema = z.enum([
  "MIDTRANS",
  "QRIS_MANUAL",
  "TRANSFER_MANUAL",
  "COD",
]);

// ==========================================================
// VALIDASI RINGKASAN CHECKOUT
// ==========================================================

export const ringkasanCheckoutQuerySchema = z.strictObject({
  refresh: z
    .enum(["true", "false"])
    .optional()
    .default("false"),
});

// ==========================================================
// VALIDASI PERMINTAAN TARIF PENGIRIMAN
// ==========================================================

export const tarifPengirimanCheckoutSchema = z
  .strictObject({
    addressId: idAlamatSchema,

    couriers: z
      .array(kodeKurirSchema)
      .min(1, "Minimal satu kurir harus dipilih.")
      .max(
        BATAS_JUMLAH_KURIR,
        `Maksimal ${BATAS_JUMLAH_KURIR} kurir dapat diperiksa sekaligus.`,
      ),
  })
  .superRefine((value, context) => {
    // Mencegah kode kurir yang sama dikirim berulang.
    const daftarKurirUnik = new Set(value.couriers);

    if (daftarKurirUnik.size !== value.couriers.length) {
      context.addIssue({
        code: "custom",
        path: ["couriers"],
        message: "Kode kurir tidak boleh duplikat.",
      });
    }
  });

// ==========================================================
// VALIDASI PEMBUATAN CHECKOUT
// ==========================================================

export const buatCheckoutSchema = z.strictObject({
  // Alamat harus berasal dari alamat tersimpan milik pengguna.
  addressId: idAlamatSchema,

  // Kode kurir berasal dari hasil pengecekan tarif Biteship.
  courierCode: kodeKurirSchema,

  // Kode layanan berasal dari hasil pengecekan tarif Biteship.
  serviceCode: kodeLayananSchema,

  paymentMethod: metodePembayaranCheckoutSchema,

  // Backend tetap menghitung potongan berdasarkan data promo database.
  promoCode: z
    .string()
    .trim()
    .min(1, "Kode promo tidak boleh kosong.")
    .max(BATAS_KODE_PROMO, "Kode promo terlalu panjang.")
    .transform((value) => value.toUpperCase())
    .optional(),

  customerNote: z
    .string()
    .trim()
    .max(BATAS_CATATAN, "Catatan pesanan terlalu panjang.")
    .optional(),
});

// ==========================================================
// TIPE HASIL VALIDASI
// ==========================================================

export type MetodePembayaranCheckout = z.infer<
  typeof metodePembayaranCheckoutSchema
>;

export type TarifPengirimanCheckoutInput = z.infer<
  typeof tarifPengirimanCheckoutSchema
>;

export type BuatCheckoutInput = z.infer<
  typeof buatCheckoutSchema
>;

export type RingkasanCheckoutQuery = z.infer<
  typeof ringkasanCheckoutQuerySchema
>;
