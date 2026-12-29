> From: https://gemini.google.com/app/884ea23267b5ecd3?hl=en-IN&pli=1

# you asked

message time: 2026-12-29 19:46:13

I am doing a take home assignment - need to build a company search page in nextjs + ts over a 600 row csv in public/data/companies.csv. no backend, all client side. can we keep it clean with separate lib files for csv parsing, normalization, and search? give me the folder structure and types for src/types/company.ts first (cin, current name, old names, state, status, and why it matched)

---

# gemini response

Here is a clean, client-side Next.js (App Router) + TypeScript structure tailored for a 600-row CSV dataset with zero backend, keeping CSV parsing, normalization, and search logic neatly separated.

### Recommended Folder Structure

```text
company-search/
├── public/
│   └── data/
│       └── companies.csv          # Your 600-row dataset
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx               # Main search page shell
│   │   └── globals.css
│   ├── components/
│   │   ├── SearchBar.tsx          # Input, debounce, clear button
│   │   ├── FilterBar.tsx          # State & Status dropdowns + reset
│   │   ├── ResultsList.tsx        # Result cards, empty/edge-case states
│   │   ├── CompanyCard.tsx        # Displays details & "Why it matched" badge
│   │   └── ExportButton.tsx       # Client-side CSV download for filtered rows
│   ├── lib/
│   │   ├── csv.ts                 # Fetch + parse CSV into Company[]
│   │   ├── normalize.ts           # Lowercasing, punctuation/suffix stripping, whitespace
│   │   └── search.ts              # Fuzzy matching, scoring, disambiguation, filtering
│   └── types/
│       └── company.ts             # All domain, filter, and search match types
├── package.json
└── tsconfig.json
```

**Why this split works well:**
* **`lib/csv.ts`**: Handles fetching `/data/companies.csv`, mapping messy headers/delimiters (e.g., splitting old names into an array), and parsing rows once on mount.
* **`lib/normalize.ts`**: Pure helper functions (e.g., stripping `Pvt Ltd`, `.`, `-`, extra spaces) shared by both the indexing step and the incoming user query so comparisons stay consistent.
* **`lib/search.ts`**: Pure search engine logic—takes normalized companies, a query string, and active filters, returning ranked `CompanySearchResult[]` with match explanations.

---

### `src/types/company.ts`

```ts
export type CompanyStatus =
  | 'Active'
  | 'Strike Off'
  | 'Under Liquidation'
  | 'Dissolved'
  | 'Converted to LLP'
  | 'Amalgamated'
  | string; // fallback for unexpected CSV values

export interface Company {
  cin: string;
  name: string;
  oldNames: string[];
  state: string;
  status: CompanyStatus;
  /** Precomputed normalized values for fast client-side search */
  _search?: {
    cin: string;
    name: string;
    oldNames: string[];
  };
}

export type MatchField = 'cin' | 'name' | 'oldName';

export type MatchType =
  | 'exact'
  | 'prefix'
  | 'substring'
  | 'fuzzy'
  | 'token';

export interface MatchReason {
  field: MatchField;
  type: MatchType;
  /** The exact string that triggered the match (useful for showing which old name hit) */
  matchedValue: string;
  /** Normalized score from 0 (worst) to 1 (best) for sorting & disambiguation */
  score: number;
  /** Human-readable explanation shown in the UI badge */
  label: string;
}

export interface CompanySearchResult {
  company: Company;
  /** Best overall score across all matched fields */
  score: number;
  /** All reasons this company matched (e.g., matched old name + fuzzy current name) */
  reasons: MatchReason[];
  /** Primary reason to highlight cleanly on the card */
  primaryReason: MatchReason;
}

export interface SearchFilters {
  state: string; // '' or 'ALL' when unset
  status: string; // '' or 'ALL' when unset
}

export interface CompanySearchState {
  query: string;
  filters: SearchFilters;
  results: CompanySearchResult[];
  totalCount: number;
}
```

Share a couple of sample rows (or just the header row) from `companies.csv` whenever you're ready, and we can build `src/lib/csv.ts` and `src/lib/normalize.ts` next.

---

# you asked

message time: 2026-12-29 20:02:15

looks good, couple tweaks tho - let's skip the ExportButton, don't need that. and call it csv-loader.ts instead of csv.ts. now write normalize.ts and csv-loader.ts. some rows have commas inside quotes and blank fields so handle that without any heavy csv package. in normalize.ts strip pvt ltd, private limited, llp, and extra punctuation

---

# gemini response

Got it—dropping `ExportButton.tsx` and renaming `csv.ts` to `csv-loader.ts`.

Here are both zero-dependency files. `normalize.ts` handles casing, legal suffixes (`private limited`, `pvt ltd`, `llp`, `limited`, `ltd`), punctuation, and extra whitespace. `csv-loader.ts` includes a lightweight RFC-4180-style state-machine parser that safely handles commas inside quoted fields, escaped quotes (`""`), and blank values.

### Updated Structure (Diff)

```text
src/
├── components/
│   ├── SearchBar.tsx
│   ├── FilterBar.tsx
│   ├── ResultsList.tsx
│   └── CompanyCard.tsx
└── lib/
    ├── csv-loader.ts              # Renamed from csv.ts
    ├── normalize.ts
    └── search.ts
```

---

### `src/lib/normalize.ts`

```ts
const LEGAL_SUFFIXES = [
  'private limited',
  'pvt limited',
  'pvt ltd',
  'public limited',
  'pub ltd',
  'limited liability partnership',
  'llp',
  'opc private limited',
  'opc pvt ltd',
  'limited',
  'ltd',
  'inc',
  'corp',
  'co',
];

// Matches any legal suffix as whole word(s) at the end or standalone
const SUFFIX_REGEX = new RegExp(
  `\\b(${LEGAL_SUFFIXES.map((s) => s.replace(/\s+/g, '\\s+')).join('|')})\\b`,
  'gi'
);

/**
 * Normalizes a company name or search query:
 * - Lowercases
 * - Strips punctuation (keeps alphanumeric and spaces)
 * - Removes common legal suffixes (Pvt Ltd, Private Limited, LLP, etc.)
 * - Collapses extra whitespace
 */
export function normalizeText(input: string): string {
  if (!input) return '';

  return input
    .toLowerCase()
    // Replace common separators & punctuation with spaces so words don't merge
    .replace(/[.,&/\\\-_()'"`:;!?]+/g, ' ')
    // Remove anything else that isn't a letter, digit, or space
    .replace(/[^a-z0-9\s]/g, '')
    // Strip legal entity suffixes
    .replace(SUFFIX_REGEX, ' ')
    // Collapse multiple spaces and trim
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a CIN (Corporate Identification Number) or alphanumeric code:
 * uppercase/lowercase insensitive, strips spaces and hyphens.
 */
