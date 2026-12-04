
import { Buffer } from "node:buffer";

import type {
  FastifyReply,
  FastifyRequest,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import type { StorageProvider } from "../../integrations/storage/storage-provider.js";

import {
  daftarKlaimGaransiSchema,
  daftarKlaimGaransiAdminSchema,
  idKlaimGaransiParamsSchema,
  buatKlaimGaransiSchema,
  batalkanKlaimGaransiSchema,
  ubahStatusKlaimGaransiSchema,
  tambahLampiranKlaimGaransiSchema,
} from "./klaim-garansi.schema.js";

import type {
  KlaimGaransiService,
} from "./klaim-garansi.service.js";

// ==========================================================
// KONSTANTA CONTROLLER
// ==========================================================

const BATAS_UKURAN_FILE = 50 * 1024 * 1024;

const NAMA_FIELD_FILE = "file";

// MIME type file bukti klaim yang diperbolehkan.
const MIME_FILE_DIDUKUNG: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
]);

// ==========================================================
// TIPE VALIDASI
// ==========================================================

interface IssueValidasi {
  path: readonly PropertyKey[];
  message: string;
}

// ==========================================================
// TIPE MULTIPART
// ==========================================================

// Tipe bagian multipart yang disediakan Fastify.
type BagianMultipart = ReturnType<
  FastifyRequest["parts"]
> extends AsyncIterable<infer T>
  ? T
  : never;

// Tipe khusus bagian file multipart.
type BagianFileMultipart = Extract<
  BagianMultipart,
  {
    type: "file";
  }
>;

// MIME type yang telah diizinkan.
type MimeLampiran =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif"
  | "application/pdf";

// Data file yang sudah dibaca dari request.
interface BerkasLampiran {
  buffer: Buffer;
  originalName: string;
  mimetype: MimeLampiran;
}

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
// IDENTITAS PENGGUNA
// ==========================================================

// Mengambil ID pengguna yang sudah terautentikasi.
function ambilUserId(request: FastifyRequest): string {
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

// ==========================================================
// ERROR MULTIPART
// ==========================================================

// Mengambil kode kesalahan dari objek error.
function ambilKodeKesalahan(error: unknown): string | undefined {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error)
  ) {
    return undefined;
  }

  return typeof error.code === "string"
    ? error.code
    : undefined;
}

// Mengubah error multipart menjadi error aplikasi.
function tanganiKesalahanMultipart(error: unknown): never {
  if (error instanceof AppError) {
    throw error;
  }

  const kodeKesalahan = ambilKodeKesalahan(error);

  switch (kodeKesalahan) {
    case "FST_FILES_LIMIT":
    case "FST_FIELDS_LIMIT":
    case "FST_PARTS_LIMIT":
      throw new AppError(
        "Jumlah bagian multipart yang dikirim melebihi batas.",
        400,
        "WARRANTY_ATTACHMENT_MULTIPART_LIMIT",
      );

    case "FST_REQ_FILE_TOO_LARGE":
      throw new AppError(
        "Ukuran lampiran melebihi batas maksimum 50 MB.",
        413,
        "WARRANTY_ATTACHMENT_TOO_LARGE",
      );

    default:
      throw error;
  }
}

// ==========================================================
// VALIDASI FILE
// ==========================================================

// Memastikan request menggunakan multipart/form-data.
function validasiContentTypeMultipart(
  request: FastifyRequest,
): void {
  if (!request.isMultipart()) {
    throw new AppError(
      "Request harus menggunakan multipart/form-data.",
      415,
      "WARRANTY_ATTACHMENT_MULTIPART_REQUIRED",
    );
  }
}

// Memastikan bagian yang diterima merupakan file.
function validasiBagianFile(
  part: BagianMultipart,
): asserts part is BagianFileMultipart {
  if (part.type !== "file") {
    throw new AppError(
      "Endpoint ini hanya menerima satu file lampiran.",
      400,
      "WARRANTY_ATTACHMENT_FIELD_INVALID",
    );
  }

  if (part.fieldname !== NAMA_FIELD_FILE) {
    throw new AppError(
      "Nama field file harus menggunakan nama file.",
      400,
      "WARRANTY_ATTACHMENT_FIELD_NAME_INVALID",
    );
  }
}

