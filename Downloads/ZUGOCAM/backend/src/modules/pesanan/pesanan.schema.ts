import { z } from "zod";

// Batas pagination.
const BATAS_HALAMAN = 1_000_000;
const BATAS_LIMIT_PELANGGAN = 30;
const BATAS_LIMIT_ADMIN = 100;

// Menormalisasi angka dari query URL.
function normalisasiAngkaQuery(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    return Number(value.trim());
  }

  if (typeof value === "number") {
    return value;
  }

  return Number.NaN;
}

// Status pesanan yang tersedia pada database.
export const statusPesananSchema = z.enum([
  "PENDING",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
]);

// Metode pembayaran checkout yang tersedia.
export const metodePembayaranSchema = z.enum([
  "QRIS_MANUAL",
  "TRANSFER_MANUAL",
  "COD",
]);

// Validasi nomor telepon.
const nomorTeleponSchema = z
  .string()
  .trim()
  .min(8, "Nomor telepon minimal 8 karakter.")
  .max(30, "Nomor telepon maksimal 30 karakter.")
  .regex(/^[0-9+().\s-]+$/, "Nomor telepon tidak valid.");

// Validasi satu item pesanan.
export const itemPesananSchema = z.strictObject({
  productId: z.string().trim().min(1).max(30),

  quantity: z
    .number()
    .int()
    .min(1, "Jumlah produk minimal 1.")
    .max(99, "Jumlah produk maksimal 99."),
});

// Validasi alamat pengiriman.
export const alamatPesananSchema = z.strictObject({
  recipientName: z.string().trim().min(2).max(100),

  phone: nomorTeleponSchema,

  province: z.string().trim().min(2).max(100),

  city: z.string().trim().min(2).max(100),

  district: z.string().trim().min(2).max(100),

  postalCode: z.string().trim().min(3).max(10),

  streetAddress: z.string().trim().min(8).max(500),
});

// Validasi email pelanggan.
const emailPesananSchema = z
  .string()
  .trim()
  .max(191, "Email maksimal 191 karakter.")
  .pipe(
    z.email({
      error: "Format email tidak valid.",
    }),
  )
  .transform((value) => value.toLowerCase());

// Validasi pembuatan pesanan.
export const buatPesananSchema = z
  .strictObject({
    items: z
      .array(itemPesananSchema)
      .min(1, "Keranjang tidak boleh kosong.")
      .max(20, "Maksimal 20 jenis produk per pesanan."),

    customerName: z.string().trim().min(2).max(100),

    customerEmail: emailPesananSchema,

    customerPhone: nomorTeleponSchema,

    shippingAddress: alamatPesananSchema,

    paymentMethod: metodePembayaranSchema,

    customerNote: z.string().trim().max(900).optional(),
  })
  .superRefine((value, context) => {
    // Mencegah satu produk dikirim berulang.
    const productIds = value.items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "Produk yang sama tidak boleh dikirim berulang.",
      });
    }
  });

// Validasi daftar pesanan pelanggan.
export const daftarPesananQuerySchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngkaQuery,
    z.number().int().min(1).max(BATAS_HALAMAN).default(1),
  ),

  limit: z.preprocess(
    normalisasiAngkaQuery,
    z.number().int().min(1).max(BATAS_LIMIT_PELANGGAN).default(10),
  ),
});

// Validasi daftar pesanan administrator.
export const daftarPesananAdminQuerySchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngkaQuery,
    z.number().int().min(1).max(BATAS_HALAMAN).default(1),
  ),

  limit: z.preprocess(
    normalisasiAngkaQuery,
    z.number().int().min(1).max(BATAS_LIMIT_ADMIN).default(10),
  ),

  search: z.string().trim().max(100).optional(),

  status: statusPesananSchema.optional(),
});

// Validasi parameter referensi pesanan pelanggan.
export const referensiPesananParamsSchema = z.strictObject({
  reference: z.string().trim().min(1).max(40),
});

// Validasi parameter nomor pesanan administrator.
export const nomorPesananParamsSchema = z.strictObject({
  orderNumber: z.string().trim().min(1).max(40),
});

// Validasi perubahan status pesanan.
export const ubahStatusPesananSchema = z.strictObject({
  status: statusPesananSchema,
});

// Tipe hasil inferensi schema.
export type BuatPesananInput = z.infer<typeof buatPesananSchema>;

export type ItemPesananInput = z.infer<typeof itemPesananSchema>;

export type AlamatPesananInput = z.infer<typeof alamatPesananSchema>;

export type MetodePembayaran = z.infer<typeof metodePembayaranSchema>;

export type StatusPesanan = z.infer<typeof statusPesananSchema>;

export type DaftarPesananQuery = z.infer<typeof daftarPesananQuerySchema>;

export type DaftarPesananAdminQuery = z.infer<
  typeof daftarPesananAdminQuerySchema
>;

export type UbahStatusPesananInput = z.infer<typeof ubahStatusPesananSchema>;