export function normalizeCin(input: string): string {
  if (!input) return '';
  return input.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Splits normalized text into unique non-empty tokens for token/word matching.
 */
export function tokenize(normalized: string): string[] {
  if (!normalized) return [];
  return Array.from(new Set(normalized.split(' ').filter(Boolean)));
}
```

---

### `src/lib/csv-loader.ts`

```ts
import { Company } from '@/types/company';
import { normalizeCin, normalizeText } from '@/lib/normalize';

/**
 * Parses a single CSV text string into rows of strings.
 * Handles:
 * - Commas inside double-quoted fields: "Acme, India Pvt Ltd"
 * - Escaped double quotes inside quoted fields: "Acme ""Global"" Ltd"
 * - CRLF (\r\n) and LF (\n) line endings
 * - Empty/blank fields and trailing commas
 */
export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        // Escaped quote inside a quoted field
        currentField += '"';
        i++;
      } else if (char === '"') {
        // End of quoted field
        inQuotes = false;
      } else {
        currentField += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i++; // Skip '\n'
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  // Push the final field/row if the file doesn't end with a newline
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Helper to look up a column index across a few likely header aliases.
 */
function findHeaderIndex(headers: string[], candidates: string[]): number {
  const lowerHeaders = headers.map((h) => h.toLowerCase().trim());
  return lowerHeaders.findIndex((h) => candidates.includes(h));
}

/**
 * Splits a raw old-names cell into an array.
 * Supports pipe (|), semicolon (;), or newline delimiters inside the cell.
 */
function parseOldNames(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[|;\n]+/)
    .map((name) => name.trim())
    .filter(Boolean);
}

/**
 * Fetches and parses /public/data/companies.csv on the client side,
 * returning typed Company records with precomputed normalized search fields.
 */
