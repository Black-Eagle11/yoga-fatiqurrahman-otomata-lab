import { timingSafeEqual } from "node:crypto";

import type {
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { z } from "zod";

import {
  Prisma,
  type PrismaClient,
  type ShippingStatus,
} from "../../generated/prisma/client.js";

import { env } from "../../config/environment.js";

import type {
  LokasiPengiriman,
  ReferensiLokasiPengiriman,
} from "../../integrations/pengiriman/pengiriman-provider.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  batalkanPengirimanSchema,
  buatPengirimanSchema,
  cariAreaPengirimanSchema,
  cekTarifPengirimanSchema,
  daftarPengirimanQuerySchema,
  idPengirimanParamsSchema,
} from "./pengiriman.schema.js";

import { PengirimanRepository } from "./pengiriman.repository.js";

import { PengirimanService } from "./pengiriman.service.js";

// ==========================================================
// TIPE VALIDASI
// ==========================================================

type IssueValidasi = {
  path: readonly PropertyKey[];
  message: string;
};

// ==========================================================
// RESPONS VALIDASI
// ==========================================================

// Membentuk respons kesalahan validasi dengan format API ZUGOCAM.
function responsValidasi(
  reply: FastifyReply,
  request: FastifyRequest,
  message: string,
  issues: readonly IssueValidasi[],
): FastifyReply {
  return reply.code(400).send({
    success: false,
    message,
    errors: issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
    requestId: request.id,
  });
}

// ==========================================================
// KONFIGURASI LOKASI ASAL
// ==========================================================

// Memastikan data gudang sudah lengkap untuk operasi pengiriman.
function pastikanLokasiAsalSiap(): void {
  const namaKontak = env.BITESHIP_ORIGIN_CONTACT_NAME ?? "ZUGOCAM";
  const nomorTelepon = env.BITESHIP_ORIGIN_CONTACT_PHONE ?? "";
  const alamat = env.BITESHIP_ORIGIN_ADDRESS ?? "";
  const areaId = env.BITESHIP_ORIGIN_AREA_ID;
  const kodePos = env.BITESHIP_ORIGIN_POSTAL_CODE;

  const referensiLokasiValid =
    Boolean(areaId) ||
    (kodePos !== undefined && /^\d{5}$/.test(kodePos));

  const lokasiValid =
    namaKontak.trim().length > 0 &&
    nomorTelepon.trim().length > 0 &&
    alamat.trim().length > 0 &&
    referensiLokasiValid;

  if (!lokasiValid) {
    throw new AppError(
      "Konfigurasi lokasi asal pengiriman belum lengkap.",
      503,
      "BITESHIP_ORIGIN_NOT_CONFIGURED",
    );
  }
}

// ==========================================================
// FACTORY SERVICE PENGIRIMAN
// ==========================================================

// Membuat service dengan konfigurasi gudang dan provider Biteship.
export function buatServicePengiriman(
  fastify: FastifyInstance,
): PengirimanService {
  const namaKontak =
    env.BITESHIP_ORIGIN_CONTACT_NAME ?? "ZUGOCAM";

  const nomorTelepon =
    env.BITESHIP_ORIGIN_CONTACT_PHONE ?? "";

  const alamat =
    env.BITESHIP_ORIGIN_ADDRESS ?? "";

  const areaId =
    env.BITESHIP_ORIGIN_AREA_ID;

  const kodePos =
    env.BITESHIP_ORIGIN_POSTAL_CODE;

  // Area ID lebih diutamakan daripada kode pos.
  const referensiAsal: ReferensiLokasiPengiriman = areaId
    ? {
        areaId,
      }
    : {
        postalCode: Number(kodePos ?? "0"),
      };

  const asal: LokasiPengiriman = {
    namaKontak,
    nomorTelepon,
    alamat,

    ...(env.BITESHIP_ORIGIN_CONTACT_EMAIL
      ? {
          email: env.BITESHIP_ORIGIN_CONTACT_EMAIL,
        }
      : {}),

    ...referensiAsal,
  };

  // Lokasi asal diperiksa khusus sebelum membuat tarif dan pengiriman.
  try {
    pastikanLokasiAsalSiap();
  } catch {
    fastify.log.warn(
      "Lokasi asal Biteship belum lengkap. Cek tarif dan pemesanan belum dapat digunakan.",
    );
  }

  const repository = new PengirimanRepository(
    fastify.prisma,
  );

  return new PengirimanService(
    repository,
    fastify.pengirimanProvider,
    {
      asal,
    },
  );
}

