
import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import autentikasiRoutes from "../modules/autentikasi/autentikasi.routes.js";
import penggunaRoutes from "../modules/pengguna/pengguna.routes.js";

import produkRoutes from "../modules/produk/produk.routes.js";
import { produkAdminRoutesPlugin } from "../modules/produk/produk.admin.routes.js";

import kategoriRoutes from "../modules/kategori/kategori.routes.js";
import { kategoriAdminRoutesPlugin } from "../modules/kategori/kategori.admin.routes.js";

import pencarianRoutes from "../modules/pencarian/pencarian.routes.js";
import perbandinganProdukRoutes from "../modules/perbandingan-produk/perbandingan-produk.routes.js";

import keranjangRoutes from "../modules/keranjang/keranjang.routes.js";
import wishlistRoutes from "../modules/wishlist/wishlist.routes.js";
import checkoutRoutes from "../modules/checkout/checkout.routes.js";

import stokRoutes from "../modules/stok/stok.routes.js";
import pesananRoutes from "../modules/pesanan/pesanan.routes.js";
import { pesananAdminRoutesPlugin } from "../modules/pesanan/pesanan.admin.routes.js";

import returRefundRoutes from "../modules/retur-refund/retur-refund.routes.js";
import { returRefundAdminRoutesPlugin } from "../modules/retur-refund/retur-refund.admin.routes.js";

import { ulasanRoutesPlugin } from "../modules/ulasan/ulasan.routes.js";
import { ulasanAdminRoutesPlugin } from "../modules/ulasan/ulasan.admin.routes.js";

import pengirimanRoutes from "../modules/pengiriman/pengiriman.routes.js";
import { pengirimanAdminRoutesPlugin } from "../modules/pengiriman/pengiriman.admin.routes.js";
import pengirimanWebhookRoutes from "../modules/pengiriman/pengiriman.webhook.routes.js";

import pembayaranRoutes from "../modules/pembayaran/pembayaran.routes.js";
import pembayaranWebhookRoutes from "../modules/pembayaran/webhook.routes.js";

import pembayaranQrisRoutes from "../modules/pembayaran-qris/pembayaran-qris.routes.js";
import { pembayaranQrisAdminRoutesPlugin } from "../modules/pembayaran-qris/pembayaran-qris.admin.routes.js";

import promoRoutes from "../modules/promo/promo.routes.js";
import promoAdminRoutes from "../modules/promo/promo.admin.routes.js";

import dashboardRoutes from "../modules/dashboard/dashboard.routes.js";
import artikelRoutes from "../modules/artikel/artikel.routes.js";

import faqRoutes from "../modules/faq/faq.routes.js";
import { faqAdminRoutesPlugin } from "../modules/faq/faq.admin.routes.js";

import klaimGaransiRoutes from "../modules/klaim-garansi/klaim-garansi.routes.js";
import { klaimGaransiAdminRoutesPlugin } from "../modules/klaim-garansi/klaim-garansi.admin.routes.js";

import newsletterRoutes from "../modules/newsletter/newsletter.routes.js";
import aiRoutes from "../modules/ai/ai.routes.js";

// Metadata tambahan untuk dokumentasi Swagger.
type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// Informasi utama REST API.
const INFORMASI_API = {
  name: "ZUGOCAM API",
  version: "1.0.0",
  apiVersion: "v1",
  baseUrl: "/api/v1",
} as const;

// Daftar seluruh kelompok endpoint API.
const DAFTAR_ENDPOINT_API = {
  health: "/api/v1/health",
  readiness: "/api/v1/ready",

  authentication: "/api/v1/auth",
  users: "/api/v1/users",

  products: "/api/v1/products",
  productManagement: "/api/v1/admin/products",

  categories: "/api/v1/categories",
  categoryManagement: "/api/v1/admin/categories",

  search: "/api/v1/search",
  productComparison: "/api/v1/product-comparison",

  cart: "/api/v1/cart",
  wishlist: "/api/v1/wishlist",
  checkout: "/api/v1/checkout",

  stockManagement: "/api/v1/admin/stocks",

  orders: "/api/v1/orders",
  orderManagement: "/api/v1/admin/orders",

  returns: "/api/v1/returns",
  returnManagement: "/api/v1/admin/returns",

  payments: "/api/v1/payments",
  paymentWebhook: "/api/v1/payments/webhook",

  qrisPayments: "/api/v1/payments/qris",
  qrisPaymentInstructions: "/api/v1/payments/qris/:orderNumber",
  qrisPaymentManagement: "/api/v1/admin/payments/qris",
  qrisConfiguration: "/api/v1/admin/payments/qris/configuration",
  qrisConfigurationImage: "/api/v1/admin/payments/qris/configuration/image",
  qrisPaymentVerification: "/api/v1/admin/payments/qris/:paymentId/verify",

  reviews: "/api/v1/reviews",
  reviewManagement: "/api/v1/admin/reviews",

  shipping: "/api/v1/shipping",
  shippingManagement: "/api/v1/admin/shipping",
  shippingWebhook: "/api/v1/webhooks/biteship",

  warrantyClaims: "/api/v1/warranty-claims",
  warrantyClaimManagement: "/api/v1/admin/warranty-claims",

  promotions: "/api/v1/promos",
  promotionManagement: "/api/v1/admin/promos",

  dashboard: "/api/v1/admin/dashboard",
  articles: "/api/v1/articles",

  faqs: "/api/v1/faqs",
  faqManagement: "/api/v1/admin/faqs",

  newsletter: "/api/v1/newsletter",
  ai: "/api/v1/ai",
} as const;