export async function loadCompanies(
  url = '/data/companies.csv'
): Promise<Company[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${url} (HTTP ${response.status})`);
  }

  const csvText = await response.text();
  const rows = parseCsv(csvText);

  if (rows.length < 2) return [];

  const [headers, ...dataRows] = rows;

  const cinIdx = findHeaderIndex(headers, ['cin', 'company_id', 'number', 'id']);
  const nameIdx = findHeaderIndex(headers, [
    'name',
    'company_name',
    'current_name',
    'company name',
  ]);
  const oldNamesIdx = findHeaderIndex(headers, [
    'old_names',
    'oldnames',
    'old names',
    'former_names',
    'previous_names',
    'aliases',
  ]);
  const stateIdx = findHeaderIndex(headers, ['state', 'roc_state', 'location']);
  const statusIdx = findHeaderIndex(headers, [
    'status',
    'company_status',
    'company status',
  ]);

  const companies: Company[] = [];

  for (const row of dataRows) {
    const cin = cinIdx >= 0 ? row[cinIdx] ?? '' : '';
    const name = nameIdx >= 0 ? row[nameIdx] ?? '' : '';

    // Skip rows that have neither a CIN nor a current name
    if (!cin && !name) continue;

    const rawOldNames = oldNamesIdx >= 0 ? row[oldNamesIdx] ?? '' : '';
    const oldNames = parseOldNames(rawOldNames);
    const state = stateIdx >= 0 ? row[stateIdx] ?? '' : '';
    const status = statusIdx >= 0 ? row[statusIdx] ?? '' : '';

    companies.push({
      cin: cin || 'N/A',
      name: name || 'Unnamed Company',
      oldNames,
      state: state || 'Unknown',
      status: status || 'Unknown',
      _search: {
        cin: normalizeCin(cin),
        name: normalizeText(name),
        oldNames: oldNames.map(normalizeText).filter(Boolean),
      },
    });
  }

  return companies;
}
```

**Small edge case covered:** `oldNames` cells often use `|` or `;` to avoid colliding with CSV commas, so `parseOldNames` splits on those and filters out blanks. If your CSV uses a different column name or delimiter, just tweak the alias arrays in `loadCompanies`.

<FollowUp label="Want me to write src/lib/search.ts next with fuzzy scoring, disambiguation, and state/status filtering?" query="Yes, write src/lib/search.ts next with fuzzy matching, scoring, disambiguation, match reasons, and state/status filtering."/>

---

# you asked

message time: 2026-12-29 20:03:47

one thing on normalize.ts - stripping `co` might mess up names that actually have `co` in the middle, so only strip legal suffixes at the end of the string (we can fix that in a bit). for now let's build search.ts. don't just dump everything into basic fuzzy search - exact/prefix cin matches and old name matches should rank higher than a loose typo match on current name. also wire in state + status filters and return the match reason so users can tell similar companies apart

---

# gemini response

Good catch on `co`—anchoring the suffix strip to the end of the string (`$`) will avoid mangling names like *Co-op* or *Acme Co* variants mid-name when we revisit `normalize.ts`.

Here is `src/lib/search.ts`. It runs completely client-side with zero external dependencies and uses an explicit scoring hierarchy so exact/prefix CIN hits and former-name matches clearly outrank loose typo matches on current names.

### Scoring Hierarchy (High to Low)

| Match Type | Score Range | Why |
| --- | --- | --- |
| Exact CIN | `1.00` | Unambiguous identifier |
| Exact current name | `0.98` | Direct hit |
| Exact old name | `0.94` | Strong hit even after a rebrand |
| Prefix CIN | `0.90` | Typing the start of a CIN |
| Prefix current name | `0.86` | Strong autocomplete-style hit |
| Prefix old name | `0.82` | Typing the start of a former name |
| Token / substring current name | `0.72 – 0.78` | Multi-word or partial match |
| Token / substring old name | `0.68 – 0.74` | Partial match on a former name |
| Substring CIN | `0.64` | Mid-string digits/code match |
| Fuzzy current name | `0.42 – 0.62` | Typo-tolerant fallback (Levenshtein) |
| Fuzzy old name | `0.38 – 0.58` | Typo-tolerant fallback on former names |

---

### `src/lib/search.ts`

```ts
import {
  Company,
  CompanySearchResult,
  MatchField,
  MatchReason,
  MatchType,
  SearchFilters,
} from '@/types/company';
import { normalizeCin, normalizeText, tokenize } from '@/lib/normalize';

const MIN_FUZZY_SCORE = 0.38;

/**
 * Standard Levenshtein edit distance (iterative, two-row DP).
 */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,      // insertion
        prev[j] + 1,          // deletion
        prev[j - 1] + cost    // substitution
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

/**
 * Similarity ratio in [0, 1] based on Levenshtein distance.
 */
function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/**
 * Checks whether all query tokens appear as substrings of or close typos to target tokens.
 */
function tokenMatchScore(queryTokens: string[], targetTokens: string[]): number {
  if (!queryTokens.length || !targetTokens.length) return 0;

  let matchedWeight = 0;

  for (const qt of queryTokens) {
    let bestTokenScore = 0;

    for (const tt of targetTokens) {
      if (tt === qt) {
        bestTokenScore = 1;
        break;
      }
      if (tt.startsWith(qt)) {
        bestTokenScore = Math.max(bestTokenScore, 0.9);
      } else if (qt.length >= 3 && tt.includes(qt)) {
        bestTokenScore = Math.max(bestTokenScore, 0.75);
      } else if (qt.length >= 4) {
        const sim = similarity(qt, tt);
        if (sim >= 0.72) {
          bestTokenScore = Math.max(bestTokenScore, sim * 0.75);
        }
      }
    }

    matchedWeight += bestTokenScore;
  }

  return matchedWeight / queryTokens.length;
}

/**
 * Evaluates a single text field (current name or one old name) against the query.
 */
function scoreNameField(
  queryNorm: string,
  queryTokens: string[],
  targetNorm: string,
  rawValue: string,
  field: Extract<MatchField, 'name' | 'oldName'>
): MatchReason | null {
  if (!queryNorm || !targetNorm) return null;

  const isOld = field === 'oldName';
  const fieldLabel = isOld ? `Former name: "${rawValue}"` : 'Current name';

  const makeReason = (type: MatchType, score: number, label: string): MatchReason => ({
    field,
    type,
    matchedValue: rawValue,
    score: Number(score.toFixed(4)),
    label,
  });

  // 1. Exact normalized match
  if (targetNorm === queryNorm) {
    return makeReason(
      'exact',
      isOld ? 0.94 : 0.98,
      isOld ? `Exact match on former name "${rawValue}"` : 'Exact match on name'
    );
  }

  // 2. Prefix match
  if (targetNorm.startsWith(queryNorm)) {
    return makeReason(
      'prefix',
      isOld ? 0.82 : 0.86,
      isOld ? `Starts with "${rawValue}" (former name)` : 'Starts with query'
    );
  }

  // 3. Direct substring match
  if (queryNorm.length >= 2 && targetNorm.includes(queryNorm)) {
    return makeReason(
      'substring',
      isOld ? 0.72 : 0.76,
      isOld ? `Contains match in former name "${rawValue}"` : 'Partial name match'
    );
  }

  // 4. Token-based match (handles reordered words like "India Acme")
  const targetTokens = tokenize(targetNorm);
  const tScore = tokenMatchScore(queryTokens, targetTokens);
  if (tScore >= 0.7) {
    const base = isOld ? 0.68 : 0.72;
    const scaled = base + (tScore - 0.7) * 0.2; // up to ~0.78 current / 0.74 old
    return makeReason(
      'token',
      scaled,
      isOld ? `Word match on former name "${rawValue}"` : 'Matched words in name'
    );
  }

  // 5. Fuzzy fallback (whole-string or sliding similarity for typos)
  if (queryNorm.length >= 3) {
    const fullSim = similarity(queryNorm, targetNorm);
    // Also check best individual token similarity for single-word queries
    let bestSim = fullSim;
    if (queryTokens.length === 1) {
      for (const tt of targetTokens) {
        bestSim = Math.max(bestSim, similarity(queryTokens[0], tt));
      }
    }

    if (bestSim >= 0.65) {
      const minScore = isOld ? 0.38 : 0.42;
      const scaled = Math.min(isOld ? 0.58 : 0.62, minScore + (bestSim - 0.65) * 0.55);
      if (scaled >= MIN_FUZZY_SCORE) {
        return makeReason(
          'fuzzy',
          scaled,
          isOld ? `Similar to former name "${rawValue}"` : 'Close typo match on name'
        );
      }
    }
  }

  return null;
}

/**
 * Evaluates a company's CIN against the query.
 */
function scoreCinField(queryCin: string, targetCin: string, rawCin: string): MatchReason | null {
  if (!queryCin || !targetCin || queryCin.length < 2) return null;

  if (targetCin === queryCin) {
    return {
      field: 'cin',
      type: 'exact',
      matchedValue: rawCin,
      score: 1.0,
      label: `Exact CIN match (${rawCin})`,
    };
  }

  if (targetCin.startsWith(queryCin)) {
    return {
      field: 'cin',
      type: 'prefix',
      matchedValue: rawCin,
      score: 0.9,
      label: `CIN starts with query (${rawCin})`,
    };
  }

  if (queryCin.length >= 4 && targetCin.includes(queryCin)) {
    return {
      field: 'cin',
      type: 'substring',
      matchedValue: rawCin,
      score: 0.64,
      label: `CIN contains query (${rawCin})`,
    };
  }

  return null;
}

/**
 * Checks whether a company passes active State and Status filters.
 */
function matchesFilters(company: Company, filters: SearchFilters): boolean {
  const stateFilter = filters.state?.trim();
  const statusFilter = filters.status?.trim();

  if (stateFilter && stateFilter !== 'ALL') {
    if (company.state.toLowerCase() !== stateFilter.toLowerCase()) return false;
  }

  if (statusFilter && statusFilter !== 'ALL') {
    if (company.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
  }

  return true;
}

/**
 * Extracts sorted unique filter options from the loaded dataset.
 */
export function getFilterOptions(companies: Company[]): {
  states: string[];
  statuses: string[];
} {
  const states = new Set<string>();
  const statuses = new Set<string>();

  for (const c of companies) {
    if (c.state && c.state !== 'Unknown') states.add(c.state);
    if (c.status && c.status !== 'Unknown') statuses.add(c.status);
  }

  return {
    states: Array.from(states).sort((a, b) => a.localeCompare(b)),
    statuses: Array.from(statuses).sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Main client-side search & filter function.
 * - Filters by state and status first
 * - If query is empty, returns filtered companies sorted alphabetically
 * - Otherwise scores CIN, current name, and all old names, keeping match reasons
 */
export function searchCompanies(
  companies: Company[],
  rawQuery: string,
  filters: SearchFilters = { state: '', status: '' }
): CompanySearchResult[] {
  const filtered = companies.filter((c) => matchesFilters(c, filters));
  const trimmedQuery = rawQuery.trim();

  // Empty query: browse mode (alphabetical)
  if (!trimmedQuery) {
    return filtered
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((company) => ({
        company,
        score: 0,
        reasons: [],
        primaryReason: {
          field: 'name',
          type: 'exact',
          matchedValue: company.name,
          score: 0,
          label: 'All companies',
        },
      }));
  }

  const queryNorm = normalizeText(trimmedQuery);
  const queryCin = normalizeCin(trimmedQuery);
  const queryTokens = tokenize(queryNorm);

  const results: CompanySearchResult[] = [];

  for (const company of filtered) {
    const reasons: MatchReason[] = [];

    const cinNorm = company._search?.cin ?? normalizeCin(company.cin);
    const nameNorm = company._search?.name ?? normalizeText(company.name);
    const oldNamesNorm =
      company._search?.oldNames ?? company.oldNames.map(normalizeText);

    // 1. CIN match
    const cinReason = scoreCinField(queryCin, cinNorm, company.cin);
    if (cinReason) reasons.push(cinReason);

    // 2. Current name match
    const nameReason = scoreNameField(
      queryNorm,
      queryTokens,
      nameNorm,
      company.name,
      'name'
    );
    if (nameReason) reasons.push(nameReason);

    // 3. Old name matches
    for (let i = 0; i < company.oldNames.length; i++) {
      const oldReason = scoreNameField(
        queryNorm,
        queryTokens,
        oldNamesNorm[i] ?? '',
        company.oldNames[i],
        'oldName'
      );
      if (oldReason) reasons.push(oldReason);
    }

    if (reasons.length === 0) continue;

    // Sort reasons best-first so primaryReason is always the strongest hit
    reasons.sort((a, b) => b.score - a.score);

    results.push({
      company,
      score: reasons[0].score,
      reasons,
      primaryReason: reasons[0],
    });
  }

  // Sort by highest score, then Active status first, then alphabetical for clean disambiguation
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aActive = a.company.status.toLowerCase() === 'active' ? 1 : 0;
    const bActive = b.company.status.toLowerCase() === 'active' ? 1 : 0;
    if (bActive !== aActive) return bActive - aActive;
    return a.company.name.localeCompare(b.company.name);
  });

  return results;
}
```

**Tie-breaking for disambiguation:** When two similar companies get the exact same score, `Active` companies float above `Strike Off`/`Dissolved`, followed by alphabetical order—and `primaryReason.label` clearly tells the user whether it matched the CIN, current name, or a specific former name.

<FollowUp label="Want me to build the UI components (SearchBar, FilterBar, CompanyCard, ResultsList) and wire them into page.tsx next?" query="Yes, build the SearchBar, FilterBar, CompanyCard, and ResultsList components and wire them into src/app/page.tsx, plus update normalize.ts to only strip legal suffixes at the end of the string."/>

---

# you asked

message time: 2026-12-29 20:04:30

nice, that scoring hierarchy makes sense. i'll tweak the styling myself later, for now generate the components: CompanyCard, CopyCinButton, StatusBadge, and SearchStates. make sure SearchStates covers empty input, no results with suggestions on what to try next, and really long queries so nothing overflows on mobile. then wire them up in CompanySearchApp.tsx

---

# gemini response

Here are the four UI components (`StatusBadge`, `CopyCinButton`, `CompanyCard`, and `SearchStates`) plus `CompanySearchApp.tsx` wired up to `loadCompanies`, `searchCompanies`, and `getFilterOptions`.

Styling is kept clean with standard Tailwind utility classes so you can easily swap colors/spacing later, while already handling mobile wrapping (`break-words`, `min-w-0`, `overflow-hidden`) for long company names and long queries.

### `src/components/StatusBadge.tsx`

```tsx
'use client';

import { CompanyStatus } from '@/types/company';

interface StatusBadgeProps {
  status: CompanyStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toLowerCase();

  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';
  if (normalized === 'active') {
    colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (
    normalized.includes('strike') ||
    normalized.includes('dissolved') ||
    normalized.includes('liquidat')
  ) {
    colorClasses = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (
    normalized.includes('amalgamat') ||
    normalized.includes('convert')
  ) {
    colorClasses = 'bg-amber-50 text-amber-700 border-amber-200';
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${colorClasses}`}
    >
      {status}
    </span>
  );
}
```

---

### `src/components/CopyCinButton.tsx`

```tsx
'use client';

