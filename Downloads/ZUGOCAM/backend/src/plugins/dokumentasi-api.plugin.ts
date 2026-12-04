
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import fp from "fastify-plugin";

import type { FastifyPluginAsync } from "fastify";

// ==========================================================
// INFORMASI API
// ==========================================================

// Mengatur identitas dan deskripsi REST API ZUGOCAM.
const INFORMASI_API = {
  JUDUL: "ZUGOCAM API",
  VERSI: "1.0.0",

  DESKRIPSI: `
    REST API untuk platform e-commerce ZUGOCAM.

    API menyediakan layanan autentikasi, pengelolaan pengguna,
    katalog produk, kategori, pencarian, perbandingan produk,
    keranjang belanja, wishlist, checkout, manajemen stok,
    pesanan, retur dan refund, ulasan produk, pembayaran,
    pembayaran QRIS manual, pengiriman, promosi, klaim garansi,
    artikel, FAQ, newsletter, dashboard administrator, dan asisten AI.

    FITUR PELANGGAN

    Fitur pelanggan mencakup:
    - Registrasi, login, logout, dan pengelolaan akun.
    - Pengelolaan profil dan alamat pengiriman.
    - Pencarian dan perbandingan produk kamera.
    - Penyimpanan produk favorit melalui wishlist.
    - Pengelolaan keranjang dan proses checkout.
    - Pembuatan pesanan dan pemilihan metode pembayaran.
    - Pengambilan instruksi pembayaran QRIS.
    - Penampilan gambar QRIS merchant dan nominal pembayaran.
    - Pemeriksaan batas waktu pembayaran.
    - Pelacakan status pembayaran dan pesanan.
    - Pelacakan status pengiriman.
    - Pengajuan retur dan permintaan pengembalian dana.
    - Pengunggahan lampiran pendukung permintaan retur.
    - Pemeriksaan status permintaan retur dan refund.
    - Pemberian ulasan setelah pesanan selesai.
    - Pengajuan klaim garansi.
    - Akses artikel dan informasi FAQ.
    - Pendaftaran newsletter.
    - Penggunaan asisten AI Eza.

    FITUR ADMINISTRATOR

    Fitur administrator mencakup:
    - Pengelolaan katalog produk dan kategori.
    - Pengelolaan stok dan riwayat pergerakan stok.
    - Pengelolaan pesanan pelanggan.
    - Pemeriksaan dan pengelolaan permintaan retur.
    - Persetujuan atau penolakan permintaan retur.
    - Pencatatan penerimaan dan pemeriksaan barang retur.
    - Pencatatan hasil pemrosesan refund.
    - Moderasi dan publikasi ulasan produk.
    - Pengelolaan promosi dan kode promo.
    - Pengelolaan dashboard operasional.
    - Pengelolaan pengiriman.
    - Pengelolaan klaim garansi.
    - Pengelolaan artikel dan FAQ.
    - Pengelolaan konfigurasi QRIS merchant.
    - Pengunggahan dan pembaruan gambar QRIS merchant.
    - Pengaturan instruksi pembayaran QRIS.
    - Aktivasi dan penonaktifan metode pembayaran QRIS.
    - Verifikasi transaksi pembayaran QRIS secara manual.

    METODE PEMBAYARAN

    Metode pembayaran yang didukung:
    - MIDTRANS untuk pemrosesan pembayaran melalui penyedia.
    - QRIS_MANUAL menggunakan QRIS statis merchant.
    - TRANSFER_MANUAL melalui verifikasi administrator.
    - COD untuk pembayaran ketika pesanan diterima.

    PEMBAYARAN QRIS MANUAL

    Alur pembayaran QRIS:
    - Administrator mengunggah gambar QRIS merchant.
    - Administrator mengatur informasi dan instruksi merchant.
    - Pelanggan memilih QRIS pada proses checkout.
    - Backend membuat pesanan dan reservasi stok.
    - Pelanggan mengambil instruksi pembayaran QRIS.
    - Pelanggan melakukan pembayaran melalui aplikasi pembayaran.
    - Administrator memeriksa transaksi melalui aplikasi atau dashboard merchant.
    - Administrator mengonfirmasi pembayaran melalui endpoint verifikasi.
    - Pembayaran dan pesanan diperbarui secara transaksional.

    Gambar bukti pembayaran dari pelanggan tidak secara otomatis
    dianggap sebagai bukti transaksi yang telah diterima.

    INTEGRASI EKSTERNAL

    Integrasi eksternal mencakup:
    - Midtrans untuk pembayaran dan notifikasi transaksi.
    - Biteship untuk pengiriman dan pelacakan paket.
    - Penyimpanan file melalui StorageProvider.

    KEAMANAN API

    Autentikasi menggunakan JWT melalui HttpOnly Cookie
    dengan nama zugocam_token.

    Backend memverifikasi token melalui cookie
    dan menerapkan pemeriksaan autentikasi serta otorisasi
    pada endpoint yang memerlukan perlindungan.

    Endpoint konfigurasi dan verifikasi pembayaran QRIS
    hanya dapat diakses oleh administrator yang berwenang.

    Seluruh endpoint utama aplikasi menggunakan prefix /api/v1.
  `.trim(),
} as const;

