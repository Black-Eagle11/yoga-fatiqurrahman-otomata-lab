import { randomUUID } from "node:crypto";

import { Prisma, type PrismaClient } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type { BuatPesananInput, DaftarPesananQuery } from "./pesanan.schema.js";

// Ongkos kirim sementara gratis pada MVP.
const ONGKIR_MVP = new Prisma.Decimal(0);

// Relasi yang diperlukan untuk respons pesanan.
const PILIHAN_RELASI_PESANAN = {
  user: {
    select: {
      name: true,
      email: true,
    },
  },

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
    select: {
      id: true,
      provider: true,
      method: true,
      status: true,
      amount: true,
      paidAt: true,
      expiredAt: true,
      createdAt: true,
    },
  },
} satisfies Prisma.OrderInclude;

// Tipe pesanan beserta relasi yang digunakan service.
type PesananDenganRelasi = Prisma.OrderGetPayload<{
  include: typeof PILIHAN_RELASI_PESANAN;
}>;

// Membuat nomor pesanan unik.
function buatNomorPesanan(): string {
  const tanggal = new Date().toISOString().replace(/\D/g, "").slice(0, 14);

  const kodeAcak = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();

  return `ZGO-${tanggal}-${kodeAcak}`;
}

// Mengubah alamat checkout menjadi format string database.
function gabungkanAlamat(input: BuatPesananInput["shippingAddress"]): string {
  return [
    input.streetAddress,
    input.district,
    input.city,
    input.province,
    input.postalCode,
  ]
    .map((bagian) => bagian.trim())
    .filter(Boolean)
    .join(", ");
}

// Mengubah Decimal dan relasi menjadi respons API.
function serialisasiPesanan(pesanan: PesananDenganRelasi) {
  const pembayaran = pesanan.payments[0] ?? null;

  return {
    id: pesanan.id,
    orderNumber: pesanan.orderNumber,
    userId: pesanan.userId,

    customerName: pesanan.user.name,
    customerEmail: pesanan.user.email,
    customerPhone: pesanan.phone,

    status: pesanan.status,
    currency: "IDR",

    subtotal: pesanan.subtotal.toString(),
    shippingTotal: pesanan.shippingCost.toString(),
    grandTotal: pesanan.total.toString(),

    shippingAddress: {
      recipientName: pesanan.recipientName,
      phone: pesanan.phone,
      address: pesanan.address,
    },

    paymentMethod: pembayaran?.method ?? null,
    paymentStatus: pembayaran?.status ?? null,

    payment: pembayaran
      ? {
          id: pembayaran.id,
          provider: pembayaran.provider,
          method: pembayaran.method,
          status: pembayaran.status,
          amount: pembayaran.amount.toString(),
          paidAt: pembayaran.paidAt?.toISOString() ?? null,
          expiredAt: pembayaran.expiredAt?.toISOString() ?? null,
        }
      : null,

    customerNote: pesanan.notes,

    items: pesanan.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productSku: item.product?.sku ?? null,
      productName: item.productName,
      productImageUrl: item.product?.imageUrl ?? null,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toString(),
      discountAmount: "0",
      lineTotal: item.unitPrice.mul(item.quantity).toString(),
    })),

    createdAt: pesanan.createdAt.toISOString(),
    updatedAt: pesanan.updatedAt.toISOString(),
    placedAt: pesanan.createdAt.toISOString(),
  };
}

// Service utama pengelolaan pesanan.
export class PesananService {
  constructor(private readonly database: PrismaClient) {}

