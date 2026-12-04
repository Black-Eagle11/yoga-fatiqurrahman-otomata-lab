import { z } from "zod";

const BATAS_NOMINAL = 9_999_999_999_999.99;
const BATAS_KUOTA_PROMO = 4_294_967_295;

const kodePromoSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, "Kode promo minimal 3 karakter.")
  .max(50, "Kode promo maksimal 50 karakter.")
  .regex(
    /^[A-Z0-9][A-Z0-9_-]*$/,
    "Kode promo hanya boleh berisi huruf, angka, garis bawah, dan tanda hubung.",
  );

const urlGambarSchema = z
  .string()
  .trim()
  .max(500, "URL gambar terlalu panjang.")
  .refine(
    (value) => value.startsWith("/uploads/") || /^https?:\/\//i.test(value),
    "URL gambar harus berupa URL HTTP(S) atau path storage lokal.",
  );

const discountTypeSchema = z.enum(["PERCENTAGE", "FIXED"]);

// Menormalisasi input angka tanpa menggunakan z.coerce.
function normalisasiAngka(value: unknown): unknown {
  if (value === undefined || value === null) {
    return value;
  }

  if (typeof value === "string") {
    return Number(value.trim());
  }

  return value;
}

// Memvalidasi angka positif.
const angkaPositifSchema = z.preprocess(
  normalisasiAngka,
  z.number().positive("Nilai harus lebih dari nol.").max(BATAS_NOMINAL),
);

// Memvalidasi angka nonnegatif.
const angkaNonNegatifSchema = z.preprocess(
  normalisasiAngka,
  z.number().nonnegative("Nilai tidak boleh negatif.").max(BATAS_NOMINAL),
);

// Memvalidasi kuota maksimum penggunaan promo.
const kuotaPromoSchema = z.preprocess(
  normalisasiAngka,
  z
    .number()
    .int()
    .positive("Kuota promo harus lebih dari nol.")
    .max(BATAS_KUOTA_PROMO)
    .nullable(),
);

// Tipe data untuk validasi aturan bisnis diskon.
// Undefined diizinkan secara eksplisit untuk TypeScript strict.
type DataAturanDiskon = {
  discountType?: "PERCENTAGE" | "FIXED" | undefined;
  discountValue?: number | undefined;
  maxDiscount?: number | null | undefined;
  startsAt?: Date | undefined;
  endsAt?: Date | undefined;
};

// Memvalidasi aturan bisnis diskon.
function validasiAturanDiskon(
  data: DataAturanDiskon,
  context: z.RefinementCtx,
): void {
  if (
    data.discountType === "PERCENTAGE" &&
    data.discountValue !== undefined &&
    data.discountValue > 100
  ) {
    context.addIssue({
      code: "custom",
      path: ["discountValue"],
      message: "Diskon persentase maksimal 100%.",
    });
  }

  if (data.discountType === "FIXED" && data.maxDiscount != null) {
    context.addIssue({
      code: "custom",
      path: ["maxDiscount"],
      message: "Batas maksimum diskon hanya digunakan untuk promo persentase.",
    });
  }

  if (data.startsAt && data.endsAt && data.startsAt >= data.endsAt) {
    context.addIssue({
      code: "custom",
      path: ["endsAt"],
      message: "Tanggal berakhir harus setelah tanggal mulai.",
    });
  }
}

// Schema pembuatan promo.
export const buatPromoSchema = z
  .strictObject({
    code: kodePromoSchema,

    name: z
      .string()
      .trim()
      .min(2, "Nama promo minimal 2 karakter.")
      .max(100, "Nama promo maksimal 100 karakter."),

    description: z.string().trim().max(2000).nullable().optional(),

    discountType: discountTypeSchema,

    discountValue: angkaPositifSchema,

    minPurchase: angkaNonNegatifSchema.default(0),

    maxDiscount: angkaPositifSchema.nullable().optional(),

    maxUsage: kuotaPromoSchema.optional(),

    startsAt: z.coerce.date(),

    endsAt: z.coerce.date(),

    imageUrl: urlGambarSchema.nullable().optional(),

    isActive: z.boolean().default(true),
  })
  .superRefine(validasiAturanDiskon);

// Schema pembaruan promo.
export const ubahPromoSchema = z
  .strictObject({
    code: kodePromoSchema.optional(),

    name: z
      .string()
      .trim()
      .min(2, "Nama promo minimal 2 karakter.")
      .max(100, "Nama promo maksimal 100 karakter.")
      .optional(),

    description: z.string().trim().max(2000).nullable().optional(),

    discountType: discountTypeSchema.optional(),

    discountValue: angkaPositifSchema.optional(),

    minPurchase: angkaNonNegatifSchema.optional(),

    maxDiscount: angkaPositifSchema.nullable().optional(),

    maxUsage: kuotaPromoSchema.optional(),

    startsAt: z.coerce.date().optional(),

    endsAt: z.coerce.date().optional(),

    imageUrl: urlGambarSchema.nullable().optional(),

    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu data promo harus diubah.",
  });

// Schema validasi kode promo pelanggan.
export const validasiPromoSchema = z.strictObject({
  code: kodePromoSchema,

  subtotal: z.preprocess(
    normalisasiAngka,
    z
      .number()
      .int()
      .positive("Subtotal harus lebih dari nol.")
      .max(BATAS_NOMINAL),
  ),
});

// Schema daftar promo administrator.
export const promoQuerySchema = z.strictObject({
  page: z.preprocess(normalisasiAngka, z.number().int().min(1).default(1)),

  limit: z.preprocess(
    normalisasiAngka,
    z.number().int().min(1).max(100).default(20),
  ),

  search: z.string().trim().max(100).optional(),

  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
});

// Schema parameter ID promo.
export const promoIdParamsSchema = z.strictObject({
  promoId: z.string().trim().min(1).max(30),
});

// Tipe input pembuatan promo.
export type BuatPromoInput = z.infer<typeof buatPromoSchema>;

// Tipe input pembaruan promo.
export type UbahPromoInput = z.infer<typeof ubahPromoSchema>;

// Tipe input validasi promo.
export type ValidasiPromoInput = z.infer<typeof validasiPromoSchema>;

// Tipe input daftar promo administrator.
export type PromoQueryInput = z.infer<typeof promoQuerySchema>;
