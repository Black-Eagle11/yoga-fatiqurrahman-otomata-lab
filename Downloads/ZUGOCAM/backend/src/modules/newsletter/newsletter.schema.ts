import { z } from "zod";

// Batas panjang data newsletter.
const BATAS_EMAIL = 191;
const BATAS_SOURCE = 80;

// Validasi email newsletter.
const emailNewsletterSchema = z
  .string()
  .trim()
  .max(BATAS_EMAIL, "Email terlalu panjang.")
  .transform((nilai) => nilai.normalize("NFKC").toLowerCase())
  .pipe(
    z
      .email({
        error: "Format email tidak valid.",
      })
      .max(BATAS_EMAIL, "Email terlalu panjang."),
  );

// Validasi permintaan pendaftaran newsletter.
export const langgananNewsletterSchema = z.strictObject({
  email: emailNewsletterSchema,

  consent: z
    .boolean()
    .refine(
      (nilai) => nilai === true,
      "Persetujuan berlangganan wajib diberikan.",
    ),

  source: z
    .string()
    .trim()
    .min(1, "Sumber pendaftaran tidak boleh kosong.")
    .max(BATAS_SOURCE, "Sumber pendaftaran terlalu panjang.")
    .optional(),
});

// Tipe payload pendaftaran newsletter.
export type LanggananNewsletterInput = z.infer<
  typeof langgananNewsletterSchema
>;