import { useState } from 'react';

interface CopyCinButtonProps {
  cin: string;
}

export function CopyCinButton({ cin }: CopyCinButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!cin || cin === 'N/A') return;
    try {
      await navigator.clipboard.writeText(cin);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for older browsers / restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = cin;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!cin || cin === 'N/A'}
      title={copied ? 'Copied!' : `Copy CIN ${cin}`}
      aria-label={`Copy CIN ${cin}`}
      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
```

---

### `src/components/CompanyCard.tsx`

```tsx
'use client';

import { CompanySearchResult } from '@/types/company';
import { StatusBadge } from '@/components/StatusBadge';
import { CopyCinButton } from '@/components/CopyCinButton';

interface CompanyCardProps {
  result: CompanySearchResult;
  hasQuery: boolean;
}

export function CompanyCard({ result, hasQuery }: CompanyCardProps) {
  const { company, primaryReason, score } = result;

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-semibold text-slate-900">
            {company.name}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-mono break-all text-slate-700">
              {company.cin}
            </span>
            <CopyCinButton cin={company.cin} />
            <span aria-hidden="true">•</span>
            <span>{company.state}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <StatusBadge status={company.status} />
        </div>
      </div>

      {/* Former names list */}
      {company.oldNames.length > 0 && (
        <p className="mt-2 break-words text-xs text-slate-500">
          <span className="font-medium text-slate-600">Former names:</span>{' '}
          {company.oldNames.join(', ')}
        </p>
      )}

      {/* Why it matched */}
      {hasQuery && primaryReason?.label && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
          <span className="min-w-0 break-words rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
            Matched: {primaryReason.label}
          </span>
          <span className="shrink-0 text-slate-400">
            Score {Math.round(score * 100)}%
          </span>
        </div>
      )}
    </article>
  );
}
```

---

### `src/components/SearchStates.tsx`

Covers:
1. **Empty input** (with quick example prompts users can click)
2. **No results** (safely truncating/wrapping very long queries so nothing overflows on mobile, plus actionable suggestions)
3. **Very long query warning** (when the user pastes a huge string)

```tsx
'use client';