// Jumlah kelompok modul bisnis yang didaftarkan.
// Webhook pengiriman dihitung sebagai endpoint infrastruktur terpisah.
const TOTAL_KELOMPOK_MODUL = 23;

// Schema informasi REST API.
const schemaInformasiApi: SchemaDokumentasi = {
  tags: ["Sistem"],
  summary: "Mengambil informasi REST API",
  description:
    "Mengambil informasi umum ZUGOCAM API, versi aplikasi, base URL, dan daftar kelompok endpoint yang tersedia.",

  response: {
    200: {
      type: "object",
      properties: {
        success: {
          type: "boolean",
        },

        name: {
          type: "string",
        },

        version: {
          type: "string",
        },

        apiVersion: {
          type: "string",
        },

        baseUrl: {
          type: "string",
        },

        description: {
          type: "string",
        },

        endpoints: {
          type: "object",
          additionalProperties: {
            type: "string",
          },
        },

        requestId: {
          type: "string",
        },
      },
    },
  },
};

// Schema health check.
const schemaHealthCheck: SchemaDokumentasi = {
  tags: ["Sistem"],
  summary: "Memeriksa kesehatan aplikasi",
  description:
    "Memeriksa apakah proses backend ZUGOCAM masih berjalan dan memberikan informasi uptime aplikasi.",

  response: {
    200: {
      type: "object",
      properties: {
        success: {
          type: "boolean",
        },

        status: {
          type: "string",
        },

        service: {
          type: "string",
        },

        timestamp: {
          type: "string",
          format: "date-time",
        },

        uptimeSeconds: {
          type: "number",
        },

        requestId: {
          type: "string",
        },
      },
    },
  },
};

// Schema readiness check.
const schemaReadinessCheck: SchemaDokumentasi = {
  tags: ["Sistem"],
  summary: "Memeriksa kesiapan aplikasi",
  description:
    "Memeriksa kesiapan backend menerima request dengan melakukan pemeriksaan koneksi database. Menghasilkan HTTP 503 apabila database tidak tersedia.",

  response: {
    200: {
      type: "object",
      properties: {
        success: {
          type: "boolean",
        },

        status: {
          type: "string",
        },

        checks: {
          type: "object",
          properties: {
            database: {
              type: "string",
            },
          },
        },

        service: {
          type: "string",
        },

        timestamp: {
          type: "string",
          format: "date-time",
        },

        requestId: {
          type: "string",
        },
      },
    },

    503: {
      type: "object",
      properties: {
        success: {
          type: "boolean",
        },

        status: {
          type: "string",
        },

        checks: {
          type: "object",
          properties: {
            database: {
              type: "string",
            },
          },
        },

        service: {
          type: "string",
        },

        timestamp: {
          type: "string",
          format: "date-time",
        },

        requestId: {
          type: "string",
        },
      },
    },
  },
};

