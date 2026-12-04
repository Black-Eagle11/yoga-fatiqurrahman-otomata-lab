
import "dotenv/config";

import { z } from "zod";

// ==========================================================
// KONSTANTA
// ==========================================================

const ukuranFileMaksimum = 50 * 1024 * 1024;

const polaNamaHeaderHttp = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

// ==========================================================
// SCHEMA VALIDASI UMUM
// ==========================================================

// Mengubah string kosong menjadi undefined.
const optionalTrimmedStringSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

// Memvalidasi alamat email opsional.
const optionalEmailSchema = optionalTrimmedStringSchema.pipe(
  z.email({
    error: "Format email tidak valid.",
  }).optional(),
);

// Memvalidasi nama HTTP header opsional.
const optionalHttpHeaderNameSchema = optionalTrimmedStringSchema
  .pipe(
    z
      .string()
      .regex(polaNamaHeaderHttp, "Nama HTTP header tidak valid.")
      .optional(),
  )
  .transform((value) => value?.toLowerCase());

// Memvalidasi kode pos Indonesia.
const optionalKodePosSchema = optionalTrimmedStringSchema.pipe(
  z
    .string()
    .regex(/^\d{5}$/, "Kode pos harus terdiri dari 5 digit.")
    .optional(),
);

// ==========================================================
// UTILITAS URL
// ==========================================================

// Menghapus seluruh garis miring di akhir string.
function hapusGarisMiringAkhir(value: string): string {
  let hasil = value;

  while (hasil.endsWith("/")) {
    hasil = hasil.slice(0, -1);
  }

  return hasil;
}

// Memeriksa apakah nilai merupakan path lokal storage.
function adalahPathLokalStorage(value: string): boolean {
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    value.includes("?") ||
    value.includes("#")
  ) {
    return false;
  }

  const bagianPath = value.split("/");

  return bagianPath.every(
    (bagian) => bagian !== "." && bagian !== "..",
  );
}

// Memvalidasi URL CORS sebagai origin tanpa path tambahan.
const corsOriginItemSchema = z
  .url({
    protocol: /^https?$/,
    error: "CORS origin harus menggunakan HTTP atau HTTPS.",
  })
  .refine((value) => {
    const url = new URL(value);

    return (
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    );
  }, "CORS origin harus berupa origin tanpa kredensial, path, query, atau hash.")
  .transform((value) => new URL(value).origin);

// Memvalidasi URL publik storage.
const storagePublicBaseUrlSchema = z
  .string()
  .trim()
  .min(1, "URL publik storage wajib diisi.")
  .refine((value) => {
    if (adalahPathLokalStorage(value)) {
      return true;
    }

    try {
      const url = new URL(value);

      return (
        (url.protocol === "http:" || url.protocol === "https:") &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      );
    } catch {
      return false;
    }
  }, "STORAGE_PUBLIC_BASE_URL harus berupa path lokal atau URL HTTP(S) yang valid tanpa kredensial, query, atau hash.")
  .transform(hapusGarisMiringAkhir);

// ==========================================================
// SCHEMA DASAR ENVIRONMENT
// ==========================================================