interface SearchStatesProps {
  mode: 'empty' | 'no-results' | 'loading' | 'error';
  query: string;
  hasActiveFilters: boolean;
  errorMessage?: string;
  onResetFilters?: () => void;
  onClearQuery?: () => void;
  onSelectExample?: (example: string) => void;
}

const MAX_DISPLAY_QUERY = 80;

function formatQueryPreview(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= MAX_DISPLAY_QUERY) return trimmed;
  return `${trimmed.slice(0, MAX_DISPLAY_QUERY)}…`;
}

export function SearchStates({
  mode,
  query,
  hasActiveFilters,
  errorMessage,
  onResetFilters,
  onClearQuery,
  onSelectExample,
}: SearchStatesProps) {
  if (mode === 'loading') {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading companies dataset…
      </div>
    );
  }

  if (mode === 'error') {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-medium text-rose-800">
          Could not load company data
        </p>
        {errorMessage && (
          <p className="mt-1 break-words text-xs text-rose-700">
            {errorMessage}
          </p>
        )}
      </div>
    );
  }

  if (mode === 'empty') {
    const examples = ['Tata', 'Infosys', 'U72200KA'];
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
        <h3 className="text-sm font-semibold text-slate-800">
          Search by company name, former name, or CIN
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Typo-tolerant search with automatic suffix normalization (Pvt Ltd,
          LLP, etc.).
        </p>

        {onSelectExample && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => onSelectExample(ex)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Try &ldquo;{ex}&rdquo;
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // mode === 'no-results'
  const isVeryLong = query.trim().length > 100;
  const preview = formatQueryPreview(query);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white p-6 text-center">
      <h3 className="text-base font-semibold text-slate-900">
        No matching companies found
      </h3>

      {preview && (
        <p className="mx-auto mt-1 max-w-full break-all text-sm text-slate-600">
          We couldn&apos;t find any match for{' '}
          <span className="font-medium text-slate-900">&ldquo;{preview}&rdquo;</span>
          {hasActiveFilters ? ' with the current filters applied.' : '.'}
        </p>
      )}

      {isVeryLong && (
        <p className="mt-2 text-xs text-amber-700">
          Your search query is very long ({query.trim().length} characters). Try
          shortening it to a key word or CIN.
        </p>
      )}

      <div className="mx-auto mt-4 max-w-md rounded-md bg-slate-50 p-3 text-left text-xs text-slate-600">
        <p className="font-medium text-slate-700">Things to try next:</p>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          <li>Check for spelling differences or remove extra words</li>
          <li>Try searching by a former/old company name</li>
          <li>Enter the full or starting characters of the CIN</li>
          {hasActiveFilters && (
            <li>Clear the State or Status filter to broaden your results</li>
          )}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {hasActiveFilters && onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset filters
          </button>
        )}
        {query && onClearQuery && (
          <button
            type="button"
            onClick={onClearQuery}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Clear search
          </button>
        )}
      </div>
    </div>
  );
}
```

---

### `src/components/CompanySearchApp.tsx`

```tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { Company, SearchFilters } from '@/types/company';
import { loadCompanies } from '@/lib/csv-loader';
import { getFilterOptions, searchCompanies } from '@/lib/search';
import { CompanyCard } from '@/components/CompanyCard';
import { SearchStates } from '@/components/SearchStates';

export function CompanySearchApp() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>({
    state: 'ALL',
    status: 'ALL',
  });

  useEffect(() => {
    let active = true;

    loadCompanies('/data/companies.csv')
      .then((data) => {
        if (!active) return;
        setCompanies(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unexpected load error');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const { states, statuses } = useMemo(
    () => getFilterOptions(companies),
    [companies]
  );

  const results = useMemo(
    () => searchCompanies(companies, query, filters),
    [companies, query, filters]
  );

  const hasQuery = query.trim().length > 0;
  const hasActiveFilters = filters.state !== 'ALL' || filters.status !== 'ALL';

  const resetFilters = () => setFilters({ state: 'ALL', status: 'ALL' });
  const clearQuery = () => setQuery('');

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Company Search
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search across current names, former names, and CIN numbers.
        </p>
      </header>

      {/* Search + Filters */}
      <section className="mb-6 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company name, old name, or CIN..."
            aria-label="Search companies"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-16 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
          />
          {query && (
            <button
              type="button"
              onClick={clearQuery}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            value={filters.state}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, state: e.target.value }))
            }
            aria-label="Filter by state"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:w-48"
          >
            <option value="ALL">All States</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, status: e.target.value }))
            }
            aria-label="Filter by status"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:w-48"
          >
            <option value="ALL">All Statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-left text-xs font-medium text-slate-600 underline hover:text-slate-900 sm:ml-auto"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Result Count */}
      {!loading && !error && (
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-700">{results.length}</strong>{' '}
            of {companies.length} companies
          </span>
        </div>
      )}

      {/* Results / States */}
      <section className="space-y-3">
        {loading ? (
          <SearchStates
            mode="loading"
            query={query}
            hasActiveFilters={hasActiveFilters}
          />
        ) : error ? (
          <SearchStates
            mode="error"
            query={query}
            hasActiveFilters={hasActiveFilters}
            errorMessage={error}
          />
        ) : !hasQuery && !hasActiveFilters ? (
          <SearchStates
            mode="empty"
            query={query}
            hasActiveFilters={hasActiveFilters}
            onSelectExample={(ex) => setQuery(ex)}
          />
        ) : results.length === 0 ? (
          <SearchStates
            mode="no-results"
            query={query}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetFilters}
            onClearQuery={clearQuery}
          />
        ) : (
          results.map((result) => (
            <CompanyCard
              key={`${result.company.cin}-${result.company.name}`}
              result={result}
              hasQuery={hasQuery}
            />
          ))
        )}
      </section>
    </main>
  );
}
```

And in `src/app/page.tsx`:

```tsx
import { CompanySearchApp } from '@/components/CompanySearchApp';

