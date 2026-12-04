import { z } from "zod";

import type { ShippingStatus } from "../../generated/prisma/client.js";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_ID = 30;
const BATAS_NOMOR_PESANAN = 40;
const BATAS_KODE_AREA = 100;
const BATAS_KODE_KURIR = 40;
const BATAS_JENIS_LAYANAN = 100;
const BATAS_CATATAN = 1000;
const BATAS_PENCARIAN = 100;

const BATAS_JUMLAH_PRODUK = 50;
const BATAS_JUMLAH_KURIR = 10;

// ==========================================================
// STATUS PENGIRIMAN
// ==========================================================

const DAFTAR_STATUS_PENGIRIMAN = [
  "PENDING",
  "BOOKED",
  "PICKUP_SCHEDULED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RETURNED",
  "CANCELLED",
  "FAILED",
] as const satisfies readonly ShippingStatus[];

// ==========================================================
// VALIDASI KODE KURIR
// ==========================================================

const kodeKurirSchema = z
  .string()
  .trim()
  .min(2, "Kode kurir minimal 2 karakter.")
  .max(BATAS_KODE_KURIR, "Kode kurir terlalu panjang.")
  .regex(
    /^[a-z0-9_-]+$/i,
    "Kode kurir hanya boleh menggunakan huruf, angka, tanda hubung, dan garis bawah.",
  )
  .transform((value) => value.toLowerCase());

// ==========================================================
// VALIDASI AREA
// ==========================================================

// GET /shipping/areas
export const cariAreaPengirimanSchema = z.strictObject({
  input: z
    .string()
    .trim()
    .min(2, "Kata kunci area minimal 2 karakter.")
    .max(200, "Kata kunci area terlalu panjang."),

  countries: z
    .string()
    .trim()
    .regex(
      /^[A-Z]{2}(,[A-Z]{2})*$/i,
      "Kode negara harus menggunakan format ISO dua huruf.",
    )
    .transform((value) => value.toUpperCase())
    .default("ID"),

  type: z
    .enum(["single", "multiple"])
    .default("single"),
});

// ==========================================================
// VALIDASI ITEM CEK ONGKIR
// ==========================================================

const itemCekTarifSchema = z.strictObject({
  productId: z
    .string()
    .trim()
    .min(1, "ID produk wajib diisi.")
    .max(BATAS_ID, "ID produk terlalu panjang."),

  quantity: z
    .number()
    .int()
    .min(1, "Jumlah produk minimal 1.")
    .max(1000, "Jumlah produk terlalu banyak."),
});

// ==========================================================
// VALIDASI PERMINTAAN CEK TARIF
// ==========================================================

// POST /shipping/rates
export const cekTarifPengirimanSchema = z
  .strictObject({
    addressId: z
      .string()
      .trim()
      .min(1, "Alamat tujuan wajib dipilih.")
      .max(BATAS_ID, "ID alamat terlalu panjang."),

    couriers: z
      .array(kodeKurirSchema)
      .min(1, "Minimal satu kurir harus dipilih.")
      .max(
        BATAS_JUMLAH_KURIR,
        "Jumlah kurir yang dipilih terlalu banyak.",
      ),

    items: z
      .array(itemCekTarifSchema)
      .min(1, "Keranjang tidak boleh kosong.")
      .max(
        BATAS_JUMLAH_PRODUK,
        "Jumlah jenis produk terlalu banyak.",
      ),

    insuranceValue: z
      .number()
      .int()
      .positive("Nilai asuransi harus lebih dari nol.")
      .max(
        Number.MAX_SAFE_INTEGER,
        "Nilai asuransi terlalu besar.",
      )
      .optional(),
  })
  .superRefine((input, context) => {
    // Mencegah produk yang sama dikirim berulang kali.
    const productIds = input.items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message:
          "Produk yang sama tidak boleh dimasukkan lebih dari satu kali.",
      });
    }

    // Mencegah kode kurir duplikat.
    if (new Set(input.couriers).size !== input.couriers.length) {
      context.addIssue({
        code: "custom",
        path: ["couriers"],
        message: "Kode kurir tidak boleh duplikat.",
      });
    }
  });

// ==========================================================
// VALIDASI TANGGAL PENGIRIMAN
// ==========================================================

const tanggalPengirimanSchema = z
  .string()
  .trim()
  .regex(
    /^\d{4}-\d{2}-\d{2}$/,
    "Tanggal pengiriman harus menggunakan format YYYY-MM-DD.",
  )
  .refine(
    (value) => {
      const tanggal = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(tanggal.getTime()) &&
        tanggal.toISOString().slice(0, 10) === value
      );
    },
    "Tanggal pengiriman tidak valid.",
  );

