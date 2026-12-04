// Jenis kategori barang yang dikirim.
export type KategoriBarangPengiriman =
  | "fashion"
  | "healthcare"
  | "food_and_drink"
  | "electronic"
  | "beauty"
  | "outdoor_gear"
  | "home_accessories"
  | "hobby"
  | "collection"
  | "sparepart"
  | "groceries"
  | "frozen_food"
  | "others";

// Jenis pengiriman.
export type JenisPengiriman = "now" | "scheduled";

// Metode pengambilan paket.
export type MetodePengambilanPengiriman = "pickup" | "drop_off";

// Koordinat geografis.
export interface KoordinatPengiriman {
  latitude: number;
  longitude: number;
}

// Referensi lokasi yang digunakan untuk menentukan tarif.
export type ReferensiLokasiPengiriman =
  | {
      areaId: string;
      postalCode?: never;
      coordinate?: never;
    }
  | {
      postalCode: number;
      areaId?: never;
      coordinate?: never;
    }
  | {
      coordinate: KoordinatPengiriman;
      areaId?: never;
      postalCode?: never;
    };

// Informasi lengkap lokasi pengiriman.
export type LokasiPengiriman = ReferensiLokasiPengiriman & {
  namaKontak: string;
  nomorTelepon: string;
  email?: string;
  alamat: string;
  catatan?: string;
};

// Dimensi paket dalam sentimeter.
export interface DimensiPaketPengiriman {
  panjang: number;
  lebar: number;
  tinggi: number;
}

// Informasi barang yang akan dikirim.
export interface BarangPengiriman {
  nama: string;
  nilai: number;
  berat: number;
  jumlah: number;
  sku?: string;
  deskripsi?: string;
  kategori?: KategoriBarangPengiriman;
  dimensi?: DimensiPaketPengiriman;
}

// Informasi kurir yang dipilih.
export interface KurirPengiriman {
  perusahaan: string;
  jenisLayanan: string;
}

// Permintaan pencarian area.
export interface CariAreaPengirimanInput {
  kataKunci: string;
  negara?: string;
  jenisPencarian?: "single" | "multiple";
}

// Hasil pencarian area.
export interface AreaPengiriman {
  id: string;
  nama: string;
  negara: string | null;
  kodeNegara: string | null;
  provinsi: string | null;
  kota: string | null;
  kecamatan: string | null;
  kelurahan: string | null;
  kodePos: number | null;
}

// Permintaan pengecekan tarif pengiriman.
export interface CekTarifPengirimanInput {
  asal: ReferensiLokasiPengiriman;
  tujuan: ReferensiLokasiPengiriman;
  kurir: readonly string[];
  barang: readonly BarangPengiriman[];
  nilaiAsuransi?: number;
}

// Opsi tarif hasil pengecekan ongkos kirim.
export interface OpsiTarifPengiriman {
  penyedia: string;
  kodeKurir: string;
  namaKurir: string;
  kodeLayanan: string;
  namaLayanan: string;
  deskripsi: string | null;
  jenisLayanan: string | null;
  jenisPengiriman: string | null;
  mataUang: string;
  estimasi: string | null;
  biayaPengiriman: number;
  diskonPengiriman: number;
  biayaTambahan: number;
  biayaAsuransi: number;
  biayaCod: number;
  totalBiaya: number;
  metodePengambilan: readonly MetodePengambilanPengiriman[];
  mendukungCod: boolean;
  mendukungAsuransi: boolean;
  mendukungBuktiPengiriman: boolean;
}

// Informasi pengirim dari toko.
export interface InformasiPengirimToko {
  nama?: string;
  nomorTelepon?: string;
  email?: string;
  organisasi?: string;
}

// Input pembuatan pengiriman.
export interface BuatPengirimanInput {
  referenceId: string;
  asal: LokasiPengiriman;
  tujuan: LokasiPengiriman;
  kurir: KurirPengiriman;
  barang: readonly BarangPengiriman[];
  jenisPengiriman: JenisPengiriman;
  tanggalPengiriman?: string;
  waktuPengiriman?: string;
  nilaiAsuransi?: number;
  metodePengambilan?: MetodePengambilanPengiriman;
  catatan?: string;
  tags?: readonly string[];
  metadata?: Record<string, unknown>;
  pengirimToko?: InformasiPengirimToko;
}

// Informasi kurir yang telah menerima pengiriman.
export interface KurirTerpilih {
  kode: string | null;
  namaDriver: string | null;
  teleponDriver: string | null;
  fotoDriver: string | null;
  nomorKendaraan: string | null;
  jenisLayanan: string | null;
  tautanTracking: string | null;
}

// Hasil pembuatan atau pengambilan pengiriman.
export interface PengirimanDibuat {
  idPenyedia: string;
  referenceId: string | null;
  idTracking: string | null;
  nomorResi: string | null;
  status: string | null;
  kurir: KurirTerpilih;
}

// Riwayat perjalanan paket.
export interface RiwayatPengiriman {
  status: string;
  catatan: string;
  jenisLayanan: string | null;
  waktuPembaruan: string;
}

// Informasi lokasi tracking.
export interface LokasiTrackingPengiriman {
  namaKontak: string | null;
  alamat: string | null;
}

// Hasil pelacakan pengiriman.
export interface TrackingPengiriman {
  idTracking: string;
  nomorResi: string;
  idOrderPenyedia: string | null;
  status: string;
  tautanTracking: string | null;
  kurir: KurirTerpilih;
  asal: LokasiTrackingPengiriman;
  tujuan: LokasiTrackingPengiriman;
  riwayat: readonly RiwayatPengiriman[];
}

// Kontrak umum untuk seluruh penyedia jasa pengiriman.
export interface PengirimanProvider {
  cariArea(
    input: CariAreaPengirimanInput,
  ): Promise<AreaPengiriman[]>;

  cekTarif(
    input: CekTarifPengirimanInput,
  ): Promise<OpsiTarifPengiriman[]>;

  buatPengiriman(
    input: BuatPengirimanInput,
  ): Promise<PengirimanDibuat>;

  ambilPengiriman(
    idPenyedia: string,
  ): Promise<PengirimanDibuat>;

  lacakPengiriman(
    idTracking: string,
  ): Promise<TrackingPengiriman>;

  batalkanPengiriman(
    idPenyedia: string,
  ): Promise<void>;
}
