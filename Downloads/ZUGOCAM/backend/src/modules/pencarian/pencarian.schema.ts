import { z } from "zod";

// Batas nilai harga untuk menjaga keamanan input numerik.
const BATAS_HARGA = Number.MAX_SAFE_INTEGER;

// Batas nomor halaman.
const BATAS_HALAMAN = 100_000;

// Pilihan pengurutan hasil pencarian.
export const urutanPencarianSchema = z.enum([
  "relevance",
  "newest",
  "price_asc",
  "price_desc",
]);

// Normalisasi kata kunci pencarian.
const kataKunciSchema = z
  .string()
  .trim()
  .max(120, "Kata kunci terlalu panjang.")
  .transform((nilai) => nilai.normalize("NFKC").replace(/\s+/g, " "));

// Normalisasi slug kategori.
const kategoriSchema = z
  .string()
  .trim()
  .min(1, "Kategori tidak boleh kosong.")
  .max(120, "Slug kategori terlalu panjang.")
  .transform((nilai) => nilai.normalize("NFKC").toLowerCase());

// Normalisasi nama merek.
const merekSchema = z
  .string()
  .trim()
  .min(1, "Nama merek tidak boleh kosong.")
  .max(100, "Nama merek terlalu panjang.")
  .transform((nilai) => nilai.normalize("NFKC"));

// Mengubah input angka dari query menjadi number.
function normalisasiAngkaQuery(nilai: unknown): unknown {
  if (nilai === undefined || nilai === null) {
    return undefined;
  }

  if (typeof nilai === "string") {
    const hasil = nilai.trim();

    return hasil === "" ? undefined : Number(hasil);
  }

  return nilai;
}

// Validasi parameter harga.
// Nilai kosong diperlakukan sebagai tidak ada filter.
const hargaQuerySchema = z.preprocess(
  normalisasiAngkaQuery,
  z
    .number()
    .nonnegative("Harga tidak boleh negatif.")
    .max(BATAS_HARGA, "Harga melebihi batas maksimum.")
    .optional(),
);

// Validasi nomor halaman.
const halamanQuerySchema = z.preprocess(
  normalisasiAngkaQuery,
  z
    .number()
    .int("Nomor halaman harus berupa bilangan bulat.")
    .min(1, "Nomor halaman minimal 1.")
    .max(BATAS_HALAMAN, "Nomor halaman terlalu besar.")
    .default(1),
);

// Validasi jumlah hasil per halaman.
const limitQuerySchema = z.preprocess(
  normalisasiAngkaQuery,
  z
    .number()
    .int("Limit harus berupa bilangan bulat.")
    .min(1, "Limit minimal 1.")
    .max(48, "Limit maksimal 48.")
    .default(12),
);

// Validasi parameter pencarian produk.
export const pencarianQuerySchema = z
  .strictObject({
    q: kataKunciSchema.default(""),

    category: kategoriSchema.optional(),

    brand: merekSchema.optional(),

    minPrice: hargaQuerySchema,

    maxPrice: hargaQuerySchema,

    page: halamanQuerySchema,

    limit: limitQuerySchema,

    sort: urutanPencarianSchema.default("relevance"),
  })
  .superRefine((value, context) => {
    // Memastikan rentang harga tidak terbalik.
    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxPrice"],
        message:
          "Harga maksimum harus lebih besar atau sama dengan harga minimum.",
      });
    }
  });

// Validasi parameter saran pencarian.
export const saranPencarianQuerySchema = z.strictObject({
  q: z
    .string()
    .trim()
    .min(2, "Masukkan minimal 2 karakter.")
    .max(80, "Kata kunci terlalu panjang.")
    .transform((nilai) => nilai.normalize("NFKC").replace(/\s+/g, " ")),
});

// Tipe input pencarian produk.
export type PencarianQueryInput = z.infer<typeof pencarianQuerySchema>;

// Tipe input saran pencarian.
export type SaranPencarianQueryInput = z.infer<
  typeof saranPencarianQuerySchema
>;

// Tipe pilihan pengurutan.
export type UrutanPencarian = z.infer<typeof urutanPencarianSchema>;
