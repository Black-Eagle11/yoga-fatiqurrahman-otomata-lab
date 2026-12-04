import { randomUUID } from "node:crypto";

import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import { env } from "../../config/environment.js";

import { AppError } from "../../shared/errors/app-error.js";

import type {
  BarangPengiriman,
  OpsiTarifPengiriman,
  PengirimanProvider,
  ReferensiLokasiPengiriman,
} from "../../integrations/pengiriman/pengiriman-provider.js";

import type { StokService } from "../stok/stok.service.js";

import type {
  BuatCheckoutInput,
  TarifPengirimanCheckoutInput,
} from "./checkout.schema.js";

// ==========================================================
// KONSTANTA CHECKOUT
// ==========================================================

// Reservasi stok berlaku selama 24 jam.
// Masa ini harus diselaraskan dengan masa kedaluwarsa pembayaran.
const MASA_RESERVASI_STOK_MS = 24 * 60 * 60 * 1000;

// Batas minimum berat produk untuk pengiriman.
const BERAT_MINIMUM_GRAM = 1;

// ID konfigurasi QRIS utama.
const ID_KONFIGURASI_QRIS_UTAMA = "utama";

// ==========================================================
// SELECT KERANJANG
// ==========================================================

const PILIHAN_KERANJANG_CHECKOUT = {
  id: true,

  items: {
    orderBy: {
      createdAt: "asc",
    },

    select: {
      id: true,
      quantity: true,

      product: {
        select: {
          id: true,
          name: true,
          sku: true,
          price: true,
          stock: true,
          imageUrl: true,
          isActive: true,

          weightGrams: true,
          lengthCm: true,
          widthCm: true,
          heightCm: true,
          warrantyDurationDays: true,

          category: {
            select: {
              isActive: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartSelect;

// ==========================================================
// SELECT ALAMAT
// ==========================================================

const PILIHAN_ALAMAT_CHECKOUT = {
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
  isDefault: true,
  biteshipAreaId: true,
} satisfies Prisma.AddressSelect;

// ==========================================================
// SELECT PESANAN
// ==========================================================

const PILIHAN_PESANAN_CHECKOUT = {
  id: true,
  orderNumber: true,
  status: true,

  subtotal: true,
  discountAmount: true,
  promoCode: true,
  shippingCost: true,
  total: true,

  recipientName: true,
  phone: true,
  address: true,
  notes: true,

  shippingCourierCode: true,
  shippingCourierName: true,
  shippingServiceCode: true,
  shippingServiceName: true,
  shippingEstimate: true,

  destinationAreaId: true,
  destinationPostalCode: true,

  createdAt: true,

  items: {
    select: {
      id: true,
      productId: true,
      productName: true,
      unitPrice: true,
      quantity: true,
      weightGrams: true,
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
      expiredAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

// ==========================================================
// TIPE DATA INTERNAL
// ==========================================================

type KeranjangCheckout = Prisma.CartGetPayload<{
  select: typeof PILIHAN_KERANJANG_CHECKOUT;
}>;

type ItemKeranjangCheckout =
  KeranjangCheckout["items"][number];

type AlamatCheckout = Prisma.AddressGetPayload<{
  select: typeof PILIHAN_ALAMAT_CHECKOUT;
}>;

type PesananCheckout = Prisma.OrderGetPayload<{
  select: typeof PILIHAN_PESANAN_CHECKOUT;
}>;

// Hasil perhitungan promo di dalam transaksi.
interface HasilPromoCheckout {
  kode: string | null;
  diskon: Prisma.Decimal;
}

// Data konteks checkout.
interface KonteksCheckout {
  keranjang: KeranjangCheckout;
  alamat: AlamatCheckout;
}

// Aksi pembayaran selanjutnya.
type AksiPembayaranSelanjutnya =
  | "CREATE_MIDTRANS_PAYMENT"
  | "FETCH_QRIS_INSTRUCTIONS"
  | null;

// ==========================================================
// PEMBUAT NOMOR PESANAN
// ==========================================================

function buatNomorPesanan(): string {
  const tanggal = new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");

  const kodeUnik = randomUUID()
    .replaceAll("-", "")
    .slice(0, 12)
    .toUpperCase();

  return `ZC-${tanggal}-${kodeUnik}`;
}

// ==========================================================
// MENENTUKAN AKSI PEMBAYARAN
// ==========================================================

function tentukanAksiPembayaran(
  metode: BuatCheckoutInput["paymentMethod"],
): AksiPembayaranSelanjutnya {
  switch (metode) {
    case "MIDTRANS":
      return "CREATE_MIDTRANS_PAYMENT";

    case "QRIS_MANUAL":
      return "FETCH_QRIS_INSTRUCTIONS";

    case "TRANSFER_MANUAL":
    case "COD":
      return null;

    default:
      return null;
  }
}

// ==========================================================
// FORMAT ALAMAT
// ==========================================================

function gabungkanAlamat(alamat: AlamatCheckout): string {
  return [
    alamat.addressLine,
    alamat.village,
    alamat.district,
    alamat.city,
    alamat.province,
    alamat.postalCode,
  ]
    .filter(
      (bagian): bagian is string =>
        typeof bagian === "string" &&
        bagian.trim().length > 0,
    )
    .join(", ");
}

// ==========================================================
// SERVICE CHECKOUT
// ==========================================================

export class CheckoutService {
  constructor(
    private readonly database: PrismaClient,
    private readonly pengirimanProvider: PengirimanProvider | null,
    private readonly stokService: StokService,
  ) {}

  // ========================================================
  // 1. MENGAMBIL KONTEKS CHECKOUT
  // ========================================================

  private async ambilKonteksCheckout(
    userId: string,
    addressId: string,
  ): Promise<KonteksCheckout> {
    const [pengguna, keranjang, alamat] = await Promise.all([
      this.database.user.findFirst({
        where: {
          id: userId,
          isActive: true,
        },
        select: {
          id: true,
        },
      }),

      this.database.cart.findUnique({
        where: {
          userId,
        },
        select: PILIHAN_KERANJANG_CHECKOUT,
      }),

      this.database.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
        select: PILIHAN_ALAMAT_CHECKOUT,
      }),
    ]);

    if (!pengguna) {
      throw new AppError(
        "Akun pengguna tidak ditemukan atau sudah dinonaktifkan.",
        401,
        "INVALID_SESSION",
      );
    }

    if (!keranjang || keranjang.items.length === 0) {
      throw new AppError(
        "Keranjang masih kosong.",
        422,
        "CHECKOUT_CART_EMPTY",
      );
    }

    if (!alamat) {
      throw new AppError(
        "Alamat pengiriman tidak ditemukan atau bukan milik akun ini.",
        404,
        "CHECKOUT_ADDRESS_NOT_FOUND",
      );
    }

    return {
      keranjang,
      alamat,
    };
  }

  // ========================================================
  // 2. MEMERIKSA KETERSEDIAAN BARANG
  // ========================================================

  private validasiBarangCheckout(
    items: readonly ItemKeranjangCheckout[],
  ): void {
    if (items.length === 0) {
      throw new AppError(
        "Keranjang masih kosong.",
        422,
        "CHECKOUT_CART_EMPTY",
      );
    }

    const barangTidakTersedia = items.find(
      (item) =>
        !item.product.isActive ||
        !item.product.category.isActive,
    );

    if (barangTidakTersedia) {
      throw new AppError(
        `Produk ${barangTidakTersedia.product.name} sudah tidak tersedia.`,
        409,
        "CHECKOUT_PRODUCT_UNAVAILABLE",
        {
          productId: barangTidakTersedia.product.id,
        },
      );
    }

    const barangStokKurang = items.find(
      (item) => item.product.stock < item.quantity,
    );

    if (barangStokKurang) {
      throw new AppError(
        `Stok ${barangStokKurang.product.name} tidak mencukupi.`,
        409,
        "CHECKOUT_INSUFFICIENT_STOCK",
        {
          productId: barangStokKurang.product.id,
          availableStock: barangStokKurang.product.stock,
          requestedQuantity: barangStokKurang.quantity,
        },
      );
    }
  }

  // ========================================================
  // 3. MEMERIKSA KONFIGURASI BITESHIP
  // ========================================================

  private ambilPengirimanProvider(): PengirimanProvider {
    if (!this.pengirimanProvider) {
      throw new AppError(
        "Layanan pengiriman belum dikonfigurasi.",
        503,
        "SHIPPING_PROVIDER_NOT_CONFIGURED",
      );
    }

    return this.pengirimanProvider;
  }

  // ========================================================
  // 4. MEMBENTUK REFERENSI LOKASI ASAL
  // ========================================================

  private buatReferensiAsal(): ReferensiLokasiPengiriman {
    if (env.BITESHIP_ORIGIN_AREA_ID) {
      return {
        areaId: env.BITESHIP_ORIGIN_AREA_ID,
      };
    }

    if (env.BITESHIP_ORIGIN_POSTAL_CODE) {
      const kodePos = Number(env.BITESHIP_ORIGIN_POSTAL_CODE);

      if (
        Number.isSafeInteger(kodePos) &&
        kodePos > 0
      ) {
        return {
          postalCode: kodePos,
        };
      }
    }

    throw new AppError(
      "Area atau kode pos asal pengiriman belum dikonfigurasi.",
      503,
      "SHIPPING_ORIGIN_NOT_CONFIGURED",
    );
  }

  // ========================================================
  // 5. MEMBENTUK REFERENSI LOKASI TUJUAN
  // ========================================================

  private buatReferensiTujuan(
    alamat: AlamatCheckout,
  ): ReferensiLokasiPengiriman {
    if (alamat.biteshipAreaId?.trim()) {
      return {
        areaId: alamat.biteshipAreaId.trim(),
      };
    }

    const kodePos = Number(alamat.postalCode);

    if (
      Number.isSafeInteger(kodePos) &&
      kodePos > 0
    ) {
      return {
        postalCode: kodePos,
      };
    }

    throw new AppError(
      "Alamat belum memiliki area Biteship atau kode pos yang valid.",
      422,
      "SHIPPING_DESTINATION_INVALID",
    );
  }

  // ========================================================
  // 6. MENGUBAH ITEM MENJADI FORMAT BITESHIP
  // ========================================================

  private buatBarangPengiriman(
    items: readonly ItemKeranjangCheckout[],
  ): BarangPengiriman[] {
    return items.map((item) => {
      const produk = item.product;

      const berat = produk.weightGrams;

      if (
        berat === null ||
        !Number.isSafeInteger(berat) ||
        berat < BERAT_MINIMUM_GRAM
      ) {
        throw new AppError(
          `Berat produk ${produk.name} belum dikonfigurasi.`,
          422,
          "CHECKOUT_PRODUCT_WEIGHT_MISSING",
          {
            productId: produk.id,
          },
        );
      }

      const nilaiProduk = Math.round(
        produk.price.toNumber(),
      );

      if (
        !Number.isSafeInteger(nilaiProduk) ||
        nilaiProduk < 1
      ) {
        throw new AppError(
          `Harga produk ${produk.name} tidak valid untuk perhitungan pengiriman.`,
          422,
          "CHECKOUT_PRODUCT_VALUE_INVALID",
          {
            productId: produk.id,
          },
        );
      }

      const memilikiDimensiLengkap =
        produk.lengthCm !== null &&
        produk.widthCm !== null &&
        produk.heightCm !== null &&
        produk.lengthCm > 0 &&
        produk.widthCm > 0 &&
        produk.heightCm > 0;

      return {
        nama: produk.name,
        nilai: nilaiProduk,
        berat,
        jumlah: item.quantity,
        sku: produk.sku,

        ...(memilikiDimensiLengkap
          ? {
              dimensi: {
                panjang: produk.lengthCm as number,
                lebar: produk.widthCm as number,
                tinggi: produk.heightCm as number,
              },
            }
          : {}),
      };
    });
  }

  // ========================================================
  // 7. MENGHITUNG TARIF BITESHIP
  // ========================================================

  private async hitungTarif(
    konteks: KonteksCheckout,
    daftarKurir: readonly string[],
  ): Promise<OpsiTarifPengiriman[]> {
    const provider = this.ambilPengirimanProvider();

    this.validasiBarangCheckout(
      konteks.keranjang.items,
    );

    const hasil = await provider.cekTarif({
      asal: this.buatReferensiAsal(),

      tujuan: this.buatReferensiTujuan(
        konteks.alamat,
      ),

      kurir: daftarKurir,

      barang: this.buatBarangPengiriman(
        konteks.keranjang.items,
      ),
    });

    return hasil;
  }

  // ========================================================
  // 8. MEMBENTUK FINGERPRINT KERANJANG
  // ========================================================

  private buatFingerprintKeranjang(
    items: readonly ItemKeranjangCheckout[],
  ): string {
    return items
      .map((item) => {
        const produk = item.product;

        return [
          produk.id,
          item.quantity,
          produk.price.toString(),
          produk.weightGrams ?? "",
          produk.lengthCm ?? "",
          produk.widthCm ?? "",
          produk.heightCm ?? "",
        ].join(":");
      })
      .sort((a, b) => a.localeCompare(b, "id-ID"))
      .join("|");
  }

  // ========================================================
  // 9. MEMBENTUK FINGERPRINT ALAMAT
  // ========================================================

  private buatFingerprintAlamat(
    alamat: AlamatCheckout,
  ): string {
    return [
      alamat.id,
      alamat.recipientName,
      alamat.phone,
      alamat.addressLine,
      alamat.village ?? "",
      alamat.district ?? "",
      alamat.city,
      alamat.province,
      alamat.postalCode,
      alamat.biteshipAreaId ?? "",
    ].join("|");
  }

  // ========================================================
  // 10. MENGHITUNG SUBTOTAL
  // ========================================================

  private hitungSubtotal(
    items: readonly ItemKeranjangCheckout[],
  ): Prisma.Decimal {
    return items.reduce(
      (hasil, item) =>
        hasil.add(
          item.product.price.mul(item.quantity),
        ),
      new Prisma.Decimal(0),
    );
  }

  // ========================================================
  // 11. MEMVALIDASI DAN MENGGUNAKAN PROMO
  // ========================================================

  private async terapkanPromo(
    transaction: Prisma.TransactionClient,
    kodePromo: string | undefined,
    subtotal: Prisma.Decimal,
    sekarang: Date,
  ): Promise<HasilPromoCheckout> {
    if (!kodePromo) {
      return {
        kode: null,
        diskon: new Prisma.Decimal(0),
      };
    }

    const promo = await transaction.promo.findUnique({
      where: {
        code: kodePromo,
      },

      select: {
        id: true,
        code: true,
        discountType: true,
        discountValue: true,
        minPurchase: true,
        maxDiscount: true,
        maxUsage: true,
        usedCount: true,
        startsAt: true,
        endsAt: true,
        isActive: true,
      },
    });

    if (!promo) {
      throw new AppError(
        "Kode promo tidak ditemukan.",
        404,
        "PROMO_NOT_FOUND",
      );
    }

    if (!promo.isActive) {
      throw new AppError(
        "Promo sedang tidak aktif.",
        422,
        "PROMO_INACTIVE",
      );
    }

    if (sekarang < promo.startsAt) {
      throw new AppError(
        "Promo belum mulai berlaku.",
        422,
        "PROMO_NOT_STARTED",
      );
    }

    if (sekarang > promo.endsAt) {
      throw new AppError(
        "Masa berlaku promo telah berakhir.",
        422,
        "PROMO_EXPIRED",
      );
    }

    if (
      promo.maxUsage !== null &&
      promo.usedCount >= promo.maxUsage
    ) {
      throw new AppError(
        "Kuota promo sudah habis.",
        422,
        "PROMO_QUOTA_EXHAUSTED",
      );
    }

    if (subtotal.lessThan(promo.minPurchase)) {
      throw new AppError(
        "Subtotal belum memenuhi minimum pembelian promo.",
        422,
        "PROMO_MINIMUM_PURCHASE_NOT_MET",
        {
          minimumPurchase: promo.minPurchase.toString(),
          subtotal: subtotal.toString(),
        },
      );
    }

    // Semua perhitungan nominal dilakukan menggunakan Decimal.
    let diskon =
      promo.discountType === "PERCENTAGE"
        ? subtotal
            .mul(promo.discountValue)
            .div(100)
            .floor()
        : promo.discountValue.floor();

    // Menerapkan batas maksimum potongan.
    if (
      promo.maxDiscount !== null &&
      diskon.greaterThan(promo.maxDiscount)
    ) {
      diskon = promo.maxDiscount.floor();
    }

    // Diskon tidak boleh melebihi subtotal.
    if (diskon.greaterThan(subtotal)) {
      diskon = subtotal;
    }

    // Mengunci pemakaian kuota promo secara atomik.
    // Kondisi usedCount dan maxUsage mencegah kuota terpakai ganda.
    const hasilPenggunaanPromo =
      await transaction.promo.updateMany({
        where: {
          id: promo.id,
          isActive: true,
          startsAt: {
            lte: sekarang,
          },
          endsAt: {
            gte: sekarang,
          },
          usedCount: promo.usedCount,
          maxUsage: promo.maxUsage,
        },

        data: {
          usedCount: {
            increment: 1,
          },
        },
      });

    if (hasilPenggunaanPromo.count !== 1) {
      throw new AppError(
        "Kuota promo berubah ketika checkout diproses. Silakan coba kembali.",
        409,
        "PROMO_CONCURRENT_UPDATE",
      );
    }

    return {
      kode: promo.code,
      diskon,
    };
  }

  // ========================================================
  // 12. MENGAMBIL RINGKASAN CHECKOUT
  // ========================================================

  async ambilRingkasan(userId: string) {
    const [pengguna, keranjang, alamat] = await Promise.all([
      this.database.user.findFirst({
        where: {
          id: userId,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      }),

      this.database.cart.findUnique({
        where: {
          userId,
        },
        select: PILIHAN_KERANJANG_CHECKOUT,
      }),

      this.database.address.findMany({
        where: {
          userId,
        },
        select: PILIHAN_ALAMAT_CHECKOUT,
        orderBy: [
          {
            isDefault: "desc",
          },
          {
            createdAt: "desc",
          },
        ],
      }),
    ]);

    if (!pengguna) {
      throw new AppError(
        "Akun pengguna tidak ditemukan atau sudah dinonaktifkan.",
        401,
        "INVALID_SESSION",
      );
    }

    const daftarItem = keranjang?.items ?? [];

    let subtotal = new Prisma.Decimal(0);
    let subtotalTersedia = new Prisma.Decimal(0);

    const items = daftarItem.map((item) => {
      const produk = item.product;

      const totalItem = produk.price.mul(item.quantity);

      // Menentukan alasan produk tidak tersedia.
      let unavailableReason: string | null = null;

      if (!produk.isActive) {
        unavailableReason = "Produk sudah tidak aktif.";
      } else if (!produk.category.isActive) {
        unavailableReason = "Kategori produk sudah tidak aktif.";
      } else if (produk.stock < item.quantity) {
        unavailableReason = "Stok tidak mencukupi.";
      }

      const tersedia = unavailableReason === null;

      subtotal = subtotal.add(totalItem);

      if (tersedia) {
        subtotalTersedia = subtotalTersedia.add(totalItem);
      }

      return {
        id: item.id,
        productId: produk.id,
        name: produk.name,
        sku: produk.sku,
        imageUrl: produk.imageUrl,

        quantity: item.quantity,
        unitPrice: produk.price.toString(),
        lineTotal: totalItem.toString(),

        availableStock: produk.stock,
        isAvailable: tersedia,

        unavailableReason,

        weightGrams: produk.weightGrams,
      };
    });

    return {
      customer: pengguna,

      cart: {
        itemCount: items.length,

        totalQuantity: items.reduce(
          (jumlah, item) => jumlah + item.quantity,
          0,
        ),

        subtotal: subtotal.toString(),

        availableSubtotal: subtotalTersedia.toString(),

        hasUnavailableItems: items.some(
          (item) => !item.isAvailable,
        ),

        items,
      },

      addresses: alamat.map((item) => ({
        id: item.id,
        label: item.label,
        recipientName: item.recipientName,
        phone: item.phone,
        province: item.province,
        city: item.city,
        district: item.district,
        village: item.village,
        postalCode: item.postalCode,
        addressLine: item.addressLine,
        deliveryNote: item.deliveryNote,
        isDefault: item.isDefault,
      })),
    };
  }

  // ========================================================
  // 13. MENGAMBIL TARIF PENGIRIMAN
  // ========================================================

  async daftarTarif(
    userId: string,
    input: TarifPengirimanCheckoutInput,
  ) {
    const konteks = await this.ambilKonteksCheckout(
      userId,
      input.addressId,
    );

    const tarif = await this.hitungTarif(
      konteks,
      input.couriers,
    );

    return {
      destination: {
        addressId: konteks.alamat.id,
        city: konteks.alamat.city,
        province: konteks.alamat.province,
        postalCode: konteks.alamat.postalCode,
      },

      rates: tarif.map((item) => ({
        courierCode: item.kodeKurir,
        courierName: item.namaKurir,

        serviceCode: item.kodeLayanan,
        serviceName: item.namaLayanan,

        description: item.deskripsi,
        serviceType: item.jenisLayanan,

        currency: item.mataUang,
        estimatedDelivery: item.estimasi,

        shippingCost: item.biayaPengiriman,
        shippingDiscount: item.diskonPengiriman,
        additionalCost: item.biayaTambahan,
        insuranceCost: item.biayaAsuransi,
        codCost: item.biayaCod,

        totalCost: item.totalBiaya,

        supportsCod: item.mendukungCod,
        supportsInsurance: item.mendukungAsuransi,
      })),
    };
  }

  // ========================================================
  // 14. MEMBUAT PESANAN CHECKOUT
  // ========================================================

  async buat(
    userId: string,
    input: BuatCheckoutInput,
  ) {
    // Mengambil data awal untuk meminta tarif pengiriman.
    const konteksAwal = await this.ambilKonteksCheckout(
      userId,
      input.addressId,
    );

    this.validasiBarangCheckout(
      konteksAwal.keranjang.items,
    );

    // Menyimpan fingerprint agar perubahan keranjang atau alamat
    // selama proses eksternal Biteship dapat dideteksi.
    const fingerprintKeranjang =
      this.buatFingerprintKeranjang(
        konteksAwal.keranjang.items,
      );

    const fingerprintAlamat =
      this.buatFingerprintAlamat(
        konteksAwal.alamat,
      );

    // Mengambil tarif terbaru dari Biteship.
    const daftarTarif = await this.hitungTarif(
      konteksAwal,
      [input.courierCode],
    );

    // Memastikan kode kurir dan layanan benar-benar tersedia.
    const tarifTerpilih = daftarTarif.find(
      (item) =>
        item.kodeKurir.toLowerCase() ===
          input.courierCode.toLowerCase() &&
        item.kodeLayanan.toLowerCase() ===
          input.serviceCode.toLowerCase(),
    );

    if (!tarifTerpilih) {
      throw new AppError(
        "Layanan pengiriman yang dipilih sudah tidak tersedia. Periksa kembali tarif pengiriman.",
        409,
        "CHECKOUT_SHIPPING_RATE_UNAVAILABLE",
      );
    }

    if (
      !Number.isFinite(tarifTerpilih.totalBiaya) ||
      !Number.isSafeInteger(tarifTerpilih.totalBiaya) ||
      tarifTerpilih.totalBiaya < 0
    ) {
      throw new AppError(
        "Nominal ongkos kirim dari penyedia tidak valid.",
        502,
        "CHECKOUT_SHIPPING_COST_INVALID",
      );
    }

    if (
      input.paymentMethod === "COD" &&
      !tarifTerpilih.mendukungCod
    ) {
      throw new AppError(
        "Kurir atau layanan yang dipilih tidak mendukung pembayaran COD.",
        422,
        "CHECKOUT_COD_NOT_SUPPORTED",
      );
    }

    const biayaPengiriman = new Prisma.Decimal(
      tarifTerpilih.totalBiaya,
    );

    // Semua operasi database berikut berada dalam satu transaksi.
    return this.database.$transaction(
      async (transaction) => {
        // Memastikan akun masih aktif ketika transaksi dimulai.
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

        // Mengambil keranjang terbaru dari dalam transaksi.
        const keranjang = await transaction.cart.findUnique({
          where: {
            userId,
          },
          select: PILIHAN_KERANJANG_CHECKOUT,
        });

        if (!keranjang || keranjang.items.length === 0) {
          throw new AppError(
            "Keranjang sudah kosong.",
            409,
            "CHECKOUT_CART_CHANGED",
          );
        }

        // Memastikan keranjang tidak berubah setelah tarif diminta.
        if (
          this.buatFingerprintKeranjang(keranjang.items) !==
          fingerprintKeranjang
        ) {
          throw new AppError(
            "Isi keranjang berubah ketika checkout diproses. Periksa kembali keranjang dan tarif pengiriman.",
            409,
            "CHECKOUT_CART_CHANGED",
          );
        }

        // Mengambil alamat terbaru yang tetap dimiliki pengguna.
        const alamat = await transaction.address.findFirst({
          where: {
            id: input.addressId,
            userId,
          },
          select: PILIHAN_ALAMAT_CHECKOUT,
        });

        if (!alamat) {
          throw new AppError(
            "Alamat pengiriman tidak ditemukan.",
            404,
            "CHECKOUT_ADDRESS_NOT_FOUND",
          );
        }

        // Memastikan alamat tidak berubah setelah tarif dihitung.
        if (
          this.buatFingerprintAlamat(alamat) !==
          fingerprintAlamat
        ) {
          throw new AppError(
            "Alamat pengiriman berubah ketika checkout diproses. Periksa kembali tarif pengiriman.",
            409,
            "CHECKOUT_ADDRESS_CHANGED",
          );
        }

        this.validasiBarangCheckout(
          keranjang.items,
        );

        // QRIS hanya bisa digunakan ketika konfigurasi QRIS
        // utama sudah tersedia dan diaktifkan oleh admin.
        if (input.paymentMethod === "QRIS_MANUAL") {
          const konfigurasiQris =
            await transaction.qrisConfiguration.findUnique({
              where: {
                id: ID_KONFIGURASI_QRIS_UTAMA,
              },
              select: {
                isActive: true,
              },
            });

          if (!konfigurasiQris?.isActive) {
            throw new AppError(
              "Pembayaran QRIS belum tersedia. Silakan pilih metode pembayaran lain.",
              503,
              "CHECKOUT_QRIS_NOT_CONFIGURED",
            );
          }
        }

        const subtotal = this.hitungSubtotal(
          keranjang.items,
        );

        const sekarang = new Date();

        // Batas waktu reservasi digunakan oleh modul stok
        // dan pembayaran manual yang membutuhkan batas waktu.
        const batasWaktuReservasi = new Date(
          sekarang.getTime() + MASA_RESERVASI_STOK_MS,
        );

        // Memvalidasi promo dan menggunakan kuotanya secara atomik.
        const hasilPromo = await this.terapkanPromo(
          transaction,
          input.promoCode,
          subtotal,
          sekarang,
        );

        const total = subtotal
          .sub(hasilPromo.diskon)
          .add(biayaPengiriman);

        if (
          total.lessThanOrEqualTo(0) ||
          total.greaterThan("9999999999999.99")
        ) {
          throw new AppError(
            "Total pembayaran berada di luar batas nominal yang diperbolehkan.",
            422,
            "CHECKOUT_TOTAL_INVALID",
          );
        }

        // Membuat snapshot item pesanan berdasarkan data database.
        const itemsPesanan =
          keranjang.items.map((item) => ({
            productId: item.product.id,
            productName: item.product.name,
            unitPrice: item.product.price,
            quantity: item.quantity,

            weightGrams: item.product.weightGrams,
            lengthCm: item.product.lengthCm,
            widthCm: item.product.widthCm,
            heightCm: item.product.heightCm,

            warrantyDurationDays:
              item.product.warrantyDurationDays,
          }));

        const catatanPesanan = [
          input.customerNote?.trim() || null,

          alamat.deliveryNote
            ? `Catatan alamat: ${alamat.deliveryNote}`
            : null,
        ]
          .filter(
            (catatan): catatan is string =>
              typeof catatan === "string" &&
              catatan.length > 0,
          )
          .join("\n");

        // Membuat data pesanan.
        const dataPesanan: Prisma.OrderUncheckedCreateInput = {
          orderNumber: buatNomorPesanan(),
          userId,
          status: "PENDING",

          subtotal,
          discountAmount: hasilPromo.diskon,
          promoCode: hasilPromo.kode,

          shippingCost: biayaPengiriman,
          total,

          recipientName: alamat.recipientName,
          phone: alamat.phone,
          address: gabungkanAlamat(alamat),
          notes: catatanPesanan || null,

          destinationAreaId: alamat.biteshipAreaId,
          destinationPostalCode: alamat.postalCode,

          shippingCourierCode: tarifTerpilih.kodeKurir,
          shippingCourierName: tarifTerpilih.namaKurir,
          shippingServiceCode: tarifTerpilih.kodeLayanan,
          shippingServiceName: tarifTerpilih.namaLayanan,
          shippingEstimate: tarifTerpilih.estimasi,

          items: {
            create: itemsPesanan,
          },

          // MIDTRANS dibuat setelah pesanan tersimpan melalui
          // POST /api/v1/payments.
          //
          // Pembayaran manual langsung dibuat bersama pesanan.
          // QRIS dan transfer manual mengikuti batas waktu reservasi.
          // COD tidak memiliki batas kedaluwarsa pembayaran.
          ...(input.paymentMethod === "MIDTRANS"
            ? {}
            : {
                payments: {
                  create: {
                    provider: "MANUAL",
                    method: input.paymentMethod,
                    status: "PENDING",
                    amount: total,

                    expiredAt:
                      input.paymentMethod === "COD"
                        ? null
                        : batasWaktuReservasi,
                  },
                },
              }),
        };

        // Membuat pesanan sebelum reservasi agar reservasi memiliki orderId.
        const pesanan = await transaction.order.create({
          data: dataPesanan,
          select: PILIHAN_PESANAN_CHECKOUT,
        });

        // Memesan stok menggunakan modul Manajemen Stok.
        // Modul ini yang bertanggung jawab mengurangi stok dan mencatat
        // StockReservation serta StockMovement.
        const daftarItemStok = itemsPesanan.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        }));

        await this.stokService.reservasiStokUntukPesanan(
          transaction,
          pesanan.id,
          userId,
          daftarItemStok,
          batasWaktuReservasi,
        );

        // Mengosongkan item keranjang hanya setelah pesanan dan reservasi
        // berhasil dibuat di dalam transaksi yang sama.
        await transaction.cartItem.deleteMany({
          where: {
            cartId: keranjang.id,
          },
        });

        return this.serialisasiPesanan(
          pesanan,
          input.paymentMethod,
          batasWaktuReservasi,
        );
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }

  // ========================================================
  // 15. SERIALISASI RESPONS PESANAN
  // ========================================================

  private serialisasiPesanan(
    pesanan: PesananCheckout,
    paymentMethod: BuatCheckoutInput["paymentMethod"],
    batasWaktuReservasi: Date,
  ) {
    const pembayaran = pesanan.payments[0] ?? null;

    const paymentInstructionsEndpoint =
      paymentMethod === "QRIS_MANUAL"
        ? `/payments/qris/${encodeURIComponent(pesanan.orderNumber)}`
        : null;

    return {
      id: pesanan.id,
      orderNumber: pesanan.orderNumber,
      status: pesanan.status,

      pricing: {
        subtotal: pesanan.subtotal.toString(),
        discountAmount: pesanan.discountAmount.toString(),
        promoCode: pesanan.promoCode,
        shippingCost: pesanan.shippingCost.toString(),
        total: pesanan.total.toString(),
      },

      shipping: {
        courierCode: pesanan.shippingCourierCode,
        courierName: pesanan.shippingCourierName,
        serviceCode: pesanan.shippingServiceCode,
        serviceName: pesanan.shippingServiceName,
        estimatedDelivery: pesanan.shippingEstimate,
        destinationAreaId: pesanan.destinationAreaId,
        destinationPostalCode:
          pesanan.destinationPostalCode,
      },

      recipient: {
        name: pesanan.recipientName,
        phone: pesanan.phone,
        address: pesanan.address,
      },

      payment: pembayaran
        ? {
            id: pembayaran.id,
            provider: pembayaran.provider,
            method: pembayaran.method,
            status: pembayaran.status,
            amount: pembayaran.amount.toString(),
            expiresAt:
              pembayaran.expiredAt?.toISOString() ?? null,
          }
        : null,

      paymentMethod,

      nextPaymentAction:
        tentukanAksiPembayaran(paymentMethod),

      paymentInstructionsEndpoint,

      stockReservationExpiresAt:
        batasWaktuReservasi.toISOString(),

      items: pesanan.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        lineTotal: item.unitPrice
          .mul(item.quantity)
          .toString(),
        weightGrams: item.weightGrams,
      })),

      createdAt: pesanan.createdAt.toISOString(),
    };
  }
}

export default CheckoutService;

