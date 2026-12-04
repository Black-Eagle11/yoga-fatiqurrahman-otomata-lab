
import type {
  Prisma,
  PrismaClient,
  ReturnRequestStatus,
} from "../../generated/prisma/client.js";

// ==========================================================
// TIPE TRANSAKSI
// ==========================================================

export type TransaksiRetur = Prisma.TransactionClient;

// ==========================================================
// PILIHAN DATA DAFTAR RETUR
// ==========================================================

const RETUR_DAFTAR_SELECT = {
  id: true,
  returnNumber: true,
  orderId: true,
  requestType: true,
  status: true,
  reason: true,
  requestedRefundAmount: true,
  approvedRefundAmount: true,
  submittedAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,

  order: {
    select: {
      orderNumber: true,
      status: true,
      total: true,
    },
  },

  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },

  _count: {
    select: {
      items: true,
      attachments: true,
      refunds: true,
    },
  },
} satisfies Prisma.ReturnRequestSelect;

// ==========================================================
// PILIHAN DATA DETAIL ITEM RETUR
// ==========================================================

const RETUR_ITEM_DETAIL_SELECT = {
  id: true,
  returnRequestId: true,
  orderItemId: true,
  quantity: true,
  requestedRefundAmount: true,
  approvedRefundAmount: true,
  receivedQuantity: true,
  restockQuantity: true,
  damagedQuantity: true,
  condition: true,
  inspectionNote: true,
  createdAt: true,
  updatedAt: true,

  orderItem: {
    select: {
      id: true,
      productId: true,
      productName: true,
      quantity: true,
      unitPrice: true,

      product: {
        select: {
          id: true,
          sku: true,
          imageUrl: true,
        },
      },
    },
  },

  stockMovement: {
    select: {
      id: true,
      quantity: true,
      stockBefore: true,
      stockAfter: true,
      createdAt: true,
    },
  },
} satisfies Prisma.ReturnRequestItemSelect;

// ==========================================================
// PILIHAN DATA DETAIL RETUR
// ==========================================================

