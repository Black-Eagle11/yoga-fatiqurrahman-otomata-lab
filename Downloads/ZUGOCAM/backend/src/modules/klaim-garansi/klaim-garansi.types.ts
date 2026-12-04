import type {
  Prisma,
  WarrantyClaimStatus,
  WarrantyUnitStatus,
} from "../../generated/prisma/client.js";

// ==========================================================
// STATUS KLAIM GARANSI
// ==========================================================

// Status klaim yang masih dalam proses.
export const STATUS_KLAIM_GARANSI_AKTIF = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "WAITING_FOR_PRODUCT",
  "PRODUCT_RECEIVED",
  "IN_REPAIR",
] as const satisfies readonly WarrantyClaimStatus[];

// Status klaim yang dapat dibatalkan pelanggan.
export const STATUS_KLAIM_GARANSI_DAPAT_DIBATALKAN = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "WAITING_FOR_PRODUCT",
] as const satisfies readonly WarrantyClaimStatus[];

// Status yang sudah mengakhiri proses klaim.
export const STATUS_KLAIM_GARANSI_TERMINAL = [
  "REJECTED",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly WarrantyClaimStatus[];

// Status yang masih memperbolehkan pelanggan menambahkan lampiran.
export const STATUS_KLAIM_GARANSI_DAPAT_DILAMPIRI = [
  "SUBMITTED",
  "UNDER_REVIEW",
] as const satisfies readonly WarrantyClaimStatus[];

// ==========================================================
// TRANSISI STATUS KLAIM GARANSI
// ==========================================================

// Menentukan perpindahan status yang diperbolehkan administrator.
export const TRANSISI_STATUS_KLAIM_GARANSI = {
  SUBMITTED: ["UNDER_REVIEW", "APPROVED", "REJECTED"],

  UNDER_REVIEW: ["APPROVED", "REJECTED"],

  APPROVED: [
    "WAITING_FOR_PRODUCT",
    "PRODUCT_RECEIVED",
    "IN_REPAIR",
    "COMPLETED",
  ],

  REJECTED: [],

  WAITING_FOR_PRODUCT: ["PRODUCT_RECEIVED"],

  PRODUCT_RECEIVED: ["IN_REPAIR", "COMPLETED"],

  IN_REPAIR: ["COMPLETED"],

  COMPLETED: [],

  CANCELLED: [],
} as const satisfies Readonly<
  Record<WarrantyClaimStatus, readonly WarrantyClaimStatus[]>
>;

// ==========================================================
// FILTER REPOSITORY
// ==========================================================

// Filter pengambilan daftar klaim garansi.
export interface FilterKlaimGaransiRepository {
  userId?: string;
  status?: WarrantyClaimStatus;
  search?: string;
  skip: number;
  take: number;
}

// ==========================================================
// DATA LAMPIRAN
// ==========================================================

// Metadata file yang sudah disimpan melalui storage provider.
export interface DataBuatLampiranKlaimGaransi {
  storageKey: string;
  publicUrl: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

// ==========================================================
// DATA DATABASE
// ==========================================================

// Tipe data untuk membuat klaim garansi.
export type DataBuatKlaimGaransi =
  Prisma.WarrantyClaimUncheckedCreateInput;

// Tipe data untuk memperbarui klaim garansi.
export type DataUbahKlaimGaransi =
  Prisma.WarrantyClaimUncheckedUpdateInput;

// ==========================================================
// PEMBARUAN UNIT GARANSI
// ==========================================================

// Perubahan status unit ketika klaim diselesaikan.
export interface PembaruanStatusUnitGaransi {
  id: string;
  status: WarrantyUnitStatus;
}
