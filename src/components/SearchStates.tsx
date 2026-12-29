import { AlertCircle, FilterX, RefreshCw, Search, Sparkles } from "lucide-react";
import type { Company, SearchFilters } from "@/types/company";

export const QUICK_EXAMPLES = [
  { label: "Manthan Logistics", hint: "Compare 5 similarly named entities" },
  { label: "Everline Foods Pvt Ltd", hint: "Search by former company name" },
  { label: "U63241UP2023PTC100000", hint: "Exact 21-char CIN lookup" },
  { label: "Chandka Textles", hint: "Spelling mistake tolerance" },
] as const;

export function LoadingState() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading company directory"
      className="space-y-3"
    >
      <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="rounded-lg border border-slate-200 bg-white p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="h-5 w-64 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-44 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
            <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-36 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface DatasetErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function DatasetErrorState({ message, onRetry }: DatasetErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-slate-900"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-700"
        />
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-rose-950">
              Unable to load company directory
            </h2>
            <p className="mt-1 text-sm text-rose-900">{message}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-900 shadow-xs transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Retry loading dataset
          </button>
        </div>
      </div>
    </div>
  );
}

interface IdleStateProps {
  totalCompanies: number;
  onSelectExample: (query: string) => void;
}

export function IdleState({ totalCompanies, onSelectExample }: IdleStateProps) {
  return (
    <section
      aria-label="Search tips and examples"
      className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
          <Search aria-hidden="true" className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Ready to search {totalCompanies.toLocaleString("en-IN")} registered
            companies
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Enter a current company name, a previous name, or a 21-character
            CIN, or narrow the registry directly using the State and Status
            filters above.
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Try a sample lookup
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {QUICK_EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => onSelectExample(example.label)}
              className="flex min-h-[44px] flex-col items-start justify-center rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span className="font-mono text-xs font-semibold text-slate-900">
                {example.label}
              </span>
              <span className="text-xs text-slate-600">{example.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

interface ShortOrLongQueryStateProps {
  variant: "too_short" | "too_long";
  queryLength: number;
  onClearQuery: () => void;
}

export function QueryLengthNotice({
  variant,
  queryLength,
  onClearQuery,
}: ShortOrLongQueryStateProps) {
  return (
    <div
      role="status"
      className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-xs"
    >
      <p className="text-sm font-medium text-slate-900">
        {variant === "too_short"
          ? "Enter at least 2 characters to search"
          : `Search query is too long (${queryLength} characters)`}
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {variant === "too_short"
          ? "Single-character queries return too many unrelated companies. Continue typing a company name, former name, or CIN."
          : "Please shorten your search to 150 characters or fewer (such as a company name or 21-character CIN)."}
      </p>
      {variant === "too_long" && (
        <button
          type="button"
          onClick={onClearQuery}
          className="mt-4 inline-flex min-h-[40px] items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Clear search
        </button>
      )}
    </div>
  );
}

interface NoResultsStateProps {
  query: string;
  filters: SearchFilters;
  unfilteredMatchCount: number;
  suggestions: Company[];
  onClearSearch: () => void;
  onResetFilters: () => void;
  onClearAll: () => void;
  onSelectSuggestion: (companyName: string) => void;
}

export function NoResultsState({
  query,
  filters,
  unfilteredMatchCount,
  suggestions,
  onClearSearch,
  onResetFilters,
  onClearAll,
  onSelectSuggestion,
}: NoResultsStateProps) {
  const hasFilters = Boolean(filters.state || filters.status);
  const blockedByFiltersOnly = query.length > 0 && unfilteredMatchCount > 0 && hasFilters;

  return (
    <section
      aria-label="No matching companies"
      className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          {blockedByFiltersOnly
            ? `No matching companies in the selected filters`
            : "No matching company found"}
        </h2>

        {blockedByFiltersOnly ? (
          <p className="text-sm text-slate-600">
            Found{" "}
            <span className="font-semibold text-slate-900">
              {unfilteredMatchCount}
            </span>{" "}
            {unfilteredMatchCount === 1 ? "company" : "companies"} matching{" "}
            <span className="font-medium text-slate-900">&ldquo;{query}&rdquo;</span>
            , but none match your active filters (
            {[
              filters.state ? `State: ${filters.state}` : null,
              filters.status ? `Status: ${filters.status}` : null,
            ]
              .filter(Boolean)
              .join(", ")}
            ).
          </p>
        ) : query ? (
          <p className="text-sm text-slate-600">
            No records matched{" "}
            <span className="font-medium text-slate-900 break-all">
              &ldquo;{query}&rdquo;
            </span>
            {hasFilters
              ? ` within the selected filters (${[
                  filters.state ? `State: ${filters.state}` : null,
                  filters.status ? `Status: ${filters.status}` : null,
                ]
                  .filter(Boolean)
                  .join(", ")})`
              : ""}
            . Check the spelling, try searching by the 21-character CIN, or
            search using a former company name.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            No companies match the selected combination of filters (
            {[
              filters.state ? `State: ${filters.state}` : null,
              filters.status ? `Status: ${filters.status}` : null,
            ]
              .filter(Boolean)
              .join(", ")}
            ).
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">
        {hasFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-blue-700 bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <FilterX aria-hidden="true" className="h-4 w-4" />
            Reset filters
          </button>
        )}
        {query && (
          <button
            type="button"
            onClick={onClearSearch}
            className="inline-flex min-h-[40px] items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Clear search
          </button>
        )}
        {query && hasFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[40px] items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Clear all
          </button>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
            Similar company names in directory
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {suggestions.map((company) => (
              <button
                key={company.companyNumber}
                type="button"
                onClick={() => onSelectSuggestion(company.name)}
                className="inline-flex min-h-[38px] items-center rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {company.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
