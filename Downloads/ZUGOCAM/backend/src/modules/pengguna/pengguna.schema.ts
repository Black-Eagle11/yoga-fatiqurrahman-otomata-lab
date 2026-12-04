import { z } from "zod";

// Validasi nomor telepon.
const nomorTeleponSchema = z
  .string()
  .trim()
  .min(8, "Nomor telepon minimal 8 karakter.")
  .max(32, "Nomor telepon terlalu panjang.")
  .regex(/^[0-9+\-().\s]+$/, "Format nomor telepon tidak valid.");

// Validasi perubahan profil.
export const ubahProfilSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter.")
      .max(120, "Nama maksimal 120 karakter."),

    phone: z.union([nomorTeleponSchema, z.null()]).optional(),
  })
  .strict();

// Validasi pembuatan alamat.
export const buatAlamatSchema = z
  .object({
    label: z.string().trim().min(1).max(60),

    recipientName: z.string().trim().min(2).max(120),

    phone: nomorTeleponSchema,

    province: z.string().trim().min(2).max(100),

    city: z.string().trim().min(2).max(100),

    district: z.string().trim().max(100).nullable().optional(),

    village: z.string().trim().max(100).nullable().optional(),

    postalCode: z.string().trim().min(3).max(10),

    addressLine: z.string().trim().min(8).max(500),

    deliveryNote: z.string().trim().max(500).nullable().optional(),

    isDefault: z.boolean().default(false),
  })
  .strict();

// Validasi perubahan alamat.
export const ubahAlamatSchema = z
  .object({
    label: z.string().trim().min(1).max(60).optional(),

    recipientName: z.string().trim().min(2).max(120).optional(),

    phone: nomorTeleponSchema.optional(),

    province: z.string().trim().min(2).max(100).optional(),

    city: z.string().trim().min(2).max(100).optional(),

    district: z.string().trim().max(100).nullable().optional(),

    village: z.string().trim().max(100).nullable().optional(),

    postalCode: z.string().trim().min(3).max(10).optional(),

    addressLine: z.string().trim().min(8).max(500).optional(),

    deliveryNote: z.string().trim().max(500).nullable().optional(),

    isDefault: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "Minimal satu data harus diubah.",
  );

// Validasi parameter ID alamat.
export const idAlamatParamsSchema = z.object({
  addressId: z.string().trim().min(1).max(30),
});

// Tipe input hasil inferensi Zod.
export type UbahProfilInput = z.infer<typeof ubahProfilSchema>;

export type BuatAlamatInput = z.infer<typeof buatAlamatSchema>;

export type UbahAlamatInput = z.infer<typeof ubahAlamatSchema>;
