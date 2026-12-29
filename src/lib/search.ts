import Fuse from "fuse.js";
import type {
  Company,
  MatchSource,
  SearchFilters,
  SearchResponse,
  SearchResultItem,
} from "@/types/company";
import {
  normalizeCin,
  normalizeForSearch,
  normalizeText,
  stripCorporateSuffixes,
  tokenizeSearchQuery,
} from "./normalize";

export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 150;

interface SearchableCompany {
  company: Company;
  coreName: string;
  coreOldName: string;
}

function matchesFilters(company: Company, filters: SearchFilters): boolean {
  if (filters.state && company.state !== filters.state) {
    return false;
  }
  if (filters.status && company.status !== filters.status) {
    return false;
  }
  return true;
}

function hasActiveFilters(filters: SearchFilters): boolean {
  return Boolean(filters.state || filters.status);
}

function allTokensPresent(haystack: string, tokens: string[]): boolean {
  if (!haystack || tokens.length === 0) return false;
  return tokens.every((token) => haystack.includes(token));
}

export class CompanySearchEngine {
  private readonly companies: Company[];
  private readonly nameFuse: Fuse<SearchableCompany>;
  private readonly oldNameFuse: Fuse<SearchableCompany>;
  private readonly cinFuse: Fuse<Company>;
  private readonly suggestionFuse: Fuse<SearchableCompany>;

  constructor(companies: Company[]) {
    this.companies = companies;

    const searchable: SearchableCompany[] = companies.map((company) => ({
      company,
      coreName:
        stripCorporateSuffixes(company.normalizedName) ||
        company.normalizedName,
      coreOldName: company.normalizedOldName
        ? stripCorporateSuffixes(company.normalizedOldName) ||
          company.normalizedOldName
        : "",
    }));

    const searchableWithOldName = searchable.filter((item) =>
      Boolean(item.coreOldName)
    );

    // Strip generic corporate suffixes ("Private Limited", "India") before fuzzy
    // matching so shared legal suffixes never inflate unrelated company scores.
    this.nameFuse = new Fuse(searchable, {
      includeScore: true,
      ignoreLocation: true,
      fieldNormWeight: 0.25,
      threshold: 0.28,
      minMatchCharLength: 2,
      keys: ["coreName"],
    });

    this.oldNameFuse = new Fuse(searchableWithOldName, {
      includeScore: true,
      ignoreLocation: true,
      fieldNormWeight: 0.25,
      threshold: 0.28,
      minMatchCharLength: 2,
      keys: ["coreOldName"],
    });

    this.cinFuse = new Fuse(companies, {
      includeScore: true,
      ignoreLocation: true,
      fieldNormWeight: 0.25,
      threshold: 0.25,
      minMatchCharLength: 4,
      keys: ["normalizedCin"],
    });

    this.suggestionFuse = new Fuse(searchable, {
      includeScore: true,
      ignoreLocation: true,
      fieldNormWeight: 0.25,
      threshold: 0.45,
      minMatchCharLength: 3,
      keys: ["coreName"],
    });
  }