const environmentSchemaDasar = z.object({
  // ========================================================
  // 1. KONFIGURASI APLIKASI
  // ========================================================

  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  HOST: z.string().trim().min(1, "HOST wajib diisi.").default("127.0.0.1"),

  PORT: z.coerce
    .number()
    .int()
    .min(1, "PORT minimal 1.")
    .max(65535, "PORT maksimal 65535.")
    .default(8080),

  // ========================================================
  // 2. KONFIGURASI DATABASE
  // ========================================================

  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL wajib diisi."),

  DATABASE_HOST: z
    .string()
    .trim()
    .min(1, "DATABASE_HOST wajib diisi.")
    .default("127.0.0.1"),

  DATABASE_PORT: z.coerce
    .number()
    .int()
    .min(1, "DATABASE_PORT minimal 1.")
    .max(65535, "DATABASE_PORT maksimal 65535.")
    .default(3306),

  DATABASE_USER: z
    .string()
    .trim()
    .min(1, "DATABASE_USER wajib diisi.")
    .default("root"),

  DATABASE_PASSWORD: z.string().default(""),

  DATABASE_NAME: z
    .string()
    .trim()
    .min(1, "DATABASE_NAME wajib diisi.")
    .default("zugocam"),

  // ========================================================
  // 3. KONFIGURASI AUTENTIKASI
  // ========================================================

  JWT_SECRET: z
    .string()
    .trim()
    .min(32, "JWT_SECRET minimal 32 karakter."),

  JWT_EXPIRES_IN: z
    .string()
    .trim()
    .min(1, "JWT_EXPIRES_IN wajib diisi.")
    .default("1d"),

  COOKIE_SECRET: z
    .string()
    .trim()
    .min(32, "COOKIE_SECRET minimal 32 karakter."),

  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),

  // ========================================================
  // 4. KONFIGURASI CORS
  // ========================================================

  CORS_ORIGIN: z
    .string()
    .trim()
    .default("http://localhost:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(corsOriginItemSchema)
        .min(1, "Minimal harus ada satu CORS origin."),
    ),

  FRONTEND_URL: z
    .url({
      protocol: /^https?$/,
      error: "FRONTEND_URL harus menggunakan HTTP atau HTTPS.",
    })
    .refine((value) => {
      const url = new URL(value);

      return !url.username && !url.password && !url.search && !url.hash;
    }, "FRONTEND_URL tidak boleh mengandung kredensial, query, atau hash.")
    .transform(hapusGarisMiringAkhir)
    .default("http://localhost:3000"),

  // ========================================================
  // 5. KONFIGURASI PENYIMPANAN FILE
  // ========================================================

  STORAGE_LOCAL_DIRECTORY: z
    .string()
    .trim()
    .min(1, "Direktori storage wajib diisi.")
    .default("./storage/uploads"),

  STORAGE_PUBLIC_BASE_URL: storagePublicBaseUrlSchema,

  STORAGE_MAX_FILE_SIZE: z.coerce
    .number()
    .int()
    .positive("Batas ukuran file harus lebih dari 0.")
    .max(ukuranFileMaksimum, "Batas ukuran file maksimal 50 MB.")
    .default(5 * 1024 * 1024),

  // ========================================================
  // 6. KONFIGURASI GEMINI AI
  // ========================================================

  GEMINI_API_KEY: optionalTrimmedStringSchema,

  GEMINI_MODEL: z
    .string()
    .trim()
    .min(1, "GEMINI_MODEL tidak boleh kosong.")
    .default("gemini-3.8-flash"),

  // ========================================================
  // 7. KONFIGURASI PEMBAYARAN MIDTRANS
  // ========================================================

  MIDTRANS_SERVER_KEY: optionalTrimmedStringSchema,

  MIDTRANS_CLIENT_KEY: optionalTrimmedStringSchema,

  MIDTRANS_IS_PRODUCTION: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),

  // ========================================================
  // 8. KONFIGURASI INTEGRASI BITESHIP
  // ========================================================

  BITESHIP_API_KEY: optionalTrimmedStringSchema,

  BITESHIP_BASE_URL: z
    .url({
      protocol: /^https$/,
      error: "BITESHIP_BASE_URL wajib menggunakan HTTPS.",
    })
    .refine((value) => {
      const url = new URL(value);

      return !url.username && !url.password && !url.search && !url.hash;
    }, "BITESHIP_BASE_URL tidak boleh mengandung kredensial, query, atau hash.")
    .transform(hapusGarisMiringAkhir)
    .default("https://api.biteship.com"),

  BITESHIP_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000, "Timeout Biteship minimal 1000 milidetik.")
    .max(60000, "Timeout Biteship maksimal 60000 milidetik.")
    .default(15000),

  // ========================================================
  // 9. KONFIGURASI WEBHOOK BITESHIP
  // ========================================================

  BITESHIP_WEBHOOK_SIGNATURE_KEY: optionalHttpHeaderNameSchema,

  BITESHIP_WEBHOOK_SIGNATURE_SECRET: optionalTrimmedStringSchema,

  // ========================================================
  // 10. KONFIGURASI LOKASI ASAL PENGIRIMAN
  // ========================================================

  BITESHIP_ORIGIN_CONTACT_NAME: optionalTrimmedStringSchema,

  BITESHIP_ORIGIN_CONTACT_PHONE: optionalTrimmedStringSchema,

  BITESHIP_ORIGIN_CONTACT_EMAIL: optionalEmailSchema,

  BITESHIP_ORIGIN_ADDRESS: optionalTrimmedStringSchema,

  BITESHIP_ORIGIN_AREA_ID: optionalTrimmedStringSchema,

  BITESHIP_ORIGIN_POSTAL_CODE: optionalKodePosSchema,
});