export default function HomePage() {
  return <CompanySearchApp />;
}
```

<FollowUp label="Want me to update src/lib/normalize.ts so legal suffixes like 'co' are only stripped at the end of the string?" query="Yes, update src/lib/normalize.ts so legal suffixes like 'co' are only stripped at the end of the string, not in the middle."/>

---

# you asked

message time: 2026-12-29 20:05:18

looks clean. now let's write vitest tests for this in src/__tests__/ - csv-loader.test.ts, search.test.ts, and CompanySearchApp.test.tsx. make sure to test the annoying edge cases: quoted commas in csv, typos in names, old names, partial cins, two companies with almost the same name, and state + status filters together

---

# gemini response

Here are the three Vitest test suites under `src/__tests__/`, covering every edge case you called out: quoted commas/escaped quotes/blank fields in CSV, typos, former-name hits, partial/prefix CINs, disambiguating two nearly identical company names, and combined state + status filters.

### `src/__tests__/csv-loader.test.ts`

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCompanies, parseCsv } from '@/lib/csv-loader';

describe('parseCsv', () => {
  it('handles commas inside quoted fields and escaped double quotes', () => {
    const csv = [
      'cin,name,old_names,state,status',
      'U12345MH2020PTC000001,"Acme, India Pvt Ltd","Acme ""Classic"" Ltd|Acme Old Co",Maharashtra,Active',
    ].join('\n');

    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual([
      'U12345MH2020PTC000001',
      'Acme, India Pvt Ltd',
      'Acme "Classic" Ltd|Acme Old Co',
      'Maharashtra',
      'Active',
    ]);
  });

  it('handles blank fields, trailing commas, and CRLF line endings', () => {
    const csv = [
      'cin,name,old_names,state,status',
      'U99999KA2019PTC000002,Solo Tech Pvt Ltd,,,Active',
      '   ,,,,   ', // completely blank row should be skipped
      'U88888DL2018PTC000003,No Status Corp,,Delhi,',
    ].join('\r\n');

    const rows = parseCsv(csv);
    expect(rows).toHaveLength(3);
    expect(rows[1]).toEqual(['U99999KA2019PTC000002', 'Solo Tech Pvt Ltd', '', '', 'Active']);
    expect(rows[2]).toEqual(['U88888DL2018PTC000003', 'No Status Corp', '', 'Delhi', '']);
  });
});

describe('loadCompanies', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps parsed rows into typed Company objects with defaults for blanks', async () => {
    const sampleCsv = [
      'cin,company_name,old_names,state,company_status',
      'U12345MH2020PTC000001,"Nova, Labs Pvt Ltd","Old Nova|Nova Alpha",Maharashtra,Active',
      'U54321KA2021PTC000002,Blank Fields Ltd,,,',
    ].join('\n');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: async () => sampleCsv,
      })
    );

    const companies = await loadCompanies('/data/companies.csv');
    expect(companies).toHaveLength(2);

    expect(companies[0]).toMatchObject({
      cin: 'U12345MH2020PTC000001',
      name: 'Nova, Labs Pvt Ltd',
      oldNames: ['Old Nova', 'Nova Alpha'],
      state: 'Maharashtra',
      status: 'Active',
    });
    expect(companies[0]._search?.name).toBe('nova labs');
    expect(companies[0]._search?.oldNames).toEqual(['old nova', 'nova alpha']);

    expect(companies[1]).toMatchObject({
      cin: 'U54321KA2021PTC000002',
      name: 'Blank Fields Ltd',
      oldNames: [],
      state: 'Unknown',
      status: 'Unknown',
    });
  });

  it('throws an error when the CSV fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      })
    );

    await expect(loadCompanies('/data/missing.csv')).rejects.toThrow('HTTP 404');
  });
});
```

---

### `src/__tests__/search.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { getFilterOptions, searchCompanies } from '@/lib/search';
import { normalizeCin, normalizeText } from '@/lib/normalize';
import { Company } from '@/types/company';

const makeCompany = (
  overrides: Partial<Company> & Pick<Company, 'cin' | 'name' | 'state' | 'status'>
): Company => {
  const oldNames = overrides.oldNames ?? [];
  return {
    ...overrides,
    oldNames,
    _search: {
      cin: normalizeCin(overrides.cin),
      name: normalizeText(overrides.name),
      oldNames: oldNames.map(normalizeText).filter(Boolean),
    },
  };
};

const FIXTURE_COMPANIES: Company[] = [
  makeCompany({
    cin: 'U72200MH2020PTC100001',
    name: 'Horizon Systems Private Limited',
    oldNames: ['Skyline Tech Pvt Ltd'],
    state: 'Maharashtra',
    status: 'Active',
  }),
  makeCompany({
    cin: 'U72200KA2018PTC100002',
    name: 'Horizon System Pvt Ltd',
    oldNames: [],
    state: 'Karnataka',
    status: 'Strike Off',
  }),
  makeCompany({
    cin: 'L22210MH1995PLC100003',
    name: 'Bharat Foods Limited',
    oldNames: ['Desh Agro Products Pvt Ltd'],
    state: 'Maharashtra',
    status: 'Active',
  }),
  makeCompany({
    cin: 'U65990DL2021PTC100004',
    name: 'Apex Capital LLP',
    oldNames: [],
    state: 'Delhi',
    status: 'Active',
  }),
];

