import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";

import { env } from "../config/environment.js";

const keamananPlugin: FastifyPluginAsync = async (fastify) => {
  // Mengatur akses lintas origin.
  await fastify.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  // Mengaktifkan HTTP security headers.
  await fastify.register(helmet);

  // Mengaktifkan parsing dan pengelolaan cookie.
  await fastify.register(cookie, {
    secret: env.COOKIE_SECRET,
  });

  // Membatasi jumlah request.
  await fastify.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });

  fastify.log.info("Plugin keamanan ZUGOCAM berhasil diinisialisasi.");
};

export default fp(keamananPlugin, {
  name: "zugocam-security",
});