// ==========================================================
// KONFIGURASI SWAGGER UI
// ==========================================================

// Mengatur alamat dan tampilan Swagger UI.
const KONFIGURASI_SWAGGER_UI = {
  PREFIX: "/documentation",
  EKSPANSI_DOKUMENTASI: "list",
} as const;

// ==========================================================
// TAG DOKUMENTASI
// ==========================================================

// Mengelompokkan endpoint berdasarkan modul bisnis.
const TAG_DOKUMENTASI = [
  // 1. Sistem.
  {
    name: "Sistem",
    description:
      "Informasi aplikasi, pemeriksaan kesehatan, dan kesiapan layanan.",
  },

  // 2. Autentikasi dan pengguna.
  {
    name: "Autentikasi",
    description:
      "Registrasi, login, logout, dan pengelolaan autentikasi pengguna.",
  },
  {
    name: "Pengguna",
    description:
      "Pengelolaan profil, alamat, dan informasi akun pengguna.",
  },

  // 3. Produk dan kategori.
  {
    name: "Produk",
    description:
      "Katalog produk kamera, perlengkapan, dan informasi produk.",
  },
  {
    name: "Admin - Produk",
    description:
      "Pengelolaan katalog, stok, harga, dan gambar produk oleh administrator.",
  },
  {
    name: "Kategori",
    description:
      "Katalog kategori dan pengelompokan produk.",
  },
  {
    name: "Admin - Kategori",
    description:
      "Pengelolaan kategori produk oleh administrator.",
  },

  // 4. Pencarian dan perbandingan.
  {
    name: "Pencarian",
    description:
      "Pencarian produk, saran pencarian, dan informasi katalog.",
  },
  {
    name: "Perbandingan Produk",
    description:
      "Membandingkan dua sampai empat produk berdasarkan harga, merek, kategori, stok, dimensi, masa garansi, dan spesifikasi produk.",
  },

  // 5. Keranjang, wishlist, dan checkout.
  {
    name: "Keranjang",
    description:
      "Pengelolaan keranjang belanja pelanggan, penambahan produk, perubahan kuantitas, dan penghapusan item.",
  },
  {
    name: "Wishlist",
    description:
      "Pengelolaan daftar produk favorit pelanggan, penambahan produk, pengambilan wishlist, penghapusan item, dan pengosongan wishlist.",
  },
  {
    name: "Checkout",
    description:
      "Ringkasan checkout, validasi keranjang, pemeriksaan ketersediaan stok, perhitungan tarif pengiriman, pemilihan metode pembayaran, dan pembuatan pesanan pelanggan.",
  },

  // 6. Stok.
  {
    name: "Admin - Stok",
    description:
      "Pengelolaan persediaan produk, penyesuaian stok, reservasi stok, dan riwayat pergerakan stok oleh administrator.",
  },

  // 7. Pesanan.
  {
    name: "Pesanan",
    description:
      "Pembuatan, pemeriksaan, pembatalan, dan riwayat pesanan pelanggan.",
  },
  {
    name: "Admin - Pesanan",
    description:
      "Pengelolaan pesanan, pemeriksaan transaksi, validasi pembayaran, dan pembaruan status pesanan.",
  },

  // 8. Retur dan refund.
  {
    name: "Retur dan Refund",
    description:
      "Pengajuan retur, pemeriksaan status permintaan, pembatalan permintaan retur, pengelolaan lampiran, dan informasi pengembalian dana pelanggan.",
  },
  {
    name: "Admin - Retur dan Refund",
    description:
      "Pengelolaan permintaan retur pelanggan, persetujuan atau penolakan retur, penerimaan dan pemeriksaan barang, serta pencatatan hasil refund.",
  },

  // 9. Ulasan.
  {
    name: "Ulasan",
    description:
      "Pengambilan ulasan produk, pembuatan ulasan berdasarkan pesanan yang telah selesai, perubahan ulasan milik pelanggan, dan penghapusan ulasan.",
  },
  {
    name: "Admin - Ulasan",
    description:
      "Pengelolaan ulasan produk oleh administrator, termasuk pemeriksaan detail, moderasi publikasi, perubahan status publikasi, dan penghapusan ulasan.",
  },

  // 10. Pembayaran.
  {
    name: "Pembayaran",
    description:
      "Pembuatan transaksi pembayaran, pengambilan informasi pembayaran, dan pemeriksaan status pembayaran.",
  },
  {
    name: "Webhook Pembayaran",
    description:
      "Penerimaan dan pemrosesan notifikasi transaksi dari Midtrans.",
  },
  {
    name: "Pembayaran QRIS",
    description:
      "Pengambilan konfigurasi QRIS merchant dan instruksi pembayaran QRIS manual untuk pelanggan.",
  },
  {
    name: "Admin - Pembayaran QRIS",
    description:
      "Pengelolaan konfigurasi QRIS merchant, pengunggahan gambar QRIS, pembaruan instruksi pembayaran, aktivasi QRIS, dan verifikasi transaksi QRIS oleh administrator.",
  },

  // 11. Promo.
  {
    name: "Promo",
    description:
      "Daftar promosi publik dan validasi kode promo pelanggan.",
  },
  {
    name: "Admin - Promo",
    description:
      "Pembuatan, pengelolaan, pembaruan, dan penonaktifan promo.",
  },

  // 12. Dashboard.
  {
    name: "Admin - Dashboard",
    description:
      "Statistik, ringkasan transaksi, dan informasi operasional toko.",
  },

  // 13. Artikel dan FAQ.
  {
    name: "Artikel",
    description:
      "Informasi artikel, kategori artikel, dan konten publik.",
  },
  {
    name: "FAQ",
    description:
      "Daftar pertanyaan yang sering diajukan, kategori FAQ, serta informasi jawaban untuk pelanggan.",
  },
  {
    name: "Admin - FAQ",
    description:
      "Pengelolaan FAQ oleh administrator, termasuk pembuatan, pembaruan, publikasi, pengarsipan, dan penghapusan informasi FAQ.",
  },

  // 14. Newsletter.
  {
    name: "Newsletter",
    description:
      "Pengelolaan langganan dan pendaftaran newsletter.",
  },

  // 15. Pengiriman.
  {
    name: "Pengiriman",
    description:
      "Pencarian area, perhitungan ongkos kirim, detail pengiriman, dan pelacakan paket.",
  },
  {
    name: "Admin - Pengiriman",
    description:
      "Pembuatan, pemeriksaan, pembatalan, dan pengelolaan pengiriman administrator.",
  },
  {
    name: "Webhook Pengiriman",
    description:
      "Penerimaan dan pemrosesan pembaruan status pengiriman dari Biteship.",
  },

  // 16. Klaim garansi.
  {
    name: "Klaim Garansi",
    description:
      "Pengajuan, pemeriksaan, pembatalan, dan pengelolaan klaim garansi pelanggan.",
  },
  {
    name: "Admin - Klaim Garansi",
    description:
      "Pemeriksaan klaim, perubahan status, keputusan, dan penyelesaian klaim garansi.",
  },

  // 17. Asisten AI.
  {
    name: "Asisten AI",
    description:
      "Layanan percakapan dan bantuan kecerdasan buatan Eza untuk pengguna ZUGOCAM.",
  },
] as const;

