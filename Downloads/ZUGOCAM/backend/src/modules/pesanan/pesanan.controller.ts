import type { FastifyReply, FastifyRequest } from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import {
  daftarPesananAdminQuerySchema,
  nomorPesananParamsSchema,
  ubahStatusPesananSchema,
} from "./pesanan.schema.js";

import type { StatusPesanan } from "./pesanan.schema.js";

import {
  PesananRepository,
  type FilterPesananAdmin,
} from "./pesanan.repository.js";

// Status yang boleh dituju dari setiap status saat ini.
const TRANSISI_STATUS: Record<StatusPesanan, readonly StatusPesanan[]> = {
  PENDING: ["PROCESSING", "CANCELLED"],

  PROCESSING: ["SHIPPED"],

  SHIPPED: ["COMPLETED"],

  COMPLETED: [],

  CANCELLED: [],
};

// Tipe hasil detail pesanan dari repository.
type PesananDetailAdmin = NonNullable<
  Awaited<ReturnType<PesananRepository["findByOrderNumber"]>>
>;

// Tipe pembayaran dari hasil query detail pesanan.
type PembayaranDetailAdmin = PesananDetailAdmin["payments"][number];

// Membentuk data pembayaran untuk respons API.
function serialisasiPembayaranAdmin(pembayaran: PembayaranDetailAdmin) {
  return {
    id: pembayaran.id,
    provider: pembayaran.provider,
    method: pembayaran.method,
    status: pembayaran.status,
    amount: pembayaran.amount.toString(),
    paidAt: pembayaran.paidAt?.toISOString() ?? null,
    expiredAt: pembayaran.expiredAt?.toISOString() ?? null,
  };
}

// Membentuk data detail pesanan untuk administrator.
function serialisasiPesananAdmin(pesanan: PesananDetailAdmin) {
  const pembayaran = pesanan.payments[0] ?? null;

  return {
    id: pesanan.id,
    orderNumber: pesanan.orderNumber,
    userId: pesanan.userId,

    customerName: pesanan.user.name,
    customerEmail: pesanan.user.email,
    customerPhone: pesanan.phone,

    recipientName: pesanan.recipientName,
    phone: pesanan.phone,

    status: pesanan.status,

    subtotal: pesanan.subtotal.toString(),
    shippingTotal: pesanan.shippingCost.toString(),
    grandTotal: pesanan.total.toString(),

    shippingAddress: {
      recipientName: pesanan.recipientName,
      phone: pesanan.phone,
      address: pesanan.address,
    },

    paymentMethod: pembayaran?.method ?? null,
    paymentStatus: pembayaran?.status ?? null,

    payment: pembayaran ? serialisasiPembayaranAdmin(pembayaran) : null,

    customerNote: pesanan.notes,

    items: pesanan.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productSku: item.product?.sku ?? null,
      productName: item.productName,
      productImageUrl: item.product?.imageUrl ?? null,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toString(),
      lineTotal: item.unitPrice.mul(item.quantity).toString(),
    })),

    createdAt: pesanan.createdAt.toISOString(),
    updatedAt: pesanan.updatedAt.toISOString(),
  };
}

// Factory controller pesanan administrator.
export function createPesananController(repository: PesananRepository) {
  return {
    // Mengambil daftar pesanan administrator.
    listAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const query = daftarPesananAdminQuerySchema.parse(request.query);

      // Normalisasi filter pencarian.
      const search = query.search || undefined;

      // Hanya memasukkan properti filter yang tersedia.
      const filter: FilterPesananAdmin = {
        ...(search === undefined ? {} : { search }),
        ...(query.status === undefined ? {} : { status: query.status }),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      };

      const hasil = await repository.findManyAdmin(filter);

      const orders = hasil.items.map((pesanan) => {
        const pembayaran = pesanan.payments[0] ?? null;

        return {
          id: pesanan.id,
          orderNumber: pesanan.orderNumber,
          userId: pesanan.userId,

          customerName: pesanan.user.name,
          customerEmail: pesanan.user.email,
          customerPhone: pesanan.phone,

          recipientName: pesanan.recipientName,
          phone: pesanan.phone,

          status: pesanan.status,

          subtotal: pesanan.subtotal.toString(),
          shippingTotal: pesanan.shippingCost.toString(),
          grandTotal: pesanan.total.toString(),

          paymentMethod: pembayaran?.method ?? null,

          paymentStatus: pembayaran?.status ?? null,

          createdAt: pesanan.createdAt.toISOString(),

          updatedAt: pesanan.updatedAt.toISOString(),
        };
      });

      return reply.code(200).send({
        success: true,
        message: "Daftar pesanan berhasil diambil.",
        data: {
          orders,
          pagination: {
            page: query.page,
            limit: query.limit,
            total: hasil.total,
            totalPages: Math.ceil(hasil.total / query.limit),
          },
        },
        requestId: request.id,
      });
    },

    // Mengambil detail pesanan administrator.
    getAdminByOrderNumber: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = nomorPesananParamsSchema.parse(request.params);

      const order = await repository.findByOrderNumber(params.orderNumber);

      if (!order) {
        throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
      }

      return reply.code(200).send({
        success: true,
        message: "Detail pesanan berhasil diambil.",
        data: serialisasiPesananAdmin(order),
        requestId: request.id,
      });
    },

    // Memperbarui status pesanan.
    updateStatus: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = nomorPesananParamsSchema.parse(request.params);

      const body = ubahStatusPesananSchema.parse(request.body);

      const order = await repository.findByOrderNumber(params.orderNumber);

      if (!order) {
        throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
      }

      const currentStatus: StatusPesanan = order.status;

      const nextStatus: StatusPesanan = body.status;

      if (currentStatus === nextStatus) {
        throw new AppError(
          "Status pesanan tidak mengalami perubahan.",
          409,
          "ORDER_STATUS_UNCHANGED",
        );
      }

      const allowedTransitions = TRANSISI_STATUS[currentStatus];

      // Memeriksa transisi status yang diizinkan.
      if (!allowedTransitions.includes(nextStatus)) {
        throw new AppError(
          "Perubahan status pesanan tidak diizinkan.",
          409,
          "ORDER_STATUS_TRANSITION_INVALID",
          {
            currentStatus,
            requestedStatus: nextStatus,
            allowedStatuses: allowedTransitions,
          },
        );
      }

      const updatedOrder = await repository.transitionStatus(
        params.orderNumber,
        currentStatus,
        nextStatus,
      );

      if (!updatedOrder) {
        throw new AppError(
          "Status pesanan berubah ketika pembaruan berlangsung. Muat ulang data pesanan.",
          409,
          "ORDER_STATUS_CONCURRENT_UPDATE",
        );
      }

      return reply.code(200).send({
        success: true,
        message: "Status pesanan berhasil diperbarui.",
        data: serialisasiPesananAdmin(updatedOrder),
        requestId: request.id,
      });
    },
  };
}

export default createPesananController;