// Memastikan MIME type file diperbolehkan.
function validasiMimeLampiran(
  mimetype: string,
): asserts mimetype is MimeLampiran {
  if (!MIME_FILE_DIDUKUNG.has(mimetype)) {
    throw new AppError(
      "Format lampiran tidak didukung. Gunakan JPEG, PNG, WebP, AVIF, atau PDF.",
      415,
      "WARRANTY_ATTACHMENT_TYPE_UNSUPPORTED",
    );
  }
}

// Membaca isi file menjadi buffer.
async function bacaBufferLampiran(
  part: BagianFileMultipart,
): Promise<Buffer> {
  let buffer: Buffer;

  try {
    buffer = await part.toBuffer();
  } catch (error: unknown) {
    tanganiKesalahanMultipart(error);
  }

  if (part.file.truncated) {
    throw new AppError(
      "File terpotong karena melebihi batas ukuran.",
      413,
      "WARRANTY_ATTACHMENT_TOO_LARGE",
    );
  }

  if (buffer.length === 0) {
    throw new AppError(
      "Lampiran tidak boleh kosong.",
      400,
      "WARRANTY_ATTACHMENT_EMPTY",
    );
  }

  if (buffer.length > BATAS_UKURAN_FILE) {
    throw new AppError(
      "Ukuran lampiran maksimal 50 MB.",
      413,
      "WARRANTY_ATTACHMENT_TOO_LARGE",
    );
  }

  return buffer;
}

// Memproses satu bagian multipart menjadi data lampiran.
async function prosesBagianMultipart(
  part: BagianMultipart,
): Promise<BerkasLampiran> {
  validasiBagianFile(part);

  const mimetype = part.mimetype.trim().toLowerCase();

  validasiMimeLampiran(mimetype);

  const buffer = await bacaBufferLampiran(part);

  return {
    buffer,
    originalName: part.filename || "bukti-klaim",
    mimetype,
  };
}

// Membaca satu lampiran dari request.
async function bacaBerkasLampiran(
  request: FastifyRequest,
): Promise<BerkasLampiran> {
  validasiContentTypeMultipart(request);

  let berkas: BerkasLampiran | null = null;

  try {
    for await (const part of request.parts()) {
      if (berkas !== null) {
        throw new AppError(
          "Satu request hanya boleh mengunggah satu lampiran.",
          400,
          "WARRANTY_ATTACHMENT_LIMIT_EXCEEDED",
        );
      }

      berkas = await prosesBagianMultipart(part);
    }
  } catch (error: unknown) {
    tanganiKesalahanMultipart(error);
  }

  if (berkas === null) {
    throw new AppError(
      "File lampiran wajib diunggah.",
      400,
      "WARRANTY_ATTACHMENT_REQUIRED",
    );
  }

  return berkas;
}

// ==========================================================
// VALIDASI STORAGE
// ==========================================================

// Memastikan layanan penyimpanan file tersedia.
function pastikanStorageTersedia(
  storage: StorageProvider | undefined,
): asserts storage is StorageProvider {
  if (!storage) {
    throw new AppError(
      "Layanan penyimpanan file tidak tersedia.",
      503,
      "STORAGE_UNAVAILABLE",
    );
  }
}

// ==========================================================
// PEMBERSIHAN FILE
// ==========================================================

// Menghapus file ketika penyimpanan metadata database gagal.
async function bersihkanFileLampiran(
  storage: StorageProvider,
  storageKey: string,
  request: FastifyRequest,
  claimId: string,
): Promise<void> {
  try {
    await storage.delete(storageKey);
  } catch (error: unknown) {
    request.log.error(
      {
        err: error,
        storageKey,
        claimId,
      },
      "Pembersihan file lampiran setelah kegagalan database tidak berhasil.",
    );
  }
}

// ==========================================================
// FACTORY CONTROLLER KLAIM GARANSI
// ==========================================================

export class KlaimGaransiController {
  constructor(
    private readonly service: KlaimGaransiService,
    private readonly storage?: StorageProvider,
  ) {}

