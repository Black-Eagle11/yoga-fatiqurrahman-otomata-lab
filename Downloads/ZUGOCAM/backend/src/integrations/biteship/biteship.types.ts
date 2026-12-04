// URL utama API Biteship.
export const BITESHIP_BASE_URL = "https://api.biteship.com";

// Daftar kategori barang yang didukung Biteship.
export type BiteshipItemCategory =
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

// Jenis pengiriman yang didukung Biteship.
export type BiteshipDeliveryType = "now" | "scheduled";

// Metode pengambilan paket.
export type BiteshipCollectionMethod = "pickup" | "drop_off";

// Jenis pencarian area.
export type BiteshipAreaSearchType = "single" | "multiple";

// Koordinat lokasi.
export interface BiteshipCoordinate {
  latitude: number;
  longitude: number;
}

// Informasi kesalahan dari API Biteship.
export interface BiteshipApiErrorPayload {
  success?: boolean;
  message?: string;
  code?: string | number;
  error_code?: string | number;
  error?: unknown;
  errors?: unknown;
  request_id?: string;
}

// Parameter pencarian area.
export interface BiteshipAreaSearchQuery {
  input: string;
  countries?: string;
  type?: BiteshipAreaSearchType;
}

// Hasil pencarian area Biteship.
export interface BiteshipArea {
  id: string;
  name: string;
  country_name?: string;
  country_code?: string;
  administrative_division_level_1_name?: string;
  administrative_division_level_1_type?: string;
  administrative_division_level_2_name?: string;
  administrative_division_level_2_type?: string;
  administrative_division_level_3_name?: string;
  administrative_division_level_3_type?: string;
  administrative_division_level_4_name?: string;
  administrative_division_level_4_type?: string;
  postal_code?: number;
}

// Respons pencarian area.
export interface BiteshipAreaSearchResponse {
  success: boolean;
  message?: string;
  areas: BiteshipArea[];
}

// Informasi barang yang dikirim ke Biteship.
export interface BiteshipItem {
  name: string;
  description?: string;
  category?: BiteshipItemCategory;
  sku?: string;
  value: number;
  quantity: number;
  weight: number;
  height?: number;
  length?: number;
  width?: number;
}

// Informasi lokasi untuk permintaan tarif berdasarkan area ID.
export interface BiteshipAreaRateLocation {
  origin_area_id?: string;
  destination_area_id?: string;
}

// Informasi lokasi untuk permintaan tarif berdasarkan kode pos.
export interface BiteshipPostalRateLocation {
  origin_postal_code?: number;
  destination_postal_code?: number;
}

// Informasi lokasi untuk permintaan tarif berdasarkan koordinat.
export interface BiteshipCoordinateRateLocation {
  origin_latitude?: number;
  origin_longitude?: number;
  destination_latitude?: number;
  destination_longitude?: number;
}

// Payload permintaan pengecekan tarif.
export interface BiteshipRateRequest
  extends BiteshipAreaRateLocation,
    BiteshipPostalRateLocation,
    BiteshipCoordinateRateLocation {
  couriers: string;
  items: BiteshipItem[];
  courier_insurance?: number;
  destination_cash_on_delivery?: number;
  destination_cash_on_delivery_type?: "7_days" | "5_days" | "3_days";
}

// Informasi lokasi yang telah dikenali Biteship.
export interface BiteshipResolvedLocation {
  location_id?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  postal_code?: number | null;
  country_name?: string | null;
  country_code?: string | null;
  administrative_division_level_1_name?: string | null;
  administrative_division_level_1_type?: string | null;
  administrative_division_level_2_name?: string | null;
  administrative_division_level_2_type?: string | null;
  administrative_division_level_3_name?: string | null;
  administrative_division_level_3_type?: string | null;
  administrative_division_level_4_name?: string | null;
  administrative_division_level_4_type?: string | null;
  address?: string | null;
}

