import type {
  BiteshipArea,
  BiteshipCourierPricing,
  BiteshipCreateOrderRequest,
  BiteshipItem,
  BiteshipOrderResponse,
  BiteshipRateRequest,
  BiteshipTrackingResponse,
} from "./biteship.types.js";

import { BiteshipError } from "./biteship.errors.js";

import type {
  AreaPengiriman,
  BarangPengiriman,
  BuatPengirimanInput,
  CekTarifPengirimanInput,
  KoordinatPengiriman,
  LokasiPengiriman,
  OpsiTarifPengiriman,
  PengirimanDibuat,
  ReferensiLokasiPengiriman,
  TrackingPengiriman,
} from "../pengiriman/pengiriman-provider.js";

// Jenis referensi lokasi yang telah divalidasi.
type ReferensiLokasiValid =
  | {
      areaId: string;
    }
  | {
      postalCode: number;
    }
  | {
      coordinate: KoordinatPengiriman;
    };

// Memastikan referensi lokasi memiliki data yang valid.
function validasiReferensiLokasi(
  lokasi: ReferensiLokasiPengiriman,
): ReferensiLokasiValid {
  const areaId = lokasi.areaId;

  if (typeof areaId === "string" && areaId.trim().length > 0) {
    return {
      areaId: areaId.trim(),
    };
  }

  const postalCode = lokasi.postalCode;

  if (
    typeof postalCode === "number" &&
    Number.isSafeInteger(postalCode) &&
    postalCode >= 0
  ) {
    return {
      postalCode,
    };
  }

  const coordinate = lokasi.coordinate;

  if (coordinate !== undefined) {
    const { latitude, longitude } = coordinate;

    const koordinatValid =
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180;

    if (koordinatValid) {
      return {
        coordinate: {
          latitude,
          longitude,
        },
      };
    }
  }

  throw new BiteshipError(
    "Referensi lokasi pengiriman tidak valid.",
    {
      kind: "CONFIGURATION",
      retryable: false,
    },
  );
}

// Mengubah data barang internal menjadi format Biteship.
function petakanBarangKeBiteship(
  barang: BarangPengiriman,
): BiteshipItem {
  const hasil: BiteshipItem = {
    name: barang.nama,
    value: barang.nilai,
    weight: barang.berat,
    quantity: barang.jumlah,
  };

  if (barang.sku !== undefined) {
    hasil.sku = barang.sku;
  }

  if (barang.deskripsi !== undefined) {
    hasil.description = barang.deskripsi;
  }

  if (barang.kategori !== undefined) {
    hasil.category = barang.kategori;
  }

  if (barang.dimensi !== undefined) {
    hasil.length = barang.dimensi.panjang;
    hasil.width = barang.dimensi.lebar;
    hasil.height = barang.dimensi.tinggi;
  }

  return hasil;
}

// Mengubah referensi lokasi asal untuk permintaan tarif.
function petakanAsalTarif(
  lokasi: ReferensiLokasiPengiriman,
): Partial<BiteshipRateRequest> {
  const referensi = validasiReferensiLokasi(lokasi);

  if ("areaId" in referensi) {
    return {
      origin_area_id: referensi.areaId,
    };
  }

  if ("postalCode" in referensi) {
    return {
      origin_postal_code: referensi.postalCode,
    };
  }

  return {
    origin_latitude: referensi.coordinate.latitude,
    origin_longitude: referensi.coordinate.longitude,
  };
}

// Mengubah referensi lokasi tujuan untuk permintaan tarif.
function petakanTujuanTarif(
  lokasi: ReferensiLokasiPengiriman,
): Partial<BiteshipRateRequest> {
  const referensi = validasiReferensiLokasi(lokasi);

  if ("areaId" in referensi) {
    return {
      destination_area_id: referensi.areaId,
    };
  }

  if ("postalCode" in referensi) {
    return {
      destination_postal_code: referensi.postalCode,
    };
  }

  return {
    destination_latitude: referensi.coordinate.latitude,
    destination_longitude: referensi.coordinate.longitude,
  };
}

