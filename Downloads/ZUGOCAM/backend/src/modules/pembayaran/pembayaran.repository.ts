import type { PrismaClient } from "../../generated/prisma/client.js";

import type { StatusPembayaran } from "./pembayaran.schema.js";

export class PembayaranRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async cariPesananMilikPengguna(orderId: string, userId: string) {
    return this.prisma.order.findFirst({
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
        recipientName: true,
        phone: true,
        address: true,
        user: {
          select: {
            email: true,
          },
        },
      },
    });
  }

  async cariPembayaranMenunggu(orderId: string) {
    return this.prisma.payment.findFirst({
      where: {
        orderId,
        provider: "MIDTRANS",
        status: "PENDING",
        snapToken: { not: null },
        redirectUrl: { not: null },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        amount: true,
        snapToken: true,
        redirectUrl: true,
      },
    });
  }

  async buatPembayaran(orderId: string, amount: number) {
    return this.prisma.payment.create({
      data: {
        orderId,
        provider: "MIDTRANS",
        status: "PENDING",
        amount,
      },
    });
  }

  async simpanReferensiProvider(paymentId: string, providerReference: string) {
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: { providerReference },
    });
  }

  async simpanDataSnap(
    paymentId: string,
    snapToken: string,
    redirectUrl: string,
  ) {
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        snapToken,
        redirectUrl,
        status: "PENDING",
      },
      select: {
        id: true,
        orderId: true,
        amount: true,
        snapToken: true,
        redirectUrl: true,
        status: true,
      },
    });
  }

  async tandaiGagal(paymentId: string) {
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: "FAILED" },
    });
  }

  async cariPembayaranBerdasarkanReferensi(providerReference: string) {
    return this.prisma.payment.findFirst({
      where: {
        provider: "MIDTRANS",
        providerReference,
      },
      select: {
        id: true,
        orderId: true,
        amount: true,
        status: true,
        paidAt: true,
      },
    });
  }

  async prosesNotifikasi(
    paymentId: string,
    statusBerikutnya: StatusPembayaran,
    transactionId?: string,
    paymentType?: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const pembayaran = await transaction.payment.findUnique({
        where: { id: paymentId },
        select: {
          id: true,
          orderId: true,
          status: true,
          paidAt: true,
        },
      });

      if (!pembayaran) {
        return null;
      }

      let statusAkhir = statusBerikutnya;

      if (pembayaran.status === "REFUNDED") {
        statusAkhir = "REFUNDED";
      } else if (
        pembayaran.status === "PAID" &&
        statusBerikutnya !== "REFUNDED"
      ) {
        statusAkhir = "PAID";
      } else if (
        (pembayaran.status === "FAILED" || pembayaran.status === "EXPIRED") &&
        statusBerikutnya === "PENDING"
      ) {
        statusAkhir = pembayaran.status;
      }

      const data = {
        status: statusAkhir,
        ...(transactionId ? { transactionId } : {}),
        ...(paymentType ? { method: paymentType } : {}),
        ...(statusAkhir === "PAID"
          ? { paidAt: pembayaran.paidAt ?? new Date() }
          : {}),
        ...(statusAkhir === "EXPIRED" ? { expiredAt: new Date() } : {}),
      };

      const hasil = await transaction.payment.update({
        where: { id: paymentId },
        data,
      });

      let pesananDiperbarui = false;

      if (statusAkhir === "PAID") {
        const perubahan = await transaction.order.updateMany({
          where: {
            id: pembayaran.orderId,
            status: "PENDING",
          },
          data: {
            status: "PROCESSING",
          },
        });

        pesananDiperbarui = perubahan.count > 0;
      }

      return {
        payment: hasil,
        pesananDiperbarui,
      };
    });
  }
}