// Tipe data hasil validasi schema dasar.
type EnvironmentDasar = z.output<typeof environmentSchemaDasar>;

// Fungsi untuk menambahkan kesalahan validasi.
type TambahKesalahan = (namaVariabel: string, pesan: string) => void;

// ==========================================================
// VALIDASI AUTENTIKASI
// ==========================================================

// Memastikan secret JWT dan cookie tidak menggunakan nilai yang sama.
function validasiSecretAutentikasi(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  if (environment.JWT_SECRET !== environment.COOKIE_SECRET) {
    return;
  }

  tambahKesalahan(
    "COOKIE_SECRET",
    "COOKIE_SECRET harus berbeda dari JWT_SECRET.",
  );
}

// Memvalidasi keamanan konfigurasi cookie.
function validasiKeamananCookie(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  if (
    environment.NODE_ENV === "production" &&
    !environment.COOKIE_SECURE
  ) {
    tambahKesalahan(
      "COOKIE_SECURE",
      "COOKIE_SECURE harus true ketika NODE_ENV production.",
    );
  }

  if (
    environment.COOKIE_SAME_SITE === "none" &&
    !environment.COOKIE_SECURE
  ) {
    tambahKesalahan(
      "COOKIE_SECURE",
      "COOKIE_SECURE harus true ketika COOKIE_SAME_SITE none.",
    );
  }
}

// ==========================================================
// VALIDASI URL PRODUCTION
// ==========================================================

// Memastikan frontend menggunakan HTTPS.
function validasiFrontendProduction(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  if (new URL(environment.FRONTEND_URL).protocol === "https:") {
    return;
  }

  tambahKesalahan(
    "FRONTEND_URL",
    "FRONTEND_URL wajib menggunakan HTTPS di production.",
  );
}

// Memastikan seluruh CORS origin menggunakan HTTPS.
function validasiCorsProduction(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  const memilikiOriginTidakAman = environment.CORS_ORIGIN.some(
    (origin) => new URL(origin).protocol !== "https:",
  );

  if (!memilikiOriginTidakAman) {
    return;
  }

  tambahKesalahan(
    "CORS_ORIGIN",
    "Seluruh CORS origin wajib menggunakan HTTPS di production.",
  );
}

// Memastikan URL storage eksternal menggunakan HTTPS.
function validasiStorageProduction(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  if (adalahPathLokalStorage(environment.STORAGE_PUBLIC_BASE_URL)) {
    return;
  }

  const storageUrl = new URL(environment.STORAGE_PUBLIC_BASE_URL);

  if (storageUrl.protocol === "https:") {
    return;
  }

  tambahKesalahan(
    "STORAGE_PUBLIC_BASE_URL",
    "URL storage publik eksternal wajib menggunakan HTTPS di production.",
  );
}

// Menjalankan seluruh pemeriksaan URL production.
function validasiUrlProduction(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  if (environment.NODE_ENV !== "production") {
    return;
  }

  validasiFrontendProduction(environment, tambahKesalahan);
  validasiCorsProduction(environment, tambahKesalahan);
  validasiStorageProduction(environment, tambahKesalahan);
}

// ==========================================================
// VALIDASI MIDTRANS
// ==========================================================

// Memastikan konfigurasi kredensial Midtrans lengkap.
function validasiMidtrans(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  const serverKeyTersedia = Boolean(environment.MIDTRANS_SERVER_KEY);
  const clientKeyTersedia = Boolean(environment.MIDTRANS_CLIENT_KEY);

  if (serverKeyTersedia !== clientKeyTersedia) {
    const namaVariabel = serverKeyTersedia
      ? "MIDTRANS_CLIENT_KEY"
      : "MIDTRANS_SERVER_KEY";

    tambahKesalahan(
      namaVariabel,
      "MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY harus diisi bersamaan.",
    );
  }

  if (
    !environment.MIDTRANS_IS_PRODUCTION ||
    (serverKeyTersedia && clientKeyTersedia)
  ) {
    return;
  }

  tambahKesalahan(
    "MIDTRANS_IS_PRODUCTION",
    "Kredensial Midtrans wajib tersedia ketika MIDTRANS_IS_PRODUCTION true.",
  );
}

// ==========================================================
// VALIDASI WEBHOOK BITESHIP
// ==========================================================

