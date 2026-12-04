import { randomBytes } from "node:crypto";

import type {
  Prisma,
  WarrantyClaimStatus,
  WarrantyUnitStatus,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatPagination,
  buatPaginationMeta,
} from "../../shared/utils/pagination.js";

import type {
  KlaimGaransiRepository,
  KlaimGaransiDetail,
  UnitGaransiUntukKlaim,
} from "./klaim-garansi.repository.js";

import type {
  BatalkanKlaimGaransiInput,
  BuatKlaimGaransiInput,
  DaftarKlaimGaransiAdminInput,
  DaftarKlaimGaransiInput,
  TambahLampiranKlaimGaransiInput,
  UbahStatusKlaimGaransiInput,
} from "./klaim-garansi.schema.js";

import {
  STATUS_KLAIM_GARANSI_DAPAT_DIBATALKAN,
  STATUS_KLAIM_GARANSI_DAPAT_DILAMPIRI,
  TRANSISI_STATUS_KLAIM_GARANSI,
} from "./klaim-garansi.types.js";

import type {
  DataBuatLampiranKlaimGaransi,
} from "./klaim-garansi.types.js";

// ==========================================================
// KONSTANTA KLAIM GARANSI
// ==========================================================

const BATAS_JUMLAH_LAMPIRAN = 5;

const PANJANG_MAKSIMUM_CATATAN = 5_000;

// ==========================================================
// PEMERIKSAAN STATUS
// ==========================================================

// Memeriksa apakah suatu status termasuk dalam daftar status.
function termasukStatus(
  daftarStatus: readonly WarrantyClaimStatus[],
  status: WarrantyClaimStatus,
): boolean {
  return daftarStatus.includes(status);
}

// ==========================================================
// NOMOR KLAIM GARANSI
// ==========================================================

// Membuat nomor klaim yang unik menggunakan tanggal dan nilai acak.
function buatNomorKlaimGaransi(waktu: Date = new Date()): string {
  const tanggal = waktu.toISOString().slice(0, 10).replaceAll("-", "");

  const kodeAcak = randomBytes(4).toString("hex").toUpperCase();

  return `KG-${tanggal}-${kodeAcak}`;
}

// ==========================================================
// SERIALISASI CATATAN
// ==========================================================

// Menggabungkan catatan pelanggan dengan alasan pembatalan.
function gabungkanCatatanPembatalan(
  catatanSebelumnya: string | null,
  alasan: string | undefined,
): string | null {
  if (!alasan) {
    return catatanSebelumnya;
  }

  const alasanBersih = alasan.trim();

  if (alasanBersih.length === 0) {
    return catatanSebelumnya;
  }

  const catatanBaru = catatanSebelumnya
    ? `${catatanSebelumnya}\n\nAlasan pembatalan: ${alasanBersih}`
    : `Alasan pembatalan: ${alasanBersih}`;

  return catatanBaru.slice(0, PANJANG_MAKSIMUM_CATATAN);
}

// ==========================================================
// VALIDASI UNIT GARANSI
// ==========================================================

// Memastikan unit garansi sudah terdaftar dan masih berlaku.
function validasiUnitGaransi(
  unit: UnitGaransiUntukKlaim,
  waktuSekarang: Date,
): void {
  if (unit.status !== "ACTIVE") {
    throw new AppError(
      "Unit produk belum aktif untuk pengajuan klaim garansi.",
      409,
      "WARRANTY_UNIT_NOT_ACTIVE",
    );
  }

  if (!unit.serialNumber || !unit.registeredAt) {
    throw new AppError(
      "Nomor serial unit belum terdaftar dengan benar.",
      409,
      "WARRANTY_UNIT_NOT_REGISTERED",
    );
  }

  if (!unit.warrantyStartsAt || !unit.warrantyEndsAt) {
    throw new AppError(
      "Periode garansi unit belum ditentukan.",
      409,
      "WARRANTY_PERIOD_NOT_CONFIGURED",
    );
  }

  if (unit.warrantyStartsAt.getTime() > waktuSekarang.getTime()) {
    throw new AppError(
      "Masa garansi unit belum dimulai.",
      409,
      "WARRANTY_NOT_STARTED",
    );
  }

  if (unit.warrantyEndsAt.getTime() < waktuSekarang.getTime()) {
    throw new AppError(
      "Masa garansi unit sudah berakhir.",
      409,
      "WARRANTY_EXPIRED",
    );
  }
}

