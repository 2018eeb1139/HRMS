import { useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui";
import { apiDownload } from "../api/client";

const financialYearMonths = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

function getFinancialYearStart(date: Date) {
  return date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
}

export function EmployeePayslips() {
  const today = new Date();
  const currentFinancialYear = getFinancialYearStart(today);
  const [financialYear, setFinancialYear] = useState(
    `${currentFinancialYear}-${currentFinancialYear + 1}`,
  );
  const [month, setMonth] = useState(String(today.getMonth() + 1));
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const financialYearStart = Number(financialYear.split("-")[0]);
  const financialYears = Array.from({ length: 6 }, (_, index) => {
    const startYear = currentFinancialYear - index;
    return `${startYear}-${startYear + 1}`;
  });
  const months = financialYearMonths.map((monthNumber) => {
    const year = monthNumber >= 4 ? financialYearStart : financialYearStart + 1;
    const monthName = new Intl.DateTimeFormat("en", { month: "long" }).format(
      new Date(year, monthNumber - 1, 1),
    );
    return {
      value: String(monthNumber),
      label: `${monthName} ${year}`,
    };
  });
  const selectedMonth = months.find((option) => option.value === month) ?? months[0];

  const downloadPayslip = async () => {
    setIsDownloading(true);
    setDownloadError("");
    const params = new URLSearchParams({ financialYear, month });
    const filename = `payslip-${selectedMonth.label
      .toLowerCase()
      .replace(/\s+/g, "-")}.pdf`;

    try {
      await apiDownload(
        `/employee-portal/payslip.pdf?${params.toString()}`,
        filename,
      );
    } catch (error) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : "Could not download the payslip.",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Payslips"
        subtitle="Select a financial year and month"
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <h2 className="font-semibold">Generate payslip</h2>
          <p className="text-sm text-muted-foreground">
            Choose the period for the payslip you want to download.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Financial year
            <Select
              value={financialYear}
              onValueChange={(value) => setFinancialYear(value ?? financialYear)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {financialYears.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Month
            <Select
              value={month}
              onValueChange={(value) => setMonth(value ?? month)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{selectedMonth.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {months.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <Button
            type="button"
            disabled={isDownloading}
            onClick={() => void downloadPayslip()}
          >
            {isDownloading ? "Downloading PDF…" : "Generate PDF"}
          </Button>
        </CardContent>
        {downloadError && (
          <p role="alert" className="px-6 pb-4 text-sm text-destructive">
            {downloadError}
          </p>
        )}
      </Card>
    </div>
  );
}
