
import {
  type OrderStatus,
  type Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

// ==========================================================
// TIPE FILTER
// ==========================================================

// Filter daftar pesanan administrator.
export interface FilterPesananAdmin {
  search?: string;
  status?: OrderStatus;
  skip: number;
  take: number;
}

// ==========================================================
// SELECT PEMBAYARAN
// ==========================================================

// Field pembayaran untuk daftar administrator.
const PEMBAYARAN_ADMIN_SELECT = {
  id: true,
  provider: true,
  method: true,
  status: true,
  amount: true,
  paidAt: true,
} satisfies Prisma.PaymentSelect;

// Field pembayaran lengkap untuk detail administrator.
const PEMBAYARAN_ADMIN_DETAIL_SELECT = {
  ...PEMBAYARAN_ADMIN_SELECT,
  expiredAt: true,
} satisfies Prisma.PaymentSelect;

// ==========================================================
// SELECT PESANAN
// ==========================================================

// Field pesanan untuk daftar administrator.
const PESANAN_ADMIN_SELECT = {
  id: true,
  orderNumber: true,
  userId: true,
  recipientName: true,
  phone: true,
  status: true,
  subtotal: true,
  shippingCost: true,
  total: true,
  createdAt: true,
  updatedAt: true,

  user: {
    select: {
      name: true,
      email: true,
    },
  },

  payments: {
    orderBy: {
      createdAt: "desc",
    },
    take: 1,
    select: PEMBAYARAN_ADMIN_SELECT,
  },
} satisfies Prisma.OrderSelect;

// Field pesanan lengkap untuk detail administrator.
const PESANAN_ADMIN_DETAIL_SELECT = {
  ...PESANAN_ADMIN_SELECT,

  address: true,
  notes: true,

  items: {
    include: {
      product: {
        select: {
          sku: true,
          imageUrl: true,
        },
      },
    },
  },

  payments: {
    orderBy: {
      createdAt: "desc",
    },
    take: 1,
    select: PEMBAYARAN_ADMIN_DETAIL_SELECT,
  },
} satisfies Prisma.OrderSelect;

// ==========================================================
// REPOSITORY PESANAN
// ==========================================================

export class PesananRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. MENGAMBIL DAFTAR PESANAN ADMINISTRATOR
  // ========================================================

  async findManyAdmin(filter: FilterPesananAdmin) {
    const where: Prisma.OrderWhereInput = {};

    if (filter.search) {
      where.OR = [
        {
          orderNumber: {
            contains: filter.search,
          },
        },
        {
          recipientName: {
            contains: filter.search,
          },
        },
        {
          phone: {
            contains: filter.search,
          },
        },
        {
          user: {
            is: {
              name: {
                contains: filter.search,
              },
            },
          },
        },
        {
          user: {
            is: {
              email: {
                contains: filter.search,
              },
            },
          },
        },
      ];
    }

    if (filter.status !== undefined) {
      where.status = filter.status;
    }

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        select: PESANAN_ADMIN_SELECT,

        orderBy: [
          {
            createdAt: "desc",
          },
          {
            orderNumber: "desc",
          },
        ],

        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.order.count({
        where,
      }),
    ]);

    return {
      items,
      total,
    };
  }

  // ========================================================
  // 2. MENGAMBIL DETAIL PESANAN ADMINISTRATOR
  // ========================================================

  async findByOrderNumber(orderNumber: string) {
    return this.prisma.order.findUnique({
      where: {
        orderNumber,
      },
      select: PESANAN_ADMIN_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 3. MEMVALIDASI PEMBAYARAN SEBELUM PESANAN DIPROSES
  // ========================================================

  private async validasiPembayaranUntukPemenuhan(
    transaction: Prisma.TransactionClient,
    orderId: string,
    totalPesanan: Prisma.Decimal,
    nextStatus: OrderStatus,
  ) {
    // Status berikut membutuhkan validasi pembayaran.
    const membutuhkanValidasiPembayaran =
      nextStatus === "PROCESSING" ||
      nextStatus === "SHIPPED" ||
      nextStatus === "COMPLETED";

    if (!membutuhkanValidasiPembayaran) {
      return null;
    }

    // Mengambil pembayaran terbaru milik pesanan.
    const pembayaran = await transaction.payment.findFirst({
      where: {
        orderId,
      },

      orderBy: {
        createdAt: "desc",
      },

      select: {
        id: true,
        provider: true,
        method: true,
        status: true,
        amount: true,
      },
    });

    if (!pembayaran) {
      throw new AppError(
        "Pesanan belum memiliki data pembayaran.",
        409,
        "ORDER_PAYMENT_NOT_FOUND",
      );
    }

    // Memastikan nominal pembayaran sesuai dengan total pesanan.
    if (!pembayaran.amount.equals(totalPesanan)) {
      throw new AppError(
        "Nominal pembayaran tidak sesuai dengan total pesanan.",
        409,
        "ORDER_PAYMENT_AMOUNT_MISMATCH",
        {
          paymentAmount: pembayaran.amount.toString(),
          orderTotal: totalPesanan.toString(),
        },
      );
    }

    // COD boleh diproses sebelum pembayaran diterima.
    // Pembayaran COD baru diselesaikan ketika pesanan selesai.
    if (pembayaran.method === "COD") {
      if (pembayaran.provider !== "MANUAL") {
        throw new AppError(
          "Konfigurasi pembayaran COD tidak valid.",
          409,
          "ORDER_COD_PROVIDER_INVALID",
        );
      }

      if (
        pembayaran.status !== "PENDING" &&
        pembayaran.status !== "PAID"
      ) {
        throw new AppError(
          "Pembayaran COD tidak berada dalam status yang valid.",
          409,
          "ORDER_COD_PAYMENT_INVALID",
          {
            paymentStatus: pembayaran.status,
          },
        );
      }

      return pembayaran;
    }

    // QRIS dan transfer manual wajib diverifikasi melalui
    // alur verifikasi pembayaran masing-masing.
    //
    // Midtrans wajib memperoleh status PAID dari proses
    // verifikasi notifikasi resmi penyedia pembayaran.
    //
    // Repository pesanan tidak boleh mengubah pembayaran
    // online dari PENDING menjadi PAID.
    if (pembayaran.status !== "PAID") {
      throw new AppError(
        "Pembayaran belum diverifikasi. Pesanan belum dapat diproses.",
        409,
        "ORDER_PAYMENT_NOT_VERIFIED",
        {
          paymentId: pembayaran.id,
          paymentMethod: pembayaran.method,
          paymentStatus: pembayaran.status,
        },
      );
    }

    return pembayaran;
  }

  // ========================================================
  // 4. MENYELESAIKAN PEMBAYARAN COD
  // ========================================================

  private async selesaikanPembayaranCod(
    transaction: Prisma.TransactionClient,
    pembayaran: {
      id: string;
      status: string;
    },
  ): Promise<void> {
    // Pembayaran yang sudah lunas tidak perlu diperbarui lagi.
    if (pembayaran.status === "PAID") {
      return;
    }

    // COD hanya ditandai lunas ketika pesanan diselesaikan.
    const hasilUpdate = await transaction.payment.updateMany({
      where: {
        id: pembayaran.id,
        provider: "MANUAL",
        method: "COD",
        status: "PENDING",
      },

      data: {
        status: "PAID",
        paidAt: new Date(),
      },
    });

    if (hasilUpdate.count !== 1) {
      throw new AppError(
        "Status pembayaran COD berubah ketika pesanan diselesaikan. Silakan periksa kembali pembayaran.",
        409,
        "ORDER_COD_PAYMENT_CONCURRENT_UPDATE",
      );
    }
  }

  // ========================================================
  // 5. MEMERIKSA PEMBAYARAN SEBELUM PEMBATALAN
  // ========================================================

  private async validasiPembatalanPesanan(
    transaction: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const pembayaran = await transaction.payment.findFirst({
      where: {
        orderId,
      },

      orderBy: {
        createdAt: "desc",
      },

      select: {
        id: true,
        status: true,
      },
    });

    if (!pembayaran) {
      return;
    }

    // Pesanan yang sudah menerima pembayaran tidak boleh
    // dibatalkan melalui perubahan status biasa.
    // Proses refund harus diselesaikan melalui modul refund.
    if (
      pembayaran.status === "PAID" ||
      pembayaran.status === "PARTIALLY_REFUNDED"
    ) {
      throw new AppError(
        "Pesanan sudah memiliki pembayaran yang diterima. Selesaikan proses refund terlebih dahulu sebelum membatalkan pesanan.",
        409,
        "ORDER_REFUND_REQUIRED",
        {
          paymentId: pembayaran.id,
          paymentStatus: pembayaran.status,
        },
      );
    }
  }

  // ========================================================
  // 6. MENGGAGALKAN PEMBAYARAN MANUAL SAAT PESANAN DIBATALKAN
  // ========================================================

  private async gagalkanPembayaranManual(
    transaction: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    await transaction.payment.updateMany({
      where: {
        orderId,
        provider: "MANUAL",
        status: "PENDING",
      },

      data: {
        status: "FAILED",
      },
    });
  }

  // ========================================================
  // 7. MEMPERBARUI STATUS PESANAN
  // ========================================================

  async transitionStatus(
    orderNumber: string,
    currentStatus: OrderStatus,
    nextStatus: OrderStatus,
  ) {
    return this.prisma.$transaction(
      async (transaction) => {
        // Mengambil pesanan berdasarkan nomor pesanan.
        const pesanan = await transaction.order.findUnique({
          where: {
            orderNumber,
          },

          select: {
            id: true,
            status: true,
            total: true,
          },
        });

        // Optional chaining sekaligus memeriksa pesanan null.
        if (pesanan?.status !== currentStatus) {
          return null;
        }

        // Membatalkan pesanan yang pembayarannya sudah diterima
        // harus melewati proses refund terlebih dahulu.
        if (nextStatus === "CANCELLED") {
          await this.validasiPembatalanPesanan(
            transaction,
            pesanan.id,
          );
        }

        // Memastikan pembayaran sudah memenuhi syarat sebelum
        // pesanan diproses, dikirim, atau diselesaikan.
        const pembayaran =
          await this.validasiPembayaranUntukPemenuhan(
            transaction,
            pesanan.id,
            pesanan.total,
            nextStatus,
          );

        // Memperbarui status hanya jika status sebelumnya masih sesuai.
        const hasilUpdate = await transaction.order.updateMany({
          where: {
            id: pesanan.id,
            status: currentStatus,
          },

          data: {
            status: nextStatus,
          },
        });

        if (hasilUpdate.count !== 1) {
          return null;
        }

        // Menandai COD sebagai lunas setelah pesanan selesai.
        //
        // Proses ini tidak berlaku untuk QRIS, transfer manual,
        // atau Midtrans.
        if (
          nextStatus === "COMPLETED" &&
          pembayaran?.method === "COD"
        ) {
          await this.selesaikanPembayaranCod(
            transaction,
            pembayaran,
          );
        }

        // Membatalkan pembayaran manual yang masih menunggu
        // ketika pesanan dibatalkan.
        //
        // Pembayaran yang sudah diterima tidak boleh dibatalkan
        // sebelum proses refund diselesaikan.
        if (nextStatus === "CANCELLED") {
          await this.gagalkanPembayaranManual(
            transaction,
            pesanan.id,
          );
        }

        // Mengambil data terbaru setelah seluruh perubahan berhasil.
        return transaction.order.findUnique({
          where: {
            orderNumber,
          },

          select: PESANAN_ADMIN_DETAIL_SELECT,
        });
      },
    );
  }
}

export default PesananRepository;
