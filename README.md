# FileSure Company Search

A fast, accurate corporate registry search application built for Indian chartered accountants, lawyers, business owners, and compliance professionals to look up companies by current name, former name, or Corporate Identification Number (CIN).

## Features

- **Multi-field instant search**: Search across current company names (`name`), previous company names (`old_name`), and 21-character CINs (`company_number`).
- **Typo-tolerant fuzzy matching**: Powered by Fuse.js with domain-aware normalization (`Pvt Ltd` ↔ `Private Limited`, `Ltd` ↔ `Limited`).
- **Predictable tiered ranking**: Exact CIN matches always rank first, followed by exact current names, exact former names, prefix/token matches, and calibrated fuzzy matches.
- **Disambiguation for similarly named companies**: Highlights when multiple entities share the exact same name (e.g., 5 distinct companies named *Manthan Logistics Private Limited*) and surfaces CIN (with one-click copy), state, incorporation date, status, former name, and paid-up capital in INR (`en-IN` and Crores/Lakhs).
- **Dynamic filters**: State and Company Status dropdowns populated directly from the CSV dataset, working seamlessly alongside search queries.
- **Resilient empty & error states**: Handles initial state, single-character queries, excessively long inputs (>150 chars), filter-only mismatches (showing how many matches exist outside the active filters), similar-name suggestions when appropriate, and dataset load/parse errors with retry.
- **Accessible & responsive**: Semantic `<search>` and `<main>` landmarks, keyboard-friendly controls, `aria-live` result announcements, and zero horizontal overflow from mobile (`320px`) to desktop.

## Technology Stack

- **Framework**: Next.js (App Router)
- **UI**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Fuzzy Search**: Fuse.js
- **CSV Parsing**: PapaParse
- **Testing**: Vitest, React Testing Library, jsdom

## Project Structure

```text
├── public/
│   └── data/
│       └── companies.csv          # 600-company dataset from FileSure
├── src/
│   ├── __tests__/
│   │   ├── CompanySearchApp.test.tsx
│   │   ├── csv-loader.test.ts
│   │   └── search.test.ts
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── CompanyCard.tsx        # Result card with CIN copy & disambiguation
│   │   ├── CompanySearchApp.tsx   # Main search/filter state & layout
│   │   ├── CopyCinButton.tsx      # Clipboard copy with accessible confirmation
│   │   ├── SearchStates.tsx       # Idle, loading, error, length, and no-result UI
│   │   └── StatusBadge.tsx        # Restrained status indicator
│   ├── lib/
│   │   ├── csv-loader.ts          # PapaParse ingestion, validation, filter options
│   │   ├── normalize.ts           # Text/CIN/abbreviation normalization & INR/date formatting
│   │   └── search.ts              # Hybrid deterministic + Fuse.js search engine
│   └── types/
│       └── company.ts             # TypeScript interfaces
├── ai-chats/                      # Genuine AI conversation exports (to be added manually)
└── package.json
```

## Dataset Source

- **Source URL**: `https://careers.filesure.in/public/data/companies.csv`
- **Local copy for production reliability**: `public/data/companies.csv` (600 records)
- **Observed schema**:
  - `company_number` (21-character CIN, 600 unique)
  - `name` (Current company name, 600 non-empty; includes duplicate names across states/years)
  - `old_name` (Former company name; populated for 90 records, empty for 510)
  - `state` (10 Indian states)
  - `incorporated` (`YYYY-MM-DD`, 1985–2024)
  - `status` (`Active`, `Amalgamated`, `Under Liquidation`, `Strike Off`)
  - `paid_up_capital_inr` (Integer INR values, ₹2,00,000 to ₹4,99,00,000)

## How Search & Fuzzy Matching Work

1. **Normalization (`src/lib/normalize.ts`)**: Queries and company names are trimmed, lowercased, stripped of decorative punctuation, and normalized for common corporate suffixes (`Pvt Ltd` → `Private Limited`, `Ltd` → `Limited`). CINs are uppercased with spaces/hyphens stripped.
2. **Tiered Deterministic Ranking (`src/lib/search.ts`)**:
   - Exact CIN match (`score: 0.00`)
   - Exact current company name (`score: 0.05`)
   - Exact previous name (`score: 0.08`)
   - CIN prefix/substring match (`score: 0.10–0.14`)
   - Current name prefix match (`score: 0.18`)
   - Multi-token match on current name (`score: 0.24`) or former name (`score: 0.30`)
3. **Calibrated Fuzzy Matching (Fuse.js)**:
   - Runs for queries of 3+ characters using weighted keys (`normalizedName: 0.65`, `normalizedOldName: 0.25`, `normalizedCin: 0.10`), `ignoreLocation: true`, and `threshold: 0.32`.
   - Includes a distinctive-token overlap guard (ignoring boilerplate words like `private` and `limited`) so misspelled core names match accurately without dragging in unrelated companies.
   - When no results match, a secondary suggestion pass (`threshold: 0.45`, capped at `<= 0.44`) offers up to 4 similar names only if genuine close matches exist.

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Testing & Verification

```bash
npm run typecheck   # TypeScript check
npm test            # Vitest unit & component tests (against real 600-row CSV)
npm run lint        # ESLint / Next.js checks
npm run build       # Production build
```

## Deployment (Vercel)

This project requires **no database, no backend secrets, and no paid API keys**. The CSV dataset is bundled in `public/data/companies.csv` and served directly as a static asset.

1. Push the repository to a public GitHub repository.
2. Import the repository into [Vercel](https://vercel.com/new).
3. Keep the default Next.js framework preset (`npm run build`).
4. Deploy—no environment variables are required.
