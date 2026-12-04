import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { StokRepository } from "../stok/stok.repository.js";
import { StokService } from "../stok/stok.service.js";

import { CheckoutService } from "./checkout.service.js";
import { CheckoutController } from "./checkout.controller.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_CHECKOUT = ["Checkout"];

// ==========================================================
// DOKUMENTASI RINGKASAN CHECKOUT
// ==========================================================

const schemaRingkasanCheckout: SchemaDokumentasi = {
  tags: TAG_CHECKOUT,
  summary: "Mengambil ringkasan checkout",
  description:
    "Mengambil informasi pelanggan, item keranjang, subtotal, ketersediaan stok, dan alamat pengiriman milik pengguna yang sedang login.",
};

// ==========================================================
// DOKUMENTASI TARIF PENGIRIMAN
// ==========================================================

const schemaTarifPengiriman: SchemaDokumentasi = {
  tags: TAG_CHECKOUT,
  summary: "Menghitung tarif pengiriman",
  description:
    "Mengambil tarif pengiriman berdasarkan isi keranjang, alamat tersimpan pelanggan, dan kode kurir yang dikirimkan. Tarif diperoleh dari provider pengiriman.",
};

// ==========================================================
// DOKUMENTASI PEMBUATAN CHECKOUT
// ==========================================================

const schemaBuatCheckout: SchemaDokumentasi = {
  tags: TAG_CHECKOUT,
  summary: "Memproses checkout",
  description:
    "Memvalidasi ulang isi keranjang, harga produk, stok, alamat, tarif kurir, dan promo. Membuat pesanan, reservasi stok, serta pembayaran manual jika dipilih dalam satu transaksi database.",
};

// ==========================================================
// ROUTE CHECKOUT
// ==========================================================

// Mendaftarkan seluruh endpoint checkout pelanggan.
const checkoutRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Repository dan service stok digunakan agar seluruh
  // perubahan stok tetap tercatat melalui modul Manajemen Stok.
  const stokRepository = new StokRepository(
    fastify.prisma,
  );

  const stokService = new StokService(
    stokRepository,
    fastify.prisma,
  );

  // Inisialisasi service checkout.
  const service = new CheckoutService(
    fastify.prisma,
    fastify.pengirimanProvider,
    stokService,
  );

  // Inisialisasi controller checkout.
  const controller = new CheckoutController(
    service,
  );

  // Semua endpoint checkout memerlukan autentikasi.
  const preHandler = [authenticate];

  // ========================================================
  // 2. RINGKASAN CHECKOUT
  // ========================================================

  // GET /checkout/summary
  fastify.get(
    "/summary",
    {
      preHandler,
      schema: schemaRingkasanCheckout,
    },
    controller.ringkasan.bind(controller),
  );

  // ========================================================
  // 3. TARIF PENGIRIMAN
  // ========================================================

  // POST /checkout/shipping-rates
  fastify.post(
    "/shipping-rates",
    {
      preHandler,
      schema: schemaTarifPengiriman,
    },
    controller.daftarTarif.bind(controller),
  );

  // ========================================================
  // 4. MEMBUAT PESANAN
  // ========================================================

  // POST /checkout
  fastify.post(
    "/",
    {
      preHandler,
      schema: schemaBuatCheckout,
    },
    controller.buat.bind(controller),
  );

  // ========================================================
  // 5. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route checkout berhasil didaftarkan.",
  );
};

export default checkoutRoutes;