// Memastikan nama header dan secret webhook tersedia bersamaan.
function validasiWebhookBiteship(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  const signatureKeyTersedia = Boolean(
    environment.BITESHIP_WEBHOOK_SIGNATURE_KEY,
  );

  const signatureSecretTersedia = Boolean(
    environment.BITESHIP_WEBHOOK_SIGNATURE_SECRET,
  );

  if (signatureKeyTersedia === signatureSecretTersedia) {
    return;
  }

  tambahKesalahan(
    "BITESHIP_WEBHOOK_SIGNATURE_KEY",
    "BITESHIP_WEBHOOK_SIGNATURE_KEY dan BITESHIP_WEBHOOK_SIGNATURE_SECRET harus diisi bersamaan.",
  );
}

// ==========================================================
// VALIDASI LOKASI BITESHIP
// ==========================================================

// Memastikan konfigurasi kontak asal pengiriman tersedia.
function validasiLokasiAsalBiteship(
  environment: EnvironmentDasar,
  tambahKesalahan: TambahKesalahan,
): void {
  if (!environment.BITESHIP_API_KEY) {
    return;
  }

  const konfigurasiWajib = [
    {
      nilai: environment.BITESHIP_ORIGIN_CONTACT_NAME,
      variabel: "BITESHIP_ORIGIN_CONTACT_NAME",
      pesan:
        "Nama kontak asal wajib diisi ketika integrasi Biteship aktif.",
    },
    {
      nilai: environment.BITESHIP_ORIGIN_CONTACT_PHONE,
      variabel: "BITESHIP_ORIGIN_CONTACT_PHONE",
      pesan:
        "Nomor telepon kontak asal wajib diisi ketika integrasi Biteship aktif.",
    },
    {
      nilai: environment.BITESHIP_ORIGIN_ADDRESS,
      variabel: "BITESHIP_ORIGIN_ADDRESS",
      pesan:
        "Alamat asal wajib diisi ketika integrasi Biteship aktif.",
    },
  ] as const;

  for (const konfigurasi of konfigurasiWajib) {
    if (konfigurasi.nilai) {
      continue;
    }

    tambahKesalahan(konfigurasi.variabel, konfigurasi.pesan);
  }

  if (
    environment.BITESHIP_ORIGIN_AREA_ID ||
    environment.BITESHIP_ORIGIN_POSTAL_CODE
  ) {
    return;
  }

  tambahKesalahan(
    "BITESHIP_ORIGIN_AREA_ID",
    "BITESHIP_ORIGIN_AREA_ID atau BITESHIP_ORIGIN_POSTAL_CODE wajib diisi ketika integrasi Biteship aktif.",
  );
}

// ==========================================================
// SCHEMA ENVIRONMENT FINAL
// ==========================================================

// Menjalankan seluruh kelompok pemeriksaan environment.
const environmentSchema = environmentSchemaDasar.superRefine(
  (environment, context) => {
    const tambahKesalahan: TambahKesalahan = (namaVariabel, pesan) => {
      context.addIssue({
        code: "custom",
        path: [namaVariabel],
        message: pesan,
      });
    };

    validasiSecretAutentikasi(environment, tambahKesalahan);
    validasiKeamananCookie(environment, tambahKesalahan);
    validasiUrlProduction(environment, tambahKesalahan);
    validasiMidtrans(environment, tambahKesalahan);
    validasiWebhookBiteship(environment, tambahKesalahan);
    validasiLokasiAsalBiteship(environment, tambahKesalahan);
  },
);

// ==========================================================
// VALIDASI ENVIRONMENT
// ==========================================================

// Memvalidasi seluruh konfigurasi environment.
const hasilValidasi = environmentSchema.safeParse(process.env);

if (!hasilValidasi.success) {
  // Menyusun detail kesalahan tanpa menampilkan nilai rahasia.
  const detailKesalahan = hasilValidasi.error.issues
    .map((issue) => {
      const namaVariabel =
        issue.path.length > 0
          ? issue.path.join(".")
          : "ENVIRONMENT";

      return `${namaVariabel}: ${issue.message}`;
    })
    .join("\n");

  throw new Error(
    `Konfigurasi environment tidak valid:\n${detailKesalahan}`,
  );
}

// ==========================================================
// EXPORT ENVIRONMENT
// ==========================================================

// Mengekspor konfigurasi aplikasi yang telah tervalidasi.
export const env = hasilValidasi.data;

// Mengekspor tipe konfigurasi environment.
export type Environment = z.infer<typeof environmentSchema>;
