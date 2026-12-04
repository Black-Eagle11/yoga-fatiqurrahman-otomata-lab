import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_HALAMAN = 1_000_000;
const BATAS_LIMIT = 50;

const BATAS_SUBJEK = 191;
const BATAS_KATEGORI = 100;
const BATAS_DESKRIPSI = 20_000;
const BATAS_CATATAN = 5_000;

const BATAS_NAMA_FILE = 255;
const BATAS_STORAGE_KEY = 500;
const BATAS_URL_FILE = 1_000;

const BATAS_UKURAN_FILE = 50 * 1024 * 1024;
const BATAS_JUMLAH_LAMPIRAN = 5;

// ==========================================================
// NORMALISASI INPUT ANGKA
// ==========================================================

// Mengubah nilai query menjadi number sebelum divalidasi.
function normalisasiAngka(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === "string" || typeof value === "number") {
    return Number(value);
  }

  return Number.NaN;
}

// ==========================================================
// VALIDASI ID
// ==========================================================

// Validasi ID database.
const idDatabaseSchema = z
  .string()
  .trim()
  .min(1, "ID wajib diisi.")
  .max(30, "ID maksimal 30 karakter.");

// ==========================================================
// VALIDASI STATUS
// ==========================================================

// Status klaim garansi yang tersedia.
const statusKlaimGaransiSchema = z.enum([
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WAITING_FOR_PRODUCT",
  "PRODUCT_RECEIVED",
  "IN_REPAIR",
  "COMPLETED",
  "CANCELLED",
]);

// Status yang dapat ditetapkan administrator.
const statusKlaimGaransiAdminSchema = z.enum([
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WAITING_FOR_PRODUCT",
  "PRODUCT_RECEIVED",
  "IN_REPAIR",
  "COMPLETED",
]);

// Hasil penyelesaian klaim garansi.
const hasilKlaimGaransiSchema = z.enum([
  "REPAIRED",
  "REPLACED",
  "NO_DEFECT_FOUND",
  "OTHER",
]);

// ==========================================================
// VALIDASI PENCARIAN
// ==========================================================

// Pencarian klaim berdasarkan nomor atau informasi produk.
const pencarianKlaimGaransiSchema = z
  .string()
  .trim()
  .max(100, "Pencarian maksimal 100 karakter.")
  .optional()
  .transform((value) => value || undefined);

// ==========================================================
// QUERY DAFTAR KLAIM PELANGGAN
// ==========================================================

// GET /warranty-claims
export const daftarKlaimGaransiSchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngka,
    z
      .number()
      .int()
      .min(1, "Halaman minimal 1.")
      .max(BATAS_HALAMAN)
      .default(1),
  ),

  limit: z.preprocess(
    normalisasiAngka,
    z
      .number()
      .int()
      .min(1, "Limit minimal 1.")
      .max(BATAS_LIMIT, "Limit maksimal 50.")
      .default(10),
  ),

  search: pencarianKlaimGaransiSchema,

  status: statusKlaimGaransiSchema.optional(),
});

// ==========================================================
// QUERY DAFTAR KLAIM ADMIN
// ==========================================================

// GET /admin/warranty-claims
export const daftarKlaimGaransiAdminSchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngka,
    z.number().int().min(1).max(BATAS_HALAMAN).default(1),
  ),

  limit: z.preprocess(
    normalisasiAngka,
    z.number().int().min(1).max(BATAS_LIMIT).default(10),
  ),

  search: pencarianKlaimGaransiSchema,

  status: statusKlaimGaransiSchema.optional(),

  userId: idDatabaseSchema.optional(),
});

// ==========================================================
// PARAMETER DETAIL KLAIM
// ==========================================================

// GET /warranty-claims/:claimId
export const idKlaimGaransiParamsSchema = z.strictObject({
  claimId: idDatabaseSchema,
});

// ==========================================================
// PARAMETER LAMPIRAN
// ==========================================================

// ID lampiran klaim garansi.
export const idLampiranKlaimGaransiParamsSchema = z.strictObject({
  claimId: idDatabaseSchema,
  attachmentId: idDatabaseSchema,
});

// ==========================================================
// PEMBUATAN KLAIM GARANSI
// ==========================================================

// POST /warranty-claims
export const buatKlaimGaransiSchema = z.strictObject({
  orderId: idDatabaseSchema,

  warrantyUnitId: idDatabaseSchema,

  subject: z
    .string()
    .trim()
    .min(3, "Subjek minimal 3 karakter.")
    .max(BATAS_SUBJEK, "Subjek maksimal 191 karakter."),

  issueCategory: z
    .string()
    .trim()
    .min(2, "Kategori masalah minimal 2 karakter.")
    .max(BATAS_KATEGORI, "Kategori masalah maksimal 100 karakter."),

  description: z
    .string()
    .trim()
    .min(20, "Deskripsi masalah minimal 20 karakter.")
    .max(
      BATAS_DESKRIPSI,
      "Deskripsi masalah maksimal 20.000 karakter.",
    ),

  customerNote: z
    .string()
    .trim()
    .max(BATAS_CATATAN, "Catatan pelanggan maksimal 5.000 karakter.")
    .nullable()
    .optional(),
});

