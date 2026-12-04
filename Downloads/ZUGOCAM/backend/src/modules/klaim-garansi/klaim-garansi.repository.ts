
import type {
  Prisma,
  PrismaClient,
  WarrantyClaimStatus,
} from "../../generated/prisma/client.js";

import type {
  DataBuatKlaimGaransi,
  DataBuatLampiranKlaimGaransi,
  DataUbahKlaimGaransi,
  FilterKlaimGaransiRepository,
  PembaruanStatusUnitGaransi,
} from "./klaim-garansi.types.js";

// ==========================================================
// FIELD DAFTAR KLAIM
// ==========================================================

// Kolom yang ditampilkan pada daftar klaim garansi.
const KLAIM_GARANSI_DAFTAR_SELECT = {
  id: true,
  claimNumber: true,
  userId: true,
  orderId: true,
  warrantyUnitId: true,
  subject: true,
  issueCategory: true,
  status: true,
  submittedAt: true,
  reviewedAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,

  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },

  order: {
    select: {
      id: true,
      orderNumber: true,
      status: true,
    },
  },

  warrantyUnit: {
    select: {
      id: true,
      serialNumber: true,
      status: true,
      warrantyEndsAt: true,

      orderItem: {
        select: {
          productName: true,
        },
      },
    },
  },

  _count: {
    select: {
      attachments: true,
    },
  },
} satisfies Prisma.WarrantyClaimSelect;

// ==========================================================
// FIELD DETAIL KLAIM
// ==========================================================

// Kolom lengkap untuk detail klaim pelanggan dan administrator.
const KLAIM_GARANSI_DETAIL_SELECT = {
  id: true,
  claimNumber: true,
  userId: true,
  orderId: true,
  warrantyUnitId: true,

  subject: true,
  issueCategory: true,
  description: true,

  status: true,
  customerNote: true,
  adminNote: true,
  rejectionReason: true,
  resolution: true,

  reviewedById: true,

  submittedAt: true,
  reviewedAt: true,
  completedAt: true,
  cancelledAt: true,

  createdAt: true,
  updatedAt: true,

  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },

  order: {
    select: {
      id: true,
      orderNumber: true,
      status: true,
      createdAt: true,
    },
  },

  warrantyUnit: {
    select: {
      id: true,
      orderItemId: true,
      serialNumber: true,
      status: true,
      warrantyStartsAt: true,
      warrantyEndsAt: true,
      registeredAt: true,

      orderItem: {
        select: {
          id: true,
          productName: true,
          quantity: true,
          warrantyDurationDays: true,

          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
            },
          },
        },
      },
    },
  },

  reviewedBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },

  attachments: {
    select: {
      id: true,
      publicUrl: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },

    orderBy: {
      createdAt: "asc",
    },
  },

  _count: {
    select: {
      attachments: true,
    },
  },
} satisfies Prisma.WarrantyClaimSelect;

// ==========================================================
// FIELD UNIT GARANSI
// ==========================================================