// Membuat payload pengecekan tarif untuk API Biteship.
export function buatPayloadTarifBiteship(
  input: CekTarifPengirimanInput,
): BiteshipRateRequest {
  if (input.kurir.length === 0) {
    throw new BiteshipError(
      "Minimal satu kode kurir harus dipilih.",
      {
        kind: "CONFIGURATION",
        retryable: false,
      },
    );
  }

  if (input.barang.length === 0) {
    throw new BiteshipError(
      "Minimal satu barang harus tersedia untuk menghitung ongkos kirim.",
      {
        kind: "CONFIGURATION",
        retryable: false,
      },
    );
  }

  const hasil: BiteshipRateRequest = {
    ...petakanAsalTarif(input.asal),
    ...petakanTujuanTarif(input.tujuan),
    couriers: input.kurir.join(","),
    items: input.barang.map(petakanBarangKeBiteship),
  };

  if (input.nilaiAsuransi !== undefined) {
    hasil.courier_insurance = input.nilaiAsuransi;
  }

  return hasil;
}

// Mengubah referensi lokasi asal menjadi format order Biteship.
function petakanReferensiAsalOrder(
  lokasi: LokasiPengiriman,
): Pick<
  BiteshipCreateOrderRequest,
  | "origin_area_id"
  | "origin_postal_code"
  | "origin_coordinate"
> {
  const referensi = validasiReferensiLokasi(lokasi);

  if ("areaId" in referensi) {
    return {
      origin_area_id: referensi.areaId,
    };
  }

  if ("postalCode" in referensi) {
    return {
      origin_postal_code: referensi.postalCode,
    };
  }

  return {
    origin_coordinate: {
      latitude: referensi.coordinate.latitude,
      longitude: referensi.coordinate.longitude,
    },
  };
}

// Mengubah referensi lokasi tujuan menjadi format order Biteship.
function petakanReferensiTujuanOrder(
  lokasi: LokasiPengiriman,
): Pick<
  BiteshipCreateOrderRequest,
  | "destination_area_id"
  | "destination_postal_code"
  | "destination_coordinate"
> {
  const referensi = validasiReferensiLokasi(lokasi);

  if ("areaId" in referensi) {
    return {
      destination_area_id: referensi.areaId,
    };
  }

  if ("postalCode" in referensi) {
    return {
      destination_postal_code: referensi.postalCode,
    };
  }

  return {
    destination_coordinate: {
      latitude: referensi.coordinate.latitude,
      longitude: referensi.coordinate.longitude,
    },
  };
}

// Mengubah lokasi asal menjadi format order Biteship.
function petakanLokasiAsal(
  lokasi: LokasiPengiriman,
): Pick<
  BiteshipCreateOrderRequest,
  | "origin_contact_name"
  | "origin_contact_phone"
  | "origin_contact_email"
  | "origin_address"
  | "origin_note"
  | "origin_area_id"
  | "origin_postal_code"
  | "origin_coordinate"
> {
  return {
    origin_contact_name: lokasi.namaKontak,
    origin_contact_phone: lokasi.nomorTelepon,
    origin_address: lokasi.alamat,

    ...petakanReferensiAsalOrder(lokasi),

    ...(lokasi.email !== undefined
      ? {
          origin_contact_email: lokasi.email,
        }
      : {}),

    ...(lokasi.catatan !== undefined
      ? {
          origin_note: lokasi.catatan,
        }
      : {}),
  };
}

// Mengubah lokasi tujuan menjadi format order Biteship.
function petakanLokasiTujuan(
  lokasi: LokasiPengiriman,
): Pick<
  BiteshipCreateOrderRequest,
  | "destination_contact_name"
  | "destination_contact_phone"
  | "destination_contact_email"
  | "destination_address"
  | "destination_note"
  | "destination_area_id"
  | "destination_postal_code"
  | "destination_coordinate"