// ==========================================================
// PEMBATALAN KLAIM GARANSI
// ==========================================================

// POST /warranty-claims/:claimId/cancel
export const batalkanKlaimGaransiSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(3, "Alasan pembatalan minimal 3 karakter.")
    .max(1_000, "Alasan pembatalan maksimal 1.000 karakter.")
    .optional(),
});

// ==========================================================
// VALIDASI LAMPIRAN
// ==========================================================

// MIME type file bukti klaim yang diperbolehkan.
const mimeTypeLampiranSchema = z.enum([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

// Satu lampiran klaim garansi.
export const lampiranKlaimGaransiSchema = z.strictObject({
  storageKey: z
    .string()
    .trim()
    .min(1, "Storage key wajib diisi.")
    .max(BATAS_STORAGE_KEY),

  publicUrl: z
    .string()
    .trim()
    .min(1, "URL file wajib diisi.")
    .max(BATAS_URL_FILE),

  originalName: z
    .string()
    .trim()
    .min(1, "Nama file wajib diisi.")
    .max(BATAS_NAMA_FILE),

  mimeType: mimeTypeLampiranSchema,

  sizeBytes: z
    .number()
    .int()
    .positive("Ukuran file harus lebih dari nol.")
    .max(
      BATAS_UKURAN_FILE,
      "Ukuran setiap lampiran maksimal 50 MB.",
    ),
});

// ==========================================================
// PENAMBAHAN LAMPIRAN
// ==========================================================

// POST /warranty-claims/:claimId/attachments
export const tambahLampiranKlaimGaransiSchema = z.strictObject({
  attachments: z
    .array(lampiranKlaimGaransiSchema)
    .min(1, "Minimal satu lampiran wajib disertakan.")
    .max(
      BATAS_JUMLAH_LAMPIRAN,
      "Maksimal lima lampiran dalam satu request.",
    ),
});

// ==========================================================
// PEMBARUAN STATUS ADMINISTRATOR
// ==========================================================

// PATCH /admin/warranty-claims/:claimId/status
export const ubahStatusKlaimGaransiSchema = z
  .strictObject({
    status: statusKlaimGaransiAdminSchema,

    adminNote: z
      .string()
      .trim()
      .max(BATAS_CATATAN, "Catatan admin maksimal 5.000 karakter.")
      .nullable()
      .optional(),

    rejectionReason: z
      .string()
      .trim()
      .min(3, "Alasan penolakan minimal 3 karakter.")
      .max(5_000, "Alasan penolakan maksimal 5.000 karakter.")
      .nullable()
      .optional(),

    resolution: hasilKlaimGaransiSchema.optional(),
  })
  .superRefine((value, context) => {
    // Klaim yang ditolak wajib memiliki alasan penolakan.
    if (
      value.status === "REJECTED" &&
      !value.rejectionReason?.trim()
    ) {
      context.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "Alasan penolakan wajib diisi.",
      });
    }

    // Klaim yang diselesaikan wajib memiliki hasil penyelesaian.
    if (
      value.status === "COMPLETED" &&
      value.resolution === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["resolution"],
        message: "Hasil penyelesaian klaim wajib diisi.",
      });
    }

    // Hasil penyelesaian hanya boleh diberikan saat status COMPLETED.
    if (
      value.status !== "COMPLETED" &&
      value.resolution !== undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["resolution"],
        message:
          "Hasil penyelesaian hanya dapat diisi ketika klaim selesai.",
      });
    }

    // Alasan penolakan hanya digunakan ketika klaim ditolak.
    if (
      value.status !== "REJECTED" &&
      value.rejectionReason !== undefined &&
      value.rejectionReason !== null
    ) {
      context.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message:
          "Alasan penolakan hanya dapat diisi ketika klaim ditolak.",
      });
    }
  });

// ==========================================================
// TIPE HASIL VALIDASI
// ==========================================================

export type DaftarKlaimGaransiInput = z.infer<
  typeof daftarKlaimGaransiSchema
>;

export type DaftarKlaimGaransiAdminInput = z.infer<
  typeof daftarKlaimGaransiAdminSchema
>;

export type BuatKlaimGaransiInput = z.infer<
  typeof buatKlaimGaransiSchema
>;

export type BatalkanKlaimGaransiInput = z.infer<
  typeof batalkanKlaimGaransiSchema
>;

export type TambahLampiranKlaimGaransiInput = z.infer<
  typeof tambahLampiranKlaimGaransiSchema
>;

export type UbahStatusKlaimGaransiInput = z.infer<
  typeof ubahStatusKlaimGaransiSchema
>;
