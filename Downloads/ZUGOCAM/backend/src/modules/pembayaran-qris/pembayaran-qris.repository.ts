
import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  ID_KONFIGURASI_QRIS,
} from "./pembayaran-qris.types.js";

import type {
  KonfirmasiReservasiQris,
  HasilVerifikasiPembayaranQris,
} from "./pembayaran-qris.types.js";

import type {
  UbahKonfigurasiQrisInput,
} from "./pembayaran-qris.schema.js";

// ==========================================================
// PILIHAN DATA KONFIGURASI QRIS
// ==========================================================

const PILIHAN_KONFIGURASI_QRIS = {
  id: true,

  merchantName: true,
  providerName: true,

  storageKey: true,
  publicUrl: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,

  instructions: true,
  isActive: true,

  createdById: true,
  updatedById: true,

  createdAt: true,
  updatedAt: true,
} satisfies Prisma.QrisConfigurationSelect;

// ==========================================================
// PILIHAN DATA PESANAN QRIS
// ==========================================================

const PILIHAN_PESANAN_QRIS = {
  id: true,
  orderNumber: true,
  status: true,
  total: true,

  payments: {
    where: {
      provider: "MANUAL",
      method: "QRIS_MANUAL",
    },

    orderBy: {
      createdAt: "desc",
    },

    take: 1,

    select: {
      id: true,
      provider: true,
      method: true,
      status: true,
      amount: true,
      expiredAt: true,
      paidAt: true,
    },
  },

  // Reservasi aktif digunakan untuk menentukan batas waktu pembayaran.
  stockReservations: {
    where: {
      status: "RESERVED",
    },

    select: {
      id: true,
      expiresAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

// ==========================================================
// PILIHAN DATA VERIFIKASI PEMBAYARAN
// ==========================================================

const PILIHAN_VERIFIKASI_PEMBAYARAN = {
  id: true,
  orderId: true,

  provider: true,
  method: true,

  status: true,
  amount: true,

  providerReference: true,

  paidAt: true,
  expiredAt: true,

  order: {
    select: {
      id: true,
      orderNumber: true,
      status: true,
      total: true,

      stockReservations: {
        where: {
          status: "RESERVED",
        },

        select: {
          id: true,
          expiresAt: true,
        },
      },
    },
  },
} satisfies Prisma.PaymentSelect;

// ==========================================================
// REPOSITORY PEMBAYARAN QRIS
// ==========================================================

export class PembayaranQrisRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. MENGAMBIL KONFIGURASI QRIS
  // ========================================================

  cariKonfigurasi() {
    return this.prisma.qrisConfiguration.findUnique({
      where: {
        id: ID_KONFIGURASI_QRIS,
      },

      select: PILIHAN_KONFIGURASI_QRIS,
    });
  }

  // ========================================================
  // 2. MENCARI PESANAN MILIK PENGGUNA
  // ========================================================

  cariPesananUntukPembayaran(
    orderNumber: string,
    userId: string,
  ) {
    return this.prisma.order.findFirst({
      where: {
        orderNumber,
        userId,
      },

      select: PILIHAN_PESANAN_QRIS,
    });
  }

  // ========================================================
  // 3. MEMPERBARUI KONFIGURASI QRIS
  // ========================================================

  ubahKonfigurasi(
    userId: string,
    input: UbahKonfigurasiQrisInput,
  ) {
    // Hanya properti yang benar-benar dikirim yang diperbarui.
    // Properti bernilai undefined tidak diteruskan ke Prisma.
    const dataUbah:
      Prisma.QrisConfigurationUncheckedUpdateInput = {
        updatedById: userId,

        ...(input.merchantName !== undefined
          ? {
              merchantName: input.merchantName,
            }
          : {}),

        ...(input.providerName !== undefined
          ? {
              providerName: input.providerName,
            }
          : {}),

        ...(input.instructions !== undefined
          ? {
              instructions: input.instructions,
            }
          : {}),

        ...(input.isActive !== undefined
          ? {
              isActive: input.isActive,
            }
          : {}),
      };

    return this.prisma.qrisConfiguration.update({
      where: {
        id: ID_KONFIGURASI_QRIS,
      },

      data: dataUbah,

      select: PILIHAN_KONFIGURASI_QRIS,
    });
  }

  // ========================================================
  // 4. MENYIMPAN GAMBAR QRIS
  // ========================================================

  simpanGambarQris(
    dataBuat: Prisma.QrisConfigurationUncheckedCreateInput,
    dataUbah: Prisma.QrisConfigurationUncheckedUpdateInput,
  ) {
    return this.prisma.qrisConfiguration.upsert({
      where: {
        id: ID_KONFIGURASI_QRIS,
      },

      create: dataBuat,

      update: dataUbah,

      select: PILIHAN_KONFIGURASI_QRIS,
    });
  }

  // ========================================================
  // 5. MEMVERIFIKASI PEMBAYARAN QRIS
  // ========================================================

  async verifikasiPembayaranQris(
    paymentId: string,
    transactionReference: string | undefined,
    konfirmasiReservasi: KonfirmasiReservasiQris,
  ): Promise<HasilVerifikasiPembayaranQris> {
    return this.prisma.$transaction(
      async (transaction) => {
        // Mengambil pembayaran beserta pesanan dan reservasinya.
        const pembayaran =
          await transaction.payment.findUnique({
            where: {
              id: paymentId,
            },

            select: PILIHAN_VERIFIKASI_PEMBAYARAN,
          });

        if (!pembayaran) {
          throw new AppError(
            "Pembayaran tidak ditemukan.",
            404,
            "QRIS_PAYMENT_NOT_FOUND",
          );
        }

        // Memastikan pembayaran benar-benar menggunakan QRIS manual.
        if (
          pembayaran.provider !== "MANUAL" ||
          pembayaran.method !== "QRIS_MANUAL"
        ) {
          throw new AppError(
            "Pembayaran ini bukan transaksi QRIS manual.",
            422,
            "QRIS_PAYMENT_METHOD_INVALID",
          );
        }

        // Permintaan berulang tidak boleh membuat perubahan stok ganda.
        if (pembayaran.status === "PAID") {
          return {
            paymentId: pembayaran.id,
            orderNumber: pembayaran.order.orderNumber,

            paymentStatus: "PAID",

            orderStatus: pembayaran.order.status,

            amount: pembayaran.amount.toString(),

            paidAt:
              pembayaran.paidAt?.toISOString() ?? null,

            alreadyPaid: true,
          };
        }

        if (pembayaran.status !== "PENDING") {
          throw new AppError(
            "Pembayaran tidak berada dalam status menunggu.",
            409,
            "QRIS_PAYMENT_NOT_PENDING",
          );
        }

        // Pesanan hanya dapat diproses jika belum dibatalkan
        // atau diproses oleh transaksi pembayaran lainnya.
        if (pembayaran.order.status !== "PENDING") {
          throw new AppError(
            "Status pesanan tidak memungkinkan verifikasi pembayaran.",
            409,
            "QRIS_ORDER_NOT_PENDING",
          );
        }

        // Memastikan nominal pembayaran sama dengan total pesanan.
        if (
          !pembayaran.amount.equals(
            pembayaran.order.total,
          )
        ) {
          throw new AppError(
            "Nominal pembayaran tidak sesuai dengan total pesanan.",
            409,
            "QRIS_PAYMENT_AMOUNT_MISMATCH",
          );
        }

        // Memastikan reservasi stok masih tersedia.
        const daftarReservasi =
          pembayaran.order.stockReservations;

        if (daftarReservasi.length === 0) {
          throw new AppError(
            "Reservasi stok pesanan tidak ditemukan atau sudah diproses.",
            409,
            "QRIS_STOCK_RESERVATION_NOT_FOUND",
          );
        }

        const waktuSekarang = new Date();

        // Menggunakan batas waktu paling awal dari pembayaran dan stok.
        const daftarBatasWaktu = [
          ...daftarReservasi.map(
            (reservasi) => reservasi.expiresAt,
          ),

          ...(pembayaran.expiredAt
            ? [pembayaran.expiredAt]
            : []),
        ];

        // Reservasi sudah diperiksa tidak kosong, sehingga
        // setidaknya terdapat satu batas waktu yang tersedia.
        const batasWaktuAwal = daftarBatasWaktu[0];

        if (!batasWaktuAwal) {
          throw new AppError(
            "Batas waktu reservasi stok tidak tersedia.",
            409,
            "QRIS_STOCK_EXPIRY_NOT_FOUND",
          );
        }

        // Menentukan batas waktu pembayaran paling awal.
        // Nilai awal reduce menggunakan tanggal pertama.
        const batasWaktuPembayaran =
          daftarBatasWaktu.slice(1).reduce(
            (batasTerdekat, waktu) =>
              waktu < batasTerdekat
                ? waktu
                : batasTerdekat,
            batasWaktuAwal,
          );

        if (batasWaktuPembayaran <= waktuSekarang) {
          throw new AppError(
            "Waktu pembayaran telah berakhir. Pesanan tidak dapat dikonfirmasi.",
            410,
            "QRIS_PAYMENT_EXPIRED",
          );
        }

        // Memperbarui pembayaran hanya jika masih PENDING.
        const hasilPembaruanPembayaran =
          await transaction.payment.updateMany({
            where: {
              id: paymentId,
              provider: "MANUAL",
              method: "QRIS_MANUAL",
              status: "PENDING",
            },

            data: {
              status: "PAID",
              paidAt: waktuSekarang,

              ...(transactionReference !== undefined
                ? {
                    providerReference:
                      transactionReference,
                  }
                : {}),
            },
          });

        if (hasilPembaruanPembayaran.count !== 1) {
          throw new AppError(
            "Pembayaran telah berubah ketika proses verifikasi berlangsung.",
            409,
            "QRIS_PAYMENT_CONCURRENT_UPDATE",
          );
        }

        // Memperbarui status pesanan secara kondisional.
        const hasilPembaruanPesanan =
          await transaction.order.updateMany({
            where: {
              id: pembayaran.order.id,
              status: "PENDING",
            },

            data: {
              status: "PROCESSING",
            },
          });

        if (hasilPembaruanPesanan.count !== 1) {
          throw new AppError(
            "Status pesanan telah berubah ketika proses verifikasi berlangsung.",
            409,
            "QRIS_ORDER_CONCURRENT_UPDATE",
          );
        }

        // Mengonsumsi reservasi stok melalui modul Manajemen Stok.
        // Fungsi ini tidak mengurangi stok untuk kedua kalinya.
        const jumlahReservasiDikonfirmasi =
          await konfirmasiReservasi(
            transaction,
            pembayaran.order.id,
          );

        if (
          jumlahReservasiDikonfirmasi !==
          daftarReservasi.length
        ) {
          throw new AppError(
            "Seluruh reservasi stok tidak berhasil dikonfirmasi.",
            409,
            "QRIS_STOCK_RESERVATION_CONFIRMATION_FAILED",
          );
        }

        // Hasil verifikasi hanya dikembalikan setelah seluruh operasi
        // database berhasil diselesaikan.
        return {
          paymentId: pembayaran.id,
          orderNumber: pembayaran.order.orderNumber,

          paymentStatus: "PAID",

          orderStatus: "PROCESSING",

          amount: pembayaran.amount.toString(),

          paidAt: waktuSekarang.toISOString(),

          alreadyPaid: false,
        };
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }
}

// ==========================================================
// EKSPOR DEFAULT
// ==========================================================

export default PembayaranQrisRepository;