> {
  return {
    destination_contact_name: lokasi.namaKontak,
    destination_contact_phone: lokasi.nomorTelepon,
    destination_address: lokasi.alamat,

    ...petakanReferensiTujuanOrder(lokasi),

    ...(lokasi.email !== undefined
      ? {
          destination_contact_email: lokasi.email,
        }
      : {}),

    ...(lokasi.catatan !== undefined
      ? {
          destination_note: lokasi.catatan,
        }
      : {}),
  };
}

// Membuat payload pembuatan order Biteship.
export function buatPayloadOrderBiteship(
  input: BuatPengirimanInput,
): BiteshipCreateOrderRequest {
  if (input.referenceId.trim().length === 0) {
    throw new BiteshipError(
      "Reference ID pesanan wajib diisi.",
      {
        kind: "CONFIGURATION",
        retryable: false,
      },
    );
  }

  if (input.barang.length === 0) {
    throw new BiteshipError(
      "Order pengiriman wajib memiliki minimal satu barang.",
      {
        kind: "CONFIGURATION",
        retryable: false,
      },
    );
  }

  const hasil: BiteshipCreateOrderRequest = {
    ...petakanLokasiAsal(input.asal),
    ...petakanLokasiTujuan(input.tujuan),

    courier_company: input.kurir.perusahaan,
    courier_type: input.kurir.jenisLayanan,

    delivery_type: input.jenisPengiriman,

    reference_id: input.referenceId,

    items: input.barang.map(petakanBarangKeBiteship),
  };

  if (input.pengirimToko?.nama !== undefined) {
    hasil.shipper_contact_name = input.pengirimToko.nama;
  }

  if (input.pengirimToko?.nomorTelepon !== undefined) {
    hasil.shipper_contact_phone =
      input.pengirimToko.nomorTelepon;
  }

  if (input.pengirimToko?.email !== undefined) {
    hasil.shipper_contact_email =
      input.pengirimToko.email;
  }

  if (input.pengirimToko?.organisasi !== undefined) {
    hasil.shipper_organization =
      input.pengirimToko.organisasi;
  }

  if (input.nilaiAsuransi !== undefined) {
    hasil.courier_insurance = input.nilaiAsuransi;
  }

  if (input.metodePengambilan !== undefined) {
    hasil.origin_collection_method =
      input.metodePengambilan;
  }

  if (input.tanggalPengiriman !== undefined) {
    hasil.delivery_date = input.tanggalPengiriman;
  }

  if (input.waktuPengiriman !== undefined) {
    hasil.delivery_time = input.waktuPengiriman;
  }

  if (input.catatan !== undefined) {
    hasil.order_note = input.catatan;
  }

  if (input.tags !== undefined) {
    hasil.tags = [...input.tags];
  }

  if (input.metadata !== undefined) {
    hasil.metadata = input.metadata;
  }

  return hasil;
}

// Mengubah hasil pencarian area Biteship ke format internal.
export function petakanAreaBiteship(
  area: BiteshipArea,
): AreaPengiriman {
  return {
    id: area.id,
    nama: area.name,

    negara: area.country_name ?? null,
    kodeNegara: area.country_code ?? null,

    provinsi:
      area.administrative_division_level_1_name ?? null,

    kota:
      area.administrative_division_level_2_name ?? null,

    kecamatan:
      area.administrative_division_level_3_name ?? null,

    kelurahan:
      area.administrative_division_level_4_name ?? null,

    kodePos: area.postal_code ?? null,
  };
}

