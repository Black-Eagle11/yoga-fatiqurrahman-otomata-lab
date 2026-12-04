import { z } from "zod";

// Validasi email bersama untuk registrasi dan login.
const emailSchema = z
  .string()
  .trim()
  .max(191, "Email terlalu panjang.")
  .pipe(
    z.email({
      error: "Format email tidak valid.",
    }),
  )
  .transform((value) => value.toLowerCase());

// Validasi registrasi pengguna baru.
export const registrasiSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(100, "Nama maksimal 100 karakter."),

  email: emailSchema,

  password: z
    .string()
    .min(8, "Password minimal 8 karakter.")
    .max(128, "Password maksimal 128 karakter."),

  phone: z
    .string()
    .trim()
    .min(8, "Nomor telepon minimal 8 karakter.")
    .max(30, "Nomor telepon maksimal 30 karakter.")
    .optional(),
});

// Validasi login pengguna.
export const loginSchema = z.strictObject({
  email: emailSchema,

  password: z
    .string()
    .min(1, "Password wajib diisi.")
    .max(128, "Password terlalu panjang."),
});

// Tipe input registrasi setelah validasi dan transformasi.
export type RegistrasiInput = z.infer<typeof registrasiSchema>;

// Tipe input login setelah validasi dan transformasi.
export type LoginInput = z.infer<typeof loginSchema>;
