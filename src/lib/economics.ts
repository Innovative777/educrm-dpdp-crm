export interface CostBreakdown {
  seats: number;
  vercelUsd: number;
  supabaseUsd: number;
  geminiUsd: number;
  auditArchiveUsd: number;
  relayInfraUsd: number;
  totalUsd: number;
  perSeatUsd: number;
  totalInr: number;
  perSeatInr: number;
  legacyTotalInr: number;
  monthlySavingsInr: number;
  savingsPercent: number;
  annualSavingsLakhs: number;
}

export const USD_TO_INR = 85;
export const LEGACY_SEAT_COST_INR = 2200; // Typical enterprise CRM + DLP + BI add-on stack

export function calculateSeatEconomics(seatsInput: number): CostBreakdown {
  const seats = Math.max(10, Math.min(2000, Math.round(seatsInput)));

  // Tiered serverless cost model aligned with docs/cost-per-user.md
  let vercelUsd: number;
  if (seats <= 50) vercelUsd = 40;
  else if (seats <= 100) vercelUsd = 60;
  else if (seats <= 500) vercelUsd = Math.round(60 + ((seats - 100) / 400) * 120);
  else vercelUsd = Math.round(180 + ((seats - 500) / 500) * 140);

  let supabaseUsd: number;
  if (seats <= 50) supabaseUsd = 25;
  else if (seats <= 100) supabaseUsd = 75;
  else if (seats <= 500) supabaseUsd = Math.round(75 + ((seats - 100) / 400) * 185);
  else supabaseUsd = Math.round(260 + ((seats - 500) / 500) * 210);

  // Gemini 2.5 Flash: ~45 thread briefs + 2 Sentinel scans / seat / day (compact JSON prompts)
  const geminiUsd = Math.max(4, Math.round(seats * 0.15));

  // Immutable WORM audit log cold archive (R2 / S3 Object Lock)
  const auditArchiveUsd = Math.max(3, Math.round(seats * 0.07));

  // Masked telephony + WhatsApp Business API relay base infra (excludes carrier pass-through minutes)
  let relayInfraUsd: number;
  if (seats <= 50) relayInfraUsd = 29;
  else if (seats <= 100) relayInfraUsd = 49;
  else if (seats <= 500) relayInfraUsd = Math.round(49 + ((seats - 100) / 400) * 100);
  else relayInfraUsd = Math.round(149 + ((seats - 500) / 500) * 120);

  const totalUsd = vercelUsd + supabaseUsd + geminiUsd + auditArchiveUsd + relayInfraUsd;
  const perSeatUsd = Number((totalUsd / seats).toFixed(2));
  const totalInr = Math.round(totalUsd * USD_TO_INR);
  const perSeatInr = Math.round(totalInr / seats);
  const legacyTotalInr = seats * LEGACY_SEAT_COST_INR;
  const monthlySavingsInr = Math.max(0, legacyTotalInr - totalInr);
  const savingsPercent = Math.round((monthlySavingsInr / legacyTotalInr) * 100);
  const annualSavingsLakhs = Number(((monthlySavingsInr * 12) / 100_000).toFixed(2));

  return {
    seats,
    vercelUsd,
    supabaseUsd,
    geminiUsd,
    auditArchiveUsd,
    relayInfraUsd,
    totalUsd,
    perSeatUsd,
    totalInr,
    perSeatInr,
    legacyTotalInr,
    monthlySavingsInr,
    savingsPercent,
    annualSavingsLakhs,
  };
}

export const ECONOMICS_PRESETS = [50, 100, 500].map(calculateSeatEconomics);
