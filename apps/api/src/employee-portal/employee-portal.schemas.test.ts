import { describe, expect, it } from "vitest";
import {
  employeePayslipQuerySchema,
  submitEmployeeTimesheetSchema,
} from "./employee-portal.schemas";

const validInput = {
  projectId: "project-1",
  status: "SUBMITTED",
  entries: [{ date: "2025-03-10", hours: 7.5 }],
};

describe("submitEmployeeTimesheetSchema", () => {
  it("accepts multiple previous-day entries with positive hours", () => {
    expect(
      submitEmployeeTimesheetSchema.parse({
        ...validInput,
        entries: [
          { date: "2025-03-10", hours: 7.5 },
          { date: "2025-03-11", hours: 4 },
        ],
      }).entries,
    ).toHaveLength(2);
  });

  describe("employeePayslipQuerySchema", () => {
    it("parses a month in the selected financial year", () => {
      expect(
        employeePayslipQuerySchema.parse({
          financialYear: "2026-2027",
          month: "9",
        }),
      ).toEqual({ financialYear: "2026-2027", month: 9 });
    });

    it("rejects malformed financial years and months", () => {
      expect(() =>
        employeePayslipQuerySchema.parse({
          financialYear: "2026-2028",
          month: "9",
        }),
      ).toThrow();
      expect(() =>
        employeePayslipQuerySchema.parse({
          financialYear: "2026-2027",
          month: "13",
        }),
      ).toThrow();
    });
  });

  it("rejects invalid dates, duplicate dates, and invalid hours", () => {
    expect(() =>
      submitEmployeeTimesheetSchema.parse({
        ...validInput,
        entries: [
          { date: "2025-02-30", hours: 0 },
          { date: "2025-02-30", hours: 25 },
        ],
      }),
    ).toThrow();
  });

  it("rejects more than 24 hours for a date", () => {
    expect(() =>
      submitEmployeeTimesheetSchema.parse({
        ...validInput,
        entries: [{ date: "2025-03-10", hours: 24.5 }],
      }),
    ).toThrow();
  });

  it("rejects duplicate dates and hours with unsupported precision", () => {
    expect(() =>
      submitEmployeeTimesheetSchema.parse({
        ...validInput,
        entries: [
          { date: "2025-03-10", hours: 1.234 },
          { date: "2025-03-10", hours: 2 },
        ],
      }),
    ).toThrow();
  });
});
