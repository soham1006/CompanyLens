export type CompanyStatus =
  | "Active"
  | "Amalgamated"
  | "Strike Off"
  | "Under Liquidation"
  | string;

export interface Company {
  companyNumber: string;
  name: string;
  oldName: string | null;
  state: string;
  incorporated: string | null;
  status: CompanyStatus;
  paidUpCapitalInr: number | null;
  /** Precomputed normalized values for fast, consistent searching */
  normalizedCin: string;
  normalizedName: string;
  normalizedOldName: string;
}

export type MatchSource =
  | "exact_cin"
  | "cin_match"
  | "exact_name"
  | "exact_old_name"
  | "name_prefix"
  | "name_match"
  | "old_name_match"
  | "fuzzy_name"
  | "fuzzy_old_name"
  | "fuzzy_cin"
  | "filter_only";

export interface SearchResultItem {
  company: Company;
  matchSource: MatchSource;
  score: number;
}

export interface SearchFilters {
  state: string;
  status: string;
}

export interface FilterOptions {
  states: string[];
  statuses: string[];
}

export type SearchResultStatus =
  | "idle"
  | "too_short"
  | "too_long"
  | "results"
  | "no_results";

export interface SearchResponse {
  status: SearchResultStatus;
  query: string;
  results: SearchResultItem[];
  suggestions: Company[];
  totalCount: number;
  unfilteredMatchCount: number;
}

export interface DatasetLoadResult {
  companies: Company[];
  filterOptions: FilterOptions;
  duplicateNameCounts: Record<string, number>;
  skippedRows: number;
}
