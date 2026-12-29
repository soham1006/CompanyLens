import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DatasetLoadError, parseCompaniesCsv } from "@/lib/csv-loader";
import { formatIncorporationDate, formatInrCompact, formatInrExact } from "@/lib/normalize";

describe("CSV Dataset Loader", () => {
  it("loads and normalizes all 600 records from public/data/companies.csv", () => {
    const csvPath = path.resolve(process.cwd(), "public/data/companies.csv");
    const csvText = fs.readFileSync(csvPath, "utf8");
    const result = parseCompaniesCsv(csvText);

    expect(result.companies).toHaveLength(600);
    expect(result.skippedRows).toBe(0);
    expect(result.filterOptions.states).toHaveLength(10);
    expect(result.filterOptions.statuses).toHaveLength(4);
    expect(result.filterOptions.statuses).toEqual([
      "Active",
      "Amalgamated",
      "Under Liquidation",
      "Strike Off",
    ]);

    const withOldName = result.companies.filter((c) => c.oldName !== null);
    expect(withOldName).toHaveLength(90);

    // Verify duplicate company name tracking
    expect(result.duplicateNameCounts["manthan logistics private limited"]).toBe(5);
  });

  it("handles missing optional fields safely without failing", () => {
    const csv = [
      "company_number,name,old_name,state,incorporated,status,paid_up_capital_inr",
      "U12345MH2020PTC000001,Acme Test Private Limited,,Maharashtra,,Active,",
      "U12345DL2021PTC000002,Beta Test Pvt Ltd,Old Beta Pvt Ltd,Delhi,invalid-date,Strike Off,not-a-number",
    ].join("\n");

    const result = parseCompaniesCsv(csv);
    expect(result.companies).toHaveLength(2);
    expect(result.companies[0].oldName).toBeNull();
    expect(result.companies[0].incorporated).toBeNull();
    expect(result.companies[0].paidUpCapitalInr).toBeNull();
    expect(result.companies[1].paidUpCapitalInr).toBeNull();
  });

  it("throws DatasetLoadError on empty, HTML, or missing-header CSV", () => {
    expect(() => parseCompaniesCsv("   ")).toThrow(DatasetLoadError);
    expect(() => parseCompaniesCsv("<!DOCTYPE html><html></html>")).toThrow(
      DatasetLoadError
    );
    expect(() => parseCompaniesCsv("foo,bar\n1,2")).toThrow(DatasetLoadError);
  });

  it("formats INR currency and incorporation dates cleanly", () => {
    expect(formatInrExact(14200000)).toBe("₹1,42,00,000");
    expect(formatInrCompact(14200000)).toBe("₹1.42 Cr");
    expect(formatInrCompact(600000)).toBe("₹6.00 L");
    expect(formatInrExact(null)).toBe("Not disclosed");
    expect(formatIncorporationDate("2023-07-22")).toBe("22 Jul 2023");
    expect(formatIncorporationDate(null)).toBe("Not available");
  });
});
