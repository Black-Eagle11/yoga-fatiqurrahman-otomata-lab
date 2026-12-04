import "dotenv/config";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../src/generated/prisma/client.js";

import { env } from "../src/config/environment.js";

// Membuat koneksi khusus untuk proses seed.
const adapter = new PrismaMariaDb({
  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  user: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,
  connectionLimit: 5,
});

// Membuat Prisma Client menggunakan MariaDB adapter.
const prisma = new PrismaClient({
  adapter,
});

// Menjalankan seluruh proses seed database.
async function seed(): Promise<void> {
  // Data yang dibuat merupakan fixture untuk pengembangan.
  if (env.NODE_ENV === "production") {
    throw new Error(
      "Seed data demo tidak boleh dijalankan di environment production.",
    );
  }

  console.info("Memulai seed database ZUGOCAM...");

  // Seluruh proses seed dijalankan dalam satu transaksi.
  const hasil = await prisma.$transaction(async (transaction) => {
    // Membuat kategori kamera.
    const kategoriKamera = await transaction.category.upsert({
      where: {
        slug: "kamera",
      },
      update: {},
      create: {
        name: "Kamera",
        slug: "kamera",
        description: "Koleksi kamera digital ZUGOCAM.",
      },
    });

    // Membuat kategori lensa.
    const kategoriLensa = await transaction.category.upsert({
      where: {
        slug: "lensa",
      },
      update: {},
      create: {
        name: "Lensa",
        slug: "lensa",
        description: "Koleksi lensa fotografi.",
      },
    });

    // Membuat kategori aksesori.
    const kategoriAksesori = await transaction.category.upsert({
      where: {
        slug: "aksesori",
      },
      update: {},
      create: {
        name: "Aksesori",
        slug: "aksesori",
        description: "Aksesori kamera dan fotografi.",
      },
    });

    // Membuat produk demo kamera.
    await transaction.product.upsert({
      where: {
        slug: "kamera-demo-mirrorless",
      },
      update: {},
      create: {
        name: "Kamera Demo Mirrorless",
        slug: "kamera-demo-mirrorless",
        sku: "DEMO-CAM-001",
        brand: "Demo",
        description: "Produk contoh untuk pengujian aplikasi ZUGOCAM.",
        price: "8500000",
        stock: 10,
        category: {
          connect: {
            id: kategoriKamera.id,
          },
        },
        specifications: {
          sensor: "APS-C",
          resolution: "24 MP",
          video: "4K",
          connectivity: ["Wi-Fi", "Bluetooth"],
        },
        isFeatured: true,
        isActive: true,
      },
    });

    // Membuat produk demo lensa.
    await transaction.product.upsert({
      where: {
        slug: "lensa-demo-prime",
      },
      update: {},
      create: {
        name: "Lensa Demo Prime",
        slug: "lensa-demo-prime",
        sku: "DEMO-LENS-001",
        brand: "Demo",
        description: "Produk contoh lensa untuk pengujian aplikasi.",
        price: "2500000",
        stock: 15,
        category: {
          connect: {
            id: kategoriLensa.id,
          },
        },
        specifications: {
          focalLength: "50mm",
          aperture: "f/1.8",
          mount: "Demo Mount",
        },
        isActive: true,
      },
    });

    // Membuat produk demo tripod.
    await transaction.product.upsert({
      where: {
        slug: "aksesori-demo-tripod",
      },
      update: {},
      create: {
        name: "Tripod Demo Kamera",
        slug: "aksesori-demo-tripod",
        sku: "DEMO-ACC-001",
        brand: "Demo",
        description: "Produk contoh aksesori untuk pengujian aplikasi.",
        price: "450000",
        stock: 20,
        category: {
          connect: {
            id: kategoriAksesori.id,
          },
        },
        specifications: {
          material: "Aluminium",
          type: "Tripod",
        },
        isActive: true,
      },
    });

    // Membuat artikel demo.
    await transaction.article.upsert({
      where: {
        slug: "mengenal-kamera-digital",
      },
      update: {},
      create: {
        title: "Mengenal Kamera Digital",
        slug: "mengenal-kamera-digital",
        excerpt: "Panduan dasar mengenal kamera digital.",
        content:
          "Artikel demo ZUGOCAM. Isi konten ini dapat diganti melalui pengelolaan artikel.",
        category: "Panduan Fotografi",
        author: "ZUGOCAM",
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });

    return {
      categories: 3,
      products: 3,
      articles: 1,
    };
  });

  console.info("Seed ZUGOCAM berhasil diselesaikan.");

  console.info("Kategori:", hasil.categories);

  console.info("Produk demo:", hasil.products);

  console.info("Artikel demo:", hasil.articles);
}

// Menjalankan seed menggunakan top-level await.
try {
  await seed();
} catch (error: unknown) {
  console.error("Seed database gagal:", error);

  process.exitCode = 1;
} finally {
  // Memastikan koneksi database selalu ditutup.
  await prisma.$disconnect();
}
