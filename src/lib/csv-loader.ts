import Papa from "papaparse";
import type { Company, DatasetLoadResult, FilterOptions } from "@/types/company";
import { normalizeCin, normalizeForSearch, normalizeText } from "./normalize";

export type DatasetErrorCode =
  | "FETCH_FAILED"
  | "EMPTY_DATASET"
  | "MALFORMED_CSV";

export class DatasetLoadError extends Error {
  readonly code: DatasetErrorCode;

  constructor(code: DatasetErrorCode, message: string) {
    super(message);
    this.name = "DatasetLoadError";
    this.code = code;
  }
}

const REQUIRED_COLUMNS = ["company_number", "name", "state", "status"] as const;

const PREFERRED_STATUS_ORDER = [
  "Active",
  "Amalgamated",
  "Under Liquidation",
  "Strike Off",
];

function parsePaidUpCapital(raw: unknown): number | null {
  const cleaned = normalizeText(raw).replace(/,/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function parseIncorporatedDate(raw: unknown): string | null {
  const cleaned = normalizeText(raw);
  if (!cleaned) return null;
  return cleaned;
}

export function deriveFilterOptions(companies: Company[]): FilterOptions {
  const stateSet = new Set<string>();
  const statusSet = new Set<string>();

  for (const company of companies) {
    if (company.state && company.state !== "Unknown") {
      stateSet.add(company.state);
    }
    if (company.status && company.status !== "Unknown") {
      statusSet.add(company.status);
    }
  }

  const states = Array.from(stateSet).sort((a, b) => a.localeCompare(b));
  const statuses = Array.from(statusSet).sort((a, b) => {
    const idxA = PREFERRED_STATUS_ORDER.indexOf(a);
    const idxB = PREFERRED_STATUS_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  return { states, statuses };
}

export function parseCompaniesCsv(csvText: string): DatasetLoadResult {
  const trimmed = csvText.trim();
  if (!trimmed) {
    throw new DatasetLoadError(
      "EMPTY_DATASET",
      "The company dataset file is empty."
    );
  }

  // Reject HTML error pages accidentally served as CSV
  if (/^<!doctype html|^<html/i.test(trimmed)) {
    throw new DatasetLoadError(
      "MALFORMED_CSV",
      "Received HTML instead of CSV data while loading the company directory."
    );
  }

  const parsed = Papa.parse<Record<string, unknown>>(trimmed, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });

  const fields = parsed.meta.fields ?? [];
  const missingRequired = REQUIRED_COLUMNS.filter(
    (col) => !fields.includes(col)
  );

  if (missingRequired.length > 0) {
    throw new DatasetLoadError(
      "MALFORMED_CSV",
      `Dataset CSV is missing expected columns: ${missingRequired.join(", ")}.`
    );
  }

  if (!parsed.data || parsed.data.length === 0) {
    throw new DatasetLoadError(
      "EMPTY_DATASET",
      "No company records were found in the dataset."
    );
  }

  const companies: Company[] = [];
  const seenCins = new Set<string>();
  const duplicateNameCounts: Record<string, number> = {};
  let skippedRows = 0;

  for (const row of parsed.data) {
    const companyNumber = normalizeText(row.company_number);
    const name = normalizeText(row.name);

    // Skip rows missing both primary identifiers
    if (!companyNumber || !name) {
      skippedRows += 1;
      continue;
    }

    const normalizedCin = normalizeCin(companyNumber);
    if (seenCins.has(normalizedCin)) {
      skippedRows += 1;
      continue;
    }
    seenCins.add(normalizedCin);

    const oldNameRaw = normalizeText(row.old_name);
    const oldName = oldNameRaw.length > 0 ? oldNameRaw : null;
    const state = normalizeText(row.state) || "Unknown";
    const status = normalizeText(row.status) || "Unknown";
    const incorporated = parseIncorporatedDate(row.incorporated);
    const paidUpCapitalInr = parsePaidUpCapital(row.paid_up_capital_inr);

    const normalizedName = normalizeForSearch(name);
    const normalizedOldName = oldName ? normalizeForSearch(oldName) : "";

    companies.push({
      companyNumber,
      name,
      oldName,
      state,
      incorporated,
      status,
      paidUpCapitalInr,
      normalizedCin,
      normalizedName,
      normalizedOldName,
    });

    const nameKey = normalizedName;
    duplicateNameCounts[nameKey] = (duplicateNameCounts[nameKey] ?? 0) + 1;
  }

  if (companies.length === 0) {
    throw new DatasetLoadError(
      "MALFORMED_CSV",
      "Dataset CSV contained no valid company records after parsing."
    );
  }

  return {
    companies,
    filterOptions: deriveFilterOptions(companies),
    duplicateNameCounts,
    skippedRows,
  };
}

export const DATASET_PATH = "/data/companies.csv";

export async function fetchAndParseCompanies(
  url: string = DATASET_PATH,
  signal?: AbortSignal
): Promise<DatasetLoadResult> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new DatasetLoadError(
      "FETCH_FAILED",
      "Unable to download the company directory. Check your connection and try again."
    );
  }

  if (!response.ok) {
    throw new DatasetLoadError(
      "FETCH_FAILED",
      `Failed to load company dataset (HTTP ${response.status}).`
    );
  }

  const csvText = await response.text();
  return parseCompaniesCsv(csvText);
}
