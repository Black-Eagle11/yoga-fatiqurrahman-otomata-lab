
import type {
  ReturnItemCondition,
  ReturnReason,
  ReturnRequestStatus,
  ReturnRequestType,
} from "../../generated/prisma/client.js";

import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_ID = 30;
const BATAS_NOMOR_RETUR = 40;
const BATAS_PENCARIAN = 100;
const BATAS_DESKRIPSI = 5000;
const BATAS_CATATAN = 2000;
const BATAS_LIMIT = 100;
const BATAS_JUMLAH_ITEM = 50;
const BATAS_KUANTITAS = 100;

// ==========================================================
// ENUM RETUR
// ==========================================================

export const DAFTAR_JENIS_RETUR = [
  "RETURN_AND_REFUND",
  "REFUND_ONLY",
] as const satisfies readonly ReturnRequestType[];

export const DAFTAR_STATUS_RETUR = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WAITING_FOR_ITEM",
  "ITEM_RECEIVED",
  "INSPECTING",
  "REFUND_PROCESSING",
  "REFUND_FAILED",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly ReturnRequestStatus[];

export const DAFTAR_ALASAN_RETUR = [
  "DAMAGED",
  "DEFECTIVE",
  "WRONG_ITEM",
  "INCOMPLETE_ORDER",
  "NOT_AS_DESCRIBED",
  "OTHER",
] as const satisfies readonly ReturnReason[];

export const DAFTAR_KONDISI_ITEM_RETUR = [
  "SEALED",
  "GOOD",
  "DAMAGED",
  "DEFECTIVE",
  "INCOMPLETE",
  "UNSELLABLE",
] as const satisfies readonly ReturnItemCondition[];

// ==========================================================
// NORMALISASI ANGKA
// ==========================================================

// Mengubah query string menjadi angka sebelum divalidasi.
function normalisasiAngka(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }

  const nilaiBersih = value.trim();

  if (nilaiBersih.length === 0) {
    return Number.NaN;
  }

  return Number(nilaiBersih);
}

// ==========================================================
// VALIDASI PAGINATION
// ==========================================================

const pageSchema = z.preprocess(
  normalisasiAngka,
  z.number().int().min(1).max(1_000_000).default(1),
);

const limitSchema = z.preprocess(
  normalisasiAngka,
  z.number().int().min(1).max(BATAS_LIMIT).default(10),
);

// ==========================================================
// VALIDASI PARAMETER NOMOR RETUR
// ==========================================================

export const nomorReturParamsSchema = z.strictObject({
  returnNumber: z
    .string()
    .trim()
    .min(1, "Nomor retur wajib diisi.")
    .max(BATAS_NOMOR_RETUR, "Nomor retur terlalu panjang."),
});

// ==========================================================
// VALIDASI QUERY DAFTAR RETUR
// ==========================================================

export const daftarReturQuerySchema = z.strictObject({
  page: pageSchema,

  limit: limitSchema,

  search: z
    .string()
    .trim()
    .max(BATAS_PENCARIAN, "Pencarian terlalu panjang.")
    .optional(),

  status: z.enum(DAFTAR_STATUS_RETUR).optional(),
});

// ==========================================================
// VALIDASI ITEM PENGAJUAN RETUR
// ==========================================================

const itemPengajuanReturSchema = z.strictObject({
  orderItemId: z
    .string()
    .trim()
    .min(1, "ID item pesanan wajib diisi.")
    .max(BATAS_ID, "ID item pesanan terlalu panjang."),

  quantity: z
    .number()
    .int()
    .min(1, "Jumlah retur minimal satu.")
    .max(BATAS_KUANTITAS, "Jumlah retur melebihi batas."),
});

// ==========================================================
// VALIDASI PENGAJUAN RETUR
// ==========================================================

export const buatReturSchema = z
  .strictObject({
    orderId: z
      .string()
      .trim()
      .min(1, "ID pesanan wajib diisi.")
      .max(BATAS_ID, "ID pesanan terlalu panjang."),

    requestType: z.enum(DAFTAR_JENIS_RETUR),

    reason: z.enum(DAFTAR_ALASAN_RETUR),

    description: z
      .string()
      .trim()
      .min(10, "Deskripsi minimal 10 karakter.")
      .max(BATAS_DESKRIPSI, "Deskripsi terlalu panjang."),

    items: z
      .array(itemPengajuanReturSchema)
      .min(1, "Minimal satu item harus diajukan.")
      .max(
        BATAS_JUMLAH_ITEM,
        "Jumlah item retur terlalu banyak.",
      ),
  })
  .superRefine((input, context) => {
    const daftarId = input.items.map(
      (item) => item.orderItemId,
    );

    const idUnik = new Set(daftarId);

    // Mencegah item pesanan yang sama diajukan dua kali.
    if (idUnik.size !== daftarId.length) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message:
          "Item pesanan yang sama tidak boleh dimasukkan dua kali.",
      });
    }
  });

// ==========================================================
// VALIDASI TINJAUAN ADMINISTRATOR
// ==========================================================

