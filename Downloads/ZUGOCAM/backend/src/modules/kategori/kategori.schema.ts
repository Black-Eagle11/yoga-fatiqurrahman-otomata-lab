import { z } from "zod";

export const daftarKategoriSchema = z
  .object({
    q: z
      .string()
      .trim()
      .max(100, "Pencarian maksimal 100 karakter.")
      .optional(),

    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(12),

    sort: z.enum(["name_asc", "newest"]).default("name_asc"),
  })
  .strict();

export const kategoriSlugSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1, "Slug kategori wajib diisi.")
      .max(120, "Slug kategori terlalu panjang.")
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Format slug kategori tidak valid."),
  })
  .strict();

export type DaftarKategoriInput = z.infer<typeof daftarKategoriSchema>;

export type KategoriSlugInput = z.infer<typeof kategoriSlugSchema>;