  // Membuat pesanan dan mengurangi stok secara transaksional.
  async buat(userId: string, input: BuatPesananInput) {
    return this.database.$transaction(
      async (transaction) => {
        // Memastikan akun masih tersedia.
        const pengguna = await transaction.user.findFirst({
          where: {
            id: userId,
            isActive: true,
          },
          select: {
            id: true,
          },
        });

        if (!pengguna) {
          throw new AppError(
            "Akun pengguna tidak ditemukan atau sudah dinonaktifkan.",
            401,
            "INVALID_SESSION",
          );
        }

        const daftarIdProduk = input.items.map((item) => item.productId);

        // Mencegah produk yang sama dimasukkan berulang kali.
        const daftarIdProdukUnik = new Set(daftarIdProduk);

        if (daftarIdProdukUnik.size !== daftarIdProduk.length) {
          throw new AppError(
            "Produk yang sama tidak boleh dimasukkan lebih dari satu kali.",
            400,
            "DUPLICATE_ORDER_PRODUCT",
          );
        }

        // Mengambil harga dan stok terbaru dari database.
        const products = await transaction.product.findMany({
          where: {
            id: {
              in: daftarIdProduk,
            },
            isActive: true,
            category: {
              is: {
                isActive: true,
              },
            },
          },
          select: {
            id: true,
            name: true,
            price: true,
            stock: true,
          },
        });

        if (products.length !== input.items.length) {
          throw new AppError(
            "Satu atau beberapa produk tidak tersedia lagi.",
            409,
            "ORDER_PRODUCT_UNAVAILABLE",
          );
        }

        // Membuat pemetaan produk berdasarkan ID.
        const daftarProduk = new Map(
          products.map((produk) => [produk.id, produk] as const),
        );

        let subtotal = new Prisma.Decimal(0);

        // Menyusun snapshot item dengan harga dari database.
        const items = input.items.map((item) => {
          const produk = daftarProduk.get(item.productId);

          if (!produk) {
            throw new AppError(
              "Produk tidak ditemukan.",
              404,
              "ORDER_PRODUCT_NOT_FOUND",
            );
          }

          if (produk.stock < item.quantity) {
            throw new AppError(
              `Stok ${produk.name} tidak mencukupi.`,
              409,
              "ORDER_INSUFFICIENT_STOCK",
              {
                productId: produk.id,
                availableStock: produk.stock,
                requestedQuantity: item.quantity,
              },
            );
          }

          const unitPrice = produk.price;

          const lineTotal = unitPrice.mul(item.quantity);

          subtotal = subtotal.add(lineTotal);

          return {
            productId: produk.id,
            productName: produk.name,
            quantity: item.quantity,
            unitPrice,
          };
        });

        // Mengurangi stok setiap produk secara atomik.
        // Semua operasi tetap berada dalam transaksi yang sama.
        const hasilPembaruanStok = await Promise.all(
          items.map((item) =>
            transaction.product.updateMany({
              where: {
                id: item.productId,
                isActive: true,
                category: {
                  is: {
                    isActive: true,
                  },
                },
                stock: {
                  gte: item.quantity,
                },
              },
              data: {
                stock: {
                  decrement: item.quantity,
                },
              },
            }),
          ),
        );

        // Mencari produk yang gagal dikurangi stoknya.
        const itemStokGagal = items.find(
          (_item, index) => hasilPembaruanStok[index]?.count !== 1,
        );

        if (itemStokGagal) {
          throw new AppError(
            `Stok ${itemStokGagal.productName} berubah. Silakan periksa keranjang.`,
            409,
            "ORDER_STOCK_CHANGED",
          );
        }

        const shippingCost = ONGKIR_MVP;

        const total = subtotal.add(shippingCost);

        // Menyimpan order, item, dan pembayaran secara bersamaan.
        const pesanan = await transaction.order.create({
          data: {
            orderNumber: buatNomorPesanan(),
            userId,
            status: "PENDING",

            subtotal,
            shippingCost,
            total,

            recipientName: input.shippingAddress.recipientName,

            phone: input.shippingAddress.phone,

            address: gabungkanAlamat(input.shippingAddress),

            notes: input.customerNote?.trim() || null,

            items: {
              create: items,
            },

            payments: {
              create: {
                provider: "MANUAL",
                method: input.paymentMethod,
                status: "PENDING",
                amount: total,
              },
            },
          },
          include: PILIHAN_RELASI_PESANAN,
        });

        return serialisasiPesanan(pesanan);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // Mengambil daftar pesanan milik pelanggan.
  async daftar(userId: string, input: DaftarPesananQuery) {
    const where: Prisma.OrderWhereInput = {
      userId,
    };

    const skip = (input.page - 1) * input.limit;

    const [totalItems, pesanan] = await Promise.all([
      this.database.order.count({
        where,
      }),

      this.database.order.findMany({
        where,
        include: PILIHAN_RELASI_PESANAN,
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: input.limit,
      }),
    ]);

    return {
      data: pesanan.map(serialisasiPesanan),

      meta: {
        page: input.page,
        limit: input.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / input.limit),
      },
    };
  }

  // Mengambil detail pesanan milik pelanggan.
  async detail(userId: string, reference: string) {
    const pesanan = await this.database.order.findFirst({
      where: {
        userId,
        OR: [
          {
            id: reference,
          },
          {
            orderNumber: reference,
          },
        ],
      },
      include: PILIHAN_RELASI_PESANAN,
    });

    if (!pesanan) {
      throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
    }

    return serialisasiPesanan(pesanan);
  }

  // Membatalkan pesanan yang masih berstatus PENDING.
  // Pengembalian stok dilakukan dalam transaksi yang sama.
  async batalkan(userId: string, reference: string) {
    return this.database.$transaction(
      async (transaction) => {
        const pesanan = await transaction.order.findFirst({
          where: {
            userId,
            OR: [
              {
                id: reference,
              },
              {
                orderNumber: reference,
              },
            ],
          },
          include: {
            items: {
              select: {
                productId: true,
                quantity: true,
                productName: true,
              },
            },
          },
        });

        if (!pesanan) {
          throw new AppError(
            "Pesanan tidak ditemukan.",
            404,
            "ORDER_NOT_FOUND",
          );
        }

        if (pesanan.status !== "PENDING") {
          throw new AppError(
            "Pesanan ini tidak dapat dibatalkan.",
            409,
            "ORDER_CANNOT_BE_CANCELLED",
          );
        }

        // Mengubah status secara kondisional untuk mencegah pembatalan ganda.
        const hasilPembatalan = await transaction.order.updateMany({
          where: {
            id: pesanan.id,
            userId,
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
          },
        });

        if (hasilPembatalan.count !== 1) {
          throw new AppError(
            "Status pesanan berubah. Silakan muat ulang.",
            409,
            "ORDER_STATUS_CHANGED",
          );
        }

        // Mengembalikan stok produk tanpa await di dalam loop.
        // Item tanpa productId tetap dilewati.
        await Promise.all(
          pesanan.items.map((item) => {
            if (item.productId === null) {
              return Promise.resolve(null);
            }

            return transaction.product.updateMany({
              where: {
                id: item.productId,
              },
              data: {
                stock: {
                  increment: item.quantity,
                },
              },
            });
          }),
        );

        // Menandai pembayaran manual yang belum dibayar sebagai gagal.
        await transaction.payment.updateMany({
          where: {
            orderId: pesanan.id,
            provider: "MANUAL",
            status: "PENDING",
          },
          data: {
            status: "FAILED",
          },
        });

        // Mengambil data pesanan terbaru setelah pembatalan.
        const hasil = await transaction.order.findUnique({
          where: {
            id: pesanan.id,
          },
          include: PILIHAN_RELASI_PESANAN,
        });

        if (!hasil) {
          throw new AppError(
            "Pesanan gagal dimuat setelah pembatalan.",
            500,
            "ORDER_RELOAD_FAILED",
          );
        }

        return serialisasiPesanan(hasil);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }
}

export default PesananService;
