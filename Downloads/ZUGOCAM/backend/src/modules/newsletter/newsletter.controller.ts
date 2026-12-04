import type { FastifyReply, FastifyRequest } from "fastify";

import { langgananNewsletterSchema } from "./newsletter.schema.js";

import type { NewsletterService } from "./newsletter.service.js";

// Controller HTTP untuk newsletter.
export class NewsletterController {
  constructor(private readonly service: NewsletterService) {}

  // Menangani permintaan pendaftaran newsletter.
  async langganan(request: FastifyRequest, reply: FastifyReply) {
    const validasi = langgananNewsletterSchema.safeParse(request.body);

    // Mengembalikan kesalahan apabila input tidak valid.
    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        code: "VALIDATION_ERROR",
        message: "Data newsletter tidak valid.",

        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),

        requestId: request.id,
      });
    }

    // Menjalankan proses pendaftaran melalui service.
    const data = await this.service.langganan(validasi.data);

    // Tidak mencatat alamat email pengguna ke log.
    request.log.info("Permintaan pendaftaran newsletter berhasil diproses.");

    return reply.code(200).send({
      success: true,
      message: "Terima kasih. Pendaftaran newsletter berhasil diproses.",
      data,
      requestId: request.id,
    });
  }
}

export default NewsletterController;
