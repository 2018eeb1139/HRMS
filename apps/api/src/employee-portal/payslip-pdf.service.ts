import { Injectable, InternalServerErrorException } from "@nestjs/common";
import { resolve } from "node:path";
import PDFDocument from "pdfkit";
import { calculateCompensation } from "../offers/compensation";
import type { EmployeePayslipQuery } from "./employee-portal.schemas";

const ANNUAL_CTC = 1_500_000;
const BODY_FONT_PATH = resolve(
  __dirname,
  "../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf",
);
const BOLD_FONT_PATH = resolve(
  __dirname,
  "../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf",
);
const COMPANY_NAME = "Picode Systems Private Limited";
const COMPANY_ADDRESS =
  "Prestige Atlanta No.10, Industrial Layout 7th Main 80 Feet Road, 3rd Block\nBangalore Karnataka 560034 India";
const BANK_ACCOUNT_MASK = "XXXX XXXX XXXX";

type PayslipLine = {
  label: string;
  amount: number;
  ytd: number;
  zeroAsDash?: boolean;
};

export type EmployeePayslipPdfInput = EmployeePayslipQuery & {
  employeeName: string;
  designation: string | null;
  employeeId: string;
  joinedDate: Date | null;
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

function underThousand(value: number): string {
  const ones = [
    "Zero",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  if (value < 20) return ones[value];
  if (value < 100) {
    return `${tens[Math.floor(value / 10)]}${
      value % 10 ? `-${ones[value % 10]}` : ""
    }`;
  }
  return `${ones[Math.floor(value / 100)]} Hundred${
    value % 100 ? ` ${underThousand(value % 100)}` : ""
  }`;
}

function indianNumberInWords(value: number): string {
  if (value === 0) return "Zero";
  const groups = [
    { divisor: 10_000_000, label: "Crore" },
    { divisor: 100_000, label: "Lakh" },
    { divisor: 1_000, label: "Thousand" },
    { divisor: 1, label: "" },
  ];
  let remainder = value;
  const words: string[] = [];

  for (const { divisor, label } of groups) {
    const group = Math.floor(remainder / divisor);
    if (group > 0) {
      words.push(`${underThousand(group)}${label ? ` ${label}` : ""}`);
      remainder %= divisor;
    }
  }
  return words.join(" ");
}

function amountInWords(amount: number): string {
  let rupees = Math.floor(amount);
  let paise = Math.round((amount - rupees) * 100);
  if (paise === 100) {
    rupees += 1;
    paise = 0;
  }
  const paiseWords = paise
    ? ` and ${indianNumberInWords(paise)} Paise`
    : "";
  return `Indian Rupee ${indianNumberInWords(rupees)}${paiseWords} Only`;
}

function drawText(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  options: {
    font?: "PayslipBody" | "PayslipBold";
    size?: number;
    color?: string;
    width?: number;
    align?: "left" | "center" | "right";
  } = {},
): void {
  doc
    .font(options.font ?? "PayslipBody")
    .fontSize(options.size ?? 9)
    .fillColor(options.color ?? "#0f172a")
    .text(text, x, y, {
      width: options.width,
      align: options.align,
      lineGap: 0,
    });
}

function drawRule(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  width: number,
  dashed = false,
): void {
  doc.save().moveTo(x, y).lineTo(x + width, y).strokeColor("#cbd5e1");
  if (dashed) doc.dash(2, { space: 2 });
  doc.lineWidth(0.6).stroke();
  if (dashed) doc.undash();
  doc.restore();
}

@Injectable()
export class PayslipPdfService {
  render(input: EmployeePayslipPdfInput): Promise<Buffer> {
    const financialYearStart = Number(input.financialYear.slice(0, 4));
    const payYear = input.month >= 4 ? financialYearStart : financialYearStart + 1;
    const periodDate = new Date(Date.UTC(payYear, input.month - 1, 1));
    const payDate = new Date(Date.UTC(payYear, input.month, 0));
    const joinedDate =
      input.joinedDate ?? new Date(Date.UTC(2026, 6, 21));
    const monthDifference =
      (payDate.getUTCFullYear() - joinedDate.getUTCFullYear()) * 12 +
      payDate.getUTCMonth() -
      joinedDate.getUTCMonth();
    const ytdPeriods =
      payDate < joinedDate ? 0 : Math.max(1, monthDifference + 1);
    const payPeriod = new Intl.DateTimeFormat("en", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(periodDate);

    const compensation = new Map(
      calculateCompensation(ANNUAL_CTC).map((component) => [
        component.name,
        component.monthly,
      ]),
    );
    const getCompensation = (name: string): number => {
      const amount = compensation.get(name);
      if (amount === undefined) {
        throw new InternalServerErrorException(
          `Missing compensation component: ${name}`,
        );
      }
      return amount;
    };

    const monthlyGross = getCompensation("Monthly Gross");
    const incomeTax = 0;
    const professionalTax = Math.abs(
      getCompensation("Professional Tax (deduction)"),
    );
    const earnings: PayslipLine[] = [
      {
        label: "Basic",
        amount: getCompensation("Basic Allowance"),
        ytd: getCompensation("Basic Allowance") * ytdPeriods,
      },
      {
        label: "House Rent Allowance",
        amount: getCompensation("HRA Allowance"),
        ytd: getCompensation("HRA Allowance") * ytdPeriods,
      },
      {
        label: "Conveyance Allowance",
        amount: getCompensation("Conveyance Allowance"),
        ytd: getCompensation("Conveyance Allowance") * ytdPeriods,
      },
      {
        label: "Medical / Life Insurance Allowance",
        amount: getCompensation("Medical Allowance"),
        ytd: getCompensation("Medical Allowance") * ytdPeriods,
      },
      {
        label: "Special Allowance",
        amount: getCompensation("Special Allowance"),
        ytd: getCompensation("Special Allowance") * ytdPeriods,
      },
      { label: "Arrears", amount: 0, ytd: 0, zeroAsDash: true },
    ];
    const deductions: PayslipLine[] = [
      { label: "Income Tax", amount: incomeTax, ytd: 0 },
      {
        label: "Professional Tax",
        amount: professionalTax,
        ytd: professionalTax * ytdPeriods,
      },
    ];
    const totalDeductions = incomeTax + professionalTax;
    const totalYtdDeductions = deductions.reduce((total, row) => total + row.ytd, 0);
    const netPay = monthlyGross - totalDeductions;
    const paidDays = payDate >= joinedDate ? payDate.getUTCDate() : 0;

    return new Promise((resolveBuffer, reject) => {
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
        info: {
          Title: `Payslip - ${payPeriod}`,
          Author: COMPANY_NAME,
        },
      });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolveBuffer(Buffer.concat(chunks)));
      doc.on("error", reject);
      doc.registerFont("PayslipBody", BODY_FONT_PATH);
      doc.registerFont("PayslipBold", BOLD_FONT_PATH);

      const left = 18;
      const right = doc.page.width - left;
      const contentWidth = right - left;
      drawText(doc, COMPANY_NAME, left, 14, {
        font: "PayslipBold",
        size: 13,
        width: 360,
      });
      drawText(doc, COMPANY_ADDRESS, left, 31, {
        size: 8,
        color: "#5b5b5b",
        width: 365,
      });
      drawText(doc, "Payslip For the Month", right - 160, 17, {
        size: 8,
        color: "#5b5b5b",
        width: 160,
        align: "right",
      });
      drawText(doc, payPeriod, right - 160, 31, {
        font: "PayslipBold",
        size: 10,
        width: 160,
        align: "right",
      });
      drawRule(doc, left, 61, contentWidth);

      drawText(doc, "EMPLOYEE SUMMARY", left, 77, {
        font: "PayslipBold",
        size: 8,
        color: "#666666",
      });
      const summaryRows: [string, string][] = [
        ["Employee Name", input.employeeName],
        ["Designation", input.designation ?? "Employee"],
        ["Employee ID", input.employeeId],
        ["Date of Joining", formatDate(joinedDate)],
        ["Pay Period", payPeriod],
        ["Pay Date", formatDate(payDate)],
      ];
      summaryRows.forEach(([label, value], index) => {
        const y = 96 + index * 19;
        drawText(doc, label, left, y, {
          size: 9,
          color: "#5b5b5b",
          width: 118,
        });
        drawText(doc, ":", left + 122, y, { size: 9 });
        drawText(doc, value, left + 134, y, {
          size: 9,
          width: 205,
        });
      });

      const cardWidth = 210;
      const cardHeight = 126;
      const cardX = right - cardWidth;
      const cardY = 76;
      doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 6).fill("#ffffff");
      doc.rect(cardX + 1, cardY + 1, cardWidth - 2, 67).fill("#effcf3");
      doc
        .moveTo(cardX + 17, cardY + 17)
        .lineTo(cardX + 17, cardY + 55)
        .lineWidth(2)
        .strokeColor("#22c55e")
        .stroke();
      drawText(doc, formatCurrency(netPay), cardX + 27, cardY + 17, {
        font: "PayslipBold",
        size: 17,
        width: cardWidth - 38,
      });
      drawText(doc, "Total Net Pay", cardX + 27, cardY + 41, {
        size: 8,
        color: "#477452",
      });
      drawRule(doc, cardX + 1, cardY + 69, cardWidth - 2, true);
      [
        ["Paid Days", String(paidDays)],
        ["LOP Days", "0"],
      ].forEach(([label, value], index) => {
        const y = cardY + 86 + index * 20;
        drawText(doc, label, cardX + 17, y, {
          size: 8,
          color: "#5b5b5b",
          width: 105,
        });
        drawText(doc, ":", cardX + 128, y, { size: 8 });
        drawText(doc, value, cardX + 141, y, { size: 8 });
      });
      doc
        .roundedRect(cardX, cardY, cardWidth, cardHeight, 6)
        .lineWidth(0.7)
        .strokeColor("#cbd5e1")
        .stroke();
      drawRule(doc, left, 238, contentWidth, true);

      drawText(doc, "Bank Account No", left + 8, 253, {
        size: 9,
        color: "#5b5b5b",
      });
      drawText(doc, ":", left + 130, 253, { size: 9 });
      drawText(doc, BANK_ACCOUNT_MASK, left + 144, 253, {
        font: "PayslipBold",
        size: 9,
      });
      drawRule(doc, left, 274, contentWidth, true);

      const tableTop = 288;
      const tableHeight = 242;
      doc
        .roundedRect(left, tableTop, contentWidth, tableHeight, 7)
        .lineWidth(0.7)
        .strokeColor("#cbd5e1")
        .stroke();
      const tablePadding = 10;
      const columnGap = 18;
      const columnWidth = (contentWidth - tablePadding * 2 - columnGap) / 2;
      const leftColumnX = left + tablePadding;
      const rightColumnX = leftColumnX + columnWidth + columnGap;
      const headerY = tableTop + 12;
      const rowY = headerY + 21;
      const rowHeight = 26;

      const drawColumn = (
        x: number,
        label: string,
        rows: PayslipLine[],
        totalLabel: string,
        totalAmount: number,
        totalYtd: number,
      ) => {
        const amountWidth = 68;
        const ytdWidth = 65;
        const labelWidth = columnWidth - amountWidth - ytdWidth - 8;
        drawText(doc, label.toUpperCase(), x, headerY, {
          font: "PayslipBold",
          size: 7.5,
          width: labelWidth,
        });
        drawText(doc, "AMOUNT", x + labelWidth + 4, headerY, {
          font: "PayslipBold",
          size: 7.5,
          width: amountWidth,
          align: "right",
        });
        drawText(doc, "YTD", x + labelWidth + amountWidth + 8, headerY, {
          font: "PayslipBold",
          size: 7.5,
          width: ytdWidth,
          align: "right",
        });
        drawRule(doc, x, headerY + 15, columnWidth, true);

        rows.forEach((row, index) => {
          const y = rowY + index * rowHeight;
          drawText(doc, row.label, x, y + 4, {
            size: 7.5,
            width: labelWidth,
          });
          const amount = row.zeroAsDash && row.amount === 0
            ? "-"
            : formatCurrency(row.amount);
          const ytd = row.zeroAsDash && row.ytd === 0
            ? "-"
            : formatCurrency(row.ytd);
          drawText(doc, amount, x + labelWidth + 4, y + 4, {
            font: "PayslipBold",
            size: 7.5,
            width: amountWidth,
            align: "right",
          });
          drawText(doc, ytd, x + labelWidth + amountWidth + 8, y + 4, {
            size: 7.5,
            width: ytdWidth,
            align: "right",
          });
          drawRule(doc, x, y + rowHeight - 1, columnWidth, true);
        });

        const totalsY = tableTop + tableHeight - 33;
        doc.rect(x - 2, totalsY, columnWidth + 4, 22).fill("#f5f5f8");
        drawText(doc, totalLabel, x, totalsY + 6, {
          font: "PayslipBold",
          size: 7.5,
          width: labelWidth,
        });
        drawText(doc, formatCurrency(totalAmount), x + labelWidth + 4, totalsY + 6, {
          font: "PayslipBold",
          size: 7.5,
          width: amountWidth,
          align: "right",
        });
        drawText(doc, formatCurrency(totalYtd), x + labelWidth + amountWidth + 8, totalsY + 6, {
          font: "PayslipBold",
          size: 7.5,
          width: ytdWidth,
          align: "right",
        });
      };

      drawColumn(
        leftColumnX,
        "Earnings",
        earnings,
        "Gross Earnings",
        monthlyGross,
        monthlyGross * ytdPeriods,
      );
      drawColumn(
        rightColumnX,
        "Deductions",
        deductions,
        "Total Deductions",
        totalDeductions,
        totalYtdDeductions,
      );

      const netPayY = 548;
      const netPayHeight = 42;
      doc
        .roundedRect(left, netPayY, contentWidth, netPayHeight, 6)
        .lineWidth(0.7)
        .strokeColor("#cbd5e1")
        .stroke();
      doc
        .roundedRect(right - 86, netPayY + 1, 67, netPayHeight - 2, 5)
        .fill("#effcf3");
      drawText(doc, "TOTAL NET PAYABLE", left + 11, netPayY + 8, {
        font: "PayslipBold",
        size: 8,
      });
      drawText(doc, "Gross Earnings - Total Deductions", left + 11, netPayY + 22, {
        size: 7.5,
        color: "#5b5b5b",
      });
      drawText(doc, formatCurrency(netPay), right - 84, netPayY + 15, {
        font: "PayslipBold",
        size: 8,
        width: 62,
        align: "right",
      });

      drawText(doc, `Amount In Words : ${amountInWords(netPay)}`, left, 610, {
        size: 7.5,
        width: contentWidth,
        align: "right",
      });
      drawRule(doc, left, 630, contentWidth);
      drawText(doc, "-- This is a system-generated document. --", left, 660, {
        size: 6.5,
        color: "#666666",
        width: contentWidth,
        align: "center",
      });
      doc.end();
    });
  }
}
