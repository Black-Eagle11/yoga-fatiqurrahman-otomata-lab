import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

// Data yang diperlukan untuk menyimpan langganan.
export interface SimpanLanggananNewsletterInput {
  email: string;
  source: string;
  consentVersion: string;
  subscribedAt: Date;
  consentedAt: Date;
}

// Field subscriber yang boleh dikembalikan repository.
const NEWSLETTER_SUBSCRIBER_SELECT = {
  id: true,
  isActive: true,
} satisfies Prisma.NewsletterSubscriberSelect;

// Repository pengelolaan newsletter.
export class NewsletterRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // Menyimpan atau mengaktifkan kembali langganan.
  simpanLangganan(input: SimpanLanggananNewsletterInput) {
    return this.prisma.newsletterSubscriber.upsert({
      where: {
        email: input.email,
      },

      create: {
        email: input.email,
        isActive: true,
        consentedAt: input.consentedAt,
        consentVersion: input.consentVersion,
        source: input.source,
        subscribedAt: input.subscribedAt,
        unsubscribedAt: null,
      },

      update: {
        isActive: true,
        consentedAt: input.consentedAt,
        consentVersion: input.consentVersion,
        source: input.source,
        subscribedAt: input.subscribedAt,
        unsubscribedAt: null,
      },

      select: NEWSLETTER_SUBSCRIBER_SELECT,
    });
  }

  // Menghitung jumlah subscriber yang masih aktif.
  hitungSubscriberAktif() {
    return this.prisma.newsletterSubscriber.count({
      where: {
        isActive: true,
      },
    });
  }

  // Mencari subscriber berdasarkan email.
  cariBerdasarkanEmail(email: string) {
    return this.prisma.newsletterSubscriber.findUnique({
      where: {
        email,
      },
      select: NEWSLETTER_SUBSCRIBER_SELECT,
    });
  }
}

export default NewsletterRepository;
