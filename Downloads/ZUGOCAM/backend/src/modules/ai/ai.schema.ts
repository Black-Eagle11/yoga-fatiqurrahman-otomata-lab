import { z } from "zod";

// Mode yang tersedia untuk asisten Eza.
export const modeAiSchema = z.enum(["pencarian", "spesifikasi"]);

// Validasi pesan pada riwayat percakapan.
export const riwayatAiSchema = z.object({
  role: z.enum(["user", "assistant"]),

  content: z.string().trim().min(1).max(2000),
});

// Validasi request percakapan AI.
export const aiChatSchema = z
  .object({
    mode: modeAiSchema,

    message: z
      .string()
      .trim()
      .min(3, "Pesan minimal 3 karakter.")
      .max(1500, "Pesan maksimal 1500 karakter."),

    history: z
      .array(riwayatAiSchema)
      .max(10, "Riwayat percakapan terlalu panjang.")
      .default([]),

    productSlug: z.string().trim().min(1).max(180).optional(),
  })
  .superRefine((value, context) => {
    // Mode spesifikasi wajib menerima slug produk.
    if (value.mode === "spesifikasi" && !value.productSlug) {
      context.addIssue({
        code: "custom",
        path: ["productSlug"],
        message: "Produk yang akan dianalisis wajib dipilih.",
      });
    }
  });

// Tipe hasil validasi.
export type AiChatInput = z.infer<typeof aiChatSchema>;

export type RiwayatAiInput = z.infer<typeof riwayatAiSchema>;

export type ModeAi = z.infer<typeof modeAiSchema>;