// ==========================================================
// VALIDASI TRANSISI STATUS
// ==========================================================

// Memastikan perubahan status mengikuti alur klaim garansi.
function validasiTransisiStatus(
  statusSebelumnya: WarrantyClaimStatus,
  statusBerikutnya: WarrantyClaimStatus,
): void {
  const statusYangDiizinkan: readonly WarrantyClaimStatus[] =
    TRANSISI_STATUS_KLAIM_GARANSI[statusSebelumnya];

  if (!statusYangDiizinkan.includes(statusBerikutnya)) {
    throw new AppError(
      `Perubahan status dari ${statusSebelumnya} ke ${statusBerikutnya} tidak diperbolehkan.`,
      409,
      "WARRANTY_CLAIM_INVALID_STATUS_TRANSITION",
    );
  }
}

// ==========================================================
// SERIALISASI DATA KLAIM
// ==========================================================

// Memastikan tipe detail klaim tetap mengikuti hasil repository.
type HasilDetailKlaimGaransi = KlaimGaransiDetail;

// ==========================================================
// SERVICE KLAIM GARANSI
// ==========================================================

export class KlaimGaransiService {
  constructor(
    private readonly repository: KlaimGaransiRepository,
  ) {}

  // ========================================================
  // 1. DAFTAR KLAIM PELANGGAN
  // ========================================================

