import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { PembayaranRepository } from "./pembayaran.repository.js";
import { PembayaranService } from "./pembayaran.service.js";
import { PembayaranController } from "./pembayaran.controller.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

// Metadata tambahan untuk dokumentasi Swagger.
type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_PEMBAYARAN = ["Pembayaran"];

// ==========================================================
// SCHEMA PEMBUATAN PEMBAYARAN
// ==========================================================

// POST /payments
const schemaBuatPembayaran: SchemaDokumentasi = {
  tags: TAG_PEMBAYARAN,
  summary: "Membuat pembayaran pesanan",
  description:
    "Membuat transaksi pembayaran untuk pengguna yang sedang login. Proses pembayaran dijalankan melalui layanan pembayaran berdasarkan pesanan yang dikirimkan.",
};

// ==========================================================
// AUTENTIKASI PEMBAYARAN
// ==========================================================

// Memastikan pengguna memiliki sesi autentikasi yang valid.
async function verifikasiSesiPembayaran(
  request: import("fastify").FastifyRequest,
): Promise<void> {
  try {
    await request.jwtVerify({
      onlyCookie: true,
    });
  } catch {
    throw new AppError(
      "Silakan login untuk membuat pembayaran.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }
}

// ==========================================================
// ROUTE PEMBAYARAN
// ==========================================================

// Mendaftarkan seluruh route pembayaran.
const pembayaranRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository pembayaran.
  const repository = new PembayaranRepository(fastify.prisma);

  // Menginisialisasi service pembayaran.
  const service = new PembayaranService(repository);

  // Menginisialisasi controller pembayaran.
  const controller = new PembayaranController(service);

  // ========================================================
  // 2. MEMBUAT PEMBAYARAN
  // ========================================================

  // POST /payments
  fastify.post(
    "/payments",
    {
      preHandler: verifikasiSesiPembayaran,
      schema: schemaBuatPembayaran,
    },
    controller.buatPembayaran.bind(controller),
  );

  // ========================================================
  // 3. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route pembayaran berhasil didaftarkan.",
  );

  done();
};

export default pembayaranRoutes;