// Mengubah satu opsi tarif Biteship ke format internal.
export function petakanTarifBiteship(
  tarif: BiteshipCourierPricing,
): OpsiTarifPengiriman {
  const totalBiaya = tarif.price;
  const biayaPengiriman = tarif.shipping_fee ?? totalBiaya;

  return {
    penyedia: "BITESHIP",

    kodeKurir: tarif.courier_code ?? tarif.company,
    namaKurir: tarif.courier_name,

    kodeLayanan:
      tarif.courier_service_code ?? tarif.type ?? "",

    namaLayanan: tarif.courier_service_name,

    deskripsi: tarif.description ?? null,
    jenisLayanan: tarif.service_type ?? null,
    jenisPengiriman: tarif.shipping_type ?? null,

    mataUang: tarif.currency ?? "IDR",
    estimasi: tarif.duration ?? null,

    biayaPengiriman,
    diskonPengiriman: tarif.shipping_fee_discount ?? 0,
    biayaTambahan: tarif.shipping_fee_surcharge ?? 0,
    biayaAsuransi: tarif.insurance_fee ?? 0,
    biayaCod: tarif.cash_on_delivery_fee ?? 0,

    totalBiaya,

    metodePengambilan:
      tarif.available_collection_method ?? [],

    mendukungCod:
      tarif.available_for_cash_on_delivery ?? false,

    mendukungAsuransi:
      tarif.available_for_insurance ?? false,

    mendukungBuktiPengiriman:
      tarif.available_for_proof_of_delivery ?? false,
  };
}

// Mengubah informasi order Biteship ke format internal.
export function petakanOrderBiteship(
  order: BiteshipOrderResponse,
): PengirimanDibuat {
  const kurir = order.courier;

  return {
    idPenyedia: order.id,
    referenceId: order.reference_id ?? null,

    idTracking: kurir?.tracking_id ?? null,
    nomorResi: kurir?.waybill_id ?? null,

    status: order.status ?? null,

    kurir: {
      kode: kurir?.company ?? null,

      namaDriver:
        kurir?.driver_name ?? kurir?.name ?? null,

      teleponDriver:
        kurir?.driver_phone ?? kurir?.phone ?? null,

      fotoDriver: kurir?.driver_photo_url ?? null,

      nomorKendaraan:
        kurir?.driver_plate_number ?? null,

      jenisLayanan: kurir?.type ?? null,

      tautanTracking: kurir?.link ?? null,
    },
  };
}

// Mengubah data lokasi tracking Biteship.
function petakanLokasiTracking(
  lokasi:
    | {
        contact_name?: string | null;
        address?: string | null;
      }
    | undefined,
): {
  namaKontak: string | null;
  alamat: string | null;
} {
  return {
    namaKontak: lokasi?.contact_name ?? null,
    alamat: lokasi?.address ?? null,
  };
}

// Mengubah data tracking Biteship ke format internal.
export function petakanTrackingBiteship(
  tracking: BiteshipTrackingResponse,
): TrackingPengiriman {
  const kurir = tracking.courier;

  return {
    idTracking: tracking.id,
    nomorResi: tracking.waybill_id,
    idOrderPenyedia: tracking.order_id ?? null,

    status: tracking.status,
    tautanTracking: tracking.link ?? null,

    kurir: {
      kode: kurir.company ?? null,

      namaDriver:
        kurir.driver_name ?? kurir.name ?? null,

      teleponDriver:
        kurir.driver_phone ?? kurir.phone ?? null,

      fotoDriver: kurir.driver_photo_url ?? null,

      nomorKendaraan:
        kurir.driver_plate_number ?? null,

      jenisLayanan: kurir.type ?? null,

      tautanTracking:
        kurir.link ?? tracking.link ?? null,
    },

    asal: petakanLokasiTracking(tracking.origin),
    tujuan: petakanLokasiTracking(tracking.destination),

    riwayat: tracking.history.map((item) => ({
      status: item.status,
      catatan: item.note,
      jenisLayanan: item.service_type ?? null,
      waktuPembaruan: item.updated_at,
    })),
  };
}