  // Mengambil seluruh klaim milik pelanggan dengan pagination.
  async daftar(
    userId: string,
    input: DaftarKlaimGaransiInput,
  ) {
    const pagination = buatPagination(input);

    const hasil = await this.repository.findMany({
      userId,

      ...(input.status === undefined
        ? {}
        : {
            status: input.status,
          }),

      ...(input.search === undefined
        ? {}
        : {
            search: input.search,
          }),

      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items: hasil.items,

      meta: buatPaginationMeta(
        hasil.total,
        pagination.page,
        pagination.limit,
      ),
    };
  }

  // ========================================================
  // 2. DETAIL KLAIM PELANGGAN
  // ========================================================

  // Mengambil detail klaim berdasarkan identitas pemilik.
  async detail(
    userId: string,
    claimId: string,
  ): Promise<HasilDetailKlaimGaransi> {
    const klaim = await this.repository.findByIdForUser(
      claimId,
      userId,
    );

    if (!klaim) {
      throw new AppError(
        "Klaim garansi tidak ditemukan.",
        404,
        "WARRANTY_CLAIM_NOT_FOUND",
      );
    }

    return klaim;
  }

  // ========================================================
  // 3. MEMBUAT KLAIM GARANSI
  // ========================================================

  // Membuat klaim berdasarkan unit yang dimiliki pelanggan.
  async buat(
    userId: string,
    input: BuatKlaimGaransiInput,
  ) {
    // Memastikan unit benar-benar berasal dari pesanan pelanggan.
    const unit = await this.repository.findWarrantyUnitForUser(
      userId,
      input.orderId,
      input.warrantyUnitId,
    );

    if (!unit) {
      throw new AppError(
        "Unit garansi tidak ditemukan pada pesanan milik pengguna.",
        404,
        "WARRANTY_UNIT_NOT_FOUND",
      );
    }

    const waktuSekarang = new Date();

    // Memastikan status dan periode garansi masih berlaku.
    validasiUnitGaransi(unit, waktuSekarang);

    // Satu unit tidak boleh memiliki beberapa klaim yang masih diproses.
    const klaimAktif =
      await this.repository.findActiveByWarrantyUnit(unit.id);

    if (klaimAktif) {
      throw new AppError(
        "Unit ini masih memiliki klaim garansi yang sedang diproses.",
        409,
        "WARRANTY_CLAIM_ALREADY_ACTIVE",
      );
    }

    const data: Prisma.WarrantyClaimUncheckedCreateInput = {
      claimNumber: buatNomorKlaimGaransi(waktuSekarang),

      userId,
      orderId: input.orderId,
      warrantyUnitId: unit.id,

      subject: input.subject,
      issueCategory: input.issueCategory,
      description: input.description,

      customerNote: input.customerNote ?? null,

      status: "SUBMITTED",
    };

    const klaim = await this.repository.create(data);

    return klaim;
  }

  // ========================================================
  // 4. MEMBATALKAN KLAIM PELANGGAN
  // ========================================================

  // Membatalkan klaim yang belum memasuki tahap penerimaan produk.
  async batalkan(
    userId: string,
    claimId: string,
    input: BatalkanKlaimGaransiInput,
  ) {
    const klaim = await this.repository.findByIdForUser(
      claimId,
      userId,
    );

    if (!klaim) {
      throw new AppError(
        "Klaim garansi tidak ditemukan.",
        404,
        "WARRANTY_CLAIM_NOT_FOUND",
      );
    }

    if (
      !termasukStatus(
        STATUS_KLAIM_GARANSI_DAPAT_DIBATALKAN,
        klaim.status,
      )
    ) {
      throw new AppError(
        "Klaim tidak dapat dibatalkan pada tahap ini.",
        409,
        "WARRANTY_CLAIM_CANNOT_BE_CANCELLED",
      );
    }

    const data: Prisma.WarrantyClaimUncheckedUpdateInput = {
      status: "CANCELLED",
      cancelledAt: new Date(),

      customerNote: gabungkanCatatanPembatalan(
        klaim.customerNote,
        input.reason,
      ),
    };

    const hasil = await this.repository.updateIfStatus(
      klaim.id,
      klaim.status,
      data,
    );

    if (!hasil) {
      throw new AppError(
        "Status klaim sudah berubah. Muat ulang data sebelum mencoba kembali.",
        409,
        "WARRANTY_CLAIM_STATUS_CHANGED",
      );
    }

    return hasil;
  }

  // ========================================================
  // 5. MENAMBAHKAN LAMPIRAN KLAIM
  // ========================================================

  // Menyimpan metadata file bukti yang sudah diunggah ke storage.
  async tambahLampiran(
    userId: string,
    claimId: string,
    input: TambahLampiranKlaimGaransiInput,
  ) {
    const klaim = await this.repository.findByIdForUser(
      claimId,
      userId,
    );

    if (!klaim) {
      throw new AppError(
        "Klaim garansi tidak ditemukan.",
        404,
        "WARRANTY_CLAIM_NOT_FOUND",
      );
    }

    if (
      !termasukStatus(
        STATUS_KLAIM_GARANSI_DAPAT_DILAMPIRI,
        klaim.status,
      )
    ) {
      throw new AppError(
        "Lampiran tidak dapat ditambahkan pada tahap klaim ini.",
        409,
        "WARRANTY_CLAIM_ATTACHMENT_NOT_ALLOWED",
      );
    }

    const jumlahLampiranSebelumnya =
      await this.repository.countAttachments(klaim.id);

    const jumlahLampiranBaru = input.attachments.length;

    if (
      jumlahLampiranSebelumnya + jumlahLampiranBaru >
      BATAS_JUMLAH_LAMPIRAN
    ) {
      throw new AppError(
        `Jumlah lampiran maksimal ${BATAS_JUMLAH_LAMPIRAN} file untuk satu klaim.`,
        400,
        "WARRANTY_CLAIM_ATTACHMENT_LIMIT_EXCEEDED",
      );
    }

    const lampiran: DataBuatLampiranKlaimGaransi[] =
      input.attachments.map((attachment) => ({
        storageKey: attachment.storageKey,
        publicUrl: attachment.publicUrl,
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
      }));

    return this.repository.createAttachments(
      klaim.id,
      lampiran,
    );
  }

  // ========================================================
  // 6. DAFTAR KLAIM ADMIN
  // ========================================================

  // Mengambil semua klaim untuk kebutuhan administrator.
  async daftarAdmin(input: DaftarKlaimGaransiAdminInput) {
    const pagination = buatPagination(input);

    const hasil = await this.repository.findMany({
      ...(input.userId === undefined
        ? {}
        : {
            userId: input.userId,
          }),

      ...(input.status === undefined
        ? {}
        : {
            status: input.status,
          }),

      ...(input.search === undefined
        ? {}
        : {
            search: input.search,
          }),

      skip: pagination.skip,
      take: pagination.limit,
    });

    return {
      items: hasil.items,

      meta: buatPaginationMeta(
        hasil.total,
        pagination.page,
        pagination.limit,
      ),
    };
  }

  // ========================================================
  // 7. DETAIL KLAIM ADMIN
  // ========================================================

  // Mengambil detail klaim untuk pemeriksaan administrator.
  async detailAdmin(
    claimId: string,
  ): Promise<HasilDetailKlaimGaransi> {
    const klaim = await this.repository.findByIdAdmin(claimId);

    if (!klaim) {
      throw new AppError(
        "Klaim garansi tidak ditemukan.",
        404,
        "WARRANTY_CLAIM_NOT_FOUND",
      );
    }

    return klaim;
  }

  // ========================================================
  // 8. MEMPERBARUI STATUS KLAIM ADMIN
  // ========================================================

  // Memproses perubahan status dan hasil pemeriksaan administrator.
  async perbaruiStatusAdmin(
    claimId: string,
    adminId: string,
    input: UbahStatusKlaimGaransiInput,
  ) {
    const klaim = await this.repository.findByIdAdmin(claimId);

    if (!klaim) {
      throw new AppError(
        "Klaim garansi tidak ditemukan.",
        404,
        "WARRANTY_CLAIM_NOT_FOUND",
      );
    }

    // Memastikan perubahan mengikuti alur status yang diperbolehkan.
    validasiTransisiStatus(
      klaim.status,
      input.status,
    );

    const waktuSekarang = new Date();

    const data: Prisma.WarrantyClaimUncheckedUpdateInput = {
      status: input.status,
      reviewedById: adminId,
      reviewedAt: klaim.reviewedAt ?? waktuSekarang,
    };

    // Memperbarui catatan administrator jika dikirim.
    if (input.adminNote !== undefined) {
      data.adminNote = input.adminNote;
    }

    // Klaim yang ditolak wajib mempunyai alasan penolakan.
    if (input.status === "REJECTED") {
      const alasanPenolakan = input.rejectionReason?.trim();

      if (!alasanPenolakan) {
        throw new AppError(
          "Alasan penolakan wajib diisi.",
          400,
          "WARRANTY_CLAIM_REJECTION_REASON_REQUIRED",
        );
      }

      data.rejectionReason = alasanPenolakan;
    }

    let pembaruanUnit: {
      id: string;
      status: WarrantyUnitStatus;
    } | undefined;

    // Penyelesaian klaim wajib mencantumkan hasilnya.
    if (input.status === "COMPLETED") {
      if (input.resolution === undefined) {
        throw new AppError(
          "Hasil penyelesaian klaim wajib ditentukan.",
          400,
          "WARRANTY_CLAIM_RESOLUTION_REQUIRED",
        );
      }

      data.resolution = input.resolution;
      data.completedAt = waktuSekarang;

      // Menandai unit lama ketika hasil penyelesaian berupa penggantian.
      if (input.resolution === "REPLACED") {
        pembaruanUnit = {
          id: klaim.warrantyUnitId,
          status: "REPLACED",
        };
      }
    } else if (input.resolution !== undefined) {
      throw new AppError(
        "Hasil penyelesaian hanya dapat diberikan ketika klaim selesai.",
        400,
        "WARRANTY_CLAIM_RESOLUTION_INVALID",
      );
    }

    const hasil = await this.repository.updateIfStatus(
      klaim.id,
      klaim.status,
      data,
      pembaruanUnit,
    );

    if (!hasil) {
      throw new AppError(
        "Status klaim sudah berubah. Muat ulang data sebelum melakukan pemeriksaan.",
        409,
        "WARRANTY_CLAIM_STATUS_CHANGED",
      );
    }

    return hasil;
  }
}

export default KlaimGaransiService;
