
import { randomUUID } from "node:crypto";

import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import type {
  StorageProvider,
} from "../../integrations/storage/storage-provider.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  ReturRefundRepository,
  type FilterRetur,
} from "./retur-refund.repository.js";

import type {
  BuatReturInput,
  DaftarReturQuery,
  KirimBarangReturInput,
  PeriksaReturInput,
  ProsesRefundInput,
  TinjauReturInput,
} from "./retur-refund.schema.js";

// ==========================================================
// KONSTANTA RETUR DAN REFUND
// ==========================================================

const BATAS_STOK_MAKSIMUM = 2_147_483_647;

const STATUS_PEMBAYARAN_REFUND = [
  "PAID",
  "PARTIALLY_REFUNDED",
] as const;

const STATUS_REFUND_MENGUNCI_SALDO = [
  "PENDING",
  "PROCESSING",
  "SUCCEEDED",
] as const;

// ==========================================================
// TIPE DATA RETUR
// ==========================================================

type ReturDetail = NonNullable<
  Awaited<
    ReturnType<ReturRefundRepository["findByNumber"]>
  >
>;

type ItemReturDetail = ReturDetail["items"][number];

type ItemPemeriksaanRetur =
  PeriksaReturInput["items"][number];

// ==========================================================
// TIPE BERKAS RETUR
// ==========================================================

export interface BerkasRetur {
  buffer: Buffer;
  originalName: string;
  mimetype: string;
}

// ==========================================================
// PEMBUATAN NOMOR UNIK
// ==========================================================

// Membuat nomor retur dan refund dengan format unik.
function buatNomorUnik(prefix: "RET" | "RFD"): string {
  const tanggal = new Date()
    .toISOString()
    .replace(/\D/g, "")
    .slice(0, 14);

  const kodeAcak = randomUUID()
    .replaceAll("-", "")
    .slice(0, 8)
    .toUpperCase();

  return `${prefix}-${tanggal}-${kodeAcak}`;
}

// ==========================================================
// SERVICE RETUR DAN REFUND
// ==========================================================

export class ReturRefundService {
  constructor(
    private readonly repository: ReturRefundRepository,
    private readonly database: PrismaClient,
    private readonly storage?: StorageProvider,
  ) {}

  // ========================================================
  // 1. FILTER DAFTAR RETUR
  // ========================================================

  private buatFilter(input: DaftarReturQuery): FilterRetur {
    return {
      ...(input.search ? { search: input.search } : {}),
      ...(input.status ? { status: input.status } : {}),
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    };
  }

  // ========================================================
  // 2. MENGHITUNG SALDO REFUND YANG TERSEDIA
  // ========================================================

  private async hitungSaldoRefund(
    transaction: Prisma.TransactionClient,
    orderId: string,
  ): Promise<Prisma.Decimal> {
    const pembayaran = await transaction.payment.findMany({
      where: {
        orderId,
        status: {
          in: [...STATUS_PEMBAYARAN_REFUND],
        },
      },
      select: {
        id: true,
        amount: true,
      },
    });

    if (pembayaran.length === 0) {
      return new Prisma.Decimal(0);
    }

    // Mengambil seluruh refund berdasarkan pembayaran dalam satu query.
    const daftarRefund = await transaction.refund.groupBy({
      by: ["paymentId"],
      where: {
        paymentId: {
          in: pembayaran.map((item) => item.id),
        },
        status: {
          in: [...STATUS_REFUND_MENGUNCI_SALDO],
        },
      },
      _sum: {
        amount: true,
      },
    });

    const refundPerPembayaran = new Map(
      daftarRefund.map((item) => [
        item.paymentId,
        item._sum.amount ?? new Prisma.Decimal(0),
      ]),
    );

    return pembayaran.reduce((saldoTersedia, item) => {
      const saldoTerpakai =
        refundPerPembayaran.get(item.id) ??
        new Prisma.Decimal(0);

      const saldoPembayaran = item.amount.sub(
        saldoTerpakai,
      );

      return saldoPembayaran.greaterThan(0)
        ? saldoTersedia.add(saldoPembayaran)
        : saldoTersedia;
    }, new Prisma.Decimal(0));
  }

  // ========================================================
  // 3. MEMILIH PEMBAYARAN UNTUK REFUND
  // ========================================================

