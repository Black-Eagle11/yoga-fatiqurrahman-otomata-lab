import { z } from "zod";

const BATAS_HARGA = 9_999_999_999_999.99;
const BATAS_STOK = 2_147_483_647;

// Mengubah input numerik menjadi number tanpa z.coerce.
function normalisasiAngka(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint" ||
    value === null
  ) {
    return Number(value);
  }

  return Number.NaN;
}

// Memvalidasi slug produk.
const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug wajib diisi.")
  .max(191, "Slug maksimal 191 karakter.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Format slug tidak valid.");

// Memvalidasi SKU produk.
const skuSchema = z
  .string()
  .trim()
  .min(2, "SKU minimal 2 karakter.")
  .max(100, "SKU maksimal 100 karakter.")
  .transform((value) => value.toUpperCase());

// Memvalidasi nama produk.
const namaProdukSchema = z
  .string()
  .trim()
  .min(2, "Nama produk minimal 2 karakter.")
  .max(191, "Nama produk maksimal 191 karakter.");

// Memvalidasi harga produk.
const hargaSchema = z.preprocess(
  normalisasiAngka,
  z
    .number()
    .positive("Harga harus lebih dari nol.")
    .max(BATAS_HARGA, "Harga melebihi kapasitas kolom database."),
);

// Memvalidasi filter harga.
const filterHargaSchema = z.preprocess(
  normalisasiAngka,
  z.number().min(0, "Harga tidak boleh negatif.").max(BATAS_HARGA),
);

// Memvalidasi stok produk.
const stokSchema = z.preprocess(
  normalisasiAngka,
  z.number().int().min(0, "Stok tidak boleh negatif.").max(BATAS_STOK),
);

// Memastikan referensi gambar berupa URL HTTP(S) atau path lokal.
function isImageReferenceValid(value: string): boolean {
  if (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !value.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    return true;
  }

  try {
    const url = new URL(value);

    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const imageReferenceSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    isImageReferenceValid,
    "Referensi gambar harus berupa URL HTTP(S) atau path lokal yang valid.",
  );

// Memvalidasi URL utama gambar produk.
const imageUrlSchema = z
  .union([imageReferenceSchema, z.literal(""), z.null()])
  .optional();

// Memvalidasi kumpulan gambar produk.
const gallerySchema = z
  .array(imageReferenceSchema)
  .max(10, "Maksimal 10 gambar tambahan.");

// Memvalidasi objek spesifikasi produk.
const specificationsSchema = z.record(z.string(), z.unknown());

// Memvalidasi query boolean dari URL.
const booleanQuerySchema = z
  .union([
    z.boolean(),
    z.enum(["true", "false"]).transform((value) => value === "true"),
  ])
  .optional();

// Schema daftar produk publik.
export const daftarProdukSchema = z
  .strictObject({
    q: z
      .string()
      .trim()
      .max(100, "Pencarian maksimal 100 karakter.")
      .optional(),

    kategori: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),

    brand: z.string().trim().max(100).optional(),

    minPrice: filterHargaSchema.optional(),

    maxPrice: filterHargaSchema.optional(),

    page: z.preprocess(
      normalisasiAngka,
      z.number().int().min(1).max(1_000_000).default(1),
    ),

    limit: z.preprocess(
      normalisasiAngka,
      z.number().int().min(1).max(100).default(12),
    ),

    sort: z
      .enum(["newest", "price_asc", "price_desc", "name_asc"])
      .default("newest"),
  })
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    {
      message: "Harga minimum tidak boleh melebihi harga maksimum.",
      path: ["minPrice"],
    },
  );

// Schema daftar produk administrator.
export const daftarProdukAdminSchema = z.strictObject({
  page: z.preprocess(
    normalisasiAngka,
    z.number().int().min(1).max(1_000_000).default(1),
  ),

  limit: z.preprocess(
    normalisasiAngka,
    z.number().int().min(1).max(100).default(10),
  ),

  search: z.string().trim().max(100).optional(),

  categoryId: z.string().trim().min(1).max(30).optional(),

  isActive: booleanQuerySchema,

  isFeatured: booleanQuerySchema,
});

// Schema detail produk publik.
export const detailProdukSchema = z.strictObject({
  slug: slugSchema,
});

// Schema ID produk.
export const idProdukSchema = z.strictObject({
  id: z.string().trim().min(1).max(30),
});

// Schema pembuatan produk.
export const buatProdukSchema = z.strictObject({
  categoryId: z.string().trim().min(1).max(30),

  name: namaProdukSchema,

  slug: z.string().trim().max(191).optional(),

  sku: skuSchema,

  brand: z.string().trim().max(100).nullable().optional(),

  description: z.string().trim().max(10_000).nullable().optional(),

  price: hargaSchema,

  stock: stokSchema.default(0),

  imageUrl: imageUrlSchema,

  gallery: gallerySchema.default([]),

  specifications: specificationsSchema.default({}),

  isFeatured: z.boolean().default(false),

  isActive: z.boolean().default(true),
});

// Schema pembaruan produk.
export const ubahProdukSchema = z
  .strictObject({
    categoryId: z.string().trim().min(1).max(30).optional(),

    name: namaProdukSchema.optional(),

    slug: z.string().trim().max(191).optional(),

    sku: skuSchema.optional(),

    brand: z.string().trim().max(100).nullable().optional(),

    description: z.string().trim().max(10_000).nullable().optional(),

    price: hargaSchema.optional(),

    stock: stokSchema.optional(),

    imageUrl: imageUrlSchema,

    gallery: gallerySchema.optional(),

    specifications: specificationsSchema.optional(),

    isFeatured: z.boolean().optional(),

    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Minimal satu data produk harus diperbarui.",
  });

// Tipe hasil validasi produk.
export type DaftarProdukInput = z.infer<typeof daftarProdukSchema>;

export type DaftarProdukAdminInput = z.infer<typeof daftarProdukAdminSchema>;

export type BuatProdukInput = z.infer<typeof buatProdukSchema>;

export type UbahProdukInput = z.infer<typeof ubahProdukSchema>;
