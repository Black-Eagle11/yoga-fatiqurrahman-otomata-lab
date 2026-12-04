import type { FastifyReply, FastifyRequest } from "fastify";

import {
  daftarArtikelQuerySchema,
  slugArtikelParamsSchema,
} from "./artikel.schema.js";

import { ArtikelService } from "./artikel.service.js";

export class ArtikelController {
  constructor(private readonly service: ArtikelService) {}

  async daftarPublik(request: FastifyRequest, reply: FastifyReply) {
    const validasi = daftarArtikelQuerySchema.safeParse(request.query);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Parameter daftar artikel tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const hasil = await this.service.daftarPublik(validasi.data);

    return reply.code(200).send({
      success: true,
      message: "Daftar artikel berhasil diambil.",
      ...hasil,
      requestId: request.id,
    });
  }

  async daftarKategori(request: FastifyRequest, reply: FastifyReply) {
    const data = await this.service.daftarKategori();

    return reply.code(200).send({
      success: true,
      message: "Kategori artikel berhasil diambil.",
      data,
      requestId: request.id,
    });
  }

  async detailPublik(request: FastifyRequest, reply: FastifyReply) {
    const validasi = slugArtikelParamsSchema.safeParse(request.params);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Slug artikel tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const data = await this.service.detailPublik(validasi.data.slug);

    return reply.code(200).send({
      success: true,
      message: "Detail artikel berhasil diambil.",
      data,
      requestId: request.id,
    });
  }
}

export default ArtikelController;
