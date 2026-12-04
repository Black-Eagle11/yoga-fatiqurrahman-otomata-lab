
import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI FAQ
// ==========================================================

export const DAFTAR_STATUS_FAQ = [
  "DRAFT",
  "PUBLISHED",
  "ARCHIVED",
] as const;

export const DAFTAR_URUTAN_FAQ = [
  "urutan",
  "terbaru",
  "terlama",
] as const;

// ==========================================================
// SCHEMA DASAR FAQ
// ==========================================================

// Status FAQ sesuai enum Prisma FaqStatus.
export const statusFaqSchema = z.enum(
  DAFTAR_STATUS_FAQ,
);

// Kategori FAQ dapat dikosongkan menggunakan null.
export const kategoriFaqSchema = z
  .string()
  .trim()
  .min(1, "Kategori FAQ tidak boleh kosong.")
  .max(100, "Kategori FAQ maksimal 100 karakter.")
  .nullable();

// Pertanyaan FAQ.
export const pertanyaanFaqSchema = z
  .string()
  .trim()
  .min(1, "Pertanyaan FAQ wajib diisi.")
  .max(500, "Pertanyaan FAQ maksimal 500 karakter.");

// Jawaban FAQ.
export const jawabanFaqSchema = z
  .string()
  .trim()
  .min(1, "Jawaban FAQ wajib diisi.")
  .max(20_000, "Jawaban FAQ maksimal 20.000 karakter.");

// Urutan tampilan FAQ.
export const urutanFaqSchema = z
  .number()
  .int()
  .min(0, "Urutan FAQ tidak boleh negatif.")
  .max(
    2_147_483_647,
    "Urutan FAQ melebihi batas maksimum.",
  );

// ==========================================================
// SCHEMA PARAMETER FAQ
// ==========================================================

export const faqIdParamsSchema = z.object({
  faqId: z
    .string()
    .trim()
    .min(1, "ID FAQ wajib diisi.")
    .max(30, "ID FAQ maksimal 30 karakter."),
}).strict();

// ==========================================================
// SCHEMA QUERY FAQ PUBLIK
// ==========================================================

export const daftarFaqPublikQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(20),

  q: z
    .string()
    .trim()
    .max(100)
    .optional(),

  category: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  sort: z
    .enum(DAFTAR_URUTAN_FAQ)
    .default("urutan"),
}).strict();

// ==========================================================
// SCHEMA QUERY FAQ ADMIN
// ==========================================================

export const daftarFaqAdminQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10),

  q: z
    .string()
    .trim()
    .max(100)
    .optional(),

  category: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  status: statusFaqSchema.optional(),
}).strict();

// ==========================================================
// SCHEMA MEMBUAT FAQ
// ==========================================================

export const buatFaqSchema = z.object({
  category: kategoriFaqSchema.optional(),

  question: pertanyaanFaqSchema,

  answer: jawabanFaqSchema,

  sortOrder: urutanFaqSchema.default(0),

  status: statusFaqSchema.default("DRAFT"),
}).strict();

// ==========================================================
// SCHEMA MEMPERBARUI FAQ
// ==========================================================

export const ubahFaqSchema = z.object({
  category: kategoriFaqSchema.optional(),

  question: pertanyaanFaqSchema.optional(),

  answer: jawabanFaqSchema.optional(),

  sortOrder: urutanFaqSchema.optional(),

  status: statusFaqSchema.optional(),
})
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "Minimal satu field harus diperbarui.",
    },
  );

// ==========================================================
// TIPE DATA FAQ
// ==========================================================

export type StatusFaq = z.infer<
  typeof statusFaqSchema
>;

export type UrutanFaq = z.infer<
  typeof daftarFaqPublikQuerySchema.shape.sort
>;

export type DaftarFaqPublikQuery = z.infer<
  typeof daftarFaqPublikQuerySchema
>;

export type DaftarFaqAdminQuery = z.infer<
  typeof daftarFaqAdminQuerySchema
>;

export type FaqIdParams = z.infer<
  typeof faqIdParamsSchema
>;

export type BuatFaqInput = z.infer<
  typeof buatFaqSchema
>;

export type UbahFaqInput = z.infer<
  typeof ubahFaqSchema
>;
