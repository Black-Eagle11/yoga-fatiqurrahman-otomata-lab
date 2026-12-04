import type {
  ShippingStatus,
} from "../../generated/prisma/client.js";

import type {
  InformasiPengirimToko,
  LokasiPengiriman,
} from "../../integrations/pengiriman/pengiriman-provider.js";

// ==========================================================
// KONFIGURASI LAYANAN PENGIRIMAN
// ==========================================================

// Konfigurasi lokasi gudang atau toko ZUGOCAM.
// Informasi ini berasal dari konfigurasi backend,
// bukan dari input bebas pelanggan.
export interface KonfigurasiPengiriman {
  asal: LokasiPengiriman;
  pengirimToko?: InformasiPengirimToko;
}

// ==========================================================
// FILTER DAFTAR PENGIRIMAN
// ==========================================================

export interface FilterDaftarPengiriman {
  userId?: string;
  status?: ShippingStatus;
  search?: string;
  skip: number;
  take: number;
}

// ==========================================================
// INFORMASI PAGINATION
// ==========================================================

export interface PaginationPengiriman {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

// ==========================================================
// HASIL DAFTAR PENGIRIMAN
// ==========================================================

export interface HasilDaftarPengiriman<T> {
  data: T[];
  meta: PaginationPengiriman;
}

// ==========================================================
// INFORMASI SNAPSHOT PENGIRIMAN
// ==========================================================

export interface SnapshotLokasiPengiriman {
  namaKontak: string;
  nomorTelepon: string;
  alamat: string;
  areaId: string | null;
  kodePos: string | null;
}

// ==========================================================
// INFORMASI HASIL BOOKING
// ==========================================================

export interface HasilBookingPengiriman {
  shippingId: string;
  orderNumber: string;
  providerOrderId: string;
  referenceId: string;
  trackingId: string | null;
  waybillId: string | null;
  status: ShippingStatus;
}

// ==========================================================
// INFORMASI TRACKING
// ==========================================================

export interface HasilTrackingPengiriman {
  shippingId: string;
  orderNumber: string;
  trackingId: string;
  waybillId: string;
  providerStatus: string;
  status: ShippingStatus;
  lastTrackedAt: Date;
}
