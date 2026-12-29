/**
 * Safely converts an unknown CSV field value into a trimmed string with
 * collapsed internal whitespace.
 */
export function normalizeText(value: unknown): string {
  if (typeof value !== "string") {
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Normalizes a CIN / company number for exact and prefix matching
 * (uppercase, no whitespace or hyphens).
 */
export function normalizeCin(value: string): string {
  return value.replace(/[\s-]+/g, "").toUpperCase();
}

/**
 * Normalizes company names for search by lowercasing, stripping decorative
 * punctuation, and expanding common Indian corporate abbreviations
 * (e.g., "Pvt Ltd" <-> "Private Limited", "Ltd" <-> "Limited").
 */
export function normalizeForSearch(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[().,/\\'"-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  return cleaned
    .replace(/\bpvt\s+ltd\b/g, "private limited")
    .replace(/\bpvt\b/g, "private")
    .replace(/\bltd\b/g, "limited")
    .replace(/\s+/g, " ")
    .trim();
}

const CORPORATE_STOP_WORDS = new Set([
  "private",
  "limited",
  "india",
  "pvt",
  "ltd",
]);

/**
 * Strips generic Indian corporate suffixes ("Private", "Limited", "India", etc.)
 * so fuzzy matching focuses on distinctive company brand and sector words.
 */
export function stripCorporateSuffixes(normalizedValue: string): string {
  const words = normalizedValue
    .split(/\s+/)
    .filter((word) => word.length > 0 && !CORPORATE_STOP_WORDS.has(word));
  return words.join(" ");
}

/**
 * Splits a normalized search string into tokens of meaningful length.
 */
export function tokenizeSearchQuery(normalizedQuery: string): string[] {
  return normalizedQuery
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

/**
 * Formats an INR integer into standard Indian numbering (e.g., "₹1,42,00,000")
 * and an optional compact label (e.g., "₹1.42 Cr" or "₹14.20 L").
 */
export function formatInrExact(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) {
    return "Not disclosed";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatInrCompact(amount: number | null): string | null {
  if (amount === null || !Number.isFinite(amount)) {
    return null;
  }
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2)} L`;
  }
  return formatInrExact(amount);
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Formats an ISO YYYY-MM-DD incorporation date into "22 Jul 2023".
 */
export function formatIncorporationDate(isoDate: string | null): string {
  if (!isoDate) return "Not available";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTHS[monthIdx];
  if (!monthName || day < 1 || day > 31) return isoDate;
  return `${day} ${monthName} ${year}`;
}