// Informasi tarif kurir dari Biteship.
export interface BiteshipCourierPricing {
  available_collection_method?: BiteshipCollectionMethod[];
  available_for_cash_on_delivery?: boolean;
  available_for_proof_of_delivery?: boolean;
  available_for_instant_waybill_id?: boolean;
  available_for_insurance?: boolean;
  company: string;
  courier_name: string;
  courier_code?: string;
  courier_service_name: string;
  courier_service_code?: string;
  currency?: string;
  description?: string;
  duration?: string;
  shipment_duration_range?: string;
  shipment_duration_unit?: string;
  service_type?: string;
  shipping_type?: string;
  shipping_fee?: number;
  shipping_fee_discount?: number;
  shipping_fee_surcharge?: number;
  insurance_fee?: number;
  cash_on_delivery_fee?: number;
  price: number;
  type?: string;
  tax_lines?: Array<{
    name?: string;
    amount?: number;
  }>;
}

// Respons pengecekan tarif Biteship.
export interface BiteshipRateResponse {
  success: boolean;
  object?: string;
  message?: string;
  code?: number;
  origin?: BiteshipResolvedLocation;
  destination?: BiteshipResolvedLocation;
  pricing: BiteshipCourierPricing[];
}

// Informasi kontak pengirim dan penerima.
export interface BiteshipOrderContactLocation {
  origin_contact_name?: string;
  origin_contact_phone?: string;
  origin_contact_email?: string;
  origin_address?: string;
  origin_note?: string;
  origin_area_id?: string;
  origin_postal_code?: number;
  origin_coordinate?: BiteshipCoordinate;

  destination_contact_name?: string;
  destination_contact_phone?: string;
  destination_contact_email?: string;
  destination_address?: string;
  destination_note?: string;
  destination_area_id?: string;
  destination_postal_code?: number;
  destination_coordinate?: BiteshipCoordinate;
}

// Payload untuk membuat order pengiriman.
export interface BiteshipCreateOrderRequest
  extends BiteshipOrderContactLocation {
  shipper_contact_name?: string;
  shipper_contact_phone?: string;
  shipper_contact_email?: string;
  shipper_organization?: string;

  origin_contact_name: string;
  origin_contact_phone: string;
  origin_address: string;

  destination_contact_name: string;
  destination_contact_phone: string;
  destination_address: string;

  courier_company: string;
  courier_type: string;

  courier_insurance?: number;

  origin_collection_method?: BiteshipCollectionMethod;

  delivery_type: BiteshipDeliveryType;
  delivery_date?: string;
  delivery_time?: string;

  order_note?: string;
  reference_id: string;
  tags?: string[];

  metadata?: Record<string, unknown>;

  items: BiteshipItem[];
}

// Informasi driver kurir.
export interface BiteshipCourierInformation {
  tracking_id?: string | null;
  waybill_id?: string | null;
  company?: string | null;
  name?: string | null;
  phone?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_photo_url?: string | null;
  driver_plate_number?: string | null;
  type?: string | null;
  link?: string | null;
}

// Informasi kontak lokasi pada order.
export interface BiteshipOrderLocationResponse {
  contact_name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  address?: string | null;
  note?: string | null;
  postal_code?: number | null;
  coordinate?: BiteshipCoordinate | null;
}

// Respons pembuatan atau pengambilan order.
export interface BiteshipOrderResponse {
  success: boolean;
  message?: string;
  object?: string;
  id: string;
  reference_id?: string | null;
  status?: string | null;
  shipper?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    organization?: string | null;
  };
  origin?: BiteshipOrderLocationResponse;
  destination?: BiteshipOrderLocationResponse;
  courier?: BiteshipCourierInformation | null;
  delivery?: {
    datetime?: string | null;
    note?: string | null;
    type?: string | null;
    distance?: number | null;
    distance_unit?: string | null;
  };
}

// Respons pembatalan order.
export interface BiteshipCancelOrderResponse {
  success: boolean;
  message?: string;
  object?: string;
  id?: string;
  status?: string;
}

// Informasi riwayat perjalanan paket.
export interface BiteshipTrackingHistory {
  note: string;
  service_type?: string | null;
  updated_at: string;
  status: string;
}

// Informasi asal dan tujuan tracking.
export interface BiteshipTrackingLocation {
  contact_name?: string | null;
  address?: string | null;
}

// Respons tracking pengiriman.
export interface BiteshipTrackingResponse {
  success: boolean;
  message?: string;
  messsage?: string;
  object?: string;
  id: string;
  waybill_id: string;
  courier: BiteshipCourierInformation;
  origin?: BiteshipTrackingLocation;
  destination?: BiteshipTrackingLocation;
  history: BiteshipTrackingHistory[];
  link?: string | null;
  order_id?: string | null;
  status: string;
}
