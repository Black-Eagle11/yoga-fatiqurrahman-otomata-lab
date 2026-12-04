import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_HALAMAN = 1_000_000;
const BATAS_LIMIT_PELANGGAN = 30;
const BATAS_LIMIT_ADMIN = 100;
const BATAS_RATING_MINIMUM = 1;
const BATAS_RATING_MAKSIMUM = 5;
const BATAS_PANJANG_KOMENTAR = 5_000;

// ==========================================================
// NORMALISASI QUERY
// ==========================================================

// Mengubah angka dari query URL menjadi number.
function normalisasiAngkaQuery(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === "string") {
    const nilaiBersih = value.trim();

    return nilaiBersih.length > 0
      ? Number(nilaiBersih)
      : Number.NaN;
  }

  if (typeof value === "number") {
    return value;
  }

  return Number.NaN;
}

// Memvalidasi boolean dari query URL.
const booleanQuerySchema = z
  .union([
    z.boolean(),
    z
      .enum(["true", "false"])
      .transform((value) => value === "true"),
  ])
  .optional();

// ==========================================================
// VALIDASI RATING
// ==========================================================

// Rating produk menggunakan skala 1 sampai 5.
export const ratingUlasanSchema = z
  .number()
  .int()
  .min(
    BATAS_RATING_MINIMUM,
    "Rating minimal adalah 1.",
  )
  .max(
    BATAS_RATING_MAKSIMUM,
    "Rating maksimal adalah 5.",
  );

// ==========================================================
// VALIDASI PARAMETER PRODUK
// ==========================================================

// Parameter ID produk.
export const ulasanProdukParamsSchema = z.strictObject({
  productId: z
    .string()
    .trim()
    .min(1, "ID produk wajib diisi.")
    .max(30, "ID produk maksimal 30 karakter."),
});

// ==========================================================
// VALIDASI PARAMETER ULASAN
// ==========================================================

// Parameter ID ulasan.
export const ulasanParamsSchema = z.strictObject({
  reviewId: z
    .string()
    .trim()
    .min(1, "ID ulasan wajib diisi.")
    .max(30, "ID ulasan maksimal 30 karakter."),
});

// ==========================================================
// VALIDASI DAFTAR ULASAN PUBLIK
// ==========================================================

// Query daftar ulasan suatu produk.
export const daftarUlasanProdukQuerySchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngkaQuery,
    z
      .number()
      .int()
      .min(1)
      .max(BATAS_HALAMAN)
      .default(1),
  ),

  limit: z.preprocess(
    normalisasiAngkaQuery,
    z
      .number()
      .int()
      .min(1)
      .max(BATAS_LIMIT_PELANGGAN)
      .default(10),
  ),
});

// ==========================================================
// VALIDASI PEMBUATAN ULASAN
// ==========================================================

// Data yang dikirim pelanggan untuk membuat ulasan.
export const buatUlasanSchema = z.strictObject({
  orderItemId: z
    .string()
    .trim()
    .min(1, "Item pesanan wajib dipilih.")
    .max(30, "ID item pesanan maksimal 30 karakter."),

  rating: ratingUlasanSchema,

  title: z
    .string()
    .trim()
    .min(3, "Judul ulasan minimal 3 karakter.")
    .max(191, "Judul ulasan maksimal 191 karakter.")
    .nullable()
    .optional(),

  comment: z
    .string()
    .trim()
    .min(5, "Komentar minimal 5 karakter.")
    .max(
      BATAS_PANJANG_KOMENTAR,
      "Komentar maksimal 5.000 karakter.",
    ),
});

// ==========================================================
// VALIDASI PEMBARUAN ULASAN
// ==========================================================

// Data perubahan ulasan pelanggan.
export const ubahUlasanSchema = z
  .strictObject({
    rating: ratingUlasanSchema.optional(),

    title: z
      .string()
      .trim()
      .min(3, "Judul ulasan minimal 3 karakter.")
      .max(191, "Judul ulasan maksimal 191 karakter.")
      .nullable()
      .optional(),

    comment: z
      .string()
      .trim()
      .min(5, "Komentar minimal 5 karakter.")
      .max(
        BATAS_PANJANG_KOMENTAR,
        "Komentar maksimal 5.000 karakter.",
      )
      .optional(),
  })
  .refine(
    (value) => Object.keys(value).length > 0,
    {
      message: "Minimal satu data ulasan harus diperbarui.",
    },
  );

// ==========================================================
// VALIDASI DAFTAR ULASAN ADMIN
// ==========================================================

// Filter daftar ulasan administrator.
export const daftarUlasanAdminQuerySchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngkaQuery,
    z
      .number()
      .int()
      .min(1)
      .max(BATAS_HALAMAN)
      .default(1),
  ),

  limit: z.preprocess(
    normalisasiAngkaQuery,
    z
      .number()
      .int()
      .min(1)
      .max(BATAS_LIMIT_ADMIN)
      .default(10),
  ),

  search: z
    .string()
    .trim()
    .max(100, "Pencarian maksimal 100 karakter.")
    .optional(),

  productId: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .optional(),

  rating: z
    .preprocess(
      normalisasiAngkaQuery,
      ratingUlasanSchema,
    )
    .optional(),

  isPublished: booleanQuerySchema,
});

// ==========================================================
// VALIDASI MODERASI ULASAN
// ==========================================================

// Mengubah status publikasi ulasan.
export const ubahPublikasiUlasanSchema = z.strictObject({
  isPublished: z.boolean(),
});

// ==========================================================
// TIPE HASIL VALIDASI
// ==========================================================

export type UlasanProdukParams = z.infer<
  typeof ulasanProdukParamsSchema
>;

export type UlasanParams = z.infer<
  typeof ulasanParamsSchema
>;

export type DaftarUlasanProdukQuery = z.infer<
  typeof daftarUlasanProdukQuerySchema
>;

export type BuatUlasanInput = z.infer<
  typeof buatUlasanSchema
>;

export type UbahUlasanInput = z.infer<
  typeof ubahUlasanSchema
>;

export type DaftarUlasanAdminQuery = z.infer<
  typeof daftarUlasanAdminQuerySchema
>;

export type UbahPublikasiUlasanInput = z.infer<
  typeof ubahPublikasiUlasanSchema
>;