// ==========================================================
// CONTROLLER PENGIRIMAN
// ==========================================================

export class PengirimanController {
  constructor(
    private readonly service: PengirimanService,
  ) {}

  // ========================================================
  // IDENTITAS PENGGUNA
  // ========================================================

  // Memastikan request memiliki identitas pengguna.
  private ambilUserId(request: FastifyRequest): string {
    const userId = request.user?.sub;

    if (
      typeof userId !== "string" ||
      userId.trim().length === 0
    ) {
      throw new AppError(
        "Identitas pengguna tidak valid.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    return userId;
  }

  // ========================================================
  // 1. MENCARI AREA
  // ========================================================

  // GET /shipping/areas
  async cariArea(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = cariAreaPengirimanSchema.safeParse(
      request.query,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter pencarian area tidak valid.",
        validasi.error.issues,
      );
    }

    // Menyesuaikan nama input pencarian dengan kontrak provider.
    const dataPencarian = {
      ...validasi.data,
      kataKunci: validasi.data.input,
    };

    const data = await this.service.cariArea(
      dataPencarian,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar area pengiriman berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 2. CEK TARIF PENGIRIMAN
  // ========================================================

  // POST /shipping/rates
  async cekTarif(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = cekTarifPengirimanSchema.safeParse(
      request.body,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Data pengecekan tarif tidak valid.",
        validasi.error.issues,
      );
    }

    pastikanLokasiAsalSiap();

    const userId = this.ambilUserId(request);

    const data = await this.service.cekTarif(
      userId,
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Tarif pengiriman berhasil dihitung.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. DAFTAR PENGIRIMAN PELANGGAN
  // ========================================================

  // GET /shipping
  async daftar(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi =
      daftarPengirimanQuerySchema.safeParse(
        request.query,
      );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter daftar pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = this.ambilUserId(request);

    const hasil = await this.service.daftar(
      userId,
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar pengiriman berhasil diambil.",
      data: hasil.data,
      meta: hasil.meta,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. DETAIL PENGIRIMAN PELANGGAN
  // ========================================================

  // GET /shipping/:shippingId
  async detail(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = idPengirimanParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = this.ambilUserId(request);

    const data = await this.service.detail(
      userId,
      validasi.data.shippingId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail pengiriman berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 5. TRACKING PENGIRIMAN PELANGGAN
  // ========================================================

  // GET /shipping/:shippingId/tracking
  async lacak(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = idPengirimanParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = this.ambilUserId(request);

    const data = await this.service.lacak(
      userId,
      validasi.data.shippingId,
    );

    return reply.code(200).send({
      success: true,
      message: "Informasi tracking berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 6. DAFTAR PENGIRIMAN ADMIN
  // ========================================================

  // GET /admin/shipping
  async daftarAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi =
      daftarPengirimanQuerySchema.safeParse(
        request.query,
      );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter daftar pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    const hasil = await this.service.daftarAdmin(
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar pengiriman administrator berhasil diambil.",
      data: hasil.data,
      meta: hasil.meta,
      requestId: request.id,
    });
  }

  // ========================================================
  // 7. DETAIL PENGIRIMAN ADMIN
  // ========================================================

  // GET /admin/shipping/:shippingId
  async detailAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = idPengirimanParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    const data = await this.service.detailAdmin(
      validasi.data.shippingId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail pengiriman administrator berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 8. MEMBUAT PENGIRIMAN ADMIN
  // ========================================================

  // POST /admin/shipping
  async buat(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = buatPengirimanSchema.safeParse(
      request.body,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Data pembuatan pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    pastikanLokasiAsalSiap();

    const data = await this.service.buat(
      validasi.data,
    );

    return reply.code(201).send({
      success: true,
      message: "Order pengiriman berhasil dibuat.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 9. TRACKING PENGIRIMAN ADMIN
  // ========================================================

  // GET /admin/shipping/:shippingId/tracking
  async lacakAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasi = idPengirimanParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID pengiriman tidak valid.",
        validasi.error.issues,
      );
    }

    const data = await this.service.lacakAdmin(
      validasi.data.shippingId,
    );

    return reply.code(200).send({
      success: true,
      message: "Tracking pengiriman berhasil diperbarui.",
      data,
      requestId: request.id,
    });
  }

  // ========================================================
  // 10. MEMBATALKAN PENGIRIMAN ADMIN
  // ========================================================

  // POST /admin/shipping/:shippingId/cancel
  async batalkan(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const validasiParams =
      idPengirimanParamsSchema.safeParse(
        request.params,
      );

    if (!validasiParams.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID pengiriman tidak valid.",
        validasiParams.error.issues,
      );
    }

    const validasiBody =
      batalkanPengirimanSchema.safeParse(
        request.body ?? {},
      );

    if (!validasiBody.success) {
      return responsValidasi(
        reply,
        request,
        "Data pembatalan pengiriman tidak valid.",
        validasiBody.error.issues,
      );
    }

    const data = await this.service.batalkan(
      validasiParams.data.shippingId,
      validasiBody.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Pengiriman berhasil dibatalkan.",
      data,
      requestId: request.id,
    });
  }
}

// ==========================================================
// VALIDASI PAYLOAD WEBHOOK BITESHIP
// ==========================================================

const teksWebhookOpsionalSchema = z
  .string()
  .trim()
  .max(500)
  .nullish();

const nilaiWebhookOpsionalSchema = z
  .number()
  .nonnegative()
  .nullish();

// Event perubahan status pengiriman.
const webhookStatusSchema = z.looseObject({
  event: z.literal("order.status"),

  order_id: z.string().trim().min(1).max(191),

  status: z.string().trim().min(1).max(80),

  courier_tracking_id: teksWebhookOpsionalSchema,
  courier_waybill_id: teksWebhookOpsionalSchema,

  courier_company: teksWebhookOpsionalSchema,
  courier_type: teksWebhookOpsionalSchema,

  courier_driver_name: teksWebhookOpsionalSchema,
  courier_driver_phone: teksWebhookOpsionalSchema,
  courier_driver_photo_url: teksWebhookOpsionalSchema,
  courier_driver_plate_number: teksWebhookOpsionalSchema,

  courier_link: teksWebhookOpsionalSchema,
});

// Event perubahan harga pengiriman.
const webhookHargaSchema = z.looseObject({
  event: z.literal("order.price"),

  order_id: z.string().trim().min(1).max(191),

  status: z.string().trim().max(80).nullish(),

  courier_tracking_id: teksWebhookOpsionalSchema,
  courier_waybill_id: teksWebhookOpsionalSchema,

  price: z.number().nonnegative(),

  cash_on_delivery_fee: nilaiWebhookOpsionalSchema,
  proof_of_delivery_fee: nilaiWebhookOpsionalSchema,

  // Nama field mengikuti payload Biteship.
  shippment_fee: nilaiWebhookOpsionalSchema,
});

// Event perubahan nomor resi.
const webhookWaybillSchema = z.looseObject({
  event: z.literal("order.waybill_id"),

  order_id: z.string().trim().min(1).max(191),

  status: z.string().trim().max(80).nullish(),

  courier_tracking_id: teksWebhookOpsionalSchema,
  courier_waybill_id: teksWebhookOpsionalSchema,
});

// Validasi seluruh jenis event webhook.
const biteshipWebhookSchema = z.discriminatedUnion(
  "event",
  [
    webhookStatusSchema,
    webhookHargaSchema,
    webhookWaybillSchema,
  ],
);

type BiteshipWebhookPayload = z.infer<
  typeof biteshipWebhookSchema
>;

type BiteshipWebhookHargaPayload = Extract<
  BiteshipWebhookPayload,
  { event: "order.price" }
>;

type BiteshipWebhookStatusPayload = Exclude<
  BiteshipWebhookPayload,
  BiteshipWebhookHargaPayload
>;

// ==========================================================
// TIPE DATA WEBHOOK
// ==========================================================

// Memilih kolom pengiriman yang dibutuhkan saat memproses webhook.
const pilihanPengirimanWebhook = {
  id: true,
  status: true,
  providerStatus: true,
  trackingId: true,
  waybillId: true,
  trackingUrl: true,
  courierCompany: true,
  courierType: true,
  driverName: true,
  driverPhone: true,
  driverPhotoUrl: true,
  driverPlateNumber: true,
  deliveredAt: true,
  pickedUpAt: true,
  cancelledAt: true,
  metadata: true,
} satisfies Prisma.PengirimanSelect;

type PengirimanUntukWebhook = Prisma.PengirimanGetPayload<{
  select: typeof pilihanPengirimanWebhook;
}>;

interface HasilProsesWebhook {
  shipmentId: string;
  event: string;
  status: ShippingStatus;
  processed: boolean;
}

interface PerubahanPengirimanWebhook {
  status: ShippingStatus;
  providerStatus: string | null;
  trackingId: string | null;
  waybillId: string | null;
  courierCompany: string;
  courierType: string;
  driverName: string | null;
  driverPhone: string | null;
  driverPhotoUrl: string | null;
  driverPlateNumber: string | null;
  trackingUrl: string | null;
}

// ==========================================================
// PEMBANTU WEBHOOK
// ==========================================================

// Memeriksa apakah error Prisma merupakan konflik unique.
function merupakanKonflikUnikPrisma(
  error: unknown,
): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// Mengubah metadata menjadi objek JSON.
function ambilMetadataObjek(
  metadata: unknown,
): Prisma.InputJsonObject {
  if (
    typeof metadata === "object" &&
    metadata !== null &&
    !Array.isArray(metadata)
  ) {
    return metadata as Prisma.InputJsonObject;
  }

  return {};
}

// Mengubah status Biteship ke enum internal.
function petakanStatusWebhook(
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

// Mencegah event lama mengubah status terminal.
function pertahankanStatusTerminal(
  statusLama: ShippingStatus,
  statusBaru: ShippingStatus,
): ShippingStatus {
  const statusTerminal: readonly ShippingStatus[] = [
    "DELIVERED",
    "RETURNED",
    "CANCELLED",
  ];

  if (statusTerminal.includes(statusLama)) {
    return statusLama;
  }

  return statusBaru;
}

// Membandingkan dua nilai tanpa melakukan konversi.
function nilaiBerubah<T>(
  nilaiLama: T,
  nilaiBaru: T,
): boolean {
  return nilaiLama !== nilaiBaru;
}

// Mengambil nilai string dari payload atau mempertahankan nilai lama.
function ambilTeksWebhook<T extends string | null>(
  payload: object,
  namaProperti: string,
  nilaiSebelumnya: T,
): T {
  if (!Object.hasOwn(payload, namaProperti)) {
    return nilaiSebelumnya;
  }

  const dataPayload = payload as Record<string, unknown>;
  const nilaiBaru = dataPayload[namaProperti];

  return (
    typeof nilaiBaru === "string"
      ? nilaiBaru
      : nilaiSebelumnya
  ) as T;
}

// ==========================================================
// PEMETAAN PERUBAHAN PENGIRIMAN
// ==========================================================

// Membentuk perubahan data pengiriman dari payload webhook.
function buatPerubahanPengirimanWebhook(
  payload: BiteshipWebhookStatusPayload,
  pengiriman: PengirimanUntukWebhook,
): PerubahanPengirimanWebhook {
  const statusProvider =
    payload.status ?? pengiriman.providerStatus;

  const statusPemetaan = payload.status
    ? petakanStatusWebhook(
        payload.status,
        pengiriman.status,
      )
    : pengiriman.status;

  return {
    status: pertahankanStatusTerminal(
      pengiriman.status,
      statusPemetaan,
    ),

    providerStatus: statusProvider,

    trackingId:
      payload.courier_tracking_id ??
      pengiriman.trackingId,

    waybillId:
      payload.courier_waybill_id ??
      pengiriman.waybillId,

    courierCompany: ambilTeksWebhook(
      payload,
      "courier_company",
      pengiriman.courierCompany,
    ),

    courierType: ambilTeksWebhook(
      payload,
      "courier_type",
      pengiriman.courierType,
    ),

    driverName: ambilTeksWebhook(
      payload,
      "courier_driver_name",
      pengiriman.driverName,
    ),

    driverPhone: ambilTeksWebhook(
      payload,
      "courier_driver_phone",
      pengiriman.driverPhone,
    ),

    driverPhotoUrl: ambilTeksWebhook(
      payload,
      "courier_driver_photo_url",
      pengiriman.driverPhotoUrl,
    ),

    driverPlateNumber: ambilTeksWebhook(
      payload,
      "courier_driver_plate_number",
      pengiriman.driverPlateNumber,
    ),

    trackingUrl: ambilTeksWebhook(
      payload,
      "courier_link",
      pengiriman.trackingUrl,
    ),
  };
}

// Memeriksa apakah terdapat perubahan data pengiriman.
function pengirimanWebhookBerubah(
  pengiriman: PengirimanUntukWebhook,
  perubahan: PerubahanPengirimanWebhook,
): boolean {
  const pasanganNilai: readonly (readonly [unknown, unknown])[] = [
    [pengiriman.status, perubahan.status],
    [pengiriman.providerStatus, perubahan.providerStatus],
    [pengiriman.trackingId, perubahan.trackingId],
    [pengiriman.waybillId, perubahan.waybillId],
    [pengiriman.courierCompany, perubahan.courierCompany],
    [pengiriman.courierType, perubahan.courierType],
    [pengiriman.driverName, perubahan.driverName],
    [pengiriman.driverPhone, perubahan.driverPhone],
    [pengiriman.driverPhotoUrl, perubahan.driverPhotoUrl],
    [pengiriman.driverPlateNumber, perubahan.driverPlateNumber],
    [pengiriman.trackingUrl, perubahan.trackingUrl],
  ];

  return pasanganNilai.some(
    ([nilaiLama, nilaiBaru]) =>
      nilaiBerubah(nilaiLama, nilaiBaru),
  );
}

// Menyusun data pembaruan dan waktu perubahan status.
function buatDataUpdatePengirimanWebhook(
  pengiriman: PengirimanUntukWebhook,
  perubahan: PerubahanPengirimanWebhook,
  waktuSekarang: Date,
): Prisma.PengirimanUncheckedUpdateInput {
  return {
    status: perubahan.status,
    providerStatus: perubahan.providerStatus,

    trackingId: perubahan.trackingId,
    waybillId: perubahan.waybillId,

    courierCompany: perubahan.courierCompany,
    courierType: perubahan.courierType,
    courierName: perubahan.courierCompany,

    driverName: perubahan.driverName,
    driverPhone: perubahan.driverPhone,
    driverPhotoUrl: perubahan.driverPhotoUrl,
    driverPlateNumber: perubahan.driverPlateNumber,

    trackingUrl: perubahan.trackingUrl,

    lastTrackedAt: waktuSekarang,

    ...(perubahan.status === "PICKED_UP" &&
    pengiriman.pickedUpAt === null
      ? {
          pickedUpAt: waktuSekarang,
        }
      : {}),

    ...(perubahan.status === "DELIVERED" &&
    pengiriman.deliveredAt === null
      ? {
          deliveredAt: waktuSekarang,
        }
      : {}),

    ...(perubahan.status === "CANCELLED" &&
    pengiriman.cancelledAt === null
      ? {
          cancelledAt: waktuSekarang,
        }
      : {}),
  };
}

// ==========================================================
// CONTROLLER WEBHOOK BITESHIP
// ==========================================================

export class PengirimanWebhookController {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. VERIFIKASI HEADER RAHASIA
  // ========================================================

  // Memverifikasi header rahasia dari dashboard Biteship.
  private verifikasiSecret(
    request: FastifyRequest,
  ): void {
    const namaHeader =
      env.BITESHIP_WEBHOOK_SIGNATURE_KEY;

    const secret =
      env.BITESHIP_WEBHOOK_SIGNATURE_SECRET;

    if (!namaHeader || !secret) {
      throw new AppError(
        "Konfigurasi keamanan webhook Biteship belum tersedia.",
        503,
        "BITESHIP_WEBHOOK_NOT_CONFIGURED",
      );
    }

    const headerDiterima =
      request.headers[namaHeader.toLowerCase()];

    if (typeof headerDiterima !== "string") {
      throw new AppError(
        "Header autentikasi webhook tidak ditemukan.",
        401,
        "BITESHIP_WEBHOOK_UNAUTHORIZED",
      );
    }

    const bufferSecret = Buffer.from(secret, "utf8");

    const bufferDiterima = Buffer.from(
      headerDiterima,
      "utf8",
    );

    // Membandingkan secret menggunakan operasi constant-time.
    if (
      bufferSecret.length !== bufferDiterima.length ||
      !timingSafeEqual(bufferSecret, bufferDiterima)
    ) {
      throw new AppError(
        "Autentikasi webhook Biteship tidak valid.",
        401,
        "BITESHIP_WEBHOOK_INVALID_SECRET",
      );
    }
  }

  // ========================================================
  // 2. MENGAMBIL DELIVERY ID
  // ========================================================

  private ambilDeliveryId(
    request: FastifyRequest,
  ): string {
    const deliveryId =
      request.headers["x-biteship-delivery-id"];

    if (
      typeof deliveryId !== "string" ||
      deliveryId.trim().length === 0
    ) {
      throw new AppError(
        "Delivery ID webhook Biteship tidak ditemukan.",
        400,
        "BITESHIP_WEBHOOK_DELIVERY_ID_REQUIRED",
      );
    }

    if (deliveryId.length > 191) {
      throw new AppError(
        "Delivery ID webhook terlalu panjang.",
        400,
        "BITESHIP_WEBHOOK_DELIVERY_ID_INVALID",
      );
    }

    return deliveryId.trim();
  }

  // ========================================================
  // 3. MENGAMBIL NOMOR ATTEMPT
  // ========================================================

  private ambilNomorAttempt(
    request: FastifyRequest,
  ): number {
    const attempt =
      request.headers["x-biteship-delivery-attempt"];

    if (
      typeof attempt !== "string" ||
      !/^\d+$/.test(attempt)
    ) {
      return 1;
    }

    const nilai = Number(attempt);

    if (
      !Number.isSafeInteger(nilai) ||
      nilai < 1
    ) {
      return 1;
    }

    return Math.min(nilai, 100);
  }

  // ========================================================
  // 4. MENGKLAIM DELIVERY ID
  // ========================================================

  // Mencegah satu delivery ID diproses berkali-kali.
  private async klaimDelivery(
    deliveryId: string,
    event: string,
    attempt: number,
  ): Promise<boolean> {
    try {
      await this.prisma.biteshipWebhookDelivery.create({
        data: {
          deliveryId,
          event,
          attempt,
          status: "PROCESSING",
        },
      });

      return true;
    } catch (error: unknown) {
      if (!merupakanKonflikUnikPrisma(error)) {
        throw error;
      }
    }

    const existing =
      await this.prisma.biteshipWebhookDelivery.findUnique({
        where: {
          deliveryId,
        },
      });

    if (!existing) {
      throw new AppError(
        "Data delivery webhook tidak dapat ditemukan.",
        500,
        "BITESHIP_WEBHOOK_DELIVERY_LOOKUP_FAILED",
      );
    }

    // Event yang selesai tidak diproses ulang.
    if (existing.status === "COMPLETED") {
      return false;
    }

    // Mengambil kembali event yang gagal atau macet.
    const batasProsesLama = new Date(
      Date.now() - 2 * 60 * 1000,
    );

    const hasilKlaim =
      await this.prisma.biteshipWebhookDelivery.updateMany({
        where: {
          id: existing.id,

          OR: [
            {
              status: "FAILED",
            },
            {
              status: "PROCESSING",
              updatedAt: {
                lt: batasProsesLama,
              },
            },
          ],
        },

        data: {
          status: "PROCESSING",

          attempt: Math.max(
            attempt,
            existing.attempt + 1,
          ),

          errorMessage: null,
          processedAt: null,
        },
      });

    return hasilKlaim.count === 1;
  }

  // ========================================================
  // 5. MENCARI DATA PENGIRIMAN
  // ========================================================

  // Mencari pengiriman lokal berdasarkan ID order Biteship.
  private async ambilPengiriman(
    transaction: Prisma.TransactionClient,
    orderIdProvider: string,
  ): Promise<PengirimanUntukWebhook> {
    const pengiriman = await transaction.pengiriman.findUnique({
      where: {
        provider_providerOrderId: {
          provider: "BITESHIP",
          providerOrderId: orderIdProvider,
        },
      },

      select: pilihanPengirimanWebhook,
    });

    if (!pengiriman) {
      throw new AppError(
        "Order Biteship tidak terhubung dengan pengiriman ZUGOCAM.",
        404,
        "BITESHIP_WEBHOOK_SHIPMENT_NOT_FOUND",
      );
    }

    return pengiriman;
  }

  // ========================================================
  // 6. MENERAPKAN EVENT PERUBAHAN HARGA
  // ========================================================

  // Menyimpan harga aktual sebagai metadata rekonsiliasi.
  private async terapkanPerubahanHarga(
    transaction: Prisma.TransactionClient,
    payload: BiteshipWebhookHargaPayload,
    pengiriman: PengirimanUntukWebhook,
    deliveryId: string,
    waktuSekarang: Date,
  ): Promise<HasilProsesWebhook> {
    const metadataSebelumnya = ambilMetadataObjek(
      pengiriman.metadata,
    );

    const metadataBaru: Prisma.InputJsonObject = {
      ...metadataSebelumnya,

      biteshipPriceUpdate: {
        deliveryId,

        price: payload.price,

        shipmentFee:
          payload.shippment_fee ?? null,

        cashOnDeliveryFee:
          payload.cash_on_delivery_fee ?? null,

        proofOfDeliveryFee:
          payload.proof_of_delivery_fee ?? null,

        providerStatus:
          payload.status ?? null,

        receivedAt: waktuSekarang.toISOString(),
      },
    };

    // Harga provider tidak langsung mengubah tagihan pelanggan.
    await transaction.pengiriman.update({
      where: {
        id: pengiriman.id,
      },

      data: {
        metadata: metadataBaru,
      },
    });

    return {
      shipmentId: pengiriman.id,
      event: payload.event,
      status: pengiriman.status,
      processed: true,
    };
  }

  // ========================================================
  // 7. MENERAPKAN EVENT PERUBAHAN STATUS
  // ========================================================

  // Memperbarui status, kurir, nomor resi, dan riwayat.
  private async terapkanPerubahanStatus(
    transaction: Prisma.TransactionClient,
    payload: BiteshipWebhookStatusPayload,
    pengiriman: PengirimanUntukWebhook,
    waktuSekarang: Date,
  ): Promise<HasilProsesWebhook> {
    const perubahan = buatPerubahanPengirimanWebhook(
      payload,
      pengiriman,
    );

    if (!pengirimanWebhookBerubah(pengiriman, perubahan)) {
      return {
        shipmentId: pengiriman.id,
        event: payload.event,
        status: pengiriman.status,
        processed: true,
      };
    }

    const dataUpdate = buatDataUpdatePengirimanWebhook(
      pengiriman,
      perubahan,
      waktuSekarang,
    );

    await transaction.pengiriman.update({
      where: {
        id: pengiriman.id,
      },

      data: dataUpdate,
    });

    const deskripsi =
      payload.event === "order.waybill_id"
        ? "Nomor resi pengiriman diperbarui melalui webhook Biteship."
        : `Status pengiriman diperbarui oleh Biteship menjadi ${perubahan.providerStatus}.`;

    await transaction.pengirimanRiwayat.create({
      data: {
        pengirimanId: pengiriman.id,

        status: perubahan.status,
        providerStatus: perubahan.providerStatus,

        description: deskripsi,
        location: null,

        occurredAt: waktuSekarang,
      },
    });

    return {
      shipmentId: pengiriman.id,
      event: payload.event,
      status: perubahan.status,
      processed: true,
    };
  }

  // ========================================================
  // 8. MENERAPKAN EVENT WEBHOOK
  // ========================================================

  // Mengarahkan event ke pemroses yang sesuai.
  private async terapkanEvent(
    transaction: Prisma.TransactionClient,
    payload: BiteshipWebhookPayload,
    deliveryId: string,
  ): Promise<HasilProsesWebhook> {
    const pengiriman = await this.ambilPengiriman(
      transaction,
      payload.order_id,
    );

    const waktuSekarang = new Date();

    if (payload.event === "order.price") {
      return this.terapkanPerubahanHarga(
        transaction,
        payload,
        pengiriman,
        deliveryId,
        waktuSekarang,
      );
    }

    return this.terapkanPerubahanStatus(
      transaction,
      payload,
      pengiriman,
      waktuSekarang,
    );
  }

  // ========================================================
  // 9. MEMPROSES WEBHOOK
  // ========================================================

  async prosesWebhook(
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    // Memastikan request memiliki secret yang benar.
    this.verifikasiSecret(request);

    // Memeriksa permintaan verifikasi endpoint dengan body kosong.
    if (
      request.body === undefined ||
      request.body === null ||
      request.body === ""
    ) {
      return reply.code(200).send({
        success: true,
        message: "Endpoint webhook Biteship berhasil diverifikasi.",
        data: {
          verification: true,
        },
        requestId: request.id,
      });
    }

    const validasi = biteshipWebhookSchema.safeParse(
      request.body,
    );

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Payload webhook Biteship tidak valid.",

        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),

        requestId: request.id,
      });
    }

    const payload = validasi.data;

    const deliveryId = this.ambilDeliveryId(request);

    const attempt = this.ambilNomorAttempt(request);

    // Mengklaim delivery ID agar event tidak diproses berulang.
    const berhasilDiklaim = await this.klaimDelivery(
      deliveryId,
      payload.event,
      attempt,
    );

    if (!berhasilDiklaim) {
      request.log.info(
        {
          deliveryId,
          event: payload.event,
          attempt,
        },
        "Webhook Biteship duplikat atau sedang diproses.",
      );

      return reply.code(200).send({
        success: true,
        message: "Webhook sudah diterima sebelumnya.",
        data: {
          duplicate: true,
          deliveryId,
        },
        requestId: request.id,
      });
    }

    try {
      const hasil = await this.prisma.$transaction(
        async (transaction) => {
          const data = await this.terapkanEvent(
            transaction,
            payload,
            deliveryId,
          );

          // Menandai delivery selesai dalam transaksi yang sama.
          await transaction.biteshipWebhookDelivery.update({
            where: {
              deliveryId,
            },

            data: {
              status: "COMPLETED",
              processedAt: new Date(),
              errorMessage: null,
            },
          });

          return data;
        },

        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.Serializable,
        },
      );

      request.log.info(
        {
          deliveryId,
          event: payload.event,
          shipmentId: hasil.shipmentId,
          status: hasil.status,
        },
        "Webhook Biteship berhasil diproses.",
      );

      return reply.code(200).send({
        success: true,
        message: "Webhook Biteship berhasil diproses.",
        data: {
          ...hasil,
          deliveryId,
        },
        requestId: request.id,
      });
    } catch (error: unknown) {
      const pesanKesalahan =
        error instanceof Error
          ? error.message.slice(0, 500)
          : "Kesalahan tidak diketahui.";

      // Mengizinkan pengiriman ulang mengambil event yang gagal.
      await this.prisma.biteshipWebhookDelivery.updateMany({
        where: {
          deliveryId,
          status: "PROCESSING",
        },

        data: {
          status: "FAILED",
          errorMessage: pesanKesalahan,
        },
      });

      request.log.error(
        {
          err: error,
          deliveryId,
          event: payload.event,
        },
        "Gagal memproses webhook Biteship.",
      );

      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        "Terjadi kesalahan ketika memproses webhook Biteship.",
        500,
        "BITESHIP_WEBHOOK_PROCESSING_FAILED",
      );
    }
  }
}
