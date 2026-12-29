import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { parseCompaniesCsv } from "@/lib/csv-loader";
import { CompanySearchEngine } from "@/lib/search";
import type { SearchFilters } from "@/types/company";

const NO_FILTERS: SearchFilters = { state: "", status: "" };

describe("CompanySearchEngine (real 600-company dataset)", () => {
  let engine: CompanySearchEngine;

  beforeAll(() => {
    const csvPath = path.resolve(process.cwd(), "public/data/companies.csv");
    const csvText = fs.readFileSync(csvPath, "utf8");
    const loaded = parseCompaniesCsv(csvText);
    engine = new CompanySearchEngine(loaded.companies);
  });

  it("returns idle state when query and filters are empty", () => {
    const res = engine.search("   ", NO_FILTERS);
    expect(res.status).toBe("idle");
    expect(res.results).toHaveLength(0);
  });

  it("prioritizes exact CIN match at index 0 regardless of casing/spaces", () => {
    const res = engine.search("  u63241up2023ptc100000 ", NO_FILTERS);
    expect(res.status).toBe("results");
    expect(res.results[0].company.companyNumber).toBe("U63241UP2023PTC100000");
    expect(res.results[0].matchSource).toBe("exact_cin");
  });

  it("ranks exact current company name matches first", () => {
    const res = engine.search("Chandika Textiles Private Limited", NO_FILTERS);
    expect(res.status).toBe("results");
    expect(res.results.slice(0, 3).every((r) => r.matchSource === "exact_name")).toBe(
      true
    );
    expect(
      res.results
        .slice(0, 3)
        .every((r) => r.company.name === "Chandika Textiles Private Limited")
    ).toBe(true);
  });

  it("supports partial company name searches", () => {
    const res = engine.search("Manthan Logistics", NO_FILTERS);
    expect(res.status).toBe("results");
    expect(res.totalCount).toBeGreaterThanOrEqual(5);
    expect(
      res.results.some(
        (r) => r.company.name === "Manthan Logistics Private Limited"
      )
    ).toBe(true);
  });

  it("finds companies by previous/old name including Pvt Ltd vs Private Limited", () => {
    const resAbbr = engine.search("Everline Foods Pvt Ltd", NO_FILTERS);
    expect(resAbbr.status).toBe("results");
    expect(resAbbr.results[0].company.companyNumber).toBe("U91543WB1991PTC100411");
    expect(resAbbr.results[0].matchSource).toBe("exact_old_name");

    const resFull = engine.search("Everline Foods Private Limited", NO_FILTERS);
    expect(resFull.status).toBe("results");
    expect(resFull.results[0].company.companyNumber).toBe("U91543WB1991PTC100411");
    expect(resFull.results[0].matchSource).toBe("exact_old_name");
  });

  it("finds companies despite spelling mistakes without returning unrelated noise", () => {
    const typo1 = engine.search("Chandka Textles", NO_FILTERS);
    expect(typo1.status).toBe("results");
    expect(
      typo1.results.some((r) => r.company.name.includes("Chandika Textiles"))
    ).toBe(true);

    const typo2 = engine.search("Sahyadrya Healthcre", NO_FILTERS);
    expect(typo2.status).toBe("results");
    expect(
      typo2.results.some((r) => r.company.name.includes("Sahyadriya Healthcare"))
    ).toBe(true);

    // Misspelled former name should still resolve via oldNameFuse
    const typoOld = engine.search("Everlne Foods", NO_FILTERS);
    expect(typoOld.status).toBe("results");
    expect(typoOld.results[0].company.companyNumber).toBe("U91543WB1991PTC100411");

    // Shared corporate suffixes ("Textiles Private Limited") must not pull unrelated brands
    const exactBrand = engine.search(
      "Chandika Textiles Private Limited",
      NO_FILTERS
    );
    expect(
      exactBrand.results.some((r) => r.company.name.includes("Jaldhara"))
    ).toBe(false);
  });

  it("supports state and status filtering alone and combined with search", () => {
    const maharashtraOnly = engine.search("", {
      state: "Maharashtra",
      status: "",
    });
    expect(maharashtraOnly.status).toBe("results");
    expect(maharashtraOnly.totalCount).toBe(60);
    expect(
      maharashtraOnly.results.every((r) => r.company.state === "Maharashtra")
    ).toBe(true);

    const liquidationOnly = engine.search("", {
      state: "",
      status: "Under Liquidation",
    });
    expect(liquidationOnly.status).toBe("results");
    expect(liquidationOnly.totalCount).toBe(85);

    const combined = engine.search("Manthan Logistics", {
      state: "Telangana",
      status: "Active",
    });
    expect(combined.status).toBe("results");
    expect(combined.totalCount).toBe(2);
  });

  it("reports unfilteredMatchCount when search matches exist outside active filters", () => {
    const res = engine.search("Chandika Textiles Private Limited", {
      state: "Kerala",
      status: "",
    });
    expect(res.status).toBe("no_results");
    expect(res.totalCount).toBe(0);
    expect(res.unfilteredMatchCount).toBeGreaterThanOrEqual(3);
  });

  it("handles too-short, too-long, and unmatched gibberish queries safely", () => {
    const shortRes = engine.search("a", NO_FILTERS);
    expect(shortRes.status).toBe("too_short");

    const longRes = engine.search("a".repeat(200), NO_FILTERS);
    expect(longRes.status).toBe("too_long");

    const gibberish = engine.search("zzzzqqqqxxxx999", NO_FILTERS);
    expect(gibberish.status).toBe("no_results");
    expect(gibberish.suggestions).toHaveLength(0);
  });
});
