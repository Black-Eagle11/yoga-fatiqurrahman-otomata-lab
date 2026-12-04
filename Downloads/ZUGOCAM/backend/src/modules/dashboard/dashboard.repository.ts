import type { PrismaClient } from "../../generated/prisma/client.js";

export class DashboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async ambilRolePengguna(userId: string) {
    const pengguna = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    return pengguna?.role ?? null;
  }

  async ambilDataDashboard(tanggalMulai: Date, sekarang: Date) {
    const [
      totalPelanggan,
      totalProdukAktif,
      totalPesanan,
      pesananMenunggu,
      produkStokRendah,
      pembayaranBerhasil,
      pesananTerbaru,
    ] = await Promise.all([
      this.prisma.user.count({
        where: { role: "CUSTOMER" },
      }),

      this.prisma.product.count({
        where: { isActive: true },
      }),

      this.prisma.order.count(),

      this.prisma.order.count({
        where: { status: "PENDING" },
      }),

      this.prisma.product.count({
        where: {
          isActive: true,
          stock: { lte: 5 },
        },
      }),

      this.prisma.payment.findMany({
        where: {
          status: "PAID",
          paidAt: {
            gte: tanggalMulai,
            lte: sekarang,
          },
        },
        select: {
          amount: true,
          paidAt: true,
        },
        orderBy: { paidAt: "asc" },
      }),

      this.prisma.order.findMany({
        select: {
          id: true,
          orderNumber: true,
          recipientName: true,
          total: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    return {
      totalPelanggan,
      totalProdukAktif,
      totalPesanan,
      pesananMenunggu,
      produkStokRendah,
      pembayaranBerhasil,
      pesananTerbaru,
    };
  }
}
