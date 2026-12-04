import { Prisma } from "../../generated/prisma/client.js";

import type {
    ShippingStatus,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import { BiteshipError } from "../../integrations/biteship/biteship.errors.js";

import type {
    AreaPengiriman,
    BarangPengiriman,
    BuatPengirimanInput,
    CariAreaPengirimanInput,
    CekTarifPengirimanInput,
    LokasiPengiriman,
    OpsiTarifPengiriman,
    PengirimanDibuat,
    PengirimanProvider,
    TrackingPengiriman,
} from "../../integrations/pengiriman/pengiriman-provider.js";

import { PengirimanRepository } from "./pengiriman.repository.js";

import type {
    BatalkanPengirimanInput,
    BuatPengirimanSchemaInput,
    CekTarifPengirimanSchemaInput,
    DaftarPengirimanQuery,
} from "./pengiriman.schema.js";

import type {
    FilterDaftarPengiriman,
    KonfigurasiPengiriman,
} from "./pengiriman.types.js";

// ==========================================================
// TIPE INTERNAL REPOSITORY
// ==========================================================

type AlamatPengguna = NonNullable<
  Awaited<
    ReturnType<PengirimanRepository["cariAlamatMilikPengguna"]>
  >
>;

type ProdukTersedia = Awaited<
  ReturnType<PengirimanRepository["ambilProdukAktif"]>
>[number];

type PesananPengiriman = NonNullable<
  Awaited<
    ReturnType<PengirimanRepository["cariOrderUntukPengiriman"]>
  >
>;

type PengirimanTersimpan = NonNullable<
  Awaited<
    ReturnType<PengirimanRepository["cariDetail"]>
  >
>;

// Menjamin biaya asuransi selalu tersedia pada data draft.
// Menjamin seluruh properti draft yang diperlukan selalu tersedia.
type DataDraftPengiriman = Omit<
  Prisma.PengirimanUncheckedCreateInput,
  | "insuranceCost"
  | "originSnapshot"
  | "destinationSnapshot"
  | "metadata"
> & {
  insuranceCost: Prisma.Decimal;
  originSnapshot: Prisma.InputJsonValue;
  destinationSnapshot: Prisma.InputJsonValue;
  metadata: Prisma.InputJsonObject;
};

// ==========================================================
// KONSTANTA PENGIRIMAN
// ==========================================================

const PENYEDIA_PENGIRIMAN = "BITESHIP" as const;

const PREFIX_REFERENCE = "ZUGOCAM";

const BATAS_JUMLAH_RIWAYAT = 50;

// ==========================================================
// VALIDASI KONFLIK DATABASE
// ==========================================================

// Memeriksa konflik unique constraint Prisma.
function merupakanKonflikUnik(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// ==========================================================
// SERIALISASI PENGIRIMAN
// ==========================================================

// Mengubah Decimal menjadi string untuk respons API.
function serialisasiPengiriman<
  T extends {
    shippingCost: Prisma.Decimal;
    insuranceCost: Prisma.Decimal;
  },
>(pengiriman: T) {
  return {
    ...pengiriman,

    shippingCost: pengiriman.shippingCost.toString(),

    insuranceCost: pengiriman.insuranceCost.toString(),
  };
}

// ==========================================================
// PEMETAAN STATUS PROVIDER
// ==========================================================

// Mengubah status asli Biteship menjadi status internal.
function petakanStatusPengiriman(
  statusProvider: string,
  statusSebelumnya: ShippingStatus,
): ShippingStatus {
  const status = statusProvider
    .trim()
    .toLowerCase()
    .replaceAll("_", "")
    .replaceAll("-", "");

  switch (status) {
    case "confirmed":
      return "BOOKED";

    case "scheduled":
    case "allocated":
    case "pickingup":
      return "PICKUP_SCHEDULED";

    case "picked":
      return "PICKED_UP";

    case "intransit":
    case "droppingoff":
    case "returnintransit":
    case "onhold":
      return "IN_TRANSIT";

    case "delivered":
      return "DELIVERED";

    case "returned":
      return "RETURNED";

    case "cancelled":
      return "CANCELLED";

    case "rejected":
    case "couriernotfound":
    case "disposed":
      return "FAILED";

    default:
      return statusSebelumnya;
  }
}

// ==========================================================
// VALIDASI LOKASI TUJUAN
// ==========================================================

// Mengubah kode pos menjadi bilangan bulat.
function konversiKodePos(kodePos: string): number {
  const hasil = Number(kodePos);

  if (
    !Number.isSafeInteger(hasil) ||
    hasil <= 0
  ) {
    throw new AppError(
      "Kode pos tujuan tidak valid.",
      422,
      "SHIPPING_POSTAL_CODE_INVALID",
    );
  }

  return hasil;
}

// Membuat alamat lengkap dari data Address.
function gabungkanAlamatPengiriman(
  alamat: AlamatPengguna,
): string {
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

// Membentuk lokasi tujuan dari alamat pelanggan.
function buatLokasiDariAlamat(
  alamat: AlamatPengguna,
): LokasiPengiriman {
  const dataUmum = {
    namaKontak: alamat.recipientName,
    nomorTelepon: alamat.phone,
    alamat: gabungkanAlamatPengiriman(alamat),

    ...(alamat.deliveryNote !== null
      ? {
          catatan: alamat.deliveryNote,
        }
      : {}),
  };

  // Mengutamakan area ID Biteship jika tersedia.
  if (alamat.biteshipAreaId) {
    return {
      ...dataUmum,
      areaId: alamat.biteshipAreaId,
    };
  }

  // Menggunakan kode pos sebagai fallback.
  return {
    ...dataUmum,
    postalCode: konversiKodePos(alamat.postalCode),
  };
}

// ==========================================================
// PEMETAAN BARANG PRODUK
// ==========================================================

// Mengubah produk database menjadi barang pengiriman.
function buatBarangDariProduk(
  produk: ProdukTersedia,
  quantity: number,
): BarangPengiriman {
  const berat = produk.weightGrams;

  if (
    berat === null ||
    !Number.isSafeInteger(berat) ||
    berat <= 0
  ) {
    throw new AppError(
      `Berat produk ${produk.name} belum dikonfigurasi.`,
      422,
      "SHIPPING_PRODUCT_WEIGHT_REQUIRED",
      {
        productId: produk.id,
      },
    );
  }

  const nilai = Number(produk.price.toString());

  if (
    !Number.isFinite(nilai) ||
    nilai < 0
  ) {
    throw new AppError(
      `Harga produk ${produk.name} tidak valid.`,
      422,
      "SHIPPING_PRODUCT_VALUE_INVALID",
    );
  }

  const barang: BarangPengiriman = {
    nama: produk.name,
    sku: produk.sku,
    nilai,
    berat,
    jumlah: quantity,
  };

  // Dimensi dikirim hanya jika seluruh data tersedia.
  const panjang = produk.lengthCm;
  const lebar = produk.widthCm;
  const tinggi = produk.heightCm;

  if (
    panjang !== null &&
    lebar !== null &&
    tinggi !== null &&
    panjang > 0 &&
    lebar > 0 &&
    tinggi > 0
  ) {
    barang.dimensi = {
      panjang,
      lebar,
      tinggi,
    };
  }

  return barang;
}

// ==========================================================
// PEMETAAN ITEM PESANAN
// ==========================================================

// Mengubah snapshot OrderItem menjadi barang pengiriman.
function buatBarangDariPesanan(
  pesanan: PesananPengiriman,
): BarangPengiriman[] {
  return pesanan.items.map((item) => {
    const berat =
      item.weightGrams ??
      item.product?.weightGrams ??
      null;

    if (
      berat === null ||
      !Number.isSafeInteger(berat) ||
      berat <= 0
    ) {
      throw new AppError(
        `Berat produk ${item.productName} belum tersedia.`,
        422,
        "SHIPPING_ORDER_ITEM_WEIGHT_REQUIRED",
        {
          orderItemId: item.id,
          productId: item.productId,
        },
      );
    }

    const nilai = Number(item.unitPrice.toString());

    if (!Number.isFinite(nilai) || nilai < 0) {
      throw new AppError(
        `Nilai produk ${item.productName} tidak valid.`,
        422,
        "SHIPPING_ORDER_ITEM_VALUE_INVALID",
      );
    }

    const barang: BarangPengiriman = {
      nama: item.productName,
      nilai,
      berat,
      jumlah: item.quantity,
    };

    if (item.product?.sku) {
      barang.sku = item.product.sku;
    }

    // Mengutamakan snapshot dimensi pesanan.
    // Data produk menjadi fallback.
    const panjang =
      item.lengthCm ?? item.product?.lengthCm ?? null;

    const lebar =
      item.widthCm ?? item.product?.widthCm ?? null;

    const tinggi =
      item.heightCm ?? item.product?.heightCm ?? null;

    if (
      panjang !== null &&
      lebar !== null &&
      tinggi !== null &&
      panjang > 0 &&
      lebar > 0 &&
      tinggi > 0
    ) {
      barang.dimensi = {
        panjang,
        lebar,
        tinggi,
      };
    }

    return barang;
  });
}

// ==========================================================
// PEMETAAN TUJUAN PESANAN
// ==========================================================

// Membuat lokasi tujuan berdasarkan snapshot pesanan.
function buatTujuanDariPesanan(
  pesanan: PesananPengiriman,
  input: BuatPengirimanSchemaInput,
): LokasiPengiriman {
  const areaId =
    input.destinationAreaId ??
    pesanan.destinationAreaId;

  const kodePos =
    input.destinationPostalCode ??
    pesanan.destinationPostalCode;

  const dataUmum = {
    namaKontak: pesanan.recipientName,
    nomorTelepon: pesanan.phone,
    alamat: pesanan.address,
  };

  if (areaId) {
    return {
      ...dataUmum,
      areaId,
    };
  }

  if (kodePos) {
    return {
      ...dataUmum,
      postalCode: konversiKodePos(kodePos),
    };
  }

  throw new AppError(
    "Area ID atau kode pos tujuan belum tersedia pada pesanan.",
    422,
    "SHIPPING_DESTINATION_REFERENCE_REQUIRED",
  );
}

// ==========================================================
// VALIDASI DAN PEMETAAN RIWAYAT
// ==========================================================

// Mengubah tanggal tracking provider menjadi Date yang valid.
function konversiWaktuTracking(
  waktu: string,
): Date {
  const hasil = new Date(waktu);

  if (Number.isNaN(hasil.getTime())) {
    return new Date();
  }

  return hasil;
}

// Membentuk identitas unik riwayat dalam satu batch.
function buatKunciRiwayatTracking(
  status: string,
  occurredAt: Date,
): string {
  return `${status}:${occurredAt.getTime()}`;
}

// ==========================================================
// SERVICE PENGIRIMAN
// ==========================================================

export class PengirimanService {
  constructor(
    private readonly repository: PengirimanRepository,
    private readonly provider: PengirimanProvider | null,
    private readonly konfigurasi: KonfigurasiPengiriman,
  ) {}

  // ========================================================
  // 1. MEMASTIKAN PROVIDER TERSEDIA
  // ========================================================

  // Menghentikan operasi ketika Biteship belum dikonfigurasi.
  private ambilProvider(): PengirimanProvider {
    if (this.provider === null) {
      throw new AppError(
        "Layanan pengiriman belum dikonfigurasi.",
        503,
        "SHIPPING_PROVIDER_UNAVAILABLE",
      );
    }

    return this.provider;
  }

  // ========================================================
  // 2. MENCARI AREA
  // ========================================================

  // Mencari area melalui Maps API Biteship.
  async cariArea(
    input: CariAreaPengirimanInput,
  ): Promise<AreaPengiriman[]> {
    const provider = this.ambilProvider();

    return provider.cariArea(input);
  }

  // ========================================================
  // 3. MEMBENTUK BARANG UNTUK CEK ONGKIR
  // ========================================================

  // Mengambil harga, berat, dan dimensi dari database.
  private async ambilBarangUntukTarif(
    input: CekTarifPengirimanSchemaInput,
  ): Promise<BarangPengiriman[]> {
    const productIds = input.items.map(
      (item) => item.productId,
    );

    const produk = await this.repository.ambilProdukAktif(
      productIds,
    );

    if (produk.length !== input.items.length) {
      throw new AppError(
        "Satu atau beberapa produk sudah tidak tersedia.",
        409,
        "SHIPPING_PRODUCT_UNAVAILABLE",
      );
    }

    const daftarProduk = new Map(
      produk.map((item) => [item.id, item] as const),
    );

    return input.items.map((item) => {
      const dataProduk = daftarProduk.get(item.productId);

      if (!dataProduk) {
        throw new AppError(
          "Produk tidak ditemukan.",
          404,
          "SHIPPING_PRODUCT_NOT_FOUND",
        );
      }

      if (dataProduk.stock < item.quantity) {
        throw new AppError(
          `Stok ${dataProduk.name} tidak mencukupi.`,
          409,
          "SHIPPING_PRODUCT_INSUFFICIENT_STOCK",
        );
      }

      return buatBarangDariProduk(
        dataProduk,
        item.quantity,
      );
    });
  }

  // ========================================================
  // 4. CEK ONGKOS KIRIM
  // ========================================================

  // Menghitung tarif untuk alamat dan keranjang pelanggan.
  async cekTarif(
    userId: string,
    input: CekTarifPengirimanSchemaInput,
  ): Promise<OpsiTarifPengiriman[]> {
    const provider = this.ambilProvider();

    // Memastikan alamat merupakan milik pelanggan.
    const alamat =
      await this.repository.cariAlamatMilikPengguna(
        userId,
        input.addressId,
      );

    if (!alamat) {
      throw new AppError(
        "Alamat tujuan tidak ditemukan.",
        404,
        "SHIPPING_ADDRESS_NOT_FOUND",
      );
    }

    // Mengambil barang dan nilai berdasarkan database.
    const barang = await this.ambilBarangUntukTarif(input);

    const tujuan = buatLokasiDariAlamat(alamat);

    const permintaan: CekTarifPengirimanInput = {
      asal: this.konfigurasi.asal,
      tujuan,
      kurir: input.couriers,
      barang,

      ...(input.insuranceValue !== undefined
        ? {
            nilaiAsuransi: input.insuranceValue,
          }
        : {}),
    };

    return provider.cekTarif(permintaan);
  }

  // ========================================================
  // 5. MEMERIKSA PENGIRIMAN SEBELUM BOOKING
  // ========================================================

  // Menghindari pemesanan Biteship berulang.
  private async periksaPengirimanSebelumnya(
    orderId: string,
    referenceId: string,
  ): Promise<PengirimanTersimpan | null> {
    const existing =
      await this.repository.cariPengirimanTerbaru(orderId);

    if (!existing) {
      return null;
    }

    if (existing.referenceId !== referenceId) {
      throw new AppError(
        "Pesanan sudah memiliki transaksi pengiriman.",
        409,
        "SHIPPING_ORDER_ALREADY_BOOKED",
      );
    }

    if (existing.providerOrderId !== null) {
      return existing;
    }

    if (existing.status === "FAILED") {
      return existing;
    }

    throw new AppError(
      "Hasil permintaan pengiriman sebelumnya belum dapat dipastikan. Periksa transaksi Biteship sebelum mencoba kembali.",
      409,
      "SHIPPING_REQUEST_OUTCOME_UNKNOWN",
    );
  }

  // ========================================================
  // 6. MEMERIKSA TARIF BOOKING
  // ========================================================

  // Memastikan layanan yang dipilih masih tersedia.
  private async validasiTarifBooking(
    pesanan: PesananPengiriman,
    tujuan: LokasiPengiriman,
    barang: BarangPengiriman[],
    input: BuatPengirimanSchemaInput,
  ): Promise<OpsiTarifPengiriman> {
    const provider = this.ambilProvider();

    const permintaan: CekTarifPengirimanInput = {
      asal: this.konfigurasi.asal,
      tujuan,

      kurir: [input.courierCompany],

      barang,

      ...(input.insuranceValue !== undefined
        ? {
            nilaiAsuransi: input.insuranceValue,
          }
        : {}),
    };

    const daftarTarif = await provider.cekTarif(permintaan);

    const kodeKurir = input.courierCompany.toLowerCase();
    const kodeLayanan = input.courierType.toLowerCase();

    const tarifDipilih = daftarTarif.find(
      (tarif) =>
        tarif.kodeKurir.toLowerCase() === kodeKurir &&
        tarif.kodeLayanan.toLowerCase() === kodeLayanan,
    );

    if (!tarifDipilih) {
      throw new AppError(
        "Layanan kurir yang dipilih sudah tidak tersedia.",
        409,
        "SHIPPING_COURIER_SERVICE_UNAVAILABLE",
      );
    }

    if (
      !Number.isFinite(tarifDipilih.totalBiaya) ||
      tarifDipilih.totalBiaya < 0
    ) {
      throw new AppError(
        "Tarif pengiriman dari provider tidak valid.",
        502,
        "SHIPPING_INVALID_PROVIDER_RATE",
      );
    }

    // Harga yang dibayar pelanggan harus sesuai dengan
    // biaya pengiriman yang tersimpan pada pesanan.
    const biayaPesanan = pesanan.shippingCost;

    const biayaProvider = new Prisma.Decimal(
      tarifDipilih.totalBiaya,
    );

    if (!biayaProvider.equals(biayaPesanan)) {
      throw new AppError(
        "Biaya pengiriman berubah. Perbarui tarif pada checkout sebelum melakukan booking.",
        409,
        "SHIPPING_RATE_CHANGED",
        {
          orderShippingCost: biayaPesanan.toString(),
          currentShippingCost: biayaProvider.toString(),
        },
      );
    }

    return tarifDipilih;
  }

  // ========================================================
  // 7. MEMBUAT DATA PENGIRIMAN AWAL
  // ========================================================

  // Menyimpan status awal sebelum request eksternal dikirim.
  private buatDataDraft(
    pesanan: PesananPengiriman,
    referenceId: string,
    input: BuatPengirimanSchemaInput,
    tujuan: LokasiPengiriman,
    tarif: OpsiTarifPengiriman,
  ): DataDraftPengiriman {
    return {
      orderId: pesanan.id,

      provider: PENYEDIA_PENGIRIMAN,

      referenceId,

      courierCompany: input.courierCompany,
      courierType: input.courierType,
      courierName: input.courierCompany,
      courierServiceName: tarif.namaLayanan,

      shippingCost: new Prisma.Decimal(
        tarif.totalBiaya,
      ),

      insuranceCost: new Prisma.Decimal(
        tarif.biayaAsuransi,
      ),

      status: "PENDING",

      providerStatus: "REQUESTING",

      originSnapshot:
        this.konfigurasi.asal as unknown as Prisma.InputJsonValue,

      destinationSnapshot:
        tujuan as unknown as Prisma.InputJsonValue,

      metadata: {
        application: "ZUGOCAM",
        orderNumber: pesanan.orderNumber,
      } satisfies Prisma.InputJsonObject,
    };
  }

  // ========================================================
  // 8. MEMBUAT DRAFT ATAU MEMULAI ULANG DRAFT GAGAL
  // ========================================================

  // Membuat record baru atau menggunakan kembali record FAILED.
  private async siapkanDraftPengiriman(
    pesanan: PesananPengiriman,
    referenceId: string,
    input: BuatPengirimanSchemaInput,
    tujuan: LokasiPengiriman,
    tarif: OpsiTarifPengiriman,
  ): Promise<PengirimanTersimpan> {
    const existing = await this.periksaPengirimanSebelumnya(
      pesanan.id,
      referenceId,
    );

    if (existing?.providerOrderId) {
      return existing;
    }

    const data = this.buatDataDraft(
      pesanan,
      referenceId,
      input,
      tujuan,
      tarif,
    );

    if (existing) {
      return this.repository.perbarui(existing.id, {
        providerOrderId: null,
        trackingId: null,
        waybillId: null,

        trackingUrl: null,
        labelUrl: null,

        driverName: null,
        driverPhone: null,
        driverPhotoUrl: null,
        driverPlateNumber: null,

        status: "PENDING",
        providerStatus: "REQUESTING",

        bookedAt: null,
        pickedUpAt: null,
        deliveredAt: null,
        cancelledAt: null,
        lastTrackedAt: null,

        courierCompany: input.courierCompany,
        courierType: input.courierType,
        courierName: input.courierCompany,
        courierServiceName: tarif.namaLayanan,

        shippingCost: data.shippingCost,
        insuranceCost: data.insuranceCost,

        originSnapshot: data.originSnapshot,
        destinationSnapshot: data.destinationSnapshot,
        metadata: data.metadata,
      });
    }

    try {
      return await this.repository.buatDraft(data);
    } catch (error: unknown) {
      // Menangani kemungkinan request booking bersamaan.
      if (merupakanKonflikUnik(error)) {
        const hasil =
          await this.repository.cariPengirimanBerdasarkanReferensi(
            referenceId,
          );

        if (hasil?.providerOrderId) {
          return hasil;
        }

        throw new AppError(
          "Pengiriman sedang dibuat oleh proses lain.",
          409,
          "SHIPPING_CREATION_CONFLICT",
        );
      }

      throw error;
    }
  }

  // ========================================================
  // 9. MENANGANI KEGAGALAN BOOKING
  // ========================================================

  // Menentukan apakah hasil request eksternal belum pasti.
  private hasilRequestBelumPasti(
    error: unknown,
  ): boolean {
    if (!(error instanceof BiteshipError)) {
      return true;
    }

    if (
      error.kind === "NETWORK" ||
      error.kind === "TIMEOUT"
    ) {
      return true;
    }

    if (
      error.kind === "HTTP" &&
      error.statusCode !== undefined &&
      error.statusCode >= 500
    ) {
      return true;
    }

    return false;
  }

  // Menyimpan kondisi kegagalan booking.
  private async tanganiKegagalanBooking(
    shippingId: string,
    error: unknown,
  ): Promise<never> {
    const hasilBelumPasti =
      this.hasilRequestBelumPasti(error);

    if (hasilBelumPasti) {
      await this.repository.perbarui(shippingId, {
        status: "PENDING",
        providerStatus: "REQUEST_OUTCOME_UNKNOWN",
      });

      throw new AppError(
        "Hasil pembuatan order pengiriman belum dapat dipastikan. Jangan mengirim ulang sebelum memeriksa dashboard Biteship.",
        503,
        "SHIPPING_CREATION_OUTCOME_UNKNOWN",
      );
    }

    await this.repository.perbarui(shippingId, {
      status: "FAILED",
      providerStatus: "CREATE_FAILED",
    });

    throw new AppError(
      "Biteship menolak pembuatan order pengiriman.",
      502,
      "SHIPPING_CREATION_FAILED",
      error instanceof BiteshipError
        ? {
            providerCode: error.providerCode ?? null,
          }
        : undefined,
    );
  }

  // ========================================================
  // 10. MEMBUAT ORDER PENGIRIMAN
  // ========================================================

  // Membuat pengiriman dari pesanan yang sudah diproses.
  async buat(
    input: BuatPengirimanSchemaInput,
  ) {
    const provider = this.ambilProvider();

    const pesanan =
      await this.repository.cariOrderUntukPengiriman(
        input.orderNumber,
      );

    if (!pesanan) {
      throw new AppError(
        "Pesanan tidak ditemukan.",
        404,
        "SHIPPING_ORDER_NOT_FOUND",
      );
    }

    // Booking hanya dilakukan setelah pesanan masuk tahap PROCESSING.
    if (pesanan.status !== "PROCESSING") {
      throw new AppError(
        "Pesanan belum siap untuk dikirim.",
        409,
        "SHIPPING_ORDER_NOT_READY",
      );
    }

    if (pesanan.items.length === 0) {
      throw new AppError(
        "Pesanan tidak memiliki item pengiriman.",
        422,
        "SHIPPING_ORDER_ITEMS_EMPTY",
      );
    }

    const referenceId =
      `${PREFIX_REFERENCE}-${pesanan.orderNumber}`;

    // Menghentikan proses jika pengiriman sudah pernah dibuat.
    const existing =
      await this.periksaPengirimanSebelumnya(
        pesanan.id,
        referenceId,
      );

    if (existing?.providerOrderId) {
      return serialisasiPengiriman(existing);
    }

    // Menyiapkan alamat tujuan dan snapshot produk.
    const tujuan = buatTujuanDariPesanan(
      pesanan,
      input,
    );

    const barang = buatBarangDariPesanan(pesanan);

    // Memastikan tarif masih sesuai dengan nilai checkout.
    const tarif = await this.validasiTarifBooking(
      pesanan,
      tujuan,
      barang,
      input,
    );

    // Menyimpan draft sebelum request Biteship.
    const draft = await this.siapkanDraftPengiriman(
      pesanan,
      referenceId,
      input,
      tujuan,
      tarif,
    );

    // Draft lama dengan hasil booking yang sudah berhasil
    // tidak boleh dikirim ulang.
    if (draft.providerOrderId) {
      return serialisasiPengiriman(draft);
    }

    // Membuat payload provider.
    const permintaan: BuatPengirimanInput = {
      referenceId,

      asal: this.konfigurasi.asal,
      tujuan,

      kurir: {
        perusahaan: input.courierCompany,
        jenisLayanan: input.courierType,
      },

      barang,

      jenisPengiriman: input.deliveryType,

      ...(input.deliveryDate !== undefined
        ? {
            tanggalPengiriman: input.deliveryDate,
          }
        : {}),

      ...(input.deliveryTime !== undefined
        ? {
            waktuPengiriman: input.deliveryTime,
          }
        : {}),

      ...(input.insuranceValue !== undefined
        ? {
            nilaiAsuransi: input.insuranceValue,
          }
        : {}),

      ...(input.collectionMethod !== undefined
        ? {
            metodePengambilan: input.collectionMethod,
          }
        : {}),

      ...(input.note !== undefined
        ? {
            catatan: input.note,
          }
        : {}),

      ...(this.konfigurasi.pengirimToko !== undefined
        ? {
            pengirimToko: this.konfigurasi.pengirimToko,
          }
        : {}),

      metadata: {
        application: "ZUGOCAM",
        orderId: pesanan.id,
        orderNumber: pesanan.orderNumber,
        shippingId: draft.id,
      },
    };

    // Request booking tidak menggunakan retry otomatis.
    let hasil: PengirimanDibuat;

    try {
      hasil = await provider.buatPengiriman(permintaan);
    } catch (error: unknown) {
      return this.tanganiKegagalanBooking(
        draft.id,
        error,
      );
    }

    if (!hasil.idPenyedia.trim()) {
      return this.tanganiKegagalanBooking(
        draft.id,
        new Error("Biteship tidak mengembalikan ID order."),
      );
    }

    const providerStatus = hasil.status ?? "confirmed";

    const status = petakanStatusPengiriman(
      providerStatus,
      "BOOKED",
    );

    // Menyimpan identitas order dari Biteship.
    const pengiriman = await this.repository.perbarui(
      draft.id,
      {
        providerOrderId: hasil.idPenyedia,

        trackingId: hasil.idTracking,
        waybillId: hasil.nomorResi,

        courierName: input.courierCompany,
        courierServiceName: input.courierType,

        driverName: hasil.kurir.namaDriver,
        driverPhone: hasil.kurir.teleponDriver,
        driverPhotoUrl: hasil.kurir.fotoDriver,
        driverPlateNumber: hasil.kurir.nomorKendaraan,

        trackingUrl: hasil.kurir.tautanTracking,

        status,
        providerStatus,

        bookedAt: new Date(),
      },
    );

    // Menyimpan status pertama dari Biteship.
    await this.repository.buatRiwayat({
      pengirimanId: pengiriman.id,
      status,
      providerStatus,
      description: "Order pengiriman berhasil dibuat di Biteship.",
      location: null,
      occurredAt: new Date(),
    });

    return serialisasiPengiriman(pengiriman);
  }

  // ========================================================
  // 11. DAFTAR PENGIRIMAN PELANGGAN
  // ========================================================

  // Mengambil daftar pengiriman berdasarkan pemilik.
  async daftar(
    userId: string,
    input: DaftarPengirimanQuery,
  ) {
    const filter: FilterDaftarPengiriman = {
      userId,

      skip: (input.page - 1) * input.limit,
      take: input.limit,

      ...(input.search !== undefined
        ? {
            search: input.search,
          }
        : {}),

      ...(input.status !== undefined
        ? {
            status: input.status,
          }
        : {}),
    };

    const hasil = await this.repository.daftar(filter);

    return {
      data: hasil.items.map(serialisasiPengiriman),

      meta: {
        page: input.page,
        limit: input.limit,
        totalItems: hasil.totalItems,
        totalPages: Math.ceil(
          hasil.totalItems / input.limit,
        ),
      },
    };
  }

  // ========================================================
  // 12. DAFTAR PENGIRIMAN ADMIN
  // ========================================================

  // Mengambil seluruh daftar pengiriman untuk administrator.
  async daftarAdmin(
    input: DaftarPengirimanQuery,
  ) {
    const hasil = await this.repository.daftar({
      skip: (input.page - 1) * input.limit,
      take: input.limit,

      ...(input.search !== undefined
        ? {
            search: input.search,
          }
        : {}),

      ...(input.status !== undefined
        ? {
            status: input.status,
          }
        : {}),
    });

    return {
      data: hasil.items.map(serialisasiPengiriman),

      meta: {
        page: input.page,
        limit: input.limit,
        totalItems: hasil.totalItems,
        totalPages: Math.ceil(
          hasil.totalItems / input.limit,
        ),
      },
    };
  }

  // ========================================================
  // 13. DETAIL PENGIRIMAN PELANGGAN
  // ========================================================

  async detail(
    userId: string,
    shippingId: string,
  ) {
    const pengiriman =
      await this.repository.cariDetailMilikPengguna(
        shippingId,
        userId,
      );

    if (!pengiriman) {
      throw new AppError(
        "Data pengiriman tidak ditemukan.",
        404,
        "SHIPPING_NOT_FOUND",
      );
    }

    return serialisasiPengiriman(pengiriman);
  }

  // ========================================================
  // 14. DETAIL PENGIRIMAN ADMIN
  // ========================================================

  async detailAdmin(
    shippingId: string,
  ) {
    const pengiriman =
      await this.repository.cariDetail(shippingId);

    if (!pengiriman) {
      throw new AppError(
        "Data pengiriman tidak ditemukan.",
        404,
        "SHIPPING_NOT_FOUND",
      );
    }

    return serialisasiPengiriman(pengiriman);
  }

  // ========================================================
  // 15. MENYIMPAN RIWAYAT TRACKING
  // ========================================================

  // Memeriksa dan menyimpan riwayat tanpa await di dalam loop.
  private async simpanRiwayatTracking(
    shippingId: string,
    riwayat: TrackingPengiriman["riwayat"],
  ): Promise<void> {
    // Mengambil sejumlah riwayat terbaru.
    const riwayatTerbaru = riwayat.slice(
      -BATAS_JUMLAH_RIWAYAT,
    );

    // Mengubah seluruh tanggal tracking.
    const daftarRiwayat = riwayatTerbaru.map((item) => {
      const occurredAt = konversiWaktuTracking(
        item.waktuPembaruan,
      );

      return {
        item,
        occurredAt,
      };
    });

    // Menghapus duplikasi pada batch yang sama.
    const riwayatUnik = [
      ...new Map(
        daftarRiwayat.map((data) => [
          buatKunciRiwayatTracking(
            data.item.status,
            data.occurredAt,
          ),
          data,
        ] as const),
      ).values(),
    ];

    // Memeriksa seluruh riwayat secara paralel.
    const hasilPemeriksaan = await Promise.all(
      riwayatUnik.map(async (data) => ({
        ...data,

        existing: await this.repository.cariRiwayat(
          shippingId,
          data.item.status,
          data.occurredAt,
        ),
      })),
    );

    // Mengambil hanya riwayat yang belum tersimpan.
    const riwayatBaru = hasilPemeriksaan.filter(
      (data) => data.existing === null,
    );

    // Menyimpan seluruh riwayat baru secara paralel.
    await Promise.all(
      riwayatBaru.map((data) => {
        const status = petakanStatusPengiriman(
          data.item.status,
          "IN_TRANSIT",
        );

        return this.repository.buatRiwayat({
          pengirimanId: shippingId,
          status,
          providerStatus: data.item.status,
          description: data.item.catatan,
          location: null,
          occurredAt: data.occurredAt,
        });
      }),
    );
  }

  // ========================================================
  // 16. MEMPERBARUI DATA TRACKING
  // ========================================================

  private async perbaruiDariTracking(
    pengiriman: PengirimanTersimpan,
    tracking: TrackingPengiriman,
  ) {
    const status = petakanStatusPengiriman(
      tracking.status,
      pengiriman.status,
    );

    const sekarang = new Date();

    const data: Prisma.PengirimanUncheckedUpdateInput = {
      status,
      providerStatus: tracking.status,

      trackingId: tracking.idTracking,
      waybillId: tracking.nomorResi,

      trackingUrl: tracking.tautanTracking,

      driverName: tracking.kurir.namaDriver,
      driverPhone: tracking.kurir.teleponDriver,
      driverPhotoUrl: tracking.kurir.fotoDriver,
      driverPlateNumber: tracking.kurir.nomorKendaraan,

      lastTrackedAt: sekarang,
    };

    if (
      status === "DELIVERED" &&
      pengiriman.deliveredAt === null
    ) {
      data.deliveredAt = sekarang;
    }

    if (
      status === "CANCELLED" &&
      pengiriman.cancelledAt === null
    ) {
      data.cancelledAt = sekarang;
    }

    if (
      status === "PICKED_UP" &&
      pengiriman.pickedUpAt === null
    ) {
      data.pickedUpAt = sekarang;
    }

    const hasil = await this.repository.perbarui(
      pengiriman.id,
      data,
    );

    await this.simpanRiwayatTracking(
      pengiriman.id,
      tracking.riwayat,
    );

    return hasil;
  }

  // ========================================================
  // 17. TRACKING PELANGGAN
  // ========================================================

  // Mengambil tracking terbaru untuk pelanggan.
  async lacak(
    userId: string,
    shippingId: string,
  ) {
    const provider = this.ambilProvider();

    const pengiriman =
      await this.repository.cariDetailMilikPengguna(
        shippingId,
        userId,
      );

    if (!pengiriman) {
      throw new AppError(
        "Data pengiriman tidak ditemukan.",
        404,
        "SHIPPING_NOT_FOUND",
      );
    }

    if (!pengiriman.trackingId) {
      throw new AppError(
        "Nomor tracking belum tersedia.",
        409,
        "SHIPPING_TRACKING_NOT_AVAILABLE",
      );
    }

    const tracking = await provider.lacakPengiriman(
      pengiriman.trackingId,
    );

    const hasil = await this.perbaruiDariTracking(
      pengiriman,
      tracking,
    );

    return serialisasiPengiriman(hasil);
  }

  // ========================================================
  // 18. TRACKING ADMIN
  // ========================================================

  async lacakAdmin(
    shippingId: string,
  ) {
    const provider = this.ambilProvider();

    const pengiriman =
      await this.repository.cariDetail(shippingId);

    if (!pengiriman) {
      throw new AppError(
        "Data pengiriman tidak ditemukan.",
        404,
        "SHIPPING_NOT_FOUND",
      );
    }

    if (!pengiriman.trackingId) {
      throw new AppError(
        "Nomor tracking belum tersedia.",
        409,
        "SHIPPING_TRACKING_NOT_AVAILABLE",
      );
    }

    const tracking = await provider.lacakPengiriman(
      pengiriman.trackingId,
    );

    const hasil = await this.perbaruiDariTracking(
      pengiriman,
      tracking,
    );

    return serialisasiPengiriman(hasil);
  }

  // ========================================================
  // 19. MEMBATALKAN PENGIRIMAN
  // ========================================================

  async batalkan(
    shippingId: string,
    input: BatalkanPengirimanInput,
  ) {
    const provider = this.ambilProvider();

    const pengiriman =
      await this.repository.cariDetail(shippingId);

    if (!pengiriman) {
      throw new AppError(
        "Data pengiriman tidak ditemukan.",
        404,
        "SHIPPING_NOT_FOUND",
      );
    }

    if (!pengiriman.providerOrderId) {
      throw new AppError(
        "Pengiriman belum memiliki order pada provider.",
        409,
        "SHIPPING_PROVIDER_ORDER_NOT_FOUND",
      );
    }

    const statusBisaDibatalkan: ShippingStatus[] = [
      "PENDING",
      "BOOKED",
      "PICKUP_SCHEDULED",
    ];

    if (!statusBisaDibatalkan.includes(pengiriman.status)) {
      throw new AppError(
        "Pengiriman tidak dapat dibatalkan pada status saat ini.",
        409,
        "SHIPPING_CANNOT_BE_CANCELLED",
      );
    }

    // Mengirim permintaan pembatalan kepada Biteship.
    await provider.batalkanPengiriman(
      pengiriman.providerOrderId,
    );

    const sekarang = new Date();

    const deskripsi =
      input.reason ??
      "Pengiriman dibatalkan oleh administrator.";

    const hasil = await this.repository.perbarui(
      shippingId,
      {
        status: "CANCELLED",
        providerStatus: "cancelled",
        cancelledAt: sekarang,
      },
    );

    await this.repository.buatRiwayat({
      pengirimanId: shippingId,
      status: "CANCELLED",
      providerStatus: "cancelled",
      description: deskripsi,
      location: null,
      occurredAt: sekarang,
    });

    return serialisasiPengiriman(hasil);
  }
}

// ==========================================================
// EXPORT SERVICE
// ==========================================================

export default PengirimanService;