// Registrasi seluruh endpoint utama ZUGOCAM.
const routes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // 1. Informasi REST API.
  fastify.get(
    "/",
    {
      schema: schemaInformasiApi,
    },
    (request) => ({
      success: true,
      ...INFORMASI_API,
      description: "REST API untuk platform e-commerce ZUGOCAM.",
      endpoints: DAFTAR_ENDPOINT_API,
      requestId: request.id,
    }),
  );

  // 2. Health check.
  fastify.get(
    "/health",
    {
      schema: schemaHealthCheck,
    },
    (request) => ({
      success: true,
      status: "ok",
      service: "zugocam-api",
      timestamp: new Date().toISOString(),
      uptimeSeconds: process.uptime(),
      requestId: request.id,
    }),
  );

  // 3. Readiness check.
  fastify.get(
    "/ready",
    {
      schema: schemaReadinessCheck,
    },
    async (request, reply) => {
      try {
        const hasilPemeriksaan =
          await fastify.prisma.$queryRaw<unknown[]>`
            SELECT 1
          `;

        if (
          !Array.isArray(hasilPemeriksaan) ||
          hasilPemeriksaan.length === 0
        ) {
          throw new Error(
            "Pemeriksaan koneksi database tidak menghasilkan data.",
          );
        }

        return reply.code(200).send({
          success: true,
          status: "ready",

          checks: {
            database: "up",
          },

          service: "zugocam-api",
          timestamp: new Date().toISOString(),
          requestId: request.id,
        });
      } catch (error_: unknown) {
        request.log.error(
          {
            err: error_,
          },
          "Pemeriksaan readiness database gagal.",
        );

        return reply.code(503).send({
          success: false,
          status: "not_ready",

          checks: {
            database: "down",
          },

          service: "zugocam-api",
          timestamp: new Date().toISOString(),
          requestId: request.id,
        });
      }
    },
  );

  // 4. Modul autentikasi.
  fastify.register(autentikasiRoutes, {
    prefix: "/auth",
  });

  // 5. Modul pengguna.
  fastify.register(penggunaRoutes, {
    prefix: "/users",
  });

  // 6. Modul produk.
  fastify.register(produkRoutes, {
    prefix: "/products",
  });

  fastify.register(produkAdminRoutesPlugin, {
    prefix: "/admin/products",
  });

  // 7. Modul kategori.
  fastify.register(kategoriRoutes, {
    prefix: "/categories",
  });

  fastify.register(kategoriAdminRoutesPlugin, {
    prefix: "/admin/categories",
  });

  // 8. Modul pencarian.
  fastify.register(pencarianRoutes, {
    prefix: "/search",
  });

  // 9. Modul perbandingan produk.
  fastify.register(perbandinganProdukRoutes, {
    prefix: "/product-comparison",
  });

  // 10. Modul keranjang.
  fastify.register(keranjangRoutes, {
    prefix: "/cart",
  });

  // 11. Modul wishlist.
  fastify.register(wishlistRoutes, {
    prefix: "/wishlist",
  });

  // 12. Modul checkout.
  fastify.register(checkoutRoutes, {
    prefix: "/checkout",
  });

  // 13. Modul stok.
  fastify.register(stokRoutes, {
    prefix: "/admin/stocks",
  });

  // 14. Modul pesanan.
  fastify.register(pesananRoutes, {
    prefix: "/orders",
  });

  fastify.register(pesananAdminRoutesPlugin, {
    prefix: "/admin/orders",
  });

  // 15. Modul retur dan refund.
  fastify.register(returRefundRoutes, {
    prefix: "/returns",
  });

  fastify.register(returRefundAdminRoutesPlugin, {
    prefix: "/admin/returns",
  });

  // 16. Modul ulasan.
  fastify.register(ulasanRoutesPlugin, {
    prefix: "/reviews",
  });

  fastify.register(ulasanAdminRoutesPlugin, {
    prefix: "/admin/reviews",
  });

  // 17. Modul pengiriman.
  fastify.register(pengirimanRoutes, {
    prefix: "/shipping",
  });

  fastify.register(pengirimanAdminRoutesPlugin, {
    prefix: "/admin/shipping",
  });

  // 18. Modul pembayaran Midtrans dan pembayaran umum.
  fastify.register(pembayaranRoutes);

  fastify.register(pembayaranWebhookRoutes);

  // 19. Modul pembayaran QRIS manual.
  fastify.register(pembayaranQrisRoutes, {
    prefix: "/payments/qris",
  });

  fastify.register(pembayaranQrisAdminRoutesPlugin, {
    prefix: "/admin/payments/qris",
  });

  // 20. Modul promo.
  fastify.register(promoRoutes, {
    prefix: "/promos",
  });

  fastify.register(promoAdminRoutes, {
    prefix: "/admin/promos",
  });

  // 21. Modul dashboard.
  fastify.register(dashboardRoutes, {
    prefix: "/admin",
  });

  // 22. Modul artikel.
  fastify.register(artikelRoutes, {
    prefix: "/articles",
  });

  // 23. Modul FAQ.
  fastify.register(faqRoutes, {
    prefix: "/faqs",
  });

  fastify.register(faqAdminRoutesPlugin, {
    prefix: "/admin/faqs",
  });

  // 24. Modul klaim garansi.
  fastify.register(klaimGaransiRoutes, {
    prefix: "/warranty-claims",
  });

  fastify.register(klaimGaransiAdminRoutesPlugin, {
    prefix: "/admin/warranty-claims",
  });

  // 25. Modul newsletter.
  fastify.register(newsletterRoutes, {
    prefix: "/newsletter",
  });

  // 26. Modul AI.
  fastify.register(aiRoutes, {
    prefix: "/ai",
  });

  // Webhook pengiriman Biteship.
  // Path internal plugin adalah /biteship.
  fastify.register(pengirimanWebhookRoutes, {
    prefix: "/webhooks",
  });

  // Mencatat jumlah kelompok modul bisnis yang didaftarkan.
  fastify.log.info(
    {
      totalModuleGroups: TOTAL_KELOMPOK_MODUL,
    },
    "Seluruh grup modul utama ZUGOCAM berhasil didaftarkan.",
  );

  done();
};

export default routes;
