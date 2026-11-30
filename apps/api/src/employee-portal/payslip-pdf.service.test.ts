import { describe, expect, it } from "vitest";
import pdfParse from "pdf-parse";
import { PayslipPdfService } from "./payslip-pdf.service";

describe("PayslipPdfService", () => {
  it("renders a backend PDF with sample earnings and professional tax only", async () => {
    const service = new PayslipPdfService();
    const pdf = await service.render({
      financialYear: "2026-2027",
      month: 9,
      employeeName: "Aman Pratap Chandra",
      designation: "Full stack Development Senior-2",
      employeeId: "FSFSAC0049",
      joinedDate: new Date("2026-07-21T00:00:00.000Z"),
    });
    const { text } = await pdfParse(pdf);
    const normalizedText = text.replace(/\s+/g, " ");

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(normalizedText).toContain("Picode Systems Private Limited");
    expect(normalizedText).toContain("September 2026");
    expect(normalizedText).toContain("Aman Pratap Chandra");
    expect(normalizedText).toContain("Full stack Development Senior-2");
    expect(normalizedText).toContain("FSFSAC0049");
    expect(normalizedText).toContain("Basic");
    expect(normalizedText).toContain("House Rent Allowance");
    expect(normalizedText).toContain("Conveyance Allowance");
    expect(normalizedText).toContain("Medical / Life Insurance Allowance");
    expect(normalizedText).toContain("Special Allowance");
    expect(normalizedText).toContain("1,13,636.36");
    expect(normalizedText).toContain("1,70,454.55");
    expect(normalizedText).toContain("200.00");
    expect(normalizedText).toContain("600.00");
    expect(normalizedText).toContain("1,13,436.36");
    expect(normalizedText).toContain("Income Tax");
    expect(normalizedText).not.toContain("11,018.00");
  });
});
