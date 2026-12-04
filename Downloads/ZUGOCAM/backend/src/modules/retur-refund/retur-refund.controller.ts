
import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  ReturRefundRepository,
} from "./retur-refund.repository.js";

import {
  ReturRefundService,
} from "./retur-refund.service.js";

import type {
  BerkasRetur,
} from "./retur-refund.service.js";

import {
  buatReturSchema,
  daftarReturQuerySchema,
  kirimBarangReturSchema,
  nomorReturParamsSchema,
  periksaReturSchema,
  prosesRefundSchema,
  tinjauReturSchema,
} from "./retur-refund.schema.js";

// ==========================================================
// TIPE DATA HASIL REPOSITORY
// ==========================================================

type ReturDetail = NonNullable<
  Awaited<
    ReturnType<ReturRefundRepository["findByNumber"]>
  >
>;

type ReturListItem =
  Awaited<
    ReturnType<ReturRefundRepository["findManyCustomer"]>
  >["items"][number];

// ==========================================================
// TIPE DATA MULTIPART
// ==========================================================

type MultipartPartRetur =
  ReturnType<FastifyRequest["parts"]> extends AsyncIterable<infer T>
    ? T
    : never;

type MultipartFileRetur = Extract<
  MultipartPartRetur,
  { type: "file" }
>;

// ==========================================================
// KONSTANTA UPLOAD
// ==========================================================

const MIME_RETUR_DIDUKUNG = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

// ==========================================================
// IDENTITAS PENGGUNA
// ==========================================================

