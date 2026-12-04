import type { FastifyReply, FastifyRequest } from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { dashboardQuerySchema } from "./dashboard.schema.js";

import { DashboardService } from "./dashboard.service.js";

export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  // Mengambil ringkasan dashboard administrator.
  ambilRingkasan = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> => {
    const validasi = dashboardQuerySchema.safeParse(request.query);

    if (!validasi.success) {
      throw new AppError("Parameter dashboard tidak valid.", {
        statusCode: 400,
        code: "DASHBOARD_VALIDATION_ERROR",
        details: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const userId = request.user?.sub;

    if (typeof userId !== "string" || userId.trim().length === 0) {
      throw new AppError(
        "Autentikasi diperlukan untuk mengakses dashboard.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    const data = await this.service.ambilRingkasan(
      userId,
      validasi.data.period,
    );

    return reply.code(200).send({
      success: true,
      message: "Ringkasan dashboard berhasil diambil.",
      data,
      requestId: request.id,
    });
  };
}

export default DashboardController;
