import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";

import { AppError } from "./app-error.js";
import { env } from "../../config/environment.js";

interface BentukResponsError {
  statusCode: number;
  errorCode: string;
  message: string;
  details: unknown;
}

// Memeriksa apakah nilai merupakan object.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Mengambil kode error dari object.
function ambilKodeError(error: unknown): string | undefined {
  if (!isRecord(error)) {
    return undefined;
  }

  const code = error.code;

  return typeof code === "string" ? code : undefined;
}

// Membentuk respons error internal.
function buatResponsInternal(): BentukResponsError {
  return {
    statusCode: 500,
    errorCode: "INTERNAL_SERVER_ERROR",
    message: "Terjadi kesalahan pada server.",
    details: undefined,
  };
}

// Mengubah AppError menjadi format respons API.
function buatResponsAppError(error: AppError): BentukResponsError {
  return {
    statusCode: error.statusCode,
    errorCode: error.code,
    message: error.message,
    details: error.details,
  };
}

// Mengubah ZodError menjadi format respons API.
function buatResponsValidasi(error: ZodError): BentukResponsError {
  return {
    statusCode: 400,
    errorCode: "VALIDATION_ERROR",
    message: "Data yang dikirim tidak valid.",
    details: error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  };
}

// Menangani error yang berasal dari Prisma.
function buatResponsErrorPrisma(
  code: string | undefined,
): BentukResponsError | undefined {
  switch (code) {
    case "P2002":
      return {
        statusCode: 409,
        errorCode: "DUPLICATE_DATA",
        message: "Data sudah terdaftar.",
        details: undefined,
      };

    case "P2025":
      return {
        statusCode: 404,
        errorCode: "DATA_NOT_FOUND",
        message: "Data tidak ditemukan.",
        details: undefined,
      };

    case "P2003":
      return {
        statusCode: 409,
        errorCode: "RELATION_CONFLICT",
        message: "Data masih memiliki relasi dengan data lain.",
        details: undefined,
      };

    default:
      return undefined;
  }
}

// Menangani error dari Fastify atau error umum lainnya.
function buatResponsErrorUmum(error: unknown): BentukResponsError {
  if (!isRecord(error)) {
    return buatResponsInternal();
  }

  const response = buatResponsInternal();

  const candidateStatus = error.statusCode;
  const candidateMessage = error.message;

  if (
    typeof candidateStatus === "number" &&
    candidateStatus >= 400 &&
    candidateStatus < 500
  ) {
    response.statusCode = candidateStatus;
    response.errorCode = "REQUEST_ERROR";

    if (typeof candidateMessage === "string") {
      response.message = candidateMessage;
    }
  }

  if (Array.isArray(error.validation)) {
    response.details = error.validation;
  }

  return response;
}

// Mengklasifikasikan error berdasarkan jenisnya.
function klasifikasiError(error: unknown): BentukResponsError {
  if (error instanceof AppError) {
    return buatResponsAppError(error);
  }

  if (error instanceof ZodError) {
    return buatResponsValidasi(error);
  }

  const prismaResponse = buatResponsErrorPrisma(ambilKodeError(error));

  if (prismaResponse) {
    return prismaResponse;
  }

  return buatResponsErrorUmum(error);
}

// Menyembunyikan detail error internal pada production.
function sanitasiResponsProduction(
  response: BentukResponsError,
): BentukResponsError {
  if (env.NODE_ENV !== "production" || response.statusCode < 500) {
    return response;
  }

  return {
    ...response,
    message: "Terjadi kesalahan internal pada server.",
    details: undefined,
  };
}

// Mendaftarkan global error handler Fastify.
export function daftarkanErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: unknown, request, reply) => {
    request.log.error(
      {
        err: error,
        requestId: request.id,
      },
      "Permintaan gagal diproses",
    );

    const response = sanitasiResponsProduction(klasifikasiError(error));

    return reply.code(response.statusCode).send({
      success: false,
      error: {
        code: response.errorCode,
        message: response.message,
        ...(response.details !== undefined
          ? { details: response.details }
          : {}),
      },
      requestId: request.id,
    });
  });
}
