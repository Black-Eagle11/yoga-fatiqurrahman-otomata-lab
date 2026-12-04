import type { Prisma } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type {
  BuatPromoInput,
  PromoQueryInput,
  UbahPromoInput,
  ValidasiPromoInput,
} from "./promo.schema.js";

import type { PromoRepository } from "./promo.repository.js";

type PromoRecord = NonNullable<
  Awaited<ReturnType<PromoRepository["cariBerdasarkanId"]>>
>;

type AturanBisnisPromo = {
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  maxDiscount: number | null;
  startsAt: Date;
  endsAt: Date;
};

export class PromoService {
  constructor(private readonly repository: PromoRepository) {}

  // Memastikan pengguna memiliki hak administrator.
  private async wajibAdministrator(userId: string): Promise<void> {
    const pengguna = await this.repository.cekAdministrator(userId);

    if (!pengguna || !pengguna.isActive || pengguna.role !== "ADMIN") {
      throw new AppError(
        "Kamu tidak memiliki izin mengelola promo.",
        403,
        "ADMIN_ACCESS_REQUIRED",
      );
    }
  }

  // Memvalidasi aturan bisnis diskon.
  private validasiAturanBisnis(data: AturanBisnisPromo): void {
    if (data.startsAt >= data.endsAt) {
      throw new AppError(
        "Tanggal berakhir harus setelah tanggal mulai.",
        400,
        "INVALID_PROMO_PERIOD",
      );
    }

    if (data.discountType === "PERCENTAGE" && data.discountValue > 100) {
      throw new AppError(
        "Diskon persentase maksimal 100%.",
        400,
        "INVALID_PROMO_DISCOUNT",
      );
    }

    if (data.discountType === "FIXED" && data.maxDiscount !== null) {
      throw new AppError(
        "Batas maksimum diskon hanya berlaku untuk persentase.",
        400,
        "INVALID_PROMO_MAX_DISCOUNT",
      );
    }
  }

