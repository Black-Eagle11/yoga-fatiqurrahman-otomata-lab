
import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type {
  PerbandinganProdukQueryInput,
} from "./perbandingan-produk.schema.js";

// ==========================================================
// PILIHAN DATA PRODUK
// ==========================================================

const PILIHAN_PRODUK_PERBANDINGAN = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  brand: true,
  description: true,

  price: true,
  stock: true,

  imageUrl: true,
  gallery: true,
  specifications: true,

  weightGrams: true,

  lengthCm: true,
  widthCm: true,
  heightCm: true,

  warrantyDurationDays: true,

  isFeatured: true,
  isActive: true,

  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
    },
  },

  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

// ==========================================================
// TIPE DATA PRODUK
// ==========================================================

type ProdukPerbandingan = Prisma.ProductGetPayload<{
  select: typeof PILIHAN_PRODUK_PERBANDINGAN;
}>;

// ==========================================================
// TIPE NILAI PERBANDINGAN
// ==========================================================

type NilaiPerbandingan = Prisma.JsonValue;

interface BarisPerbandingan {
  key: string;
  label: string;
  values: NilaiPerbandingan[];
}

// ==========================================================
// TIPE SPESIFIKASI PRODUK
// ==========================================================

type SpesifikasiProduk = {
  [key: string]: Prisma.JsonValue;
};

// ==========================================================
// SERVICE PERBANDINGAN PRODUK
// ==========================================================

export class PerbandinganProdukService {
  constructor(
    private readonly database: PrismaClient,
  ) {}

  // ========================================================
  // 1. MENGAMBIL SPESIFIKASI PRODUK
  // ========================================================

  private ambilSpesifikasi(
    specifications: Prisma.JsonValue | null,
  ): SpesifikasiProduk {
    // Spesifikasi harus berupa JSON object.
    if (
      specifications !== null &&
      typeof specifications === "object" &&
      !Array.isArray(specifications)
    ) {
      return specifications as SpesifikasiProduk;
    }

    return {};
  }

  // ========================================================
  // 2. NORMALISASI LABEL SPESIFIKASI
  // ========================================================

  private normalisasiLabelSpesifikasi(
    key: string,
  ): string {
    return key
      // Memisahkan format camelCase.
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")

      // Mengubah underscore dan tanda hubung menjadi spasi.
      .replace(/[_-]+/g, " ")

      // Menghapus spasi berlebih.
      .replace(/\s+/g, " ")

      .trim();
  }

  // ========================================================
  // 3. SERIALISASI DATA PRODUK
  // ========================================================

  private serialisasiProduk(
    produk: ProdukPerbandingan,
  ) {
    return {
      id: produk.id,

      name: produk.name,

      slug: produk.slug,

      sku: produk.sku,

      brand: produk.brand,

      description: produk.description,

      // Decimal Prisma diubah menjadi string.
      price: produk.price.toString(),

      stock: produk.stock,

      isAvailable: produk.stock > 0,

      imageUrl: produk.imageUrl,

      gallery: produk.gallery,

      specifications: produk.specifications,

      weightGrams: produk.weightGrams,

      dimensions: {
        lengthCm: produk.lengthCm,
        widthCm: produk.widthCm,
        heightCm: produk.heightCm,
      },

      warrantyDurationDays:
        produk.warrantyDurationDays,

      isFeatured: produk.isFeatured,

      category: {
        id: produk.category.id,

        name: produk.category.name,

        slug: produk.category.slug,
      },

      createdAt: produk.createdAt.toISOString(),

      updatedAt: produk.updatedAt.toISOString(),
    };
  }

  // ========================================================
  // 4. MEMBENTUK BARIS PERBANDINGAN DASAR
  // ========================================================

  private buatBarisDasar(
    products: readonly ProdukPerbandingan[],
  ): BarisPerbandingan[] {
    return [
      {
        key: "sku",
        label: "SKU",

        values: products.map(
          (produk) => produk.sku,
        ),
      },

      {
        key: "brand",
        label: "Merek",

        values: products.map(
          (produk) => produk.brand,
        ),
      },

      {
        key: "category",
        label: "Kategori",

        values: products.map(
          (produk) => produk.category.name,
        ),
      },

      {
        key: "description",
        label: "Deskripsi",

        values: products.map(
          (produk) => produk.description,
        ),
      },

      {
        key: "price",
        label: "Harga",

        values: products.map(
          (produk) => produk.price.toString(),
        ),
      },

      {
        key: "stock",
        label: "Stok",

        values: products.map(
          (produk) => produk.stock,
        ),
      },

      {
        key: "isAvailable",
        label: "Ketersediaan",

        values: products.map(
          (produk) => produk.stock > 0,
        ),
      },

      {
        key: "weightGrams",
        label: "Berat (gram)",

        values: products.map(
          (produk) => produk.weightGrams,
        ),
      },

      {
        key: "lengthCm",
        label: "Panjang (cm)",

        values: products.map(
          (produk) => produk.lengthCm,
        ),
      },

      {
        key: "widthCm",
        label: "Lebar (cm)",

        values: products.map(
          (produk) => produk.widthCm,
        ),
      },

      {
        key: "heightCm",
        label: "Tinggi (cm)",

        values: products.map(
          (produk) => produk.heightCm,
        ),
      },

      {
        key: "warrantyDurationDays",
        label: "Masa Garansi (hari)",

        values: products.map(
          (produk) => produk.warrantyDurationDays,
        ),
      },

      {
        key: "isFeatured",
        label: "Produk Unggulan",

        values: products.map(
          (produk) => produk.isFeatured,
        ),
      },
    ];
  }

