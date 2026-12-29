import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompanySearchApp } from "@/components/CompanySearchApp";

const SAMPLE_CSV = [
  "company_number,name,old_name,state,incorporated,status,paid_up_capital_inr",
  "U63241UP2023PTC100000,Chandika Textiles Private Limited,,Uttar Pradesh,2023-07-22,Strike Off,14200000",
  "U91543WB1991PTC100411,Quillon Agro India Private Limited,Everline Foods Pvt Ltd,West Bengal,1991-10-04,Active,47400000",
  "U16488TG1997PTC100685,Manthan Logistics Private Limited,Harbourly Electricals Private Limited,Telangana,1997-10-23,Active,42900000",
  "U41667KA1994PTC104110,Manthan Logistics Private Limited,,Karnataka,1994-04-25,Active,600000",
].join("\n");

describe("CompanySearchApp", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads dataset, searches by name/old name/CIN, filters, and clears", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(SAMPLE_CSV, { status: 200 })
    );

    render(<CompanySearchApp />);

    await waitFor(() => {
      expect(screen.getByText(/4 companies indexed/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/company name, former name, or cin/i);

    // 1. Search duplicate-named company
    fireEvent.change(input, { target: { value: "Manthan Logistics" } });
    expect(screen.getByRole("status")).toHaveTextContent(/2 matching companies/i);
    expect(screen.getAllByText(/2 entities with this name/i)).toHaveLength(2);

    // 2. Apply State filter
    const stateSelect = screen.getByLabelText(/^state$/i);
    fireEvent.change(stateSelect, { target: { value: "Telangana" } });
    expect(screen.getByRole("status")).toHaveTextContent(/1 matching company/i);
    expect(screen.getByText("U16488TG1997PTC100685")).toBeInTheDocument();

    // 3. Clear all
    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    expect(
      screen.getByText(/ready to search 4 registered companies/i)
    ).toBeInTheDocument();

    // 4. Search by former name
    fireEvent.change(input, { target: { value: "Everline Foods Pvt Ltd" } });
    expect(
      screen.getByText("Quillon Agro India Private Limited")
    ).toBeInTheDocument();
    expect(screen.getByText(/matched former name/i)).toBeInTheDocument();

    // 5. No results state
    fireEvent.change(input, { target: { value: "Nonexistent Corp XYZ" } });
    expect(screen.getByText(/no matching company found/i)).toBeInTheDocument();
  });

  it("displays an error banner and retry button when dataset loading fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Not Found", { status: 404 })
    );

    render(<CompanySearchApp />);

    await waitFor(() => {
      expect(
        screen.getByText(/unable to load company directory/i)
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /retry loading dataset/i })
    ).toBeInTheDocument();
  });
});
