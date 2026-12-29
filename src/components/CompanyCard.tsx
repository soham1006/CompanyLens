import { Building2, Calendar, History, IndianRupee, MapPin } from "lucide-react";
import type { MatchSource, SearchResultItem } from "@/types/company";
import {
  formatIncorporationDate,
  formatInrCompact,
  formatInrExact,
} from "@/lib/normalize";
import { CopyCinButton } from "./CopyCinButton";
import { StatusBadge } from "./StatusBadge";

interface CompanyCardProps {
  item: SearchResultItem;
  duplicateNameCount: number;
}

const MATCH_LABELS: Partial<Record<MatchSource, string>> = {
  exact_cin: "Exact CIN match",
  cin_match: "CIN match",
  exact_old_name: "Matched former name",
  old_name_match: "Matched former name",
  fuzzy_old_name: "Approx. former name match",
  fuzzy_name: "Closest spelling match",
  fuzzy_cin: "Approx. CIN match",
};

export function CompanyCard({ item, duplicateNameCount }: CompanyCardProps) {
  const { company, matchSource } = item;
  const matchLabel = MATCH_LABELS[matchSource];
  const isOldNameMatch =
    matchSource === "exact_old_name" ||
    matchSource === "old_name_match" ||
    matchSource === "fuzzy_old_name";
  const compactCapital = formatInrCompact(company.paidUpCapitalInr);
  const exactCapital = formatInrExact(company.paidUpCapitalInr);

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-slate-300 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold leading-snug text-slate-900 break-words">
              {company.name}
            </h2>
            {duplicateNameCount > 1 && (
              <span
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                title={`${duplicateNameCount} registered companies in this dataset share this exact name. Compare CIN, state, and incorporation date.`}
              >
                <Building2 aria-hidden="true" className="h-3 w-3 text-slate-500" />
                {duplicateNameCount} entities with this name
              </span>
            )}
            {matchLabel && (
              <span
                className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium ${
                  isOldNameMatch
                    ? "border border-blue-200 bg-blue-50 text-blue-800"
                    : "border border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {matchLabel}
              </span>
            )}
          </div>

          {company.oldName && (
            <p
              className={`inline-flex flex-wrap items-center gap-1.5 text-xs ${
                isOldNameMatch
                  ? "rounded bg-blue-50/80 px-2 py-0.5 font-medium text-blue-900"
                  : "text-slate-600"
              }`}
            >
              <History
                aria-hidden="true"
                className={`h-3.5 w-3.5 shrink-0 ${
                  isOldNameMatch ? "text-blue-700" : "text-slate-400"
                }`}
              />
              <span>
                <span className="text-slate-500">Formerly:</span>{" "}
                <span className="font-medium text-slate-800">
                  {company.oldName}
                </span>
              </span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
          <StatusBadge status={company.status} />
          <CopyCinButton cin={company.companyNumber} />
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3 sm:gap-4">
        <div className="flex items-center gap-2 text-slate-600">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <dt className="text-slate-500">State:</dt>
          <dd className="font-medium text-slate-800">{company.state}</dd>
        </div>

        <div className="flex items-center gap-2 text-slate-600">
          <Calendar
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-slate-400"
          />
          <dt className="text-slate-500">Incorporated:</dt>
          <dd className="font-medium tabular-nums text-slate-800">
            {formatIncorporationDate(company.incorporated)}
          </dd>
        </div>

        <div className="flex items-center gap-2 text-slate-600">
          <IndianRupee
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-slate-400"
          />
          <dt className="text-slate-500">Paid-up Capital:</dt>
          <dd className="font-medium tabular-nums text-slate-800">
            {compactCapital ? (
              <span title={exactCapital}>
                {exactCapital}
                {company.paidUpCapitalInr !== null &&
                  company.paidUpCapitalInr >= 100_000 && (
                    <span className="ml-1 text-slate-500">
                      ({compactCapital})
                    </span>
                  )}
              </span>
            ) : (
              exactCapital
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}