  // ========================================================
  // 5. MEMBENTUK BARIS SPESIFIKASI DINAMIS
  // ========================================================

  private buatBarisSpesifikasi(
    products: readonly ProdukPerbandingan[],
  ): BarisPerbandingan[] {
    // Mengambil spesifikasi seluruh produk.
    const daftarSpesifikasi = products.map(
      (produk) =>
        this.ambilSpesifikasi(
          produk.specifications,
        ),
    );

    // Mengumpulkan semua nama spesifikasi.
    const daftarKey = [
      ...new Set(
        daftarSpesifikasi.flatMap(
          (spesifikasi) =>
            Object.keys(spesifikasi),
        ),
      ),
    ].sort((a, b) => a.localeCompare(b));

    // Membuat satu baris untuk setiap spesifikasi.
    return daftarKey.map((key) => ({
      key: `specifications.${key}`,

      label: this.normalisasiLabelSpesifikasi(key),

      values: daftarSpesifikasi.map(
        (spesifikasi) =>
          spesifikasi[key] ?? null,
      ),
    }));
  }

  // ========================================================
  // 6. MEMBENTUK MATRIKS PERBANDINGAN
  // ========================================================

  private buatMatriksPerbandingan(
    products: readonly ProdukPerbandingan[],
  ) {
    const barisDasar = this.buatBarisDasar(
      products,
    );

    const barisSpesifikasi =
      this.buatBarisSpesifikasi(products);

    return {
      columns: products.map((produk) => ({
        productId: produk.id,
        productName: produk.name,
      })),

      rows: [
        ...barisDasar,
        ...barisSpesifikasi,
      ],
    };
  }

  // ========================================================
  // 7. MEMBANDINGKAN PRODUK
  // ========================================================

  async bandingkan(
    input: PerbandinganProdukQueryInput,
  ) {
    // Mengambil produk aktif dari database.
    // Kategori produk juga harus aktif.
    const products =
      await this.database.product.findMany({
        where: {
          id: {
            in: input.ids,
          },

          isActive: true,

          category: {
            is: {
              isActive: true,
            },
          },
        },

        select: PILIHAN_PRODUK_PERBANDINGAN,
      });

    // Membuat pemetaan berdasarkan ID produk.
    const produkBerdasarkanId = new Map(
      products.map((produk) => [
        produk.id,
        produk,
      ]),
    );

    // Memastikan seluruh produk ditemukan.
    const produkTidakDitemukan = input.ids.filter(
      (productId) =>
        !produkBerdasarkanId.has(productId),
    );

    if (produkTidakDitemukan.length > 0) {
      throw new AppError(
        "Satu atau lebih produk tidak ditemukan atau sudah tidak tersedia.",
        404,
        "COMPARISON_PRODUCTS_NOT_FOUND",
        {
          productIds: produkTidakDitemukan,
        },
      );
    }

    // Mempertahankan urutan sesuai permintaan pengguna.
    const productsOrdered = input.ids.map(
      (productId) => {
        const produk =
          produkBerdasarkanId.get(productId);

        if (!produk) {
          throw new AppError(
            "Produk tidak ditemukan.",
            404,
            "COMPARISON_PRODUCT_NOT_FOUND",
          );
        }

        return produk;
      },
    );

    // Menyiapkan data produk untuk frontend.
    const dataProduk = productsOrdered.map(
      (produk) =>
        this.serialisasiProduk(produk),
    );

    // Membentuk matriks perbandingan.
    const matriksPerbandingan =
      this.buatMatriksPerbandingan(
        productsOrdered,
      );

    return {
      productIds: input.ids,

      products: dataProduk,

      comparison: matriksPerbandingan,

      meta: {
        productCount: productsOrdered.length,

        availableCount:
          productsOrdered.filter(
            (produk) => produk.stock > 0,
          ).length,

        unavailableCount:
          productsOrdered.filter(
            (produk) => produk.stock <= 0,
          ).length,
      },
    };
  }
}

export default PerbandinganProdukService;