// Mengambil ID pengguna dari JWT yang sudah diverifikasi.
function ambilIdPengguna(request: FastifyRequest): string {
  const userId = request.user.sub;

  if (typeof userId !== "string" || userId.length === 0) {
    throw new AppError(
      "Identitas pengguna tidak valid.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  return userId;
}

// ==========================================================
// SERIALISASI DAFTAR RETUR
// ==========================================================

// Mengubah data daftar retur menjadi format respons API.
function serialisasiDaftarRetur(retur: ReturListItem) {
  return {
    id: retur.id,
    returnNumber: retur.returnNumber,
    orderId: retur.orderId,

    order: {
      orderNumber: retur.order.orderNumber,
      status: retur.order.status,
      total: retur.order.total.toString(),
    },

    customer: retur.user,

    requestType: retur.requestType,
    status: retur.status,
    reason: retur.reason,

    requestedRefundAmount:
      retur.requestedRefundAmount.toString(),

    approvedRefundAmount:
      retur.approvedRefundAmount?.toString() ?? null,

    itemCount: retur._count.items,
    attachmentCount: retur._count.attachments,
    refundCount: retur._count.refunds,

    submittedAt: retur.submittedAt.toISOString(),
    completedAt: retur.completedAt?.toISOString() ?? null,

    createdAt: retur.createdAt.toISOString(),
    updatedAt: retur.updatedAt.toISOString(),
  };
}

// ==========================================================
// SERIALISASI ITEM RETUR
// ==========================================================

// Mengubah data item retur menjadi format JSON.
function serialisasiItemRetur(
  item: ReturDetail["items"][number],
) {
  return {
    id: item.id,
    orderItemId: item.orderItemId,

    product: {
      id: item.orderItem.productId,
      name: item.orderItem.productName,
      sku: item.orderItem.product?.sku ?? null,
      imageUrl: item.orderItem.product?.imageUrl ?? null,
    },

    purchasedQuantity: item.orderItem.quantity,
    requestedQuantity: item.quantity,

    unitPrice: item.orderItem.unitPrice.toString(),

    requestedRefundAmount:
      item.requestedRefundAmount.toString(),

    approvedRefundAmount:
      item.approvedRefundAmount?.toString() ?? null,

    receivedQuantity: item.receivedQuantity,
    restockQuantity: item.restockQuantity,
    damagedQuantity: item.damagedQuantity,

    condition: item.condition,
    inspectionNote: item.inspectionNote,

    stockMovement: item.stockMovement
      ? {
          id: item.stockMovement.id,
          quantity: item.stockMovement.quantity,
          stockBefore: item.stockMovement.stockBefore,
          stockAfter: item.stockMovement.stockAfter,
          createdAt:
            item.stockMovement.createdAt.toISOString(),
        }
      : null,
  };
}

// ==========================================================
// SERIALISASI LAMPIRAN RETUR
// ==========================================================

// Mengubah data lampiran menjadi format JSON.
function serialisasiLampiranRetur(
  lampiran: ReturDetail["attachments"][number],
) {
  return {
    id: lampiran.id,
    originalName: lampiran.originalName,
    mimeType: lampiran.mimeType,
    sizeBytes: lampiran.sizeBytes,
    url: lampiran.publicUrl,
    createdAt: lampiran.createdAt.toISOString(),
  };
}

// ==========================================================
// SERIALISASI RIWAYAT RETUR
// ==========================================================

// Mengubah riwayat retur menjadi format JSON.
function serialisasiRiwayatRetur(
  riwayat: ReturDetail["histories"][number],
) {
  return {
    id: riwayat.id,
    fromStatus: riwayat.fromStatus,
    toStatus: riwayat.toStatus,
    note: riwayat.note,
    changedBy: riwayat.changedBy,
    createdAt: riwayat.createdAt.toISOString(),
  };
}

// ==========================================================
// SERIALISASI REFUND
// ==========================================================

// Mengubah data refund menjadi format JSON.
function serialisasiRefundRetur(
  refund: ReturDetail["refunds"][number],
) {
  return {
    id: refund.id,
    refundNumber: refund.refundNumber,
    amount: refund.amount.toString(),
    status: refund.status,
    providerReference: refund.providerReference,
    method: refund.method,
    reason: refund.reason,
    failureReason: refund.failureReason,

    payment: refund.payment,

    processedBy: refund.processedBy,

    processedAt: refund.processedAt?.toISOString() ?? null,
    failedAt: refund.failedAt?.toISOString() ?? null,
    createdAt: refund.createdAt.toISOString(),
  };
}

// ==========================================================
// SERIALISASI DETAIL RETUR
// ==========================================================

// Mengubah Decimal dan Date menjadi format JSON.
function serialisasiDetailRetur(
  retur: ReturDetail | null,
) {
  if (!retur) {
    throw new AppError(
      "Detail permintaan retur tidak ditemukan.",
      404,
      "RETURN_REQUEST_NOT_FOUND",
    );
  }

  return {
    id: retur.id,
    returnNumber: retur.returnNumber,
    orderId: retur.orderId,

    order: {
      id: retur.order.id,
      orderNumber: retur.order.orderNumber,
      status: retur.order.status,
      subtotal: retur.order.subtotal.toString(),
      shippingCost: retur.order.shippingCost.toString(),
      total: retur.order.total.toString(),
    },

    customer: retur.user,

    requestType: retur.requestType,
    status: retur.status,
    reason: retur.reason,
    description: retur.description,

    requestedRefundAmount:
      retur.requestedRefundAmount.toString(),

    approvedRefundAmount:
      retur.approvedRefundAmount?.toString() ?? null,

    returnCourier: retur.returnCourier,
    returnTrackingNumber: retur.returnTrackingNumber,

    adminNote: retur.adminNote,
    rejectionReason: retur.rejectionReason,

    reviewedBy: retur.reviewedBy,

    items: retur.items.map(serialisasiItemRetur),

    attachments: retur.attachments.map(
      serialisasiLampiranRetur,
    ),

    histories: retur.histories.map(
      serialisasiRiwayatRetur,
    ),

    refunds: retur.refunds.map(
      serialisasiRefundRetur,
    ),

    submittedAt: retur.submittedAt.toISOString(),
    reviewedAt: retur.reviewedAt?.toISOString() ?? null,
    approvedAt: retur.approvedAt?.toISOString() ?? null,

    itemReceivedAt:
      retur.itemReceivedAt?.toISOString() ?? null,

    inspectedAt: retur.inspectedAt?.toISOString() ?? null,
    completedAt: retur.completedAt?.toISOString() ?? null,
    cancelledAt: retur.cancelledAt?.toISOString() ?? null,

    createdAt: retur.createdAt.toISOString(),
    updatedAt: retur.updatedAt.toISOString(),
  };
}

// ==========================================================
// VALIDASI CONTENT TYPE MULTIPART
// ==========================================================

// Memastikan request menggunakan multipart/form-data.
function validasiContentTypeRetur(
  request: FastifyRequest,
): void {
  if (request.isMultipart()) {
    return;
  }

  throw new AppError(
    "Request harus menggunakan multipart/form-data.",
    415,
    "MULTIPART_CONTENT_TYPE_REQUIRED",
  );
}

// ==========================================================
// VALIDASI PART MULTIPART
// ==========================================================

// Memastikan part berupa satu file dengan format yang didukung.
function validasiPartRetur(
  part: MultipartPartRetur,
  sudahAdaBerkas: boolean,
): asserts part is MultipartFileRetur {
  if (part.type !== "file") {
    throw new AppError(
      "Request hanya boleh berisi satu file.",
      400,
      "RETURN_ATTACHMENT_FIELD_INVALID",
    );
  }

  if (sudahAdaBerkas) {
    throw new AppError(
      "Hanya satu lampiran yang boleh diunggah dalam satu request.",
      400,
      "RETURN_ATTACHMENT_LIMIT_EXCEEDED",
    );
  }

  if (part.fieldname !== "file") {
    throw new AppError(
      "Nama field lampiran harus menggunakan nama file.",
      400,
      "RETURN_ATTACHMENT_FIELD_INVALID",
    );
  }

  const mimetype = part.mimetype.trim().toLowerCase();

  if (!MIME_RETUR_DIDUKUNG.has(mimetype)) {
    throw new AppError(
      "Format lampiran tidak didukung. Gunakan JPEG, PNG, WebP, AVIF, atau PDF.",
      415,
      "RETURN_ATTACHMENT_TYPE_UNSUPPORTED",
    );
  }
}

// ==========================================================
// VALIDASI UKURAN BERKAS
// ==========================================================

// Memastikan file tidak terpotong dan tidak kosong.
function validasiUkuranBerkasRetur(
  part: MultipartFileRetur,
  buffer: Buffer,
): void {
  if (part.file.truncated) {
    throw new AppError(
      "Lampiran melebihi batas ukuran file.",
      413,
      "RETURN_ATTACHMENT_TOO_LARGE",
    );
  }

  if (buffer.length === 0) {
    throw new AppError(
      "Lampiran tidak boleh kosong.",
      400,
      "RETURN_ATTACHMENT_EMPTY",
    );
  }
}

// ==========================================================
// KONVERSI PART MENJADI BERKAS
// ==========================================================

// Membaca file dan mengubahnya menjadi format BerkasRetur.
async function konversiPartMenjadiBerkas(
  part: MultipartFileRetur,
): Promise<BerkasRetur> {
  const buffer = await part.toBuffer();

  validasiUkuranBerkasRetur(part, buffer);

  return {
    buffer,
    originalName: part.filename || "lampiran-retur",
    mimetype: part.mimetype.trim().toLowerCase(),
  };
}

// ==========================================================
// PEMBACAAN SELURUH PART MULTIPART
// ==========================================================

// Mengambil maksimal satu file dari request.
async function bacaSemuaPartRetur(
  request: FastifyRequest,
): Promise<BerkasRetur | null> {
  let berkas: BerkasRetur | null = null;

  for await (const part of request.parts()) {
    validasiPartRetur(part, berkas !== null);

    berkas = await konversiPartMenjadiBerkas(part);
  }

  return berkas;
}

// ==========================================================
// PEMBACAAN BERKAS MULTIPART
// ==========================================================

// Mengatur validasi dan pembacaan satu lampiran retur.
async function bacaBerkasRetur(
  request: FastifyRequest,
): Promise<BerkasRetur> {
  validasiContentTypeRetur(request);

  let berkas: BerkasRetur | null;

  try {
    berkas = await bacaSemuaPartRetur(request);
  } catch (error_: unknown) {
    if (error_ instanceof AppError) {
      throw error_;
    }

    throw new AppError(
      "Lampiran gagal dibaca.",
      400,
      "RETURN_ATTACHMENT_READ_FAILED",
    );
  }

  if (!berkas) {
    throw new AppError(
      "Lampiran wajib diunggah.",
      400,
      "RETURN_ATTACHMENT_REQUIRED",
    );
  }

  return berkas;
}

// ==========================================================
// CONTROLLER RETUR DAN REFUND
// ==========================================================

export class ReturRefundController {
  constructor(
    private readonly service: ReturRefundService,
  ) {}

  // ========================================================
  // 1. DAFTAR RETUR PELANGGAN
  // ========================================================

  async daftarPelanggan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const userId = ambilIdPengguna(request);

    const query = daftarReturQuerySchema.parse(
      request.query,
    );

    const hasil = await this.service.daftarMilikPelanggan(
      userId,
      query,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar permintaan retur berhasil diambil.",
      data: {
        requests: hasil.items.map(serialisasiDaftarRetur),

        pagination: {
          page: query.page,
          limit: query.limit,
          total: hasil.total,
          totalPages: Math.ceil(
            hasil.total / query.limit,
          ),
        },
      },
      requestId: request.id,
    });
  }

  // ========================================================
  // 2. MENGAJUKAN RETUR
  // ========================================================

  async buatPelanggan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const userId = ambilIdPengguna(request);

    const input = buatReturSchema.parse(request.body);

    const retur = await this.service.buatPermintaan(
      userId,
      input,
    );

    return reply.code(201).send({
      success: true,
      message: "Permintaan retur berhasil diajukan.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. DETAIL RETUR PELANGGAN
  // ========================================================

  async detailPelanggan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const userId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const retur = await this.service.detailMilikPelanggan(
      userId,
      params.returnNumber,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail permintaan retur berhasil diambil.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. MEMBATALKAN RETUR PELANGGAN
  // ========================================================

  async batalkanPelanggan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const userId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const retur = await this.service.batalkanPermintaan(
      userId,
      params.returnNumber,
    );

    return reply.code(200).send({
      success: true,
      message: "Permintaan retur berhasil dibatalkan.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 5. MENGIRIM INFORMASI PENGIRIMAN BARANG RETUR
  // ========================================================

  async kirimBarangPelanggan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const userId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const input = kirimBarangReturSchema.parse(
      request.body,
    );

    const retur = await this.service.kirimBarangRetur(
      userId,
      params.returnNumber,
      input,
    );

    return reply.code(200).send({
      success: true,
      message:
        "Informasi pengiriman barang retur berhasil disimpan.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 6. MENGUNGGAH LAMPIRAN RETUR
  // ========================================================

  async unggahLampiranPelanggan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const userId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const berkas = await bacaBerkasRetur(request);

    const lampiran = await this.service.unggahLampiran(
      userId,
      params.returnNumber,
      berkas,
    );

    request.log.info(
      {
        returnNumber: params.returnNumber,
        mimeType: lampiran.mimeType,
        sizeBytes: lampiran.sizeBytes,
      },
      "Lampiran permintaan retur berhasil diunggah.",
    );

    return reply.code(201).send({
      success: true,
      message: "Lampiran retur berhasil diunggah.",
      data: {
        id: lampiran.id,
        originalName: lampiran.originalName,
        mimeType: lampiran.mimeType,
        sizeBytes: lampiran.sizeBytes,
        url: lampiran.publicUrl,
        createdAt: lampiran.createdAt.toISOString(),
      },
      requestId: request.id,
    });
  }

  // ========================================================
  // 7. DAFTAR RETUR ADMINISTRATOR
  // ========================================================

  async daftarAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const query = daftarReturQuerySchema.parse(
      request.query,
    );

    const hasil = await this.service.daftarAdmin(query);

    return reply.code(200).send({
      success: true,
      message: "Daftar retur administrator berhasil diambil.",
      data: {
        requests: hasil.items.map(serialisasiDaftarRetur),

        pagination: {
          page: query.page,
          limit: query.limit,
          total: hasil.total,
          totalPages: Math.ceil(
            hasil.total / query.limit,
          ),
        },
      },
      requestId: request.id,
    });
  }

  // ========================================================
  // 8. DETAIL RETUR ADMINISTRATOR
  // ========================================================

  async detailAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const retur = await this.service.detailAdmin(
      params.returnNumber,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail retur berhasil diambil.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 9. MENINJAU RETUR ADMINISTRATOR
  // ========================================================

  async tinjauAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const input = tinjauReturSchema.parse(
      request.body,
    );

    const retur = await this.service.tinjauRetur(
      params.returnNumber,
      adminId,
      input,
    );

    let pesan: string;

    switch (input.status) {
      case "UNDER_REVIEW":
        pesan = "Permintaan retur sedang ditinjau.";
        break;

      case "APPROVED":
        pesan = "Permintaan retur berhasil disetujui.";
        break;

      case "REJECTED":
        pesan = "Permintaan retur berhasil ditolak.";
        break;
    }

    return reply.code(200).send({
      success: true,
      message: pesan,
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 10. MENCATAT PENERIMAAN BARANG RETUR
  // ========================================================

  async terimaBarangAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const retur = await this.service.terimaBarangRetur(
      params.returnNumber,
      adminId,
    );

    return reply.code(200).send({
      success: true,
      message: "Penerimaan barang retur berhasil dicatat.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 11. MEMERIKSA BARANG RETUR
  // ========================================================

  async periksaBarangAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const input = periksaReturSchema.parse(
      request.body,
    );

    const retur = await this.service.periksaBarangRetur(
      params.returnNumber,
      adminId,
      input,
    );

    return reply.code(200).send({
      success: true,
      message: "Pemeriksaan barang retur berhasil disimpan.",
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }

  // ========================================================
  // 12. MENCATAT HASIL REFUND
  // ========================================================

  async prosesRefundAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const adminId = ambilIdPengguna(request);

    const params = nomorReturParamsSchema.parse(
      request.params,
    );

    const input = prosesRefundSchema.parse(
      request.body,
    );

    const retur = await this.service.prosesRefund(
      params.returnNumber,
      adminId,
      input,
    );

    const pesan =
      input.status === "SUCCEEDED"
        ? "Keberhasilan refund berhasil dicatat."
        : "Kegagalan refund berhasil dicatat.";

    return reply.code(200).send({
      success: true,
      message: pesan,
      data: serialisasiDetailRetur(retur),
      requestId: request.id,
    });
  }
}

export default ReturRefundController;