// ==========================================================
// KONFIGURASI OPENAPI
// ==========================================================

// Mendefinisikan spesifikasi OpenAPI dan mekanisme autentikasi.
const KONFIGURASI_OPENAPI = {
  VERSI: "3.1.0",

  SECURITY_SCHEMES: {
    cookieAuth: {
      type: "apiKey",
      in: "cookie",
      name: "zugocam_token",
      description:
        "Autentikasi menggunakan JWT melalui cookie zugocam_token. Cookie dikirim otomatis oleh browser pada request yang sesuai. Backend memverifikasi JWT hanya melalui cookie HttpOnly.",
    },
  },
} as const;

// ==========================================================
// IMPLEMENTASI PLUGIN DOKUMENTASI
// ==========================================================

// Mendaftarkan generator dokumentasi OpenAPI dan Swagger UI.
const dokumentasiApiPlugin: FastifyPluginAsync = async (
  fastify,
) => {
  // 1. Generator OpenAPI.
  await fastify.register(swagger, {
    mode: "dynamic",

    stripBasePath: false,

    hideUntagged: false,

    exposeHeadRoutes: false,

    openapi: {
      openapi: KONFIGURASI_OPENAPI.VERSI,

      info: {
        title: INFORMASI_API.JUDUL,
        version: INFORMASI_API.VERSI,
        description: INFORMASI_API.DESKRIPSI,
      },

      tags: [...TAG_DOKUMENTASI],

      components: {
        securitySchemes: {
          ...KONFIGURASI_OPENAPI.SECURITY_SCHEMES,
        },
      },
    },
  });

  // 2. Antarmuka Swagger UI.
  await fastify.register(swaggerUi, {
    routePrefix: KONFIGURASI_SWAGGER_UI.PREFIX,

    uiConfig: {
      docExpansion:
        KONFIGURASI_SWAGGER_UI.EKSPANSI_DOKUMENTASI,

      deepLinking: true,

      filter: true,

      displayRequestDuration: true,

      persistAuthorization: false,
    },

    staticCSP: true,
  });

  // 3. Log registrasi.
  fastify.log.info(
    {
      routePrefix: KONFIGURASI_SWAGGER_UI.PREFIX,
      versiOpenAPI: KONFIGURASI_OPENAPI.VERSI,
      versiAPI: INFORMASI_API.VERSI,
      totalTagDokumentasi: TAG_DOKUMENTASI.length,
    },
    "Dokumentasi API ZUGOCAM berhasil diaktifkan.",
  );
};

// ==========================================================
// EXPORT PLUGIN
// ==========================================================

// Membuat plugin tersedia pada scope utama aplikasi Fastify.
export default fp(dokumentasiApiPlugin, {
  name: "dokumentasi-api-plugin",
});
