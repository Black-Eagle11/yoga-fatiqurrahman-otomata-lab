import { Prisma } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type { PeriodeDashboard } from "./dashboard.schema.js";

import { DashboardRepository } from "./dashboard.repository.js";

interface TitikPenjualan {
  label: string;
  date: string;
  revenue: number;
}

// Jumlah hari untuk setiap periode laporan.
const JUMLAH_HARI_PERIODE: Record<PeriodeDashboard, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "12m": 30,
};

// Menghitung awal periode laporan.
function hitungTanggalMulai(period: PeriodeDashboard, now: Date): Date {
  if (period === "12m") {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  }

  const jumlahHari = JUMLAH_HARI_PERIODE[period];

  const tanggal = new Date(now);

  tanggal.setUTCHours(0, 0, 0, 0);
  tanggal.setUTCDate(tanggal.getUTCDate() - jumlahHari + 1);

  return tanggal;
}

// Membentuk kunci tanggal harian.
function buatKeyTanggal(tanggal: Date): string {
  return tanggal.toISOString().slice(0, 10);
}

// Membentuk kunci bulan.
function buatKeyBulan(tanggal: Date): string {
  return tanggal.toISOString().slice(0, 7);
}

// Membuat bucket grafik sesuai periode laporan.
function buatBucketGrafik(
  period: PeriodeDashboard,
  now: Date,
): TitikPenjualan[] {
  const hasil: TitikPenjualan[] = [];

  if (period === "12m") {
    const bulanPertama = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
    );

    for (let index = 0; index < 12; index += 1) {
      const tanggal = new Date(
        Date.UTC(
          bulanPertama.getUTCFullYear(),
          bulanPertama.getUTCMonth() + index,
          1,
        ),
      );

      hasil.push({
        label: new Intl.DateTimeFormat("id-ID", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        }).format(tanggal),
        date: buatKeyBulan(tanggal),
        revenue: 0,
      });
    }

    return hasil;
  }

  const jumlahHari = JUMLAH_HARI_PERIODE[period];

  const hariIni = new Date(now);
  hariIni.setUTCHours(0, 0, 0, 0);

  for (let index = jumlahHari - 1; index >= 0; index -= 1) {
    const tanggal = new Date(hariIni);

    tanggal.setUTCDate(tanggal.getUTCDate() - index);

    hasil.push({
      label: new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(tanggal),
      date: buatKeyTanggal(tanggal),
      revenue: 0,
    });
  }

  return hasil;
}

// Service utama dashboard administrator.
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  // Memastikan pengguna memiliki role administrator.
  private async wajibAdministrator(userId: string): Promise<void> {
    const role = await this.repository.ambilRolePengguna(userId);

    if (role !== "ADMIN") {
      throw new AppError(
        "Kamu tidak memiliki izin mengakses dashboard.",
        403,
        "ADMIN_ACCESS_REQUIRED",
      );
    }
  }

  // Mengambil dan menghitung seluruh data dashboard.
  async ambilRingkasan(userId: string, period: PeriodeDashboard) {
    await this.wajibAdministrator(userId);

    const sekarang = new Date();

    const tanggalMulai = hitungTanggalMulai(period, sekarang);

    const data = await this.repository.ambilDataDashboard(
      tanggalMulai,
      sekarang,
    );

    // Menghitung total pendapatan menggunakan Decimal.
    const totalPendapatan = data.pembayaranBerhasil.reduce(
      (total, pembayaran) => total.add(pembayaran.amount),
      new Prisma.Decimal(0),
    );

    // Membuat grafik berdasarkan periode yang dipilih.
    const grafik = buatBucketGrafik(period, sekarang);

    const indeksGrafik = new Map<string, number>(
      grafik.map((item, index) => [item.date, index]),
    );

    // Memasukkan pendapatan pembayaran ke bucket grafik.
    for (const pembayaran of data.pembayaranBerhasil) {
      if (!pembayaran.paidAt) {
        continue;
      }

      const key =
        period === "12m"
          ? buatKeyBulan(pembayaran.paidAt)
          : buatKeyTanggal(pembayaran.paidAt);

      const index = indeksGrafik.get(key);

      if (index === undefined) {
        continue;
      }

      const bucket = grafik[index];

      if (bucket) {
        bucket.revenue += Number(pembayaran.amount);
      }
    }

    return {
      generatedAt: sekarang.toISOString(),

      period,

      summary: {
        totalRevenue: totalPendapatan.toString(),
        totalOrders: data.totalPesanan,
        totalCustomers: data.totalPelanggan,
        activeProducts: data.totalProdukAktif,
        pendingOrders: data.pesananMenunggu,
        lowStockProducts: data.produkStokRendah,
      },

      sales: grafik,

      recentOrders: data.pesananTerbaru.map((pesanan) => ({
        id: pesanan.id,
        orderNumber: pesanan.orderNumber,
        customerName: pesanan.recipientName,
        grandTotal: pesanan.total.toString(),
        status: pesanan.status,
        createdAt: pesanan.createdAt.toISOString(),
      })),
    };
  }
}

export default DashboardService;
