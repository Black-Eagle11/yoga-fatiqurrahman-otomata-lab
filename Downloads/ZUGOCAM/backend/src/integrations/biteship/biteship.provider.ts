import { BiteshipClient } from "./biteship.client.js";

import { BiteshipError } from "./biteship.errors.js";

import {
  buatPayloadOrderBiteship,
  buatPayloadTarifBiteship,
  petakanAreaBiteship,
  petakanOrderBiteship,
  petakanTarifBiteship,
  petakanTrackingBiteship,
} from "./biteship.mapper.js";

import type {
  AreaPengiriman,
  BuatPengirimanInput,
  CariAreaPengirimanInput,
  CekTarifPengirimanInput,
  OpsiTarifPengiriman,
  PengirimanDibuat,
  PengirimanProvider,
  TrackingPengiriman,
} from "../pengiriman/pengiriman-provider.js";

// Implementasi penyedia pengiriman menggunakan Biteship.
export class BiteshipProvider implements PengirimanProvider {
  constructor(
    private readonly client: BiteshipClient,
  ) {}

  // Mencari area tujuan berdasarkan kata kunci.
  async cariArea(
    input: CariAreaPengirimanInput,
  ): Promise<AreaPengiriman[]> {
    const kataKunci = input.kataKunci.trim();

    if (kataKunci.length === 0) {
      throw new BiteshipError(
        "Kata kunci pencarian area tidak boleh kosong.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    const response = await this.client.cariArea({
      input: kataKunci,
      countries: input.negara ?? "ID",
      type: input.jenisPencarian ?? "single",
    });

    return response.areas.map(petakanAreaBiteship);
  }

  // Meminta pilihan ongkos kirim kepada Biteship.
  async cekTarif(
    input: CekTarifPengirimanInput,
  ): Promise<OpsiTarifPengiriman[]> {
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

    const payload = buatPayloadTarifBiteship(input);

    const response = await this.client.cekTarif(payload);

    return response.pricing.map(petakanTarifBiteship);
  }

  // Membuat order pengiriman pada layanan Biteship.
  async buatPengiriman(
    input: BuatPengirimanInput,
  ): Promise<PengirimanDibuat> {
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

    const payload = buatPayloadOrderBiteship(input);

    const response = await this.client.buatOrder(payload);

    return petakanOrderBiteship(response);
  }

  // Mengambil detail order berdasarkan ID Biteship.
  async ambilPengiriman(
    idPenyedia: string,
  ): Promise<PengirimanDibuat> {
    const id = idPenyedia.trim();

    if (id.length === 0) {
      throw new BiteshipError(
        "ID pengiriman dari Biteship wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    const response = await this.client.ambilOrder(id);

    return petakanOrderBiteship(response);
  }

  // Mengambil informasi tracking berdasarkan tracking ID.
  async lacakPengiriman(
    idTracking: string,
  ): Promise<TrackingPengiriman> {
    const id = idTracking.trim();

    if (id.length === 0) {
      throw new BiteshipError(
        "Tracking ID wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    const response = await this.client.lacakPengiriman(id);

    return petakanTrackingBiteship(response);
  }

  // Mengirim permintaan pembatalan order ke Biteship.
  async batalkanPengiriman(
    idPenyedia: string,
  ): Promise<void> {
    const id = idPenyedia.trim();

    if (id.length === 0) {
      throw new BiteshipError(
        "ID pengiriman dari Biteship wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    await this.client.batalkanOrder(id);
  }
}
