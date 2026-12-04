import {
  Prisma,
  type PrismaClient,
  type StockMovementType,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import { StokRepository } from "./stok.repository.js";

import type {
  DaftarRiwayatStokQuery,
  DaftarStokQuery,
  ItemReservasiStok,
  UbahStokInput,
} from "./stok.schema.js";

// ==========================================================
// KONSTANTA MANAJEMEN STOK
// ==========================================================

const BATAS_STOK_MAKSIMUM = 2_147_483_647;

// Masa berlaku default reservasi jika Checkout tidak
// memberikan waktu kedaluwarsa dari proses pembayaran.
const DURASI_RESERVASI_STOK_MS = 30 * 60 * 1000;

const ALASAN_RESERVASI = "Reservasi stok untuk pesanan.";

// ==========================================================
// SERIALISASI RIWAYAT STOK
// ==========================================================

// Mengubah waktu pergerakan stok menjadi ISO string.
function serialisasiPergerakanStok<
  T extends {
    createdAt: Date;
  },
>(pergerakan: T) {
  return {
    ...pergerakan,
    createdAt: pergerakan.createdAt.toISOString(),
  };
}

// ==========================================================
// TIPE PRODUK RESERVASI
// ==========================================================

type ProdukUntukReservasi = NonNullable<
  Awaited<
    ReturnType<
      StokRepository["cariProdukDalamTransaksi"]
    >
  >
>;

// ==========================================================
// TIPE DATA PERUBAHAN RESERVASI
// ==========================================================

interface DataReservasiStok {
  item: ItemReservasiStok;
  produk: ProdukUntukReservasi;
  stockBefore: number;
  stockAfter: number;
}

interface DataPengembalianStok {
  reservasi: Awaited<
    ReturnType<
      StokRepository["cariReservasiAktifPesanan"]
    >
  >[number];
  stockBefore: number;
  stockAfter: number;
}

// ==========================================================
// SERVICE MANAJEMEN STOK
// ==========================================================

export class StokService {
  constructor(
    private readonly repository: StokRepository,
    private readonly database: PrismaClient,
  ) {}

  // ========================================================
  // 1. DAFTAR STOK PRODUK
  // ========================================================

  async daftar(input: DaftarStokQuery) {
    const skip = (input.page - 1) * input.limit;

    const filter = {
      ...(input.search
        ? {
            search: input.search,
          }
        : {}),

      status: input.status,
      batasStokRendah: input.batasStokRendah,
      skip,
      take: input.limit,
    };

    const hasil = await this.repository.daftar(filter);

    return {
      items: hasil.items,

      pagination: {
        page: input.page,
        limit: input.limit,
        total: hasil.total,
        totalPages: Math.ceil(
          hasil.total / input.limit,
        ),
      },

      filter: {
        status: input.status,
        batasStokRendah: input.batasStokRendah,
      },
    };
  }

  // ========================================================
  // 2. DETAIL STOK PRODUK
  // ========================================================

  async detail(productId: string) {
    const produk =
      await this.repository.cariDetailStok(
        productId,
      );

    if (!produk) {
      throw new AppError(
        "Produk tidak ditemukan.",
        404,
        "PRODUCT_NOT_FOUND",
      );
    }

    // Menghitung total stok yang sedang direservasi.
    const reservedQuantity =
      produk.stockReservations.reduce(
        (total, reservasi) =>
          total + reservasi.quantity,
        0,
      );

    return {
      id: produk.id,
      categoryId: produk.categoryId,
      name: produk.name,
      slug: produk.slug,
      sku: produk.sku,

      // Stok yang masih tersedia untuk dijual.
      stock: produk.stock,

      // Stok yang sedang ditahan untuk pesanan.
      reservedQuantity,

      isActive: produk.isActive,

      category: produk.category,

      reservations: produk.stockReservations.map(
        (reservasi) => ({
          id: reservasi.id,
          quantity: reservasi.quantity,
          expiresAt: reservasi.expiresAt.toISOString(),
          createdAt: reservasi.createdAt.toISOString(),
        }),
      ),

      recentMovements:
        produk.stockMovements.map(
          serialisasiPergerakanStok,
        ),

      createdAt: produk.createdAt.toISOString(),
      updatedAt: produk.updatedAt.toISOString(),
    };
  }

  // ========================================================
  // 3. RIWAYAT PERGERAKAN STOK
  // ========================================================

  async daftarPergerakan(
    productId: string,
    input: DaftarRiwayatStokQuery,
  ) {
    const produk =
      await this.repository.cariDetailStok(
        productId,
      );

    if (!produk) {
      throw new AppError(
        "Produk tidak ditemukan.",
        404,
        "PRODUCT_NOT_FOUND",
      );
    }

    const skip = (input.page - 1) * input.limit;

    const filter = {
      ...(input.type !== undefined
        ? {
            type: input.type,
          }
        : {}),

      skip,
      take: input.limit,
    };

    const hasil =
      await this.repository.daftarPergerakan(
        productId,
        filter,
      );

    return {
      items: hasil.items.map(
        serialisasiPergerakanStok,
      ),

      pagination: {
        page: input.page,
        limit: input.limit,
        total: hasil.total,
        totalPages: Math.ceil(
          hasil.total / input.limit,
        ),
      },
    };
  }

  // ========================================================
  // 4. PENYESUAIAN STOK
  // ========================================================

  async ubahStok(
    productId: string,
    userId: string,
    input: UbahStokInput,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        // Mengambil stok terkini dari database.
        const produk =
          await this.repository.cariProdukDalamTransaksi(
            transaction,
            productId,
          );

        if (!produk) {
          throw new AppError(
            "Produk tidak ditemukan.",
            404,
            "PRODUCT_NOT_FOUND",
          );
        }

        const stockBefore = produk.stock;

        let stockAfter = stockBefore;

        // Menentukan stok baru sesuai jenis penyesuaian.
        switch (input.action) {
          case "IN": {
            stockAfter =
              stockBefore + input.quantity;

            break;
          }

          case "OUT": {
            if (stockBefore < input.quantity) {
              throw new AppError(
                `Stok ${produk.name} tidak mencukupi untuk dikurangi.`,
                409,
                "STOCK_INSUFFICIENT",
                {
                  productId: produk.id,
                  availableStock: stockBefore,
                  requestedQuantity: input.quantity,
                },
              );
            }

            stockAfter =
              stockBefore - input.quantity;

            break;
          }

          case "SET": {
            stockAfter = input.quantity;

            break;
          }
        }

        // Memastikan stok berada pada batas database.
        if (
          !Number.isSafeInteger(stockAfter) ||
          stockAfter < 0 ||
          stockAfter > BATAS_STOK_MAKSIMUM
        ) {
          throw new AppError(
            "Hasil perubahan stok berada di luar batas yang diizinkan.",
            422,
            "STOCK_VALUE_OUT_OF_RANGE",
          );
        }

        const perubahanStok =
          stockAfter - stockBefore;

        if (perubahanStok === 0) {
          throw new AppError(
            "Jumlah stok tidak mengalami perubahan.",
            409,
            "STOCK_UNCHANGED",
          );
        }

        // Memilih jenis pergerakan berdasarkan arah perubahan.
        const jenisPergerakan: StockMovementType =
          perubahanStok > 0
            ? "ADJUSTMENT_IN"
            : "ADJUSTMENT_OUT";

        // Mengubah stok dengan pemeriksaan nilai sebelumnya.
        const hasilUpdate =
          await this.repository.perbaruiStokDalamTransaksi(
            transaction,
            produk.id,
            stockBefore,
            stockAfter,
          );

        if (hasilUpdate.count !== 1) {
          throw new AppError(
            "Stok produk berubah ketika penyesuaian berlangsung. Silakan muat ulang data.",
            409,
            "STOCK_CONCURRENT_UPDATE",
          );
        }

        // Menyimpan catatan perubahan stok.
        const pergerakan =
          await this.repository.buatPergerakanDalamTransaksi(
            transaction,
            {
              productId: produk.id,
              createdById: userId,
              type: jenisPergerakan,
              quantity: Math.abs(perubahanStok),
              stockBefore,
              stockAfter,
              reason: input.reason,
            },
          );

        return {
          product: {
            id: produk.id,
            name: produk.name,
            sku: produk.sku,
            stock: stockAfter,
          },

          movement: serialisasiPergerakanStok(
            pergerakan,
          ),
        };
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 5. VALIDASI PRODUK UNTUK RESERVASI
  // ========================================================

  private validasiProdukUntukReservasi(
    produk: ProdukUntukReservasi,
    quantity: number,
  ): void {
    if (
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      quantity > BATAS_STOK_MAKSIMUM
    ) {
      throw new AppError(
        "Jumlah reservasi stok tidak valid.",
        400,
        "STOCK_RESERVATION_QUANTITY_INVALID",
      );
    }

    if (!produk.isActive || !produk.category.isActive) {
      throw new AppError(
        `Produk ${produk.name} sudah tidak tersedia.`,
        409,
        "STOCK_PRODUCT_UNAVAILABLE",
        {
          productId: produk.id,
        },
      );
    }

    if (produk.stock < quantity) {
      throw new AppError(
        `Stok ${produk.name} tidak mencukupi.`,
        409,
        "STOCK_INSUFFICIENT",
        {
          productId: produk.id,
          availableStock: produk.stock,
          requestedQuantity: quantity,
        },
      );
    }
  }

  // ========================================================
  // 6. RESERVASI STOK UNTUK PESANAN
  // ========================================================

  // Dipanggil oleh Checkout di dalam transaksi yang sama
  // dengan pembuatan Order dan OrderItem.
  async reservasiStokUntukPesanan(
    transaction: Prisma.TransactionClient,
    orderId: string,
    userId: string,
    items: readonly ItemReservasiStok[],
    expiresAt: Date | null,
  ): Promise<void> {
    if (items.length === 0) {
      throw new AppError(
        "Pesanan tidak memiliki item untuk direservasi.",
        422,
        "STOCK_RESERVATION_ITEMS_EMPTY",
      );
    }

    // Memeriksa produk duplikat.
    const productIds = items.map(
      (item) => item.productId,
    );

    if (
      new Set(productIds).size !== productIds.length
    ) {
      throw new AppError(
        "Produk yang sama tidak boleh direservasi lebih dari satu kali.",
        400,
        "DUPLICATE_STOCK_RESERVATION",
      );
    }

    // Menggunakan masa kedaluwarsa dari Checkout.
    // Jika tidak tersedia, gunakan masa berlaku default 30 menit.
    const waktuKedaluwarsa =
      expiresAt ??
      new Date(
        Date.now() + DURASI_RESERVASI_STOK_MS,
      );

    // Memastikan waktu kedaluwarsa valid.
    if (
      Number.isNaN(waktuKedaluwarsa.getTime()) ||
      waktuKedaluwarsa.getTime() <= Date.now()
    ) {
      throw new AppError(
        "Waktu kedaluwarsa reservasi tidak valid.",
        400,
        "STOCK_RESERVATION_EXPIRY_INVALID",
      );
    }

    // Urutan produk dibuat konsisten untuk mengurangi
    // kemungkinan deadlock saat beberapa transaksi berjalan.
    const daftarItem = [...items].sort(
      (a, b) =>
        a.productId.localeCompare(b.productId),
    );

    // Mengambil data produk dalam urutan yang konsisten.
    const daftarProduk = await Promise.all(
      daftarItem.map((item) =>
        this.repository.cariProdukDalamTransaksi(
          transaction,
          item.productId,
        ),
      ),
    );

    // Memvalidasi seluruh produk sebelum mengubah stok.
    const daftarDataReservasi: DataReservasiStok[] =
      daftarItem.map((item, index) => {
        const produk = daftarProduk[index];

        if (!produk) {
          throw new AppError(
            "Produk untuk reservasi tidak ditemukan.",
            404,
            "STOCK_PRODUCT_NOT_FOUND",
            {
              productId: item.productId,
            },
          );
        }

        this.validasiProdukUntukReservasi(
          produk,
          item.quantity,
        );

        const stockBefore = produk.stock;

        const stockAfter =
          stockBefore - item.quantity;

        return {
          item,
          produk,
          stockBefore,
          stockAfter,
        };
      });

    // Mengurangi stok secara kondisional.
    const hasilPembaruanStok = await Promise.all(
      daftarDataReservasi.map(
        async ({
          produk,
          stockBefore,
          stockAfter,
        }) => ({
          productId: produk.id,

          hasil:
            await this.repository.perbaruiStokDalamTransaksi(
              transaction,
              produk.id,
              stockBefore,
              stockAfter,
            ),
        }),
      ),
    );

    // Memastikan seluruh perubahan stok berhasil.
    const pembaruanStokGagal =
      hasilPembaruanStok.find(
        (hasil) => hasil.hasil.count !== 1,
      );

    if (pembaruanStokGagal) {
      throw new AppError(
        "Stok produk berubah ketika reservasi berlangsung.",
        409,
        "STOCK_RESERVATION_CONCURRENT_UPDATE",
        {
          productId: pembaruanStokGagal.productId,
        },
      );
    }

    // Menyimpan seluruh reservasi dan catatan pergerakan stok.
    // Semua operasi masih berada dalam transaksi Checkout.
    await Promise.all(
      daftarDataReservasi.map(
        ({
          item,
          produk,
          stockBefore,
          stockAfter,
        }) =>
          Promise.all([
            this.repository.buatReservasiDalamTransaksi(
              transaction,
              {
                orderId,
                productId: produk.id,
                quantity: item.quantity,
                status: "RESERVED",
                expiresAt: waktuKedaluwarsa,
              },
            ),

            this.repository.buatPergerakanDalamTransaksi(
              transaction,
              {
                productId: produk.id,
                orderId,
                createdById: userId,
                type: "ORDER_RESERVED",
                quantity: item.quantity,
                stockBefore,
                stockAfter,
                reason: ALASAN_RESERVASI,
              },
            ),
          ]),
      ),
    );
  }

  // ========================================================
  // 7. MENGONFIRMASI RESERVASI PESANAN
  // ========================================================

  // Dipanggil ketika pembayaran telah dikonfirmasi.
  // Tidak mengurangi stok lagi karena stok sudah dikurangi
  // ketika reservasi dibuat.
  async konfirmasiReservasiPesanan(
    transaction: Prisma.TransactionClient,
    orderId: string,
  ): Promise<number> {
    const daftarReservasi =
      await this.repository.cariReservasiAktifPesanan(
        transaction,
        orderId,
      );

    if (daftarReservasi.length === 0) {
      return 0;
    }

    const waktuSekarang = new Date();

    // Mengonfirmasi seluruh reservasi dalam satu tahap.
    const hasilKonfirmasi = await Promise.all(
      daftarReservasi.map(
        async (reservasi) => ({
          reservationId: reservasi.id,

          hasil:
            await this.repository.ubahStatusReservasiDalamTransaksi(
              transaction,
              reservasi.id,
              "CONSUMED",
              waktuSekarang,
            ),
        }),
      ),
    );

    // Memastikan tidak ada reservasi yang gagal dikonfirmasi.
    const konfirmasiGagal =
      hasilKonfirmasi.find(
        (hasil) => hasil.hasil.count !== 1,
      );

    if (konfirmasiGagal) {
      throw new AppError(
        "Status reservasi stok berubah ketika konfirmasi berlangsung.",
        409,
        "STOCK_RESERVATION_CONCURRENT_UPDATE",
        {
          reservationId: konfirmasiGagal.reservationId,
        },
      );
    }

    return hasilKonfirmasi.length;
  }

  // ========================================================
  // 8. MELEPASKAN RESERVASI PESANAN
  // ========================================================

  // Dipanggil ketika pesanan dibatalkan atau pembayaran
  // gagal/kedaluwarsa. Stok dikembalikan satu kali saja.
  async lepaskanReservasiPesanan(
    transaction: Prisma.TransactionClient,
    orderId: string,
    reason: string,
  ): Promise<number> {
    const daftarReservasi =
      await this.repository.cariReservasiAktifPesanan(
        transaction,
        orderId,
      );

    if (daftarReservasi.length === 0) {
      return 0;
    }

    const alasan =
      reason.trim().length > 0
        ? reason.trim().slice(0, 500)
        : "Reservasi stok dilepaskan.";

    const waktuSekarang = new Date();

    // Menghitung dan memvalidasi seluruh stok yang dikembalikan.
    const daftarPengembalianStok: DataPengembalianStok[] =
      daftarReservasi.map((reservasi) => {
        const produk = reservasi.product;

        const stockBefore = produk.stock;

        const stockAfter =
          stockBefore + reservasi.quantity;

        if (
          !Number.isSafeInteger(stockAfter) ||
          stockAfter < 0 ||
          stockAfter > BATAS_STOK_MAKSIMUM
        ) {
          throw new AppError(
            "Pengembalian stok melebihi kapasitas penyimpanan.",
            422,
            "STOCK_RELEASE_VALUE_OUT_OF_RANGE",
            {
              productId: produk.id,
              stockBefore,
              reservationQuantity: reservasi.quantity,
            },
          );
        }

        return {
          reservasi,
          stockBefore,
          stockAfter,
        };
      });

    // Mengembalikan seluruh stok secara kondisional.
    const hasilPembaruanStok = await Promise.all(
      daftarPengembalianStok.map(
        async ({
          reservasi,
          stockBefore,
          stockAfter,
        }) => ({
          productId: reservasi.product.id,

          hasil:
            await this.repository.perbaruiStokDalamTransaksi(
              transaction,
              reservasi.product.id,
              stockBefore,
              stockAfter,
            ),
        }),
      ),
    );

    // Memastikan seluruh pengembalian stok berhasil.
    const pengembalianStokGagal =
      hasilPembaruanStok.find(
        (hasil) => hasil.hasil.count !== 1,
      );

    if (pengembalianStokGagal) {
      throw new AppError(
        "Stok produk berubah ketika reservasi dilepaskan.",
        409,
        "STOCK_RELEASE_CONCURRENT_UPDATE",
        {
          productId: pengembalianStokGagal.productId,
        },
      );
    }

    // Mengubah seluruh reservasi hanya jika masih RESERVED.
    const hasilPembaruanReservasi = await Promise.all(
      daftarPengembalianStok.map(
        async ({ reservasi }) => ({
          reservationId: reservasi.id,

          hasil:
            await this.repository.ubahStatusReservasiDalamTransaksi(
              transaction,
              reservasi.id,
              "RELEASED",
              waktuSekarang,
            ),
        }),
      ),
    );

    // Memastikan semua reservasi berhasil dilepaskan.
    const pelepasanReservasiGagal =
      hasilPembaruanReservasi.find(
        (hasil) => hasil.hasil.count !== 1,
      );

    if (pelepasanReservasiGagal) {
      throw new AppError(
        "Reservasi stok sudah berubah atau telah diproses.",
        409,
        "STOCK_RESERVATION_ALREADY_PROCESSED",
        {
          reservationId:
            pelepasanReservasiGagal.reservationId,
        },
      );
    }

    // Mencatat seluruh pengembalian stok.
    await Promise.all(
      daftarPengembalianStok.map(
        ({
          reservasi,
          stockBefore,
          stockAfter,
        }) =>
          this.repository.buatPergerakanDalamTransaksi(
            transaction,
            {
              productId: reservasi.product.id,
              orderId: reservasi.orderId,
              createdById: reservasi.order.userId,
              type: "ORDER_RELEASED",
              quantity: reservasi.quantity,
              stockBefore,
              stockAfter,
              reason: alasan,
            },
          ),
      ),
    );

    return daftarPengembalianStok.length;
  }
}

export default StokService;