  private async cariPembayaranUntukRefund(
    transaction: Prisma.TransactionClient,
    orderId: string,
    nominalRefund: Prisma.Decimal,
  ) {
    const pembayaran = await transaction.payment.findMany({
      where: {
        orderId,
        status: {
          in: [...STATUS_PEMBAYARAN_REFUND],
        },
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      select: {
        id: true,
        amount: true,
        provider: true,
        method: true,
      },
    });

    if (pembayaran.length === 0) {
      throw new AppError(
        "Saldo pembayaran tidak mencukupi untuk refund.",
        409,
        "REFUND_BALANCE_INSUFFICIENT",
      );
    }

    // Menghitung refund terpakai untuk semua pembayaran sekaligus.
    const daftarRefund = await transaction.refund.groupBy({
      by: ["paymentId"],
      where: {
        paymentId: {
          in: pembayaran.map((item) => item.id),
        },
        status: {
          in: [...STATUS_REFUND_MENGUNCI_SALDO],
        },
      },
      _sum: {
        amount: true,
      },
    });

    const refundPerPembayaran = new Map(
      daftarRefund.map((item) => [
        item.paymentId,
        item._sum.amount ?? new Prisma.Decimal(0),
      ]),
    );

    // Memilih pembayaran terbaru yang masih memiliki saldo mencukupi.
    const pembayaranTerpilih = pembayaran.find((item) => {
      const saldoTerpakai =
        refundPerPembayaran.get(item.id) ??
        new Prisma.Decimal(0);

      const saldoTersedia = item.amount.sub(
        saldoTerpakai,
      );

      return saldoTersedia.greaterThanOrEqualTo(
        nominalRefund,
      );
    });

    if (!pembayaranTerpilih) {
      throw new AppError(
        "Saldo pembayaran tidak mencukupi untuk refund.",
        409,
        "REFUND_BALANCE_INSUFFICIENT",
      );
    }

    return pembayaranTerpilih;
  }

  // ========================================================
  // 4. MEMBUAT CATATAN REFUND
  // ========================================================

  private async buatCatatanRefund(
    transaction: Prisma.TransactionClient,
    data: {
      returnRequestId: string;
      returnNumber: string;
      orderId: string;
      amount: Prisma.Decimal;
      processedById: string;
    },
  ) {
    if (!data.amount.greaterThan(0)) {
      throw new AppError(
        "Nominal refund harus lebih dari nol.",
        422,
        "INVALID_REFUND_AMOUNT",
      );
    }

    const pembayaran = await this.cariPembayaranUntukRefund(
      transaction,
      data.orderId,
      data.amount,
    );

    // Refund Midtrans dicatat secara manual melalui dashboard/provider.
    // Fungsi ini belum memanggil API refund Midtrans.
    const metode =
      pembayaran.provider === "MIDTRANS"
        ? "MIDTRANS_MANUAL"
        : (pembayaran.method ?? "MANUAL");

    return transaction.refund.create({
      data: {
        refundNumber: buatNomorUnik("RFD"),
        returnRequestId: data.returnRequestId,
        paymentId: pembayaran.id,
        amount: data.amount,
        status: "PENDING",
        method: metode,
        reason: `Refund untuk permintaan ${data.returnNumber}.`,
        processedById: data.processedById,
      },
    });
  }

  // ========================================================
  // 5. MENENTUKAN HASIL TINJAUAN ADMINISTRATOR
  // ========================================================

  private tentukanHasilTinjauan(
    retur: ReturDetail,
    input: TinjauReturInput,
  ): {
    statusBerikutnya:
      | "UNDER_REVIEW"
      | "APPROVED"
      | "REFUND_PROCESSING"
      | "REJECTED";
    nominalDisetujui: Prisma.Decimal | null;
  } {
    if (input.status === "UNDER_REVIEW") {
      if (retur.status !== "SUBMITTED") {
        throw new AppError(
          "Permintaan retur sedang dalam proses peninjauan.",
          409,
          "RETURN_REQUEST_ALREADY_UNDER_REVIEW",
        );
      }

      return {
        statusBerikutnya: "UNDER_REVIEW",
        nominalDisetujui: null,
      };
    }

    if (input.status === "REJECTED") {
      return {
        statusBerikutnya: "REJECTED",
        nominalDisetujui: null,
      };
    }

    const nominalDisetujui =
      retur.requestedRefundAmount;

    const statusBerikutnya =
      retur.requestType === "RETURN_AND_REFUND"
        ? "APPROVED"
        : "REFUND_PROCESSING";

    return {
      statusBerikutnya,
      nominalDisetujui,
    };
  }

  // ========================================================
  // 6. MEMBUAT CATATAN RIWAYAT TINJAUAN
  // ========================================================

  private buatCatatanRiwayatTinjauan(
    input: TinjauReturInput,
  ): string {
    switch (input.status) {
      case "UNDER_REVIEW":
        return (
          input.adminNote ??
          "Permintaan retur mulai ditinjau administrator."
        );

      case "APPROVED":
        return (
          input.adminNote ??
          "Permintaan retur disetujui administrator."
        );

      case "REJECTED":
        return (
          input.rejectionReason ??
          "Permintaan retur ditolak administrator."
        );
    }
  }

  // ========================================================
  // 7. DAFTAR RETUR PELANGGAN
  // ========================================================

  async daftarMilikPelanggan(
    userId: string,
    input: DaftarReturQuery,
  ) {
    return this.repository.findManyCustomer(
      userId,
      this.buatFilter(input),
    );
  }

  // ========================================================
  // 8. DETAIL RETUR PELANGGAN
  // ========================================================

  async detailMilikPelanggan(
    userId: string,
    returnNumber: string,
  ) {
    const retur = await this.repository.findByNumber(
      returnNumber,
      userId,
    );

    if (!retur) {
      throw new AppError(
        "Permintaan retur tidak ditemukan.",
        404,
        "RETURN_REQUEST_NOT_FOUND",
      );
    }

    return retur;
  }

  // ========================================================
  // 9. MENGAJUKAN RETUR
  // ========================================================

  async buatPermintaan(
    userId: string,
    input: BuatReturInput,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const pesanan =
          await this.repository.findOrderForCustomer(
            transaction,
            input.orderId,
            userId,
          );

        if (!pesanan) {
          throw new AppError(
            "Pesanan tidak ditemukan.",
            404,
            "ORDER_NOT_FOUND",
          );
        }

        // Retur hanya dapat diajukan untuk pesanan selesai.
        if (pesanan.status !== "COMPLETED") {
          throw new AppError(
            "Retur hanya dapat diajukan untuk pesanan yang sudah selesai.",
            409,
            "ORDER_NOT_ELIGIBLE_FOR_RETURN",
          );
        }

        const adaPembayaranLunas = pesanan.payments.some(
          (pembayaran) =>
            pembayaran.status === "PAID" ||
            pembayaran.status === "PARTIALLY_REFUNDED",
        );

        if (!adaPembayaranLunas) {
          throw new AppError(
            "Pesanan belum memiliki pembayaran yang dapat direfund.",
            409,
            "ORDER_PAYMENT_NOT_REFUNDABLE",
          );
        }

        const saldoRefund = await this.hitungSaldoRefund(
          transaction,
          pesanan.id,
        );

        const itemPesananById = new Map(
          pesanan.items.map(
            (item) => [item.id, item] as const,
          ),
        );

        const idItemPesanan = input.items.map(
          (item) => item.orderItemId,
        );

        // Mengambil jumlah retur aktif seluruh item dalam satu query.
        const itemReturAktif =
          await transaction.returnRequestItem.findMany({
            where: {
              orderItemId: {
                in: idItemPesanan,
              },
              returnRequest: {
                status: {
                  notIn: ["REJECTED", "CANCELLED"],
                },
              },
            },
            select: {
              orderItemId: true,
              quantity: true,
            },
          });

        const jumlahReturAktifByItem =
          new Map<string, number>();

        for (const itemRetur of itemReturAktif) {
          const jumlahSaatIni =
            jumlahReturAktifByItem.get(
              itemRetur.orderItemId,
            ) ?? 0;

          jumlahReturAktifByItem.set(
            itemRetur.orderItemId,
            jumlahSaatIni + itemRetur.quantity,
          );
        }

        const daftarItem: Array<{
          orderItemId: string;
          quantity: number;
          requestedRefundAmount: Prisma.Decimal;
        }> = [];

        let totalPermintaan = new Prisma.Decimal(0);

        for (const inputItem of input.items) {
          const itemPesanan = itemPesananById.get(
            inputItem.orderItemId,
          );

          if (!itemPesanan) {
            throw new AppError(
              "Item yang diajukan bukan bagian dari pesanan ini.",
              400,
              "RETURN_ORDER_ITEM_INVALID",
              {
                orderItemId: inputItem.orderItemId,
              },
            );
          }

          const jumlahReturAktif =
            jumlahReturAktifByItem.get(
              itemPesanan.id,
            ) ?? 0;

          const sisaKuantitas =
            itemPesanan.quantity - jumlahReturAktif;

          if (inputItem.quantity > sisaKuantitas) {
            throw new AppError(
              `Jumlah retur ${itemPesanan.productName} melebihi jumlah yang masih dapat diretur.`,
              409,
              "RETURN_QUANTITY_EXCEEDED",
              {
                productName: itemPesanan.productName,
                purchasedQuantity: itemPesanan.quantity,
                alreadyRequestedQuantity: jumlahReturAktif,
                remainingQuantity: Math.max(0, sisaKuantitas),
                requestedQuantity: inputItem.quantity,
              },
            );
          }

          const nominalItem = itemPesanan.unitPrice.mul(
            inputItem.quantity,
          );

          totalPermintaan = totalPermintaan.add(
            nominalItem,
          );

          daftarItem.push({
            orderItemId: itemPesanan.id,
            quantity: inputItem.quantity,
            requestedRefundAmount: nominalItem,
          });
        }

        if (
          !totalPermintaan.greaterThan(0) ||
          totalPermintaan.greaterThan(saldoRefund)
        ) {
          throw new AppError(
            "Nominal pengajuan melebihi saldo pembayaran yang dapat direfund.",
            409,
            "RETURN_REFUND_AMOUNT_INVALID",
          );
        }

        const returnNumber = buatNomorUnik("RET");

        const data: Prisma.ReturnRequestUncheckedCreateInput = {
          returnNumber,
          orderId: pesanan.id,
          userId,
          requestType: input.requestType,
          reason: input.reason,
          description: input.description,
          status: "SUBMITTED",
          requestedRefundAmount: totalPermintaan,

          items: {
            create: daftarItem,
          },

          histories: {
            create: {
              fromStatus: null,
              toStatus: "SUBMITTED",
              note: "Permintaan retur dibuat oleh pelanggan.",
              changedById: userId,
            },
          },
        };

        return this.repository.createInTransaction(
          transaction,
          data,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 10. MEMBATALKAN PERMINTAAN RETUR PELANGGAN
  // ========================================================

  async batalkanPermintaan(
    userId: string,
    returnNumber: string,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const retur =
          await this.repository.findDetailInTransaction(
            transaction,
            returnNumber,
          );

        if (retur?.userId !== userId) {
          throw new AppError(
            "Permintaan retur tidak ditemukan.",
            404,
            "RETURN_REQUEST_NOT_FOUND",
          );
        }

        if (
          retur.status !== "SUBMITTED" &&
          retur.status !== "UNDER_REVIEW"
        ) {
          throw new AppError(
            "Permintaan retur tidak dapat dibatalkan pada status saat ini.",
            409,
            "RETURN_REQUEST_CANNOT_BE_CANCELLED",
          );
        }

        const waktu = new Date();

        const hasil = await transaction.returnRequest.updateMany({
          where: {
            id: retur.id,
            userId,
            status: retur.status,
          },
          data: {
            status: "CANCELLED",
            cancelledAt: waktu,
          },
        });

        if (hasil.count !== 1) {
          throw new AppError(
            "Status retur berubah. Silakan muat ulang data.",
            409,
            "RETURN_REQUEST_CONCURRENT_UPDATE",
          );
        }

        await this.repository.createHistoryInTransaction(
          transaction,
          {
            returnRequestId: retur.id,
            fromStatus: retur.status,
            toStatus: "CANCELLED",
            note: "Permintaan retur dibatalkan oleh pelanggan.",
            changedById: userId,
          },
        );

        return this.repository.findDetailInTransaction(
          transaction,
          returnNumber,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 11. MENGUNGGAH LAMPIRAN RETUR
  // ========================================================

  async unggahLampiran(
    userId: string,
    returnNumber: string,
    berkas: BerkasRetur,
  ) {
    if (!this.storage) {
      throw new AppError(
        "Layanan penyimpanan file tidak tersedia.",
        503,
        "STORAGE_UNAVAILABLE",
      );
    }

    const retur = await this.repository.findByNumber(
      returnNumber,
      userId,
    );

    if (!retur) {
      throw new AppError(
        "Permintaan retur tidak ditemukan.",
        404,
        "RETURN_REQUEST_NOT_FOUND",
      );
    }

    if (
      retur.status !== "SUBMITTED" &&
      retur.status !== "UNDER_REVIEW"
    ) {
      throw new AppError(
        "Lampiran hanya dapat ditambahkan ketika pengajuan sedang ditinjau.",
        409,
        "RETURN_ATTACHMENT_UPLOAD_CLOSED",
      );
    }

    const fileTersimpan = await this.storage.upload({
      buffer: berkas.buffer,
      originalName: berkas.originalName,
      mimetype: berkas.mimetype,
    });

    try {
      const lampiran =
        await this.repository.createAttachment(
          retur.id,
          {
            storageKey: fileTersimpan.key,
            publicUrl: fileTersimpan.publicUrl,
            originalName: fileTersimpan.originalName,
            mimeType: fileTersimpan.mimeType,
            sizeBytes: fileTersimpan.size,
          },
        );

      return lampiran;
    } catch (error_: unknown) {
      // Menghapus file apabila penyimpanan database gagal.
      try {
        await this.storage.delete(fileTersimpan.key);
      } catch {
        // Kesalahan pembersihan tidak mengganti error utama.
      }

      throw error_;
    }
  }

  // ========================================================
  // 12. DAFTAR RETUR ADMINISTRATOR
  // ========================================================

  async daftarAdmin(input: DaftarReturQuery) {
    return this.repository.findManyAdmin(
      this.buatFilter(input),
    );
  }

  // ========================================================
  // 13. DETAIL RETUR ADMINISTRATOR
  // ========================================================

  async detailAdmin(returnNumber: string) {
    const retur = await this.repository.findByNumber(
      returnNumber,
    );

    if (!retur) {
      throw new AppError(
        "Permintaan retur tidak ditemukan.",
        404,
        "RETURN_REQUEST_NOT_FOUND",
      );
    }

    return retur;
  }

  // ========================================================
  // 14. MENINJAU DAN MENYETUJUI RETUR
  // ========================================================

  async tinjauRetur(
    returnNumber: string,
    adminId: string,
    input: TinjauReturInput,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const retur =
          await this.repository.findDetailInTransaction(
            transaction,
            returnNumber,
          );

        if (!retur) {
          throw new AppError(
            "Permintaan retur tidak ditemukan.",
            404,
            "RETURN_REQUEST_NOT_FOUND",
          );
        }

        if (
          retur.status !== "SUBMITTED" &&
          retur.status !== "UNDER_REVIEW"
        ) {
          throw new AppError(
            "Permintaan retur sudah tidak dapat ditinjau.",
            409,
            "RETURN_REQUEST_REVIEW_CLOSED",
          );
        }

        const waktu = new Date();

        const hasilTinjauan =
          this.tentukanHasilTinjauan(retur, input);

        if (
          hasilTinjauan.statusBerikutnya ===
          "REFUND_PROCESSING"
        ) {
          const nominalDisetujui =
            hasilTinjauan.nominalDisetujui;

          if (!nominalDisetujui) {
            throw new AppError(
              "Nominal refund tidak tersedia.",
              422,
              "INVALID_REFUND_AMOUNT",
            );
          }

          await this.buatCatatanRefund(transaction, {
            returnRequestId: retur.id,
            returnNumber: retur.returnNumber,
            orderId: retur.orderId,
            amount: nominalDisetujui,
            processedById: adminId,
          });
        }

        // Menggunakan Unchecked karena reviewedById merupakan foreign key scalar.
        const dataPembaruan:
          Prisma.ReturnRequestUncheckedUpdateManyInput = {
            status: hasilTinjauan.statusBerikutnya,
            reviewedById: adminId,
            reviewedAt: waktu,

            ...(input.status === "APPROVED"
              ? {
                  approvedAt: waktu,
                  approvedRefundAmount:
                    hasilTinjauan.nominalDisetujui,
                }
              : {}),

            ...(input.status === "REJECTED"
              ? {
                  rejectionReason:
                    input.rejectionReason ?? null,
                }
              : {}),

            ...(input.adminNote !== undefined
              ? { adminNote: input.adminNote }
              : {}),
          };

        const hasil =
          await transaction.returnRequest.updateMany({
            where: {
              id: retur.id,
              status: retur.status,
            },
            data: dataPembaruan,
          });

        if (hasil.count !== 1) {
          throw new AppError(
            "Permintaan retur berubah ketika sedang ditinjau.",
            409,
            "RETURN_REQUEST_CONCURRENT_UPDATE",
          );
        }

        await this.repository.createHistoryInTransaction(
          transaction,
          {
            returnRequestId: retur.id,
            fromStatus: retur.status,
            toStatus: hasilTinjauan.statusBerikutnya,
            note: this.buatCatatanRiwayatTinjauan(input),
            changedById: adminId,
          },
        );

        return this.repository.findDetailInTransaction(
          transaction,
          returnNumber,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 15. MENGIRIM INFORMASI RESI RETUR
  // ========================================================

  // Mengirimkan informasi resi pengembalian barang oleh pelanggan.
  async kirimBarangRetur(
    userId: string,
    returnNumber: string,
    input: KirimBarangReturInput,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const retur =
          await this.repository.findDetailInTransaction(
            transaction,
            returnNumber,
          );

        if (retur?.userId !== userId) {
          throw new AppError(
            "Permintaan retur tidak ditemukan.",
            404,
            "RETURN_REQUEST_NOT_FOUND",
          );
        }

        if (
          retur.requestType !== "RETURN_AND_REFUND" ||
          retur.status !== "APPROVED"
        ) {
          throw new AppError(
            "Informasi pengiriman hanya dapat dikirim untuk retur yang sudah disetujui.",
            409,
            "RETURN_SHIPPING_UPDATE_NOT_ALLOWED",
          );
        }

        const hasil =
          await transaction.returnRequest.updateMany({
            where: {
              id: retur.id,
              userId,
              status: "APPROVED",
            },
            data: {
              status: "WAITING_FOR_ITEM",
              returnCourier: input.returnCourier,
              returnTrackingNumber:
                input.returnTrackingNumber,
            },
          });

        if (hasil.count !== 1) {
          throw new AppError(
            "Status retur berubah. Silakan muat ulang data.",
            409,
            "RETURN_SHIPPING_CONCURRENT_UPDATE",
          );
        }

        await this.repository.createHistoryInTransaction(
          transaction,
          {
            returnRequestId: retur.id,
            fromStatus: "APPROVED",
            toStatus: "WAITING_FOR_ITEM",
            note: `Pelanggan mengirim barang retur melalui ${input.returnCourier}. Nomor resi: ${input.returnTrackingNumber}.`,
            changedById: userId,
          },
        );

        return this.repository.findDetailInTransaction(
          transaction,
          returnNumber,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 16. MENCATAT BARANG RETUR DITERIMA
  // ========================================================

  async terimaBarangRetur(
    returnNumber: string,
    adminId: string,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const retur =
          await this.repository.findDetailInTransaction(
            transaction,
            returnNumber,
          );

        if (!retur) {
          throw new AppError(
            "Permintaan retur tidak ditemukan.",
            404,
            "RETURN_REQUEST_NOT_FOUND",
          );
        }

        if (
          retur.requestType !== "RETURN_AND_REFUND" ||
          retur.status !== "WAITING_FOR_ITEM"
        ) {
          throw new AppError(
            "Barang retur belum berada pada tahap penerimaan.",
            409,
            "RETURN_ITEM_RECEIPT_NOT_ALLOWED",
          );
        }

        const waktu = new Date();

        const hasil =
          await transaction.returnRequest.updateMany({
            where: {
              id: retur.id,
              status: "WAITING_FOR_ITEM",
            },
            data: {
              status: "ITEM_RECEIVED",
              itemReceivedAt: waktu,
            },
          });

        if (hasil.count !== 1) {
          throw new AppError(
            "Status penerimaan barang berubah.",
            409,
            "RETURN_ITEM_RECEIPT_CONFLICT",
          );
        }

        await this.repository.createHistoryInTransaction(
          transaction,
          {
            returnRequestId: retur.id,
            fromStatus: "WAITING_FOR_ITEM",
            toStatus: "ITEM_RECEIVED",
            note: "Barang retur telah diterima oleh administrator.",
            changedById: adminId,
          },
        );

        return this.repository.findDetailInTransaction(
          transaction,
          returnNumber,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 17. VALIDASI ITEM PEMERIKSAAN RETUR
  // ========================================================

  private validasiItemPemeriksaan(
    item: ItemReturDetail,
    inputItem: ItemPemeriksaanRetur,
  ): void {
    if (inputItem.receivedQuantity > item.quantity) {
      throw new AppError(
        "Jumlah barang diterima melebihi jumlah yang diajukan.",
        400,
        "RETURN_RECEIVED_QUANTITY_INVALID",
      );
    }

    if (
      inputItem.restockQuantity >
      inputItem.receivedQuantity
    ) {
      throw new AppError(
        "Jumlah barang yang dimasukkan ke stok tidak valid.",
        400,
        "RETURN_RESTOCK_QUANTITY_INVALID",
      );
    }

    if (
      inputItem.restockQuantity +
        inputItem.damagedQuantity >
      inputItem.receivedQuantity
    ) {
      throw new AppError(
        "Jumlah barang layak stok dan rusak melebihi jumlah yang diterima.",
        400,
        "RETURN_INSPECTION_QUANTITY_INVALID",
      );
    }
  }

  // ========================================================
  // 18. MENAMBAHKAN KEMBALI STOK BARANG RETUR
  // ========================================================

  private async prosesPenambahanStokRetur(
    transaction: Prisma.TransactionClient,
    retur: ReturDetail,
    adminId: string,
    item: ItemReturDetail,
    inputItem: ItemPemeriksaanRetur,
  ): Promise<void> {
    if (inputItem.restockQuantity === 0) {
      return;
    }

    if (
      inputItem.condition !== "SEALED" &&
      inputItem.condition !== "GOOD"
    ) {
      throw new AppError(
        "Kondisi barang tidak memenuhi syarat penambahan stok.",
        409,
        "RETURN_ITEM_NOT_RESTOCKABLE",
      );
    }

    const productId = item.orderItem.productId;

    if (!productId) {
      throw new AppError(
        "Produk asal tidak tersedia sehingga stok tidak dapat ditambahkan.",
        409,
        "RETURN_PRODUCT_NOT_AVAILABLE",
      );
    }

    if (item.stockMovement) {
      throw new AppError(
        "Pergerakan stok untuk item retur ini sudah tercatat.",
        409,
        "RETURN_STOCK_MOVEMENT_ALREADY_RECORDED",
      );
    }

    const produk = await transaction.product.findUnique({
      where: {
        id: productId,
      },
      select: {
        id: true,
        stock: true,
      },
    });

    if (!produk) {
      throw new AppError(
        "Produk asal tidak ditemukan.",
        404,
        "RETURN_PRODUCT_NOT_FOUND",
      );
    }

    const stokSebelum = produk.stock;

    const stokSesudah =
      stokSebelum + inputItem.restockQuantity;

    if (
      !Number.isSafeInteger(stokSesudah) ||
      stokSesudah > BATAS_STOK_MAKSIMUM
    ) {
      throw new AppError(
        "Jumlah stok melebihi batas maksimum.",
        422,
        "RETURN_STOCK_LIMIT_EXCEEDED",
      );
    }

    // Memperbarui stok hanya apabila nilainya belum berubah.
    const hasilStok = await transaction.product.updateMany({
      where: {
        id: produk.id,
        stock: stokSebelum,
      },
      data: {
        stock: stokSesudah,
      },
    });

    if (hasilStok.count !== 1) {
      throw new AppError(
        "Stok produk berubah ketika pemeriksaan berlangsung.",
        409,
        "RETURN_STOCK_CONCURRENT_UPDATE",
      );
    }

    // Mencatat pergerakan stok yang terhubung dengan item retur.
    await transaction.stockMovement.create({
      data: {
        productId: produk.id,
        orderId: retur.orderId,
        createdById: adminId,
        returnRequestItemId: item.id,
        type: "RETURN",
        quantity: inputItem.restockQuantity,
        stockBefore: stokSebelum,
        stockAfter: stokSesudah,
        reason: `Pengembalian stok dari retur ${retur.returnNumber}.`,
      },
    });
  }

  // ========================================================
  // 19. MENYIMPAN HASIL PEMERIKSAAN SATU ITEM
  // ========================================================

  private async prosesSatuItemPemeriksaan(
    transaction: Prisma.TransactionClient,
    retur: ReturDetail,
    adminId: string,
    item: ItemReturDetail,
    inputItem: ItemPemeriksaanRetur,
  ): Promise<Prisma.Decimal> {
    this.validasiItemPemeriksaan(item, inputItem);

    await this.prosesPenambahanStokRetur(
      transaction,
      retur,
      adminId,
      item,
      inputItem,
    );

    const nominalItem = item.orderItem.unitPrice.mul(
      inputItem.receivedQuantity,
    );

    await transaction.returnRequestItem.update({
      where: {
        id: item.id,
      },
      data: {
        receivedQuantity: inputItem.receivedQuantity,
        restockQuantity: inputItem.restockQuantity,
        damagedQuantity: inputItem.damagedQuantity,
        condition: inputItem.condition,
        inspectionNote: inputItem.inspectionNote ?? null,
        approvedRefundAmount: nominalItem,
      },
    });

    return nominalItem;
  }

  // ========================================================
  // 20. MEMPROSES SELURUH ITEM PEMERIKSAAN
  // ========================================================

  private async prosesSeluruhItemPemeriksaan(
    transaction: Prisma.TransactionClient,
    retur: ReturDetail,
    adminId: string,
    input: PeriksaReturInput,
  ): Promise<Prisma.Decimal> {
    if (input.items.length !== retur.items.length) {
      throw new AppError(
        "Seluruh item retur wajib diperiksa.",
        400,
        "RETURN_INSPECTION_ITEMS_INCOMPLETE",
      );
    }

    const itemBerdasarkanId = new Map(
      retur.items.map(
        (item) => [item.id, item] as const,
      ),
    );

    const idInput = input.items.map(
      (item) => item.returnRequestItemId,
    );

    const idUnik = new Set(idInput);

    if (idUnik.size !== retur.items.length) {
      throw new AppError(
        "Setiap item retur hanya boleh diperiksa satu kali.",
        400,
        "RETURN_INSPECTION_ITEM_DUPLICATE",
      );
    }

    // Reduce berbasis Promise menjaga urutan operasi dalam transaksi.
    return input.items.reduce<Promise<Prisma.Decimal>>(
      async (janjiTotal, inputItem) => {
        const totalSebelumnya = await janjiTotal;

        const item = itemBerdasarkanId.get(
          inputItem.returnRequestItemId,
        );

        if (!item) {
          throw new AppError(
            "Item pemeriksaan tidak sesuai dengan permintaan retur.",
            400,
            "RETURN_INSPECTION_ITEM_INVALID",
          );
        }

        const nominalItem =
          await this.prosesSatuItemPemeriksaan(
            transaction,
            retur,
            adminId,
            item,
            inputItem,
          );

        return totalSebelumnya.add(nominalItem);
      },
      Promise.resolve(new Prisma.Decimal(0)),
    );
  }

  // ========================================================
  // 21. MEMERIKSA BARANG RETUR DAN MEMPERBARUI STOK
  // ========================================================

  async periksaBarangRetur(
    returnNumber: string,
    adminId: string,
    input: PeriksaReturInput,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const retur =
          await this.repository.findDetailInTransaction(
            transaction,
            returnNumber,
          );

        if (!retur) {
          throw new AppError(
            "Permintaan retur tidak ditemukan.",
            404,
            "RETURN_REQUEST_NOT_FOUND",
          );
        }

        if (
          retur.requestType !== "RETURN_AND_REFUND" ||
          retur.status !== "ITEM_RECEIVED"
        ) {
          throw new AppError(
            "Pemeriksaan barang tidak dapat dilakukan pada status saat ini.",
            409,
            "RETURN_INSPECTION_NOT_ALLOWED",
          );
        }

        const totalRefundDisetujui =
          await this.prosesSeluruhItemPemeriksaan(
            transaction,
            retur,
            adminId,
            input,
          );

        const waktu = new Date();

        const adaRefund =
          totalRefundDisetujui.greaterThan(0);

        const statusBerikutnya = adaRefund
          ? "REFUND_PROCESSING"
          : "COMPLETED";

        if (adaRefund) {
          await this.buatCatatanRefund(transaction, {
            returnRequestId: retur.id,
            returnNumber: retur.returnNumber,
            orderId: retur.orderId,
            amount: totalRefundDisetujui,
            processedById: adminId,
          });
        }

        const hasil =
          await transaction.returnRequest.updateMany({
            where: {
              id: retur.id,
              status: "ITEM_RECEIVED",
            },
            data: {
              status: statusBerikutnya,
              approvedRefundAmount: totalRefundDisetujui,
              inspectedAt: waktu,
              ...(statusBerikutnya === "COMPLETED"
                ? { completedAt: waktu }
                : {}),
            },
          });

        if (hasil.count !== 1) {
          throw new AppError(
            "Status retur berubah ketika pemeriksaan berlangsung.",
            409,
            "RETURN_INSPECTION_CONCURRENT_UPDATE",
          );
        }

        const catatanRiwayat = adaRefund
          ? "Pemeriksaan selesai. Barang yang layak telah dikembalikan ke stok dan refund siap diproses."
          : "Pemeriksaan selesai. Tidak ada nominal refund yang perlu diproses.";

        await this.repository.createHistoryInTransaction(
          transaction,
          {
            returnRequestId: retur.id,
            fromStatus: "ITEM_RECEIVED",
            toStatus: statusBerikutnya,
            note: catatanRiwayat,
            changedById: adminId,
          },
        );

        return this.repository.findDetailInTransaction(
          transaction,
          returnNumber,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 22. MEMPERBARUI STATUS PEMBAYARAN SETELAH REFUND
  // ========================================================

  private async perbaruiStatusPembayaranSetelahRefund(
    transaction: Prisma.TransactionClient,
    paymentId: string,
  ): Promise<void> {
    const pembayaran = await transaction.payment.findUnique({
      where: {
        id: paymentId,
      },
      select: {
        id: true,
        amount: true,
        status: true,
      },
    });

    if (!pembayaran) {
      throw new AppError(
        "Pembayaran untuk refund tidak ditemukan.",
        404,
        "REFUND_PAYMENT_NOT_FOUND",
      );
    }

    const totalRefundBerhasil =
      await transaction.refund.aggregate({
        where: {
          paymentId: pembayaran.id,
          status: "SUCCEEDED",
        },
        _sum: {
          amount: true,
        },
      });

    const jumlahRefund =
      totalRefundBerhasil._sum.amount ??
      new Prisma.Decimal(0);

    const statusPembayaran =
      jumlahRefund.greaterThanOrEqualTo(pembayaran.amount)
        ? "REFUNDED"
        : "PARTIALLY_REFUNDED";

    if (
      pembayaran.status !== "PAID" &&
      pembayaran.status !== "PARTIALLY_REFUNDED"
    ) {
      return;
    }

    await transaction.payment.updateMany({
      where: {
        id: pembayaran.id,
        status: {
          in: [...STATUS_PEMBAYARAN_REFUND],
        },
      },
      data: {
        status: statusPembayaran,
      },
    });
  }

  // ========================================================
  // 23. MEMBUAT CATATAN RIWAYAT HASIL REFUND
  // ========================================================

  private buatCatatanRiwayatRefund(
    input: ProsesRefundInput,
  ): string {
    if (input.status === "SUCCEEDED") {
      return "Refund berhasil dicatat oleh administrator.";
    }

    return `Refund gagal: ${input.failureReason ?? "Tidak ada keterangan."}`;
  }

  // ========================================================
  // 24. MENCATAT HASIL REFUND
  // ========================================================

  async prosesRefund(
    returnNumber: string,
    adminId: string,
    input: ProsesRefundInput,
  ) {
    return this.database.$transaction(
      async (transaction) => {
        const retur =
          await this.repository.findDetailInTransaction(
            transaction,
            returnNumber,
          );

        if (!retur) {
          throw new AppError(
            "Permintaan retur tidak ditemukan.",
            404,
            "RETURN_REQUEST_NOT_FOUND",
          );
        }

        if (retur.status !== "REFUND_PROCESSING") {
          throw new AppError(
            "Permintaan retur belum berada pada tahap pemrosesan refund.",
            409,
            "REFUND_PROCESSING_NOT_ALLOWED",
          );
        }

        const refund = await transaction.refund.findFirst({
          where: {
            returnRequestId: retur.id,
          },
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          select: {
            id: true,
            paymentId: true,
            status: true,
          },
        });

        if (!refund) {
          throw new AppError(
            "Catatan refund tidak ditemukan.",
            404,
            "REFUND_RECORD_NOT_FOUND",
          );
        }

        if (
          refund.status !== "PENDING" &&
          refund.status !== "PROCESSING"
        ) {
          throw new AppError(
            "Refund sudah memiliki hasil pemrosesan.",
            409,
            "REFUND_ALREADY_PROCESSED",
          );
        }

        const waktu = new Date();

        // Menggunakan Unchecked karena processedById merupakan foreign key scalar.
        const dataPembaruanRefund:
          Prisma.RefundUncheckedUpdateManyInput = {
            status: input.status,
            processedById: adminId,

            ...(input.providerReference !== undefined
              ? {
                  providerReference: input.providerReference,
                }
              : {}),

            ...(input.status === "SUCCEEDED"
              ? {
                  processedAt: waktu,
                  failureReason: null,
                }
              : {
                  failedAt: waktu,
                  failureReason: input.failureReason ?? null,
                }),
          };

        const hasilRefund =
          await transaction.refund.updateMany({
            where: {
              id: refund.id,
              status: refund.status,
            },
            data: dataPembaruanRefund,
          });

        if (hasilRefund.count !== 1) {
          throw new AppError(
            "Status refund berubah ketika sedang diproses.",
            409,
            "REFUND_CONCURRENT_UPDATE",
          );
        }

        const refundBerhasil =
          input.status === "SUCCEEDED";

        if (refundBerhasil) {
          await this.perbaruiStatusPembayaranSetelahRefund(
            transaction,
            refund.paymentId,
          );
        }

        const statusReturBerikutnya = refundBerhasil
          ? "COMPLETED"
          : "REFUND_FAILED";

        const dataPembaruanRetur:
          Prisma.ReturnRequestUpdateManyMutationInput = {
            status: statusReturBerikutnya,
            ...(refundBerhasil
              ? { completedAt: waktu }
              : {}),
          };

        const hasilRetur =
          await transaction.returnRequest.updateMany({
            where: {
              id: retur.id,
              status: "REFUND_PROCESSING",
            },
            data: dataPembaruanRetur,
          });

        if (hasilRetur.count !== 1) {
          throw new AppError(
            "Status permintaan retur gagal diperbarui.",
            409,
            "RETURN_REQUEST_CONCURRENT_UPDATE",
          );
        }

        await this.repository.createHistoryInTransaction(
          transaction,
          {
            returnRequestId: retur.id,
            fromStatus: "REFUND_PROCESSING",
            toStatus: statusReturBerikutnya,
            note: this.buatCatatanRiwayatRefund(input),
            changedById: adminId,
          },
        );

        return this.repository.findDetailInTransaction(
          transaction,
          returnNumber,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }
}

export default ReturRefundService;
