import { createHash, timingSafeEqual } from "node:crypto";

import { env } from "../../config/environment.js";
import { AppError } from "../../shared/errors/app-error.js";

import { midtransSnapResponseSchema } from "./pembayaran.schema.js";

import type {
  BuatPembayaranInput,
  NotifikasiMidtransInput,
  StatusPembayaran,
} from "./pembayaran.schema.js";

import { PembayaranRepository } from "./pembayaran.repository.js";

const BATAS_WAKTU_MIDTRANS_MS = 15_000;

export class PembayaranService {
  constructor(private readonly repository: PembayaranRepository) {}

  async buatPembayaran(userId: string, input: BuatPembayaranInput) {
    const serverKey = env.MIDTRANS_SERVER_KEY;

    if (!serverKey) {
      throw new AppError(
        "Konfigurasi Midtrans Server Key belum tersedia.",
        503,
        "MIDTRANS_NOT_CONFIGURED",
      );
    }

    const pesanan = await this.repository.cariPesananMilikPengguna(
      input.orderId,
      userId,
    );

    if (!pesanan) {
      throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
    }

    if (pesanan.status !== "PENDING") {
      throw new AppError(
        "Pesanan tidak dapat dibayar dengan status saat ini.",
        409,
        "ORDER_NOT_PAYABLE",
      );
    }

    const pembayaranBerjalan = await this.repository.cariPembayaranMenunggu(
      pesanan.id,
    );

    if (pembayaranBerjalan?.snapToken && pembayaranBerjalan.redirectUrl) {
      return {
        paymentId: pembayaranBerjalan.id,
        orderId: pesanan.id,
        amount: pembayaranBerjalan.amount.toString(),
        snapToken: pembayaranBerjalan.snapToken,
        redirectUrl: pembayaranBerjalan.redirectUrl,
      };
    }

    const jumlahPembayaran = Number(pesanan.total);

    if (!Number.isSafeInteger(jumlahPembayaran) || jumlahPembayaran <= 0) {
      throw new AppError(
        "Nominal pembayaran pesanan tidak valid.",
        422,
        "INVALID_PAYMENT_AMOUNT",
      );
    }

    const pembayaran = await this.repository.buatPembayaran(
      pesanan.id,
      jumlahPembayaran,
    );

    const providerOrderId = `ZC-${pembayaran.id}`;

    await this.repository.simpanReferensiProvider(
      pembayaran.id,
      providerOrderId,
    );

    const alamatPengiriman = {
      first_name: pesanan.recipientName,
      phone: pesanan.phone,
      address: pesanan.address,
    };

    const payloadMidtrans = {
      transaction_details: {
        order_id: providerOrderId,
        gross_amount: jumlahPembayaran,
      },
      customer_details: {
        first_name: pesanan.recipientName,
        email: pesanan.user.email,
        phone: pesanan.phone,
        shipping_address: alamatPengiriman,
      },
    };

    const baseUrl = env.MIDTRANS_IS_PRODUCTION
      ? "https://app.midtrans.com"
      : "https://app.sandbox.midtrans.com";

    const authorization = Buffer.from(`${serverKey}:`).toString("base64");

    try {
      const response = await fetch(`${baseUrl}/snap/v1/transactions`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${authorization}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payloadMidtrans),
        signal: AbortSignal.timeout(BATAS_WAKTU_MIDTRANS_MS),
      });

      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(`Midtrans mengembalikan HTTP ${response.status}.`);
      }

      const validasi = midtransSnapResponseSchema.safeParse(body);

      if (!validasi.success) {
        throw new Error("Respons Midtrans tidak memiliki format yang valid.");
      }

      const hasil = await this.repository.simpanDataSnap(
        pembayaran.id,
        validasi.data.token,
        validasi.data.redirect_url,
      );

      return {
        paymentId: hasil.id,
        orderId: hasil.orderId,
        amount: hasil.amount.toString(),
        snapToken: hasil.snapToken,
        redirectUrl: hasil.redirectUrl,
      };
    } catch {
      await this.repository.tandaiGagal(pembayaran.id);

      throw new AppError(
        "Gagal membuat transaksi pembayaran. Silakan coba kembali.",
        502,
        "MIDTRANS_TRANSACTION_CREATE_FAILED",
      );
    }
  }

  private verifikasiSignature(input: NotifikasiMidtransInput): boolean {
    const serverKey = env.MIDTRANS_SERVER_KEY;

    if (!serverKey) {
      return false;
    }

    const sumberSignature =
      input.order_id + input.status_code + input.gross_amount + serverKey;

    const signatureDiharapkan = createHash("sha512")
      .update(sumberSignature)
      .digest("hex");

    const bufferDiharapkan = Buffer.from(signatureDiharapkan, "hex");

    const bufferDiterima = Buffer.from(input.signature_key, "hex");

    if (bufferDiharapkan.length !== bufferDiterima.length) {
      return false;
    }

    return timingSafeEqual(bufferDiharapkan, bufferDiterima);
  }

  private tentukanStatusPembayaran(
    input: NotifikasiMidtransInput,
  ): StatusPembayaran {
    const status = input.transaction_status.toLowerCase();
    const fraudStatus = input.fraud_status?.toLowerCase();

    switch (status) {
      case "settlement":
        return "PAID";

      case "capture":
        if (fraudStatus === "accept") {
          return "PAID";
        }

        if (fraudStatus === "challenge") {
          return "PENDING";
        }

        return "FAILED";

      case "pending":
      case "authorize":
        return "PENDING";

      case "deny":
      case "cancel":
        return "FAILED";

      case "expire":
        return "EXPIRED";

      case "refund":
      case "partial_refund":
        return "REFUNDED";

      default:
        throw new AppError(
          "Status transaksi Midtrans tidak dikenali.",
          400,
          "MIDTRANS_UNKNOWN_TRANSACTION_STATUS",
        );
    }
  }

  async prosesNotifikasi(input: NotifikasiMidtransInput) {
    if (!this.verifikasiSignature(input)) {
      throw new AppError(
        "Signature notifikasi Midtrans tidak valid.",
        401,
        "MIDTRANS_INVALID_SIGNATURE",
      );
    }

    const pembayaran = await this.repository.cariPembayaranBerdasarkanReferensi(
      input.order_id,
    );

    if (!pembayaran) {
      throw new AppError(
        "Pembayaran tidak ditemukan.",
        404,
        "PAYMENT_NOT_FOUND",
      );
    }

    const jumlahNotifikasi = Number(input.gross_amount);
    const jumlahTersimpan = Number(pembayaran.amount);

    if (
      !Number.isFinite(jumlahNotifikasi) ||
      jumlahNotifikasi !== jumlahTersimpan
    ) {
      throw new AppError(
        "Nominal notifikasi tidak sesuai dengan pembayaran.",
        400,
        "PAYMENT_AMOUNT_MISMATCH",
      );
    }

    const statusBerikutnya = this.tentukanStatusPembayaran(input);

    const hasil = await this.repository.prosesNotifikasi(
      pembayaran.id,
      statusBerikutnya,
      input.transaction_id,
      input.payment_type,
    );

    if (!hasil) {
      throw new AppError(
        "Pembayaran tidak dapat diproses.",
        404,
        "PAYMENT_NOT_FOUND",
      );
    }

    return {
      paymentId: hasil.payment.id,
      orderId: hasil.payment.orderId,
      paymentStatus: hasil.payment.status,
      orderUpdated: hasil.pesananDiperbarui,
      processed: true,
    };
  }
}
