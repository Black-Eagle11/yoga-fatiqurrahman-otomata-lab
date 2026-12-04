import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

import jwt from "@fastify/jwt";

import { env } from "../config/environment.js";

const autentikasiPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(jwt, {
    secret: env.JWT_SECRET,

    sign: {
      expiresIn: env.JWT_EXPIRES_IN,
    },

    cookie: {
      cookieName: "zugocam_token",
      signed: false,
    },
  });

  fastify.log.info("Plugin autentikasi JWT berhasil diinisialisasi.");
};

export default fp(autentikasiPlugin, {
  name: "zugocam-authentication",
  dependencies: ["zugocam-security"],
});