const RETUR_DETAIL_SELECT = {
  id: true,
  returnNumber: true,
  orderId: true,
  userId: true,
  requestType: true,
  status: true,
  reason: true,
  description: true,
  requestedRefundAmount: true,
  approvedRefundAmount: true,
  returnCourier: true,
  returnTrackingNumber: true,
  adminNote: true,
  rejectionReason: true,
  reviewedById: true,
  submittedAt: true,
  reviewedAt: true,
  approvedAt: true,
  itemReceivedAt: true,
  inspectedAt: true,
  completedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,

  order: {
    select: {
      id: true,
      orderNumber: true,
      status: true,
      subtotal: true,
      shippingCost: true,
      total: true,
    },
  },

  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },

  reviewedBy: {
    select: {
      id: true,
      name: true,
    },
  },

  items: {
    orderBy: {
      createdAt: "asc",
    },
    select: RETUR_ITEM_DETAIL_SELECT,
  },

  attachments: {
    orderBy: {
      createdAt: "asc",
    },
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      publicUrl: true,
      createdAt: true,
    },
  },

  histories: {
    orderBy: {
      createdAt: "asc",
    },
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      note: true,
      createdAt: true,

      changedBy: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },

  refunds: {
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      refundNumber: true,
      amount: true,
      status: true,
      providerReference: true,
      method: true,
      reason: true,
      failureReason: true,
      processedAt: true,
      failedAt: true,
      createdAt: true,

      payment: {
        select: {
          provider: true,
          method: true,
        },
      },

      processedBy: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.ReturnRequestSelect;

// ==========================================================
// FILTER DAFTAR RETUR
// ==========================================================

export interface FilterRetur {
  search?: string;
  status?: ReturnRequestStatus;
  skip: number;
  take: number;
}

// ==========================================================
// REPOSITORY RETUR DAN REFUND
// ==========================================================

export class ReturRefundRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // ========================================================
  // 1. DAFTAR RETUR PELANGGAN
  // ========================================================

  async findManyCustomer(
    userId: string,
    filter: FilterRetur,
  ) {
    const where: Prisma.ReturnRequestWhereInput = {
      userId,
      ...(filter.status !== undefined
        ? { status: filter.status }
        : {}),
      ...(filter.search
        ? {
            returnNumber: {
              contains: filter.search,
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where,
        select: RETUR_DAFTAR_SELECT,
        orderBy: [
          { createdAt: "desc" },
          { returnNumber: "desc" },
        ],
        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.returnRequest.count({ where }),
    ]);

    return { items, total };
  }

  // ========================================================
  // 2. DAFTAR RETUR ADMINISTRATOR
  // ========================================================

  async findManyAdmin(filter: FilterRetur) {
    const where: Prisma.ReturnRequestWhereInput = {};

    if (filter.status !== undefined) {
      where.status = filter.status;
    }

    if (filter.search) {
      where.OR = [
        {
          returnNumber: {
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
      this.prisma.returnRequest.findMany({
        where,
        select: RETUR_DAFTAR_SELECT,
        orderBy: [
          { createdAt: "desc" },
          { returnNumber: "desc" },
        ],
        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.returnRequest.count({ where }),
    ]);

    return { items, total };
  }

  // ========================================================
  // 3. DETAIL RETUR
  // ========================================================

  findByNumber(
    returnNumber: string,
    userId?: string,
  ) {
    const where: Prisma.ReturnRequestWhereInput = {
      returnNumber,
      ...(userId !== undefined ? { userId } : {}),
    };

    return this.prisma.returnRequest.findFirst({
      where,
      select: RETUR_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 4. PESANAN UNTUK PENGAJUAN RETUR
  // ========================================================

  findOrderForCustomer(
    transaction: TransaksiRetur,
    orderId: string,
    userId: string,
  ) {
    return transaction.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        status: true,
        total: true,

        items: {
          select: {
            id: true,
            productId: true,
            productName: true,
            quantity: true,
            unitPrice: true,
          },
        },

        payments: {
          select: {
            id: true,
            provider: true,
            method: true,
            status: true,
            amount: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });
  }

  // ========================================================
  // 5. JUMLAH ITEM RETUR AKTIF
  // ========================================================

  async sumActiveReturnQuantity(
    transaction: TransaksiRetur,
    orderItemId: string,
  ): Promise<number> {
    const hasil = await transaction.returnRequestItem.aggregate({
      where: {
        orderItemId,
        returnRequest: {
          is: {
            status: {
              notIn: ["REJECTED", "CANCELLED"],
            },
          },
        },
      },
      _sum: {
        quantity: true,
      },
    });

    return hasil._sum.quantity ?? 0;
  }

  // ========================================================
  // 6. DETAIL RETUR DI DALAM TRANSAKSI
  // ========================================================

  findDetailInTransaction(
    transaction: TransaksiRetur,
    returnNumber: string,
  ) {
    return transaction.returnRequest.findUnique({
      where: {
        returnNumber,
      },
      select: RETUR_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 7. MEMBUAT PERMINTAAN RETUR DI DALAM TRANSAKSI
  // ========================================================

  createInTransaction(
    transaction: TransaksiRetur,
    data: Prisma.ReturnRequestUncheckedCreateInput,
  ) {
    return transaction.returnRequest.create({
      data,
      select: RETUR_DETAIL_SELECT,
    });
  }

  // ========================================================
  // 8. MEMBUAT RIWAYAT RETUR DI DALAM TRANSAKSI
  // ========================================================

  createHistoryInTransaction(
    transaction: TransaksiRetur,
    data: Prisma.ReturnRequestHistoryUncheckedCreateInput,
  ) {
    return transaction.returnRequestHistory.create({
      data,
    });
  }

  // ========================================================
  // 9. MENYIMPAN LAMPIRAN
  // ========================================================

  createAttachment(
    returnRequestId: string,
    data: Omit<
      Prisma.ReturnRequestAttachmentUncheckedCreateInput,
      "returnRequestId"
    >,
  ) {
    return this.prisma.returnRequestAttachment.create({
      data: {
        ...data,
        returnRequestId,
      },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        publicUrl: true,
        createdAt: true,
      },
    });
  }
}

export default ReturRefundRepository;
