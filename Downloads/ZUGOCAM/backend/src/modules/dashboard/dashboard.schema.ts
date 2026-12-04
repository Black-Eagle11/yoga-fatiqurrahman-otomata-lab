import { z } from "zod";

// Periode statistik penjualan.
export const periodeDashboardSchema = z.enum(["7d", "30d", "90d", "12m"]);

// Validasi query dashboard.
export const dashboardQuerySchema = z.object({
  period: periodeDashboardSchema.default("30d"),
});

// Tipe periode dashboard.
export type PeriodeDashboard = z.infer<typeof periodeDashboardSchema>;
