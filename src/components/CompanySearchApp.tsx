"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import {
  DATASET_PATH,
  DatasetLoadError,
  fetchAndParseCompanies,
} from "@/lib/csv-loader";
import { CompanySearchEngine } from "@/lib/search";
import type { DatasetLoadResult, SearchFilters } from "@/types/company";
import { CompanyCard } from "./CompanyCard";
import {
  DatasetErrorState,
  IdleState,
  LoadingState,
  NoResultsState,
  QueryLengthNotice,
} from "./SearchStates";

const PAGE_SIZE = 30;
const EMPTY_FILTERS: SearchFilters = { state: "", status: "" };

export function CompanySearchApp() {
  const [dataset, setDataset] = useState<DatasetLoadResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchInputId = useId();
  const stateFilterId = useId();
  const statusFilterId = useId();
  const searchHelpId = useId();

  const loadDataset = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const loaded = await fetchAndParseCompanies(DATASET_PATH, signal);
      setDataset(loaded);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (err instanceof DatasetLoadError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "An unexpected error occurred while loading the company directory."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadDataset(controller.signal);
    return () => controller.abort();
  }, [loadDataset]);

  const searchEngine = useMemo(() => {
    if (!dataset) return null;
    return new CompanySearchEngine(dataset.companies);
  }, [dataset]);

  const searchResponse = useMemo(() => {
    if (!searchEngine) return null;
    return searchEngine.search(query, filters);
  }, [searchEngine, query, filters]);

  const hasActiveFilters = Boolean(filters.state || filters.status);
  const hasAnyCriteria = query.trim().length > 0 || hasActiveFilters;

  const duplicateInResults = useMemo(() => {
    if (!searchResponse || searchResponse.results.length < 2) return false;
    const seen = new Set<string>();
    for (const item of searchResponse.results) {
      if (seen.has(item.company.normalizedName)) return true;
      seen.add(item.company.normalizedName);
    }
    return false;
  }, [searchResponse]);

  const hasFuzzyTopResults = useMemo(() => {
    if (!searchResponse || searchResponse.results.length === 0) return false;
    return searchResponse.results.every(
      (r) =>
        r.matchSource === "fuzzy_name" ||
        r.matchSource === "fuzzy_old_name" ||
        r.matchSource === "fuzzy_cin"
    );
  }, [searchResponse]);

  function handleQueryChange(next: string) {
    setQuery(next);
    setVisibleLimit(PAGE_SIZE);
  }

  function handleStateChange(nextState: string) {
    setFilters((prev) => ({ ...prev, state: nextState }));
    setVisibleLimit(PAGE_SIZE);
  }

  function handleStatusChange(nextStatus: string) {
    setFilters((prev) => ({ ...prev, status: nextStatus }));
    setVisibleLimit(PAGE_SIZE);
  }

  function handleClearQuery() {
    setQuery("");
    setVisibleLimit(PAGE_SIZE);
    searchInputRef.current?.focus();
  }

  function handleResetFilters() {
    setFilters(EMPTY_FILTERS);
    setVisibleLimit(PAGE_SIZE);
  }

  function handleClearAll() {
    setQuery("");
    setFilters(EMPTY_FILTERS);
    setVisibleLimit(PAGE_SIZE);
    searchInputRef.current?.focus();
  }

  const visibleResults = useMemo(() => {
    if (!searchResponse) return [];
    return searchResponse.results.slice(0, visibleLimit);
  }, [searchResponse, visibleLimit]);

  const remainingCount = searchResponse
    ? Math.max(0, searchResponse.results.length - visibleResults.length)
    : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <a href={`#${searchInputId}`} className="skip-link">
        Skip to company search
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-xs font-bold tracking-tight text-white"
            >
              FS
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                FileSure
              </span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-sm font-medium text-slate-600">
                Company Search
              </span>
            </div>
          </div>

          <div className="text-xs font-medium text-slate-600">
            {loading ? (
              <span>Loading registry…</span>
            ) : dataset ? (
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 tabular-nums">
                {dataset.companies.length.toLocaleString("en-IN")} companies
                indexed
              </span>
            ) : (
              <span className="text-rose-700">Directory unavailable</span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <section aria-labelledby="page-heading" className="mb-6">
          <h1
            id="page-heading"
            className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl"
          >
            Company Registry Search
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
            Look up companies by current name, previous name, or 21-character
            CIN with state and status filtering.
          </p>
        </section>

        <div
          role="search"
          aria-label="Company search and filters"
          className="mb-6 rounded-lg border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
        >
          <form
            onSubmit={(e) => e.preventDefault()}
            className="space-y-4"
            aria-label="Company search and filters"
          >
            <div>
              <label
                htmlFor={searchInputId}
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Company name, former name, or CIN
              </label>
              <div className="relative flex items-center">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
                />
                <input
                  ref={searchInputRef}
                  id={searchInputId}
                  name="q"
                  type="search"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && query) {
                      e.preventDefault();
                      handleClearQuery();
                    }
                  }}
                  placeholder="e.g. Chandika Textiles, Everline Foods Pvt Ltd, or U63241UP2023PTC100000"
                  aria-describedby={searchHelpId}
                  disabled={!dataset && loading}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  className="min-h-[48px] w-full rounded-md border border-slate-300 bg-white py-2.5 pl-10 pr-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-50 sm:text-sm"
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearQuery}
                    aria-label="Clear search query"
                    className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p id={searchHelpId} className="mt-1.5 text-xs text-slate-500">
                Supports partial matches, minor spelling mistakes, and{" "}
                <span className="font-medium text-slate-600">Pvt Ltd</span> /{" "}
                <span className="font-medium text-slate-600">
                  Private Limited
                </span>{" "}
                variations.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 md:flex md:items-end">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={stateFilterId}
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  State
                </label>
                <select
                  id={stateFilterId}
                  name="state"
                  value={filters.state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  disabled={!dataset}
                  className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-50"
                >
                  <option value="">
                    All states
                    {dataset
                      ? ` (${dataset.filterOptions.states.length})`
                      : ""}
                  </option>
                  {dataset?.filterOptions.states.map((stateName) => (
                    <option key={stateName} value={stateName}>
                      {stateName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0 flex-1">
                <label
                  htmlFor={statusFilterId}
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Company Status
                </label>
                <select
                  id={statusFilterId}
                  name="status"
                  value={filters.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  disabled={!dataset}
                  className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-50"
                >
                  <option value="">
                    All statuses
                    {dataset
                      ? ` (${dataset.filterOptions.statuses.length})`
                      : ""}
                  </option>
                  {dataset?.filterOptions.statuses.map((statusName) => (
                    <option key={statusName} value={statusName}>
                      {statusName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 md:shrink-0">
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={!hasAnyCriteria}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-45 md:w-auto"
                >
                  <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                  Clear all
                </button>
              </div>
            </div>
          </form>
        </div>

        <section aria-label="Search results">
          {loading ? (
            <LoadingState />
          ) : errorMessage ? (
            <DatasetErrorState
              message={errorMessage}
              onRetry={() => void loadDataset()}
            />
          ) : dataset && searchResponse ? (
            <>
              {searchResponse.status === "idle" && (
                <IdleState
                  totalCompanies={dataset.companies.length}
                  onSelectExample={handleQueryChange}
                />
              )}

              {(searchResponse.status === "too_short" ||
                searchResponse.status === "too_long") && (
                <QueryLengthNotice
                  variant={searchResponse.status}
                  queryLength={searchResponse.query.length}
                  onClearQuery={handleClearQuery}
                />
              )}

              {searchResponse.status === "no_results" && (
                <NoResultsState
                  query={searchResponse.query}
                  filters={filters}
                  unfilteredMatchCount={searchResponse.unfilteredMatchCount}
                  suggestions={searchResponse.suggestions}
                  onClearSearch={handleClearQuery}
                  onResetFilters={handleResetFilters}
                  onClearAll={handleClearAll}
                  onSelectSuggestion={handleQueryChange}
                />
              )}

              {searchResponse.status === "results" && (
                <div className="space-y-3">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-sm font-medium text-slate-700"
                    >
                      <span className="font-semibold tabular-nums text-slate-900">
                        {searchResponse.totalCount.toLocaleString("en-IN")}
                      </span>{" "}
                      {searchResponse.totalCount === 1
                        ? "matching company"
                        : "matching companies"}
                      {searchResponse.query ? (
                        <>
                          {" "}
                          for{" "}
                          <span className="font-semibold text-slate-900">
                            &ldquo;{searchResponse.query}&rdquo;
                          </span>
                        </>
                      ) : null}
                      {hasActiveFilters ? (
                        <span className="text-slate-500">
                          {" "}
                          (
                          {[
                            filters.state || null,
                            filters.status || null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                          )
                        </span>
                      ) : null}
                    </p>

                    {hasFuzzyTopResults && (
                      <p className="text-xs font-medium text-blue-800">
                        Showing closest spelling matches
                      </p>
                    )}
                  </div>

                  {duplicateInResults && (
                    <p className="rounded-md border border-slate-200 bg-slate-100/80 px-3.5 py-2 text-xs text-slate-700">
                      Multiple companies in these results share the same name.
                      Use the CIN, state, incorporation date, former name, and
                      paid-up capital to verify the exact entity.
                    </p>
                  )}

                  <ul className="space-y-3">
                    {visibleResults.map((item) => (
                      <li key={item.company.companyNumber}>
                        <CompanyCard
                          item={item}
                          duplicateNameCount={
                            dataset.duplicateNameCounts[
                              item.company.normalizedName
                            ] ?? 1
                          }
                        />
                      </li>
                    ))}
                  </ul>

                  {remainingCount > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleLimit((prev) => prev + PAGE_SIZE)
                        }
                        className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-800 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        Show next {Math.min(PAGE_SIZE, remainingCount)} of{" "}
                        {remainingCount.toLocaleString("en-IN")} remaining
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleLimit(searchResponse.results.length)
                        }
                        className="inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        Show all {searchResponse.results.length}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            FileSure Company Search &mdash; Built for rapid corporate entity
            lookup.
          </p>
          <p>
            Dataset: Fictional corporate records provided by FileSure
            {dataset ? ` (${dataset.companies.length} entries)` : ""}.
          </p>
        </div>
      </footer>
    </div>
  );
}
