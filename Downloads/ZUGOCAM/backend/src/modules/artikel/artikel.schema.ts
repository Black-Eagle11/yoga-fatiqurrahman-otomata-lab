import { z } from "zod";

// Urutan artikel yang dapat diminta oleh pelanggan.
export const urutanArtikelSchema = z.enum(["terbaru", "terlama"]);

// Validasi query daftar artikel.
export const daftarArtikelQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(24).default(9),

  q: z.string().trim().max(100).optional(),

  category: z.string().trim().min(1).max(80).optional(),

  sort: urutanArtikelSchema.default("terbaru"),
});

// Validasi slug artikel.
export const slugArtikelParamsSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(191)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Format slug artikel tidak valid."),
});

// Tipe query daftar artikel.
export type DaftarArtikelQuery = z.infer<typeof daftarArtikelQuerySchema>;

// Tipe parameter slug.
export type SlugArtikelParams = z.infer<typeof slugArtikelParamsSchema>;