  // ========================================================
  // 1. DAFTAR KLAIM PELANGGAN
  // ========================================================

  // GET /warranty-claims
  async daftar(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasi = daftarKlaimGaransiSchema.safeParse(
      request.query,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter daftar klaim garansi tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = ambilUserId(request);

    const hasil = await this.service.daftar(
      userId,
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar klaim garansi berhasil diambil.",
      data: hasil.items,
      meta: hasil.meta,
      requestId: request.id,
    });
  }

  // ========================================================
  // 2. DETAIL KLAIM PELANGGAN
  // ========================================================

  // GET /warranty-claims/:claimId
  async detail(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasi = idKlaimGaransiParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID klaim garansi tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = ambilUserId(request);

    const hasil = await this.service.detail(
      userId,
      validasi.data.claimId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail klaim garansi berhasil diambil.",
      data: hasil,
      requestId: request.id,
    });
  }

  // ========================================================
  // 3. MEMBUAT KLAIM GARANSI
  // ========================================================

  // POST /warranty-claims
  async buat(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasi = buatKlaimGaransiSchema.safeParse(
      request.body,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Data pengajuan klaim garansi tidak valid.",
        validasi.error.issues,
      );
    }

    const userId = ambilUserId(request);

    const hasil = await this.service.buat(
      userId,
      validasi.data,
    );

    request.log.info(
      {
        claimId: hasil.id,
        claimNumber: hasil.claimNumber,
        userId,
      },
      "Klaim garansi baru berhasil dibuat.",
    );

    return reply.code(201).send({
      success: true,
      message: "Pengajuan klaim garansi berhasil dibuat.",
      data: hasil,
      requestId: request.id,
    });
  }

  // ========================================================
  // 4. MEMBATALKAN KLAIM GARANSI
  // ========================================================

  // POST /warranty-claims/:claimId/cancel
  async batalkan(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasiParams = idKlaimGaransiParamsSchema.safeParse(
      request.params,
    );

    if (!validasiParams.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID klaim garansi tidak valid.",
        validasiParams.error.issues,
      );
    }

    const validasiBody = batalkanKlaimGaransiSchema.safeParse(
      request.body ?? {},
    );

    if (!validasiBody.success) {
      return responsValidasi(
        reply,
        request,
        "Data pembatalan klaim garansi tidak valid.",
        validasiBody.error.issues,
      );
    }

    const userId = ambilUserId(request);

    const hasil = await this.service.batalkan(
      userId,
      validasiParams.data.claimId,
      validasiBody.data,
    );

    request.log.info(
      {
        claimId: hasil.id,
        claimNumber: hasil.claimNumber,
        userId,
      },
      "Klaim garansi berhasil dibatalkan oleh pelanggan.",
    );

    return reply.code(200).send({
      success: true,
      message: "Klaim garansi berhasil dibatalkan.",
      data: hasil,
      requestId: request.id,
    });
  }

  // ========================================================
  // 5. MENGUNGGAH LAMPIRAN KLAIM GARANSI
  // ========================================================

  // POST /warranty-claims/:claimId/attachments
  async tambahLampiran(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasiParams = idKlaimGaransiParamsSchema.safeParse(
      request.params,
    );

    if (!validasiParams.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID klaim garansi tidak valid.",
        validasiParams.error.issues,
      );
    }

    const userId = ambilUserId(request);

    // Menyimpan referensi storage setelah validasi.
    const storage = this.storage;

    // Memastikan storage tersedia sebelum membaca file.
    pastikanStorageTersedia(storage);

    // Membaca satu file dari multipart/form-data.
    const berkas = await bacaBerkasLampiran(request);

    // Mengunggah file melalui storage provider.
    const fileTersimpan = await storage.upload({
      buffer: berkas.buffer,
      originalName: berkas.originalName,
      mimetype: berkas.mimetype,
    });

    try {
      // Metadata dibuat dari hasil upload server.
      // Pelanggan tidak dapat menentukan storage key sendiri.
      const input = {
        attachments: [
          {
            storageKey: fileTersimpan.key,
            publicUrl: fileTersimpan.publicUrl,
            originalName: fileTersimpan.originalName,
            mimeType: fileTersimpan.mimeType,
            sizeBytes: fileTersimpan.size,
          },
        ],
      };

      // Memvalidasi metadata hasil upload menggunakan schema.
      const validasiLampiran =
        tambahLampiranKlaimGaransiSchema.safeParse(input);

      if (!validasiLampiran.success) {
        throw new AppError(
          "Metadata lampiran yang dihasilkan tidak valid.",
          500,
          "WARRANTY_ATTACHMENT_METADATA_INVALID",
        );
      }

      // Menyimpan metadata lampiran melalui service.
      const hasil = await this.service.tambahLampiran(
        userId,
        validasiParams.data.claimId,
        validasiLampiran.data,
      );

      request.log.info(
        {
          claimId: validasiParams.data.claimId,
          attachmentId: hasil[0]?.id,
          mimeType: fileTersimpan.mimeType,
          size: fileTersimpan.size,
        },
        "Lampiran klaim garansi berhasil diunggah.",
      );

      return reply.code(201).send({
        success: true,
        message: "Lampiran klaim garansi berhasil diunggah.",
        data: hasil,
        requestId: request.id,
      });
    } catch (error: unknown) {
      // Menghindari file yatim ketika penyimpanan metadata gagal.
      await bersihkanFileLampiran(
        storage,
        fileTersimpan.key,
        request,
        validasiParams.data.claimId,
      );

      throw error;
    }
  }

  // ========================================================
  // 6. DAFTAR KLAIM ADMIN
  // ========================================================

  // GET /admin/warranty-claims
  async daftarAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasi = daftarKlaimGaransiAdminSchema.safeParse(
      request.query,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter daftar klaim administrator tidak valid.",
        validasi.error.issues,
      );
    }

    const hasil = await this.service.daftarAdmin(
      validasi.data,
    );

    return reply.code(200).send({
      success: true,
      message: "Daftar klaim garansi administrator berhasil diambil.",
      data: hasil.items,
      meta: hasil.meta,
      requestId: request.id,
    });
  }

  // ========================================================
  // 7. DETAIL KLAIM ADMIN
  // ========================================================

  // GET /admin/warranty-claims/:claimId
  async detailAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasi = idKlaimGaransiParamsSchema.safeParse(
      request.params,
    );

    if (!validasi.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID klaim garansi tidak valid.",
        validasi.error.issues,
      );
    }

    const hasil = await this.service.detailAdmin(
      validasi.data.claimId,
    );

    return reply.code(200).send({
      success: true,
      message: "Detail klaim garansi berhasil diambil.",
      data: hasil,
      requestId: request.id,
    });
  }

  // ========================================================
  // 8. MEMPERBARUI STATUS KLAIM ADMIN
  // ========================================================

  // PATCH /admin/warranty-claims/:claimId/status
  async perbaruiStatusAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const validasiParams = idKlaimGaransiParamsSchema.safeParse(
      request.params,
    );

    if (!validasiParams.success) {
      return responsValidasi(
        reply,
        request,
        "Parameter ID klaim garansi tidak valid.",
        validasiParams.error.issues,
      );
    }

    const validasiBody = ubahStatusKlaimGaransiSchema.safeParse(
      request.body,
    );

    if (!validasiBody.success) {
      return responsValidasi(
        reply,
        request,
        "Data perubahan status klaim tidak valid.",
        validasiBody.error.issues,
      );
    }

    const adminId = ambilUserId(request);

    const hasil = await this.service.perbaruiStatusAdmin(
      validasiParams.data.claimId,
      adminId,
      validasiBody.data,
    );

    request.log.info(
      {
        claimId: hasil.id,
        claimNumber: hasil.claimNumber,
        adminId,
        status: hasil.status,
      },
      "Status klaim garansi berhasil diperbarui administrator.",
    );

    return reply.code(200).send({
      success: true,
      message: "Status klaim garansi berhasil diperbarui.",
      data: hasil,
      requestId: request.id,
    });
  }
}

export default KlaimGaransiController;
