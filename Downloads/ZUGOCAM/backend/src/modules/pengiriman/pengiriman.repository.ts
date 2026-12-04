import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import type {
  FilterDaftarPengiriman,
} from "./pengiriman.types.js";

// ==========================================================
// PILIHAN DATA PENGIRIMAN
// ==========================================================

// Relasi yang ditampilkan pada detail pengiriman.
const PENGIRIMAN_DETAIL_INCLUDE = {
  order: {
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      status: true,
      recipientName: true,
      phone: true,
      address: true,
      subtotal: true,
      shippingCost: true,
      total: true,
    },
  },

  histories: {
    orderBy: {
      occurredAt: "desc",
    },

    take: 50,
  },
} satisfies Prisma.PengirimanInclude;

// Relasi ringkas untuk daftar pengiriman.
const PENGIRIMAN_LIST_INCLUDE = {
  order: {
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      status: true,
      recipientName: true,
    },
  },

  histories: {
    orderBy: {
      occurredAt: "desc",
    },

    take: 5,
  },
} satisfies Prisma.PengirimanInclude;

// ==========================================================
// REPOSITORY PENGIRIMAN
// ==========================================================

export class PengirimanRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. ALAMAT PELANGGAN
  // ========================================================

  // Mengambil alamat milik pengguna yang sedang login.
  cariAlamatMilikPengguna(
    userId: string,
    addressId: string,
  ) {
    return this.prisma.address.findFirst({
      where: {
        id: addressId,
        userId,
      },

      select: {
        id: true,
        label: true,
        recipientName: true,
        phone: true,
        province: true,
        city: true,
        district: true,
        village: true,
        postalCode: true,
        addressLine: true,
        deliveryNote: true,
        biteshipAreaId: true,
      },
    });
  }

  // ========================================================
  // 2. PRODUK
  // ========================================================

  // Mengambil produk aktif untuk perhitungan ongkos kirim.
  ambilProdukAktif(
    productIds: string[],
  ) {
    return this.prisma.product.findMany({
      where: {
        id: {
          in: productIds,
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
        sku: true,
        price: true,
        stock: true,

        weightGrams: true,
        lengthCm: true,
        widthCm: true,
        heightCm: true,
      },
    });
  }

  // ========================================================
  // 3. PESANAN
  // ========================================================

  // Mengambil snapshot pesanan beserta item dan dimensi.
  cariOrderUntukPengiriman(
    orderNumber: string,
  ) {
    return this.prisma.order.findUnique({
      where: {
        orderNumber,
      },

      select: {
        id: true,
        orderNumber: true,
        userId: true,
        status: true,

        subtotal: true,
        shippingCost: true,
        total: true,

        recipientName: true,
        phone: true,
        address: true,

        destinationAreaId: true,
        destinationPostalCode: true,

        items: {
          select: {
            id: true,
            productId: true,
            productName: true,
            unitPrice: true,
            quantity: true,

            weightGrams: true,
            lengthCm: true,
            widthCm: true,
            heightCm: true,

            product: {
              select: {
                sku: true,
                weightGrams: true,
                lengthCm: true,
                widthCm: true,
                heightCm: true,
              },
            },
          },
        },
      },
    });
  }

  // ========================================================
  // 4. PENGIRIMAN BERDASARKAN PESANAN
  // ========================================================

  // Mengambil pengiriman terakhir berdasarkan ID pesanan.
  cariPengirimanTerbaru(
    orderId: string,
  ) {
    return this.prisma.pengiriman.findFirst({
      where: {
        orderId,
        provider: "BITESHIP",
      },

      include: PENGIRIMAN_DETAIL_INCLUDE,

      orderBy: [
        {
          createdAt: "desc",
        },
        {
          id: "desc",
        },
      ],
    });
  }

  // Mencari pengiriman berdasarkan reference ID.
  cariPengirimanBerdasarkanReferensi(
    referenceId: string,
  ) {
    return this.prisma.pengiriman.findUnique({
      where: {
        provider_referenceId: {
          provider: "BITESHIP",
          referenceId,
        },
      },

      include: PENGIRIMAN_DETAIL_INCLUDE,
    });
  }

  // ========================================================
  // 5. DETAIL PENGIRIMAN
  // ========================================================

  // Mengambil detail pengiriman berdasarkan ID.
  cariDetail(
    shippingId: string,
  ) {
    return this.prisma.pengiriman.findUnique({
      where: {
        id: shippingId,
      },

      include: PENGIRIMAN_DETAIL_INCLUDE,
    });
  }

  // Mengambil detail pengiriman milik pelanggan.
  cariDetailMilikPengguna(
    shippingId: string,
    userId: string,
  ) {
    return this.prisma.pengiriman.findFirst({
      where: {
        id: shippingId,

        order: {
          is: {
            userId,
          },
        },
      },

      include: PENGIRIMAN_DETAIL_INCLUDE,
    });
  }

  // ========================================================
  // 6. DAFTAR PENGIRIMAN
  // ========================================================

  // Mengambil daftar pengiriman beserta jumlah datanya.
  async daftar(
    filter: FilterDaftarPengiriman,
  ) {
    const where: Prisma.PengirimanWhereInput = {};

    // Membatasi daftar berdasarkan pemilik pesanan.
    if (filter.userId !== undefined) {
      where.order = {
        is: {
          userId: filter.userId,
        },
      };
    }

    // Memfilter berdasarkan status internal.
    if (filter.status !== undefined) {
      where.status = filter.status;
    }

    // Memfilter berdasarkan nomor pesanan,
    // referensi provider, resi, atau tracking ID.
    if (filter.search !== undefined) {
      where.OR = [
        {
          referenceId: {
            contains: filter.search,
          },
        },

        {
          providerOrderId: {
            contains: filter.search,
          },
        },

        {
          trackingId: {
            contains: filter.search,
          },
        },

        {
          waybillId: {
            contains: filter.search,
          },
        },

        {
          courierCompany: {
            contains: filter.search,
          },
        },

        {
          order: {
            is: {
              orderNumber: {
                contains: filter.search,
              },
            },
          },
        },
      ];
    }

    const [items, totalItems] = await Promise.all([
      this.prisma.pengiriman.findMany({
        where,

        include: PENGIRIMAN_LIST_INCLUDE,

        orderBy: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],

        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.pengiriman.count({
        where,
      }),
    ]);

    return {
      items,
      totalItems,
    };
  }

  // ========================================================
  // 7. MEMBUAT PENGIRIMAN
  // ========================================================

  // Membuat record pengiriman sebelum menghubungi provider.
  // Record awal berfungsi mencegah pembuatan order ganda.
  buatDraft(
    data: Prisma.PengirimanUncheckedCreateInput,
  ) {
    return this.prisma.pengiriman.create({
      data,

      include: PENGIRIMAN_DETAIL_INCLUDE,
    });
  }

  // ========================================================
  // 8. MEMPERBARUI PENGIRIMAN
  // ========================================================

  // Memperbarui data pengiriman.
  perbarui(
    shippingId: string,
    data: Prisma.PengirimanUncheckedUpdateInput,
  ) {
    return this.prisma.pengiriman.update({
      where: {
        id: shippingId,
      },

      data,

      include: PENGIRIMAN_DETAIL_INCLUDE,
    });
  }

  // ========================================================
  // 9. RIWAYAT PENGIRIMAN
  // ========================================================

  // Memeriksa apakah riwayat tracking sudah pernah disimpan.
  cariRiwayat(
    pengirimanId: string,
    providerStatus: string,
    occurredAt: Date,
  ) {
    return this.prisma.pengirimanRiwayat.findFirst({
      where: {
        pengirimanId,
        providerStatus,
        occurredAt,
      },

      select: {
        id: true,
      },
    });
  }

  // Menyimpan satu riwayat perubahan status.
  buatRiwayat(
    data: Prisma.PengirimanRiwayatUncheckedCreateInput,
  ) {
    return this.prisma.pengirimanRiwayat.create({
      data,
    });
  }
}

// ==========================================================
// EXPORT REPOSITORY
// ==========================================================

export default PengirimanRepository;