// Informasi unit yang dibutuhkan untuk validasi pembuatan klaim.
const UNIT_GARANSI_KLAIM_SELECT = {
  id: true,
  orderItemId: true,
  serialNumber: true,
  status: true,
  warrantyStartsAt: true,
  warrantyEndsAt: true,
  registeredAt: true,

  orderItem: {
    select: {
      id: true,
      orderId: true,
      productName: true,
      quantity: true,
      warrantyDurationDays: true,

      order: {
        select: {
          id: true,
          orderNumber: true,
          userId: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.WarrantyUnitSelect;

// ==========================================================
// FIELD LAMPIRAN
// ==========================================================

// Kolom lampiran yang dikembalikan setelah penyimpanan.
const LAMPIRAN_KLAIM_SELECT = {
  id: true,
  claimId: true,
  publicUrl: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
} satisfies Prisma.WarrantyClaimAttachmentSelect;

// ==========================================================
// TIPE HASIL REPOSITORY
// ==========================================================

export type KlaimGaransiRingkas = Prisma.WarrantyClaimGetPayload<{
  select: typeof KLAIM_GARANSI_DAFTAR_SELECT;
}>;

export type KlaimGaransiDetail = Prisma.WarrantyClaimGetPayload<{
  select: typeof KLAIM_GARANSI_DETAIL_SELECT;
}>;

export type UnitGaransiUntukKlaim = Prisma.WarrantyUnitGetPayload<{
  select: typeof UNIT_GARANSI_KLAIM_SELECT;
}>;

// ==========================================================
// REPOSITORY KLAIM GARANSI
// ==========================================================

export class KlaimGaransiRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // ========================================================
  // 1. DAFTAR KLAIM GARANSI
  // ========================================================

  // Mengambil daftar klaim dengan filter dan pagination.
  async findMany(filter: FilterKlaimGaransiRepository) {
    const where: Prisma.WarrantyClaimWhereInput = {};

    if (filter.userId !== undefined) {
      where.userId = filter.userId;
    }

    if (filter.status !== undefined) {
      where.status = filter.status;
    }

    if (filter.search !== undefined && filter.search.length > 0) {
      where.OR = [
        {
          claimNumber: {
            contains: filter.search,
          },
        },

        {
          subject: {
            contains: filter.search,
          },
        },

        {
          issueCategory: {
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

        {
          warrantyUnit: {
            is: {
              serialNumber: {
                contains: filter.search,
              },
            },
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

    const [items, total] = await Promise.all([
      this.prisma.warrantyClaim.findMany({
        where,
        select: KLAIM_GARANSI_DAFTAR_SELECT,

        orderBy: [
          {
            createdAt: "desc",
          },
          {
            claimNumber: "asc",
          },
        ],

        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.warrantyClaim.count({
        where,
      }),
    ]);

    return {
      items,
      total,
    };
  }

  // ========================================================
  // 2. DETAIL KLAIM PELANGGAN
  // ========================================================

  // Mengambil detail klaim berdasarkan ID dan pemiliknya.
  findByIdForUser(id: string, userId: string) {
    return this.prisma.warrantyClaim.findFirst({
      where: {
        id,
        userId,
      },

      select: KLAIM_GARANSI_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 3. DETAIL KLAIM ADMIN
  // ========================================================

  // Mengambil detail klaim tanpa filter pemilik.
  findByIdAdmin(id: string) {
    return this.prisma.warrantyClaim.findUnique({
      where: {
        id,
      },

      select: KLAIM_GARANSI_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 4. VALIDASI UNIT GARANSI PELANGGAN
  // ========================================================

  // Mengambil unit garansi berdasarkan pemilik dan pesanan.
  findWarrantyUnitForUser(
    userId: string,
    orderId: string,
    warrantyUnitId: string,
  ) {
    return this.prisma.warrantyUnit.findFirst({
      where: {
        id: warrantyUnitId,

        orderItem: {
          is: {
            orderId,

            order: {
              is: {
                userId,
              },
            },
          },
        },
      },

      select: UNIT_GARANSI_KLAIM_SELECT,
    });
  }

  // ========================================================
  // 5. VALIDASI KLAIM AKTIF
  // ========================================================

  // Memeriksa apakah unit sudah memiliki klaim yang masih diproses.
  findActiveByWarrantyUnit(warrantyUnitId: string) {
    return this.prisma.warrantyClaim.findFirst({
      where: {
        warrantyUnitId,

        status: {
          in: [
            "SUBMITTED",
            "UNDER_REVIEW",
            "APPROVED",
            "WAITING_FOR_PRODUCT",
            "PRODUCT_RECEIVED",
            "IN_REPAIR",
          ],
        },
      },

      select: {
        id: true,
        claimNumber: true,
        status: true,
        submittedAt: true,
      },

      orderBy: {
        createdAt: "desc",
      },
    });
  }

  // ========================================================
  // 6. MEMBUAT KLAIM
  // ========================================================

  // Menyimpan klaim garansi baru.
  create(data: DataBuatKlaimGaransi) {
    return this.prisma.warrantyClaim.create({
      data,

      select: KLAIM_GARANSI_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 7. JUMLAH LAMPIRAN
  // ========================================================

  // Menghitung jumlah lampiran pada suatu klaim.
  countAttachments(claimId: string): Promise<number> {
    return this.prisma.warrantyClaimAttachment.count({
      where: {
        claimId,
      },
    });
  }

  // ========================================================
  // 8. MENAMBAHKAN LAMPIRAN
  // ========================================================

  // Menyimpan beberapa metadata lampiran secara transaksional.
  createAttachments(
    claimId: string,
    attachments: readonly DataBuatLampiranKlaimGaransi[],
  ) {
    return this.prisma.$transaction(
      attachments.map((attachment) =>
        this.prisma.warrantyClaimAttachment.create({
          data: {
            claimId,
            storageKey: attachment.storageKey,
            publicUrl: attachment.publicUrl,
            originalName: attachment.originalName,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
          },

          select: LAMPIRAN_KLAIM_SELECT,
        }),
      ),
    );
  }

  // ========================================================
  // 9. PEMBARUAN STATUS SECARA AMAN
  // ========================================================

  // Memperbarui klaim hanya jika statusnya belum berubah.
  // Perubahan unit garansi dilakukan dalam transaksi yang sama.
  updateIfStatus(
    id: string,
    expectedStatus: WarrantyClaimStatus,
    data: DataUbahKlaimGaransi,
    unitUpdate?: PembaruanStatusUnitGaransi,
  ): Promise<KlaimGaransiDetail | null> {
    return this.prisma.$transaction(async (transaction) => {
      const hasilPembaruan = await transaction.warrantyClaim.updateMany({
        where: {
          id,
          status: expectedStatus,
        },

        data,
      });

      // Menghentikan transaksi jika status sudah berubah.
      if (hasilPembaruan.count !== 1) {
        return null;
      }

      // Memperbarui status unit jika hasil klaim berupa penggantian.
      if (unitUpdate !== undefined) {
        await transaction.warrantyUnit.update({
          where: {
            id: unitUpdate.id,
          },

          data: {
            status: unitUpdate.status,
          },
        });
      }

      // Mengambil kembali data klaim setelah transaksi diperbarui.
      return transaction.warrantyClaim.findUnique({
        where: {
          id,
        },

        select: KLAIM_GARANSI_DETAIL_SELECT,
      });
    });
  }
}

export default KlaimGaransiRepository;