export const tinjauReturSchema = z
  .strictObject({
    // Administrator dapat mulai meninjau, menyetujui, atau menolak.
    status: z.enum([
      "UNDER_REVIEW",
      "APPROVED",
      "REJECTED",
    ]),

    adminNote: z
      .string()
      .trim()
      .max(
        BATAS_CATATAN,
        "Catatan administrator terlalu panjang.",
      )
      .optional(),

    rejectionReason: z
      .string()
      .trim()
      .max(
        BATAS_CATATAN,
        "Alasan penolakan terlalu panjang.",
      )
      .optional(),
  })
  .superRefine((input, context) => {
    // Alasan penolakan wajib tersedia ketika retur ditolak.
    if (
      input.status === "REJECTED" &&
      !input.rejectionReason?.trim()
    ) {
      context.addIssue({
        code: "custom",
        path: ["rejectionReason"],
        message: "Alasan penolakan wajib diisi.",
      });
    }
  });

// ==========================================================
// VALIDASI PENGIRIMAN BARANG RETUR
// ==========================================================

// Validasi informasi pengiriman barang retur oleh pelanggan.
export const kirimBarangReturSchema = z.strictObject({
  returnCourier: z
    .string()
    .trim()
    .min(2, "Nama kurir minimal 2 karakter.")
    .max(100, "Nama kurir terlalu panjang."),

  returnTrackingNumber: z
    .string()
    .trim()
    .min(3, "Nomor resi minimal 3 karakter.")
    .max(191, "Nomor resi terlalu panjang."),
});

// ==========================================================
// VALIDASI ITEM PEMERIKSAAN RETUR
// ==========================================================

const itemPemeriksaanReturSchema = z
  .strictObject({
    returnRequestItemId: z
      .string()
      .trim()
      .min(1)
      .max(BATAS_ID),

    receivedQuantity: z
      .number()
      .int()
      .min(0)
      .max(BATAS_KUANTITAS),

    restockQuantity: z
      .number()
      .int()
      .min(0)
      .max(BATAS_KUANTITAS),

    damagedQuantity: z
      .number()
      .int()
      .min(0)
      .max(BATAS_KUANTITAS),

    condition: z.enum(DAFTAR_KONDISI_ITEM_RETUR),

    inspectionNote: z
      .string()
      .trim()
      .max(BATAS_CATATAN)
      .optional(),
  })
  .superRefine((input, context) => {
    // Jumlah barang layak stok dan rusak tidak boleh melebihi jumlah diterima.
    if (
      input.restockQuantity + input.damagedQuantity >
      input.receivedQuantity
    ) {
      context.addIssue({
        code: "custom",
        path: ["restockQuantity"],
        message:
          "Jumlah barang layak stok dan rusak tidak boleh melebihi jumlah diterima.",
      });
    }

    // Hanya barang tersegel atau dalam kondisi baik yang dapat masuk stok.
    if (
      input.restockQuantity > 0 &&
      input.condition !== "SEALED" &&
      input.condition !== "GOOD"
    ) {
      context.addIssue({
        code: "custom",
        path: ["restockQuantity"],
        message:
          "Hanya barang tersegel atau dalam kondisi baik yang dapat masuk stok kembali.",
      });
    }
  });

// ==========================================================
// VALIDASI PEMERIKSAAN RETUR
// ==========================================================

export const periksaReturSchema = z
  .strictObject({
    items: z
      .array(itemPemeriksaanReturSchema)
      .min(1)
      .max(BATAS_JUMLAH_ITEM),
  })
  .superRefine((input, context) => {
    const daftarId = input.items.map(
      (item) => item.returnRequestItemId,
    );

    // Mencegah item yang sama diperiksa dua kali.
    if (new Set(daftarId).size !== daftarId.length) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message:
          "Item retur yang sama tidak boleh diperiksa dua kali.",
      });
    }
  });

// ==========================================================
// VALIDASI PENCATATAN REFUND
// ==========================================================

export const prosesRefundSchema = z
  .strictObject({
    status: z.enum(["SUCCEEDED", "FAILED"]),

    providerReference: z
      .string()
      .trim()
      .min(1)
      .max(191)
      .optional(),

    failureReason: z
      .string()
      .trim()
      .max(BATAS_CATATAN)
      .optional(),
  })
  .superRefine((input, context) => {
    // Alasan kegagalan wajib tersedia ketika refund gagal.
    if (
      input.status === "FAILED" &&
      !input.failureReason?.trim()
    ) {
      context.addIssue({
        code: "custom",
        path: ["failureReason"],
        message: "Alasan kegagalan refund wajib diisi.",
      });
    }
  });

// ==========================================================
// TIPE INPUT
// ==========================================================

export type DaftarReturQuery = z.infer<
  typeof daftarReturQuerySchema
>;

export type NomorReturParams = z.infer<
  typeof nomorReturParamsSchema
>;

export type BuatReturInput = z.infer<
  typeof buatReturSchema
>;

export type TinjauReturInput = z.infer<
  typeof tinjauReturSchema
>;

// Tipe input pengiriman barang retur.
export type KirimBarangReturInput = z.infer<
  typeof kirimBarangReturSchema
>;

export type PeriksaReturInput = z.infer<
  typeof periksaReturSchema
>;

export type ProsesRefundInput = z.infer<
  typeof prosesRefundSchema
>;
