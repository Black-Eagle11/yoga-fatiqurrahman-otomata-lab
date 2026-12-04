import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

import { prisma } from "../lib/prisma.js";

const databasePlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate("prisma", prisma);

  try {
    await prisma.$connect();

    fastify.log.info("Koneksi Prisma ke MySQL berhasil.");
  } catch (error) {
    fastify.log.error({ err: error }, "Gagal menghubungkan Prisma ke MySQL.");

    throw error;
  }

  fastify.addHook("onClose", async () => {
    await prisma.$disconnect();

    fastify.log.info("Koneksi Prisma berhasil ditutup.");
  });
};

export default fp(databasePlugin, {
  name: "zugocam-database",
});
