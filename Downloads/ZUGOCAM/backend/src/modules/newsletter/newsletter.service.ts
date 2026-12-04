import { AppError } from "../../shared/errors/app-error.js";

import type {
  NewsletterRepository,
  SimpanLanggananNewsletterInput,
} from "./newsletter.repository.js";

import type { LanggananNewsletterInput } from "./newsletter.schema.js";

// Versi persetujuan newsletter.
// Naikkan versi ketika isi persetujuan berubah secara material.
const VERSI_PERSETUJUAN_NEWSLETTER = "v1";

// Sumber default ketika pengguna tidak mengirimkan source.
const SOURCE_DEFAULT = "website";

// Hasil proses pendaftaran newsletter.
export interface HasilLanggananNewsletter {
  subscribed: boolean;
}

// Service utama pengelolaan newsletter.
export class NewsletterService {
  constructor(private readonly repository: NewsletterRepository) {}

  // Memproses pendaftaran newsletter.
  async langganan(
    input: LanggananNewsletterInput,
  ): Promise<HasilLanggananNewsletter> {
    // Memastikan persetujuan diberikan.
    if (input.consent !== true) {
      throw new AppError(
        "Persetujuan berlangganan newsletter wajib diberikan.",
        400,
        "NEWSLETTER_CONSENT_REQUIRED",
      );
    }

    const waktuPersetujuan = new Date();

    const data: SimpanLanggananNewsletterInput = {
      email: input.email,
      source: input.source ?? SOURCE_DEFAULT,
      consentVersion: VERSI_PERSETUJUAN_NEWSLETTER,
      subscribedAt: waktuPersetujuan,
      consentedAt: waktuPersetujuan,
    };

    await this.repository.simpanLangganan(data);

    return {
      subscribed: true,
    };
  }

  // Mengambil jumlah subscriber aktif.
  async hitungSubscriberAktif(): Promise<number> {
    return this.repository.hitungSubscriberAktif();
  }
}

export default NewsletterService;
