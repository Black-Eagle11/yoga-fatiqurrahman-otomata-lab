import { env } from "./config/environment.js";
import { buildApp } from "./app.js";

const app = buildApp();

let sedangShutdown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (sedangShutdown) return;

  sedangShutdown = true;

  app.log.info({ signal }, "Memulai graceful shutdown ZUGOCAM.");

  try {
    await app.close();
    app.log.info("Backend ZUGOCAM berhasil dihentikan.");
    process.exitCode = 0;
  } catch (error) {
    app.log.error({ err: error }, "Gagal melakukan shutdown.");
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({
    host: env.HOST,
    port: env.PORT,
  });

  app.log.info(
    {
      host: env.HOST,
      port: env.PORT,
      environment: env.NODE_ENV,
    },
    "Backend ZUGOCAM berhasil dijalankan.",
  );
} catch (error) {
  app.log.error({ err: error }, "Backend ZUGOCAM gagal dijalankan.");

  await app.close().catch(() => undefined);
  process.exitCode = 1;
}
