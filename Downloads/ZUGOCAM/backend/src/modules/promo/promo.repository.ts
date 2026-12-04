import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

import type { PromoQueryInput } from "./promo.schema.js";

// Field promo yang dapat ditampilkan kepada pelanggan.
const PILIHAN_PROMO_PUBLIK = {
  id: true,
  code: true,
  name: true,
  description: true,
  discountType: true,
  discountValue: true,
  minPurchase: true,
  maxDiscount: true,
  maxUsage: true,
  usedCount: true,
  startsAt: true,
  endsAt: true,
  imageUrl: true,
} satisfies Prisma.PromoSelect;

// Field lengkap promo untuk pengelolaan administrator.
const PILIHAN_PROMO_ADMIN = {
  id: true,
  code: true,
  name: true,
  description: true,
  discountType: true,
  discountValue: true,
  minPurchase: true,
  maxDiscount: true,
  maxUsage: true,
  usedCount: true,
  startsAt: true,
  endsAt: true,
  imageUrl: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PromoSelect;

// Field identitas administrator yang diperlukan.
const PILIHAN_ADMINISTRATOR = {
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

// Repository pengelolaan promo.
export class PromoRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // Mengambil promo publik yang sedang berada dalam periode aktif.
  daftarPublik(sekarang: Date) {
    return this.prisma.promo.findMany({
      where: {
        isActive: true,
        startsAt: {
          lte: sekarang,
        },
        endsAt: {
          gte: sekarang,
        },
      },
      select: PILIHAN_PROMO_PUBLIK,
      orderBy: [
        {
          endsAt: "asc",
        },
        {
          id: "asc",
        },
      ],
    });
  }

  // Menyusun filter daftar promo administrator.
  private buatFilterAdmin(query: PromoQueryInput): Prisma.PromoWhereInput {
    const where: Prisma.PromoWhereInput = {};

    if (query.status === "ACTIVE") {
      where.isActive = true;
    } else if (query.status === "INACTIVE") {
      where.isActive = false;
    }

    if (query.search) {
      where.OR = [
        {
          code: {
            contains: query.search,
          },
        },
        {
          name: {
            contains: query.search,
          },
        },
      ];
    }

    return where;
  }

  // Mengambil daftar promo untuk administrator.
  daftarAdmin(query: PromoQueryInput) {
    const where = this.buatFilterAdmin(query);

    const skip = (query.page - 1) * query.limit;

    const [items, total] = [
      this.prisma.promo.findMany({
        where,
        select: PILIHAN_PROMO_ADMIN,
        skip,
        take: query.limit,
        orderBy: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],
      }),

      this.prisma.promo.count({
        where,
      }),
    ];

    return Promise.all([items, total]).then(([daftar, jumlah]) => ({
      items: daftar,
      total: jumlah,
    }));
  }

  // Mencari promo berdasarkan ID.
  cariBerdasarkanId(promoId: string) {
    return this.prisma.promo.findUnique({
      where: {
        id: promoId,
      },
    });
  }

  // Mencari promo berdasarkan kode unik.
  cariBerdasarkanKode(code: string) {
    return this.prisma.promo.findUnique({
      where: {
        code,
      },
    });
  }

  // Memeriksa status dan peran administrator.
  cekAdministrator(userId: string) {
    return this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: PILIHAN_ADMINISTRATOR,
    });
  }

  // Membuat promo baru.
  buat(data: Prisma.PromoUncheckedCreateInput) {
    return this.prisma.promo.create({
      data,
      select: PILIHAN_PROMO_ADMIN,
    });
  }

  // Memperbarui data promo.
  ubah(promoId: string, data: Prisma.PromoUncheckedUpdateInput) {
    return this.prisma.promo.update({
      where: {
        id: promoId,
      },
      data,
      select: PILIHAN_PROMO_ADMIN,
    });
  }

  // Menonaktifkan promo tanpa menghapus riwayatnya.
  nonaktifkan(promoId: string) {
    return this.prisma.promo.update({
      where: {
        id: promoId,
      },
      data: {
        isActive: false,
      },
      select: {
        id: true,
        code: true,
        isActive: true,
      },
    });
  }
}

export default PromoRepository;