describe('searchCompanies', () => {
  it('ranks exact/prefix CIN matches above name matches', () => {
    const exactCin = searchCompanies(FIXTURE_COMPANIES, 'L22210MH1995PLC100003');
    expect(exactCin[0].company.name).toBe('Bharat Foods Limited');
    expect(exactCin[0].primaryReason.field).toBe('cin');
    expect(exactCin[0].score).toBe(1);

    const prefixCin = searchCompanies(FIXTURE_COMPANIES, 'U72200KA');
    expect(prefixCin).toHaveLength(1);
    expect(prefixCin[0].company.cin).toBe('U72200KA2018PTC100002');
    expect(prefixCin[0].primaryReason.type).toBe('prefix');
  });

  it('finds companies via old/former names and explains why it matched', () => {
    const results = searchCompanies(FIXTURE_COMPANIES, 'Desh Agro Products');
    expect(results).toHaveLength(1);
    expect(results[0].company.name).toBe('Bharat Foods Limited');
    expect(results[0].primaryReason.field).toBe('oldName');
    expect(results[0].primaryReason.label).toContain('Desh Agro Products Pvt Ltd');
  });

  it('handles typos in company names with fuzzy fallback', () => {
    const results = searchCompanies(FIXTURE_COMPANIES, 'Hroizon Sytems');
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].company.name).toBe('Horizon Systems Private Limited');
    expect(results[0].primaryReason.type).toBe('fuzzy');
  });

  it('disambiguates two companies with nearly identical names (Active ranks first)', () => {
    const results = searchCompanies(FIXTURE_COMPANIES, 'Horizon System');
    expect(results).toHaveLength(2);
    // Exact normalized match on "Horizon System" beats "Horizon Systems" by score
    // or Active breaks ties when scores match
    expect(results.map((r) => r.company.cin)).toEqual([
      'U72200KA2018PTC100002',
      'U72200MH2020PTC100001',
    ]);
  });

  it('applies state and status filters together', () => {
    const results = searchCompanies(FIXTURE_COMPANIES, 'Horizon', {
      state: 'Maharashtra',
      status: 'Active',
    });
    expect(results).toHaveLength(1);
    expect(results[0].company.cin).toBe('U72200MH2020PTC100001');

    const empty = searchCompanies(FIXTURE_COMPANIES, 'Horizon', {
      state: 'Maharashtra',
      status: 'Strike Off',
    });
    expect(empty).toHaveLength(0);
  });

  it('extracts sorted unique filter options', () => {
    expect(getFilterOptions(FIXTURE_COMPANIES)).toEqual({
      states: ['Delhi', 'Karnataka', 'Maharashtra'],
      statuses: ['Active', 'Strike Off'],
    });
  });
});
```

---

### `src/__tests__/CompanySearchApp.test.tsx`

```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CompanySearchApp } from '@/components/CompanySearchApp';

const MOCK_CSV = [
  'cin,name,old_names,state,status',
  'U72200MH2020PTC100001,Horizon Systems Private Limited,Skyline Tech Pvt Ltd,Maharashtra,Active',
  'U72200KA2018PTC100002,Horizon System Pvt Ltd,,Karnataka,Strike Off',
  'L22210MH1995PLC100003,Bharat Foods Limited,Desh Agro Products Pvt Ltd,Maharashtra,Active',
].join('\n');

describe('CompanySearchApp', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: async () => MOCK_CSV,
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads data and renders empty search prompt initially', async () => {
    render(<CompanySearchApp />);

    expect(
      await screen.findByText(/Search by company name, former name, or CIN/i)
    ).toBeInTheDocument();
  });

  it('filters by old name and shows match reason badge', async () => {
    const user = userEvent.setup();
    render(<CompanySearchApp />);

    const input = await screen.findByLabelText('Search companies');
    await user.type(input, 'Skyline Tech');

    expect(await screen.findByText('Horizon Systems Private Limited')).toBeInTheDocument();
    expect(screen.getByText(/Matched:.*Skyline Tech Pvt Ltd/i)).toBeInTheDocument();
  });

  it('disambiguates two similar companies using combined State and Status filters', async () => {
    const user = userEvent.setup();
    render(<CompanySearchApp />);

    const input = await screen.findByLabelText('Search companies');
    await user.type(input, 'Horizon');

    // Both appear initially
    expect(await screen.findByText('Horizon Systems Private Limited')).toBeInTheDocument();
    expect(screen.getByText('Horizon System Pvt Ltd')).toBeInTheDocument();

    // Filter to Maharashtra + Active
    await user.selectOptions(screen.getByLabelText('Filter by state'), 'Maharashtra');
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'Active');

    expect(screen.getByText('Horizon Systems Private Limited')).toBeInTheDocument();
    expect(screen.queryByText('Horizon System Pvt Ltd')).not.toBeInTheDocument();
  });

  it('shows no-results state with truncated preview for very long queries', async () => {
    const user = userEvent.setup();
    render(<CompanySearchApp />);

    const input = await screen.findByLabelText('Search companies');
    const longQuery = 'z'.repeat(130);
    await user.type(input, longQuery);

    expect(await screen.findByText('No matching companies found')).toBeInTheDocument();
    expect(screen.getByText(/Your search query is very long/i)).toBeInTheDocument();
    expect(screen.getByText(/Things to try next:/i)).toBeInTheDocument();
  });

  it('supports clicking example chips from the empty state', async () => {
    const user = userEvent.setup();
    render(<CompanySearchApp />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Try “U72200KA”/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Try “U72200KA”/i }));
    expect(screen.getByText('Horizon System Pvt Ltd')).toBeInTheDocument();
  });
});
```

If you don't have Vitest + React Testing Library wired up yet, run:

```bash
npm i -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

<FollowUp label="Want me to update src/lib/normalize.ts so legal suffixes like 'co' are only stripped at the end of the string?" query="Yes, update src/lib/normalize.ts so legal suffixes like 'co' are only stripped at the end of the string, not in the middle."/>

---

# you asked

message time: 2026-12-29 20:05:58

ran this locally and caught two bugs + that suffix thing from earlier:
1. in normalize.ts, anchor the suffix stripping to the end of the string so names with "co" in the middle don't get messed up
2. typing a short partial cin still brings up random fuzzy name matches right below it — tighten the scoring in search.ts so cin-like queries don't pollute results with weak fuzzy hits
3. pasting a really long query makes the page scroll horizontally on phone — fix the wrapping/truncation in SearchStates.tsx

---

# gemini response

Here are the three fixes, keeping everything minimal and drop-in ready for your existing files.

### 1. `src/lib/normalize.ts` — Anchor suffix stripping to the end of the string

We add a `$` anchor (with an optional leading space and trailing whitespace) and run it in a short `while` loop so stacked suffixes like `India Pvt Ltd Co` get stripped from the end without ever touching `co` or `ltd` in the middle of a name.

