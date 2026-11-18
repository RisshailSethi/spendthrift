import type { Program } from "./types";

const cad0 = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const cad2 = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-CA");

/** $1,234 (or $12.34 when `cents` is true / the value has cents). */
export function money(value: number | null | undefined, opts: { cents?: boolean } = {}): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const showCents = opts.cents ?? (Math.abs(value) < 100 && Math.round(value) !== value);
  return (showCents ? cad2 : cad0).format(value);
}

export function number(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return num.format(Math.round(value));
}

export function compact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(value) >= 10_000) return `${Math.round(value / 1000)}k`;
  if (Math.abs(value) >= 1_000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(value));
}

export function percent(value: number, digits = 1): string {
  return `${value.toFixed(digits).replace(/\.0+$/, "")}%`;
}

export function cpp(value: number): string {
  return `${value.toFixed(2).replace(/0$/, "")}¢`;
}

/** Formats an amount in a program's own units: "45,000 Aeroplan points" or "$200 cash back". */
export function programAmount(units: number, program: Pick<Program, "kind" | "short_name"> | undefined, opts: { short?: boolean } = {}) {
  if (!program) return `${number(units)} pts`;
  if (program.kind === "cashback") return `${money(units / 100)}${opts.short ? "" : " cash back"}`;
  return `${number(units)}${opts.short ? "" : ` ${program.short_name}`}`;
}

/** The earn rate as a label: "5x" for points or "4%" for cash back. */
export function rateLabel(rate: number, program: Pick<Program, "kind"> | undefined) {
  const clean = Number.isInteger(rate) ? String(rate) : rate.toFixed(2).replace(/0$/, "");
  return program?.kind === "cashback" ? `${clean}%` : `${clean}x`;
}

export function plural(count: number, word: string, pluralWord = `${word}s`) {
  return `${number(count)} ${count === 1 ? word : pluralWord}`;
}

/** "Visa Infinite", "Mastercard World Elite", "Amex" — without repeating the network name. */
export function networkTier(network: string | null | undefined, tier: string | null | undefined) {
  const label = networkLabel(network);
  if (!tier) return label;
  return tier.toLowerCase().startsWith(label.toLowerCase()) ? tier : `${label} ${tier}`.trim();
}

export function networkLabel(network: string | null | undefined) {
  if (network === "amex") return "Amex";
  if (network === "mastercard") return "Mastercard";
  if (network === "visa") return "Visa";
  return "";
}