  search(rawQuery: string, filters: SearchFilters): SearchResponse {
    const query = normalizeText(rawQuery);
    const filtersActive = hasActiveFilters(filters);

    if (query.length > MAX_QUERY_LENGTH) {
      return {
        status: "too_long",
        query,
        results: [],
        suggestions: [],
        totalCount: 0,
        unfilteredMatchCount: 0,
      };
    }

    if (query.length === 0) {
      if (!filtersActive) {
        return {
          status: "idle",
          query: "",
          results: [],
          suggestions: [],
          totalCount: 0,
          unfilteredMatchCount: 0,
        };
      }

      const filtered = this.companies
        .filter((company) => matchesFilters(company, filters))
        .sort(
          (a, b) =>
            a.name.localeCompare(b.name) ||
            a.companyNumber.localeCompare(b.companyNumber)
        )
        .map(
          (company): SearchResultItem => ({
            company,
            matchSource: "filter_only",
            score: 0,
          })
        );

      return {
        status: filtered.length > 0 ? "results" : "no_results",
        query: "",
        results: filtered,
        suggestions: [],
        totalCount: filtered.length,
        unfilteredMatchCount: this.companies.length,
      };
    }

    if (query.length < MIN_QUERY_LENGTH) {
      return {
        status: "too_short",
        query,
        results: [],
        suggestions: [],
        totalCount: 0,
        unfilteredMatchCount: 0,
      };
    }

    const queryCin = normalizeCin(query);
    const queryNorm = normalizeForSearch(query);
    const coreQuery = stripCorporateSuffixes(queryNorm);
    const tokens = tokenizeSearchQuery(queryNorm);
    const looksLikeCinQuery =
      /^[A-Z0-9]{4,21}$/.test(queryCin) && /\d/.test(queryCin);

    const scoredMap = new Map<string, SearchResultItem>();

    const recordCandidate = (
      company: Company,
      matchSource: MatchSource,
      score: number
    ) => {
      const existing = scoredMap.get(company.companyNumber);
      if (!existing || score < existing.score) {
        scoredMap.set(company.companyNumber, { company, matchSource, score });
      }
    };

    // Pass 1: Deterministic exact, prefix, and token-substring tiers
    for (const company of this.companies) {
      if (company.normalizedCin === queryCin) {
        recordCandidate(company, "exact_cin", 0.0);
        continue;
      }

      if (queryNorm && company.normalizedName === queryNorm) {
        recordCandidate(company, "exact_name", 0.05);
        continue;
      }

      if (
        queryNorm &&
        company.normalizedOldName &&
        company.normalizedOldName === queryNorm
      ) {
        recordCandidate(company, "exact_old_name", 0.08);
        continue;
      }

      if (queryCin.length >= 4 && company.normalizedCin.includes(queryCin)) {
        const isPrefix = company.normalizedCin.startsWith(queryCin);
        recordCandidate(company, "cin_match", isPrefix ? 0.1 : 0.14);
        continue;
      }

      if (queryNorm && company.normalizedName.startsWith(queryNorm)) {
        recordCandidate(company, "name_prefix", 0.18);
        continue;
      }

      if (tokens.length > 0 && allTokensPresent(company.normalizedName, tokens)) {
        recordCandidate(company, "name_match", 0.24);
        continue;
      }

      if (
        tokens.length > 0 &&
        company.normalizedOldName &&
        allTokensPresent(company.normalizedOldName, tokens)
      ) {
        recordCandidate(company, "old_name_match", 0.3);
      }
    }

    // Pass 2: Calibrated Fuse.js fuzzy matching over distinctive core names
    if (looksLikeCinQuery) {
      for (const hit of this.cinFuse.search(queryCin)) {
        const fuseScore = hit.score ?? 1;
        if (fuseScore <= 0.25) {
          recordCandidate(hit.item, "fuzzy_cin", 0.4 + fuseScore);
        }
      }
    } else if (coreQuery.length >= 3) {
      const maxFuseScore = coreQuery.length <= 4 ? 0.2 : 0.28;

      for (const hit of this.nameFuse.search(coreQuery)) {
        const fuseScore = hit.score ?? 1;
        if (fuseScore > maxFuseScore) continue;
        recordCandidate(hit.item.company, "fuzzy_name", 0.4 + fuseScore);
      }

      for (const hit of this.oldNameFuse.search(coreQuery)) {
        const fuseScore = hit.score ?? 1;
        if (fuseScore > maxFuseScore) continue;
        recordCandidate(hit.item.company, "fuzzy_old_name", 0.44 + fuseScore);
      }
    }

    const allRanked = Array.from(scoredMap.values()).sort(
      (a, b) =>
        a.score - b.score ||
        a.company.name.localeCompare(b.company.name) ||
        a.company.companyNumber.localeCompare(b.company.companyNumber)
    );

    const filtered = filtersActive
      ? allRanked.filter((item) => matchesFilters(item.company, filters))
      : allRanked;

    if (filtered.length > 0) {
      return {
        status: "results",
        query,
        results: filtered,
        suggestions: [],
        totalCount: filtered.length,
        unfilteredMatchCount: allRanked.length,
      };
    }

    const suggestions =
      allRanked.length === 0 && coreQuery.length >= 3 && !looksLikeCinQuery
        ? this.getSuggestions(coreQuery, filters)
        : [];

    return {
      status: "no_results",
      query,
      results: [],
      suggestions,
      totalCount: 0,
      unfilteredMatchCount: allRanked.length,
    };
  }

  private getSuggestions(
    coreQuery: string,
    filters: SearchFilters
  ): Company[] {
    const rawHits = this.suggestionFuse.search(coreQuery);
    const seenNames = new Set<string>();
    const suggestions: Company[] = [];

    for (const hit of rawHits) {
      if ((hit.score ?? 1) > 0.42) continue;
      if (
        hasActiveFilters(filters) &&
        !matchesFilters(hit.item.company, filters)
      ) {
        continue;
      }
      if (seenNames.has(hit.item.company.name)) continue;
      seenNames.add(hit.item.company.name);
      suggestions.push(hit.item.company);
      if (suggestions.length >= 4) break;
    }

    return suggestions;
  }
}