// ==========================================================
// VALIDASI WAKTU PENGIRIMAN
// ==========================================================

const waktuPengirimanSchema = z
  .string()
  .trim()
  .regex(
    /^(?:[01]\d|2[0-3]):[0-5]\d$/,
    "Waktu pengiriman harus menggunakan format HH:mm.",
  );

// ==========================================================
// VALIDASI PEMBUATAN PENGIRIMAN
// ==========================================================

// POST /admin/shipping
export const buatPengirimanSchema = z
  .strictObject({
    orderNumber: z
      .string()
      .trim()
      .min(1, "Nomor pesanan wajib diisi.")
      .max(
        BATAS_NOMOR_PESANAN,
        "Nomor pesanan terlalu panjang.",
      ),

    courierCompany: kodeKurirSchema,

    courierType: z
      .string()
      .trim()
      .min(1, "Jenis layanan kurir wajib diisi.")
      .max(
        BATAS_JENIS_LAYANAN,
        "Jenis layanan kurir terlalu panjang.",
      ),

    deliveryType: z
      .enum(["now", "scheduled"])
      .default("now"),

    collectionMethod: z
      .enum(["pickup", "drop_off"])
      .optional(),

    destinationAreaId: z
      .string()
      .trim()
      .min(1)
      .max(BATAS_KODE_AREA)
      .optional(),

    destinationPostalCode: z
      .string()
      .trim()
      .regex(
        /^\d{5}$/,
        "Kode pos tujuan harus terdiri dari 5 angka.",
      )
      .optional(),

    insuranceValue: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),

    deliveryDate: tanggalPengirimanSchema.optional(),

    deliveryTime: waktuPengirimanSchema.optional(),

    note: z
      .string()
      .trim()
      .max(BATAS_CATATAN, "Catatan pengiriman terlalu panjang.")
      .optional(),
  })
  .superRefine((input, context) => {
    // Pengiriman terjadwal wajib memiliki tanggal dan waktu.
    if (input.deliveryType === "scheduled") {
      if (input.deliveryDate === undefined) {
        context.addIssue({
          code: "custom",
          path: ["deliveryDate"],
          message:
            "Tanggal wajib diisi untuk pengiriman terjadwal.",
        });
      }

      if (input.deliveryTime === undefined) {
        context.addIssue({
          code: "custom",
          path: ["deliveryTime"],
          message:
            "Waktu wajib diisi untuk pengiriman terjadwal.",
        });
      }
    }

    // Minimal salah satu referensi tujuan harus diberikan
    // apabila data alamat pada pesanan belum memilikinya.
    if (
      input.destinationAreaId === undefined &&
      input.destinationPostalCode === undefined
    ) {
      // Nilai ini boleh kosong karena service masih dapat
      // mengambil area ID atau kode pos dari snapshot Order.
      return;
    }
  });

// ==========================================================
// VALIDASI QUERY DAFTAR PENGIRIMAN
// ==========================================================

// GET /shipping
export const daftarPengirimanQuerySchema = z.strictObject({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(10),

  search: z
    .string()
    .trim()
    .max(BATAS_PENCARIAN)
    .optional(),

  status: z
    .enum(DAFTAR_STATUS_PENGIRIMAN)
    .optional(),
});

// ==========================================================
// VALIDASI PARAMETER ID PENGIRIMAN
// ==========================================================

// /shipping/:shippingId
export const idPengirimanParamsSchema = z.strictObject({
  shippingId: z
    .string()
    .trim()
    .min(1, "ID pengiriman wajib diisi.")
    .max(BATAS_ID, "ID pengiriman terlalu panjang."),
});

// ==========================================================
// VALIDASI PEMBATALAN PENGIRIMAN
// ==========================================================

// POST /admin/shipping/:shippingId/cancel
export const batalkanPengirimanSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .max(BATAS_CATATAN)
    .optional(),
});

// ==========================================================
// EXPORT TIPE INPUT
// ==========================================================

export type CariAreaPengirimanInput = z.infer<
  typeof cariAreaPengirimanSchema
>;

export type CekTarifPengirimanSchemaInput = z.infer<
  typeof cekTarifPengirimanSchema
>;

export type BuatPengirimanSchemaInput = z.infer<
  typeof buatPengirimanSchema
>;

export type DaftarPengirimanQuery = z.infer<
  typeof daftarPengirimanQuerySchema
>;

export type IdPengirimanParams = z.infer<
  typeof idPengirimanParamsSchema
>;

export type BatalkanPengirimanInput = z.infer<
  typeof batalkanPengirimanSchema
>;
