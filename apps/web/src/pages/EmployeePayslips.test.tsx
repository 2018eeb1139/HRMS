// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmployeePayslips } from "./EmployeePayslips";

const apiDownloadMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("../api/client", () => ({
  apiDownload: apiDownloadMock,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("EmployeePayslips", () => {
  it("downloads a backend-generated PDF for the selected period", async () => {
    render(<EmployeePayslips />);

    const today = new Date();
    const financialYearStart =
      today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    const financialYear = `${financialYearStart}-${financialYearStart + 1}`;
    const month = String(today.getMonth() + 1);
    const monthLabel = new Intl.DateTimeFormat("en", {
      month: "long",
      year: "numeric",
    })
      .format(today)
      .toLowerCase()
      .replace(/\s+/g, "-");

    fireEvent.click(screen.getByRole("button", { name: "Generate PDF" }));

    await waitFor(() => {
      expect(apiDownloadMock).toHaveBeenCalledWith(
        `/employee-portal/payslip.pdf?financialYear=${financialYear}&month=${month}`,
        `payslip-${monthLabel}.pdf`,
      );
    });
  });
});