  // Mengenali konflik unique constraint Prisma.
  private isUniqueConflict(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    );
  }

  // Menangani konflik kode promo dari database.
  private async simpanDenganPenangananKonflik<T>(
    operasi: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operasi();
    } catch (error) {
      if (this.isUniqueConflict(error)) {
        throw new AppError(
          "Kode promo sudah digunakan.",
          409,
          "PROMO_CODE_ALREADY_USED",
        );
      }

      throw error;
    }
  }

  // Mengubah data promo menjadi format respons API.
  private formatPromo(promo: PromoRecord) {
    return {
      id: promo.id,
      code: promo.code,
      name: promo.name,
      description: promo.description,
      discountType: promo.discountType,
      discountValue: promo.discountValue.toString(),
      minPurchase: promo.minPurchase.toString(),
      maxDiscount: promo.maxDiscount?.toString() ?? null,
      maxUsage: promo.maxUsage,
      usedCount: promo.usedCount,
      remainingQuota:
        promo.maxUsage === null
          ? null
          : Math.max(0, promo.maxUsage - promo.usedCount),
      startsAt: promo.startsAt.toISOString(),
      endsAt: promo.endsAt.toISOString(),
      imageUrl: promo.imageUrl,
      isActive: promo.isActive,
      createdAt: promo.createdAt.toISOString(),
      updatedAt: promo.updatedAt.toISOString(),
    };
  }

  // Mengambil promo yang dapat dikelola administrator.
  private async ambilPromoUntukPengelolaan(
    userId: string,
    promoId: string,
  ): Promise<PromoRecord> {
    await this.wajibAdministrator(userId);

    const promo = await this.repository.cariBerdasarkanId(promoId);

    if (!promo) {
      throw new AppError("Promo tidak ditemukan.", 404, "PROMO_NOT_FOUND");
    }

    return promo;
  }

  // Memastikan kode promo belum digunakan.
  private async validasiKetersediaanKode(
    code: string | undefined,
    kodeSaatIni?: string,
  ): Promise<void> {
    if (code === undefined || code === kodeSaatIni) {
      return;
    }

    const promoTerdaftar = await this.repository.cariBerdasarkanKode(code);

    if (promoTerdaftar) {
      throw new AppError(
        "Kode promo sudah digunakan.",
        409,
        "PROMO_CODE_ALREADY_USED",
      );
    }
  }

  // Menentukan aturan diskon setelah perubahan.
  private tentukanAturanPerubahan(
    promo: PromoRecord,
    input: UbahPromoInput,
  ): AturanBisnisPromo {
    let maxDiscount = promo.maxDiscount?.toNumber() ?? null;

    if (input.maxDiscount !== undefined) {
      maxDiscount = input.maxDiscount;
    }

    return {
      discountType: input.discountType ?? promo.discountType,

      discountValue: input.discountValue ?? promo.discountValue.toNumber(),

      maxDiscount,

      startsAt: input.startsAt ?? promo.startsAt,

      endsAt: input.endsAt ?? promo.endsAt,
    };
  }

  // Memvalidasi agar kuota tidak lebih kecil dari penggunaan saat ini.
  private validasiKuotaPerubahan(
    maxUsage: number | null | undefined,
    usedCount: number,
  ): void {
    if (maxUsage !== undefined && maxUsage !== null && maxUsage < usedCount) {
      throw new AppError(
        "Kuota maksimum tidak boleh lebih kecil dari jumlah promo yang sudah digunakan.",
        422,
        "PROMO_QUOTA_BELOW_USED_COUNT",
      );
    }
  }

  // Membentuk data yang benar-benar dikirim untuk pembaruan.
  private buatDataPerubahan(
    input: UbahPromoInput,
  ): Prisma.PromoUncheckedUpdateInput {
    const data: Prisma.PromoUncheckedUpdateInput = {};

    if (input.code !== undefined) {
      data.code = input.code;
    }

    if (input.name !== undefined) {
      data.name = input.name;
    }

    if (input.description !== undefined) {
      data.description = input.description;
    }

    if (input.discountType !== undefined) {
      data.discountType = input.discountType;
    }

    if (input.discountValue !== undefined) {
      data.discountValue = input.discountValue;
    }

    if (input.minPurchase !== undefined) {
      data.minPurchase = input.minPurchase;
    }

    if (input.maxDiscount !== undefined) {
      data.maxDiscount = input.maxDiscount;
    }

    if (input.maxUsage !== undefined) {
      data.maxUsage = input.maxUsage;
    }

    if (input.startsAt !== undefined) {
      data.startsAt = input.startsAt;
    }

    if (input.endsAt !== undefined) {
      data.endsAt = input.endsAt;
    }

    if (input.imageUrl !== undefined) {
      data.imageUrl = input.imageUrl;
    }

    if (input.isActive !== undefined) {
      data.isActive = input.isActive;
    }

    return data;
  }

  // Mengambil promo publik yang masih tersedia.
  async daftarPublik() {
    const sekarang = new Date();

    const promos = await this.repository.daftarPublik(sekarang);

    return promos
      .filter(
        (promo) => promo.maxUsage === null || promo.usedCount < promo.maxUsage,
      )
      .map((promo) => ({
        id: promo.id,
        code: promo.code,
        name: promo.name,
        description: promo.description,
        discountType: promo.discountType,
        discountValue: promo.discountValue.toString(),
        minPurchase: promo.minPurchase.toString(),
        maxDiscount: promo.maxDiscount?.toString() ?? null,
        startsAt: promo.startsAt.toISOString(),
        endsAt: promo.endsAt.toISOString(),
        imageUrl: promo.imageUrl,
      }));
  }

  // Memvalidasi kode promo dan menghitung potongan harga.
  async validasiKode(input: ValidasiPromoInput) {
    const promo = await this.repository.cariBerdasarkanKode(input.code);

    if (!promo) {
      throw new AppError("Kode promo tidak ditemukan.", 404, "PROMO_NOT_FOUND");
    }

    const sekarang = new Date();

    if (!promo.isActive) {
      throw new AppError("Promo sedang tidak aktif.", 422, "PROMO_INACTIVE");
    }

    if (sekarang < promo.startsAt) {
      throw new AppError(
        "Promo belum mulai berlaku.",
        422,
        "PROMO_NOT_STARTED",
      );
    }

    if (sekarang > promo.endsAt) {
      throw new AppError(
        "Masa berlaku promo telah berakhir.",
        422,
        "PROMO_EXPIRED",
      );
    }

    if (promo.maxUsage !== null && promo.usedCount >= promo.maxUsage) {
      throw new AppError(
        "Kuota promo sudah habis.",
        422,
        "PROMO_QUOTA_EXHAUSTED",
      );
    }

    const minimumBelanja = Math.ceil(Number(promo.minPurchase));

    if (input.subtotal < minimumBelanja) {
      throw new AppError(
        `Minimum belanja untuk promo ini adalah ${minimumBelanja}.`,
        422,
        "PROMO_MINIMUM_PURCHASE_NOT_MET",
      );
    }

    const subtotal = BigInt(input.subtotal);

    let diskon: bigint;

    if (promo.discountType === "PERCENTAGE") {
      const persentaseDalamBasisPoints = BigInt(
        Math.round(Number(promo.discountValue) * 100),
      );

      diskon = (subtotal * persentaseDalamBasisPoints) / 10_000n;
    } else {
      diskon = BigInt(Math.floor(Number(promo.discountValue)));
    }

    if (promo.maxDiscount !== null) {
      const batasDiskon = BigInt(Math.floor(Number(promo.maxDiscount)));

      if (diskon > batasDiskon) {
        diskon = batasDiskon;
      }
    }

    if (diskon > subtotal) {
      diskon = subtotal;
    }

    const discountAmount = Number(diskon);
    const payableAmount = input.subtotal - discountAmount;

    if (
      !Number.isSafeInteger(discountAmount) ||
      !Number.isSafeInteger(payableAmount)
    ) {
      throw new AppError(
        "Perhitungan nominal promo tidak valid.",
        422,
        "PROMO_CALCULATION_FAILED",
      );
    }

    return {
      valid: true,
      promo: {
        id: promo.id,
        code: promo.code,
        name: promo.name,
        discountType: promo.discountType,
        discountValue: promo.discountValue.toString(),
      },
      calculation: {
        subtotal: input.subtotal,
        discountAmount,
        payableAmount,
      },
    };
  }

  // Mengambil daftar promo administrator.
  async daftarAdmin(userId: string, query: PromoQueryInput) {
    await this.wajibAdministrator(userId);

    const hasil = await this.repository.daftarAdmin(query);

    return {
      items: hasil.items.map((promo) => this.formatPromo(promo)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: hasil.total,
        totalPages: Math.ceil(hasil.total / query.limit),
      },
    };
  }

  // Mengambil detail promo administrator.
  async detailAdmin(userId: string, promoId: string) {
    await this.wajibAdministrator(userId);

    const promo = await this.repository.cariBerdasarkanId(promoId);

    if (!promo) {
      throw new AppError("Promo tidak ditemukan.", 404, "PROMO_NOT_FOUND");
    }

    return this.formatPromo(promo);
  }

  // Membuat promo baru.
  async buat(userId: string, input: BuatPromoInput) {
    await this.wajibAdministrator(userId);

    this.validasiAturanBisnis({
      discountType: input.discountType,
      discountValue: input.discountValue,
      maxDiscount: input.maxDiscount ?? null,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
    });

    await this.validasiKetersediaanKode(input.code);

    const data: Prisma.PromoUncheckedCreateInput = {
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      discountType: input.discountType,
      discountValue: input.discountValue,
      minPurchase: input.minPurchase,
      maxDiscount: input.maxDiscount ?? null,
      maxUsage: input.maxUsage ?? null,
      usedCount: 0,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      imageUrl: input.imageUrl ?? null,
      isActive: input.isActive,
    };

    const promo = await this.simpanDenganPenangananKonflik(() =>
      this.repository.buat(data),
    );

    return this.formatPromo(promo);
  }

  // Memperbarui promo yang sudah ada.
  async ubah(userId: string, promoId: string, input: UbahPromoInput) {
    const promo = await this.ambilPromoUntukPengelolaan(userId, promoId);

    const aturanPerubahan = this.tentukanAturanPerubahan(promo, input);

    this.validasiAturanBisnis(aturanPerubahan);

    this.validasiKuotaPerubahan(input.maxUsage, promo.usedCount);

    await this.validasiKetersediaanKode(input.code, promo.code);

    const data = this.buatDataPerubahan(input);

    const hasil = await this.simpanDenganPenangananKonflik(() =>
      this.repository.ubah(promoId, data),
    );

    return this.formatPromo(hasil);
  }

  // Menonaktifkan promo.
  async nonaktifkan(userId: string, promoId: string) {
    await this.ambilPromoUntukPengelolaan(userId, promoId);

    const hasil = await this.repository.nonaktifkan(promoId);

    return {
      id: hasil.id,
      code: hasil.code,
      isActive: hasil.isActive,
    };
  }
}