```ts
const LEGAL_SUFFIXES = [
  'private limited',
  'pvt limited',
  'pvt ltd',
  'public limited',
  'pub ltd',
  'limited liability partnership',
  'llp',
  'opc private limited',
  'opc pvt ltd',
  'limited',
  'ltd',
  'inc',
  'corp',
  'co',
];

// Anchored strictly to the end of the string so mid-name words like "co" stay intact
const TRAILING_SUFFIX_REGEX = new RegExp(
  `(?:^|\\s)(?:${LEGAL_SUFFIXES.map((s) => s.replace(/\s+/g, '\\s+')).join('|')})$`,
  'i'
);

export function normalizeText(input: string): string {
  if (!input) return '';

  let normalized = input
    .toLowerCase()
    .replace(/[.,&/\\\-_()'"`:;!?]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Loop in case a company name ends with stacked suffixes (e.g. "Pvt Ltd Co")
  let prev = '';
  while (normalized && normalized !== prev) {
    prev = normalized;
    normalized = normalized.replace(TRAILING_SUFFIX_REGEX, '').trim();
  }

  return normalized;
}
```

---

### 2. `src/lib/search.ts` — Stop CIN-like queries from pulling in weak fuzzy name matches

Add a lightweight `isCinLikeQuery` check: if a query has no spaces and looks like an identifier (starts with `U`/`L` followed by digits, or mixes letters and digits heavily), skip fuzzy name matching so typing something like `U72200KA` only returns real CIN matches.

Add this helper near the top of `src/lib/search.ts`:

```ts
/**
 * Detects queries that look like a full or partial CIN (e.g. "U72200", "L22210MH").
 * Used to suppress noisy fuzzy name matches on identifier-style searches.
 */
function isCinLikeQuery(rawQuery: string, queryCin: string): boolean {
  if (rawQuery.includes(' ') || queryCin.length < 3) return false;
  const hasDigits = /\d/.test(queryCin);
  const startsLikeCin = /^[ul]\d/i.test(queryCin);
  return startsLikeCin || (hasDigits && queryCin.length >= 4);
}
```

Then update the loop inside `searchCompanies`:

```ts
  const queryNorm = normalizeText(trimmedQuery);
  const queryCin = normalizeCin(trimmedQuery);
  const queryTokens = tokenize(queryNorm);
  const cinLike = isCinLikeQuery(trimmedQuery, queryCin);

  const results: CompanySearchResult[] = [];

  for (const company of filtered) {
    const reasons: MatchReason[] = [];

    const cinNorm = company._search?.cin ?? normalizeCin(company.cin);
    const nameNorm = company._search?.name ?? normalizeText(company.name);
    const oldNamesNorm =
      company._search?.oldNames ?? company.oldNames.map(normalizeText);

    // 1. CIN match
    const cinReason = scoreCinField(queryCin, cinNorm, company.cin);
    if (cinReason) reasons.push(cinReason);

    // 2. Skip name / old-name matching when the query is clearly a CIN
    // unless you still want exact/prefix matches (we keep exact/prefix only? No, skip fuzzy!)
    if (!cinLike || !cinReason) {
      const nameReason = scoreNameField(
        queryNorm,
        queryTokens,
        nameNorm,
        company.name,
        'name'
      );
      if (nameReason && (!cinLike || nameReason.type !== 'fuzzy')) {
        reasons.push(nameReason);
      }

      for (let i = 0; i < company.oldNames.length; i++) {
        const oldReason = scoreNameField(
          queryNorm,
          queryTokens,
          oldNamesNorm[i] ?? '',
          company.oldNames[i],
          'oldName'
        );
        if (oldReason && (!cinLike || oldReason.type !== 'fuzzy')) {
          reasons.push(oldReason);
        }
      }
    }

    if (reasons.length === 0) continue;

    reasons.sort((a, b) => b.score - a.score);
    results.push({
      company,
      score: reasons[0].score,
      reasons,
      primaryReason: reasons[0],
    });
  }
```

---

### 3. `src/components/SearchStates.tsx` — Fix horizontal overflow on mobile for long queries

Even with `break-all`, a flex/block container inside a parent without `min-w-0` / `overflow-hidden` or with unbreakable strings can push mobile viewports sideways. Tighten `MAX_DISPLAY_QUERY` down to `48` for clean previews, add `w-full max-w-full min-w-0 overflow-hidden`, and use `break-words [overflow-wrap:anywhere]`.

Replace the `no-results` block in `src/components/SearchStates.tsx` (and lower `MAX_DISPLAY_QUERY`):

```tsx
const MAX_DISPLAY_QUERY = 48;

// ... inside SearchStates, replace the return for mode === 'no-results':
  const isVeryLong = query.trim().length > 100;
  const preview = formatQueryPreview(query);

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-5 text-center sm:p-6">
      <h3 className="text-base font-semibold text-slate-900">
        No matching companies found
      </h3>

      {preview && (
        <p className="mx-auto mt-1 w-full max-w-full break-words [overflow-wrap:anywhere] text-sm text-slate-600">
          We couldn&apos;t find any match for{' '}
          <span className="inline-block max-w-full break-all font-medium text-slate-900">
            &ldquo;{preview}&rdquo;
          </span>
          {hasActiveFilters ? ' with the current filters applied.' : '.'}
        </p>
      )}

      {isVeryLong && (
        <p className="mt-2 break-words text-xs text-amber-700">
          Your search query is very long ({query.trim().length} characters). Try
          shortening it to a key word or CIN.
        </p>
      )}

      <div className="mx-auto mt-4 w-full max-w-md rounded-md bg-slate-50 p-3 text-left text-xs text-slate-600">
        <p className="font-medium text-slate-700">Things to try next:</p>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          <li>Check for spelling differences or remove extra words</li>
          <li>Try searching by a former/old company name</li>
          <li>Enter the full or starting characters of the CIN</li>
          {hasActiveFilters && (
            <li>Clear the State or Status filter to broaden your results</li>
          )}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {hasActiveFilters && onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset filters
          </button>
        )}
        {query && onClearQuery && (
          <button
            type="button"
            onClick={onClearQuery}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Clear search
          </button>
        )}
      </div>
    </div>
  );
```

*(Also double-check that the `<main>` wrapper in `CompanySearchApp.tsx` has `overflow-x-hidden` if a single unbreakable token ever slips into the input field itself on narrow screens.)*

<FollowUp label="Want me to add unit tests for those exact three fixes in src/__tests__/?" query="Yes, add Vitest unit tests covering end-anchored suffix stripping for 'co', CIN-like query fuzzy suppression, and truncated long-query rendering."/>

---
Powered by [AI Exporter](https://saveai.net)