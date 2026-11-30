import { z } from "zod";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates must use YYYY-MM-DD format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid calendar date");

export const employeePayslipQuerySchema = z
  .object({
    financialYear: z
      .string()
      .regex(/^\d{4}-\d{4}$/, "Financial years must use YYYY-YYYY format")
      .refine((value) => {
        const [startYear, endYear] = value.split("-").map(Number);
        return endYear === startYear + 1;
      }, "Financial year must span consecutive years"),
    month: z.coerce.number().int().min(1).max(12),
  })
  .strict();

export const submitEmployeeTimesheetSchema = z
  .object({
    projectId: z.string().min(1),
    status: z.enum(["DRAFT", "SUBMITTED"]),
    description: z.string().trim().max(500).optional(),
    entries: z
      .array(
        z.object({
          date: dateSchema,
          hours: z
            .number()
            .positive()
            .max(24)
            .refine((value) => Number.isInteger(value * 100), {
              message: "Hours can have at most two decimal places",
            }),
        }),
      )
      .min(1)
      .max(31),
  })
  .strict()
  .superRefine((input, context) => {
    const dates = new Set<string>();
    input.entries.forEach((entry, index) => {
      if (dates.has(entry.date)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["entries", index, "date"],
          message: "Each date can only be submitted once",
        });
      }
      dates.add(entry.date);
    });
  });

export const submitEmployeeDraftTimesheetsSchema = z
  .object({
    projectId: z.string().min(1),
    startDate: dateSchema,
    endDate: dateSchema,
  })
  .strict()
  .refine((input) => input.startDate <= input.endDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const leaveTypeSchema = z.enum(["CASUAL_LEAVE", "SICK_LEAVE"]);
export const leaveDurationSchema = z.enum(["FULL_DAY", "HALF_DAY"]);
export const leaveSessionSchema = z.enum(["FIRST_HALF", "SECOND_HALF"]);
export const leaveStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);

export const createLeaveRequestSchema = z
  .object({
    leaveType: leaveTypeSchema,
    durationType: leaveDurationSchema.default("FULL_DAY"),
    startDate: dateSchema,
    endDate: dateSchema.optional(),
    halfDaySession: leaveSessionSchema.optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.durationType === "FULL_DAY") {
      if (!input.endDate) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endDate"],
          message: "End date is required for full-day leave",
        });
      }
      if (input.endDate && input.startDate > input.endDate) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endDate"],
          message: "End date must be on or after start date",
        });
      }
      if (input.halfDaySession) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["halfDaySession"],
          message: "Half-day session is only valid for half-day leave",
        });
      }
      return;
    }

    if (input.endDate) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Half-day leave must use a single date only",
      });
    }
    if (!input.halfDaySession) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["halfDaySession"],
        message: "Half-day leave requires a session selection",
      });
    }
  });

export const weeklyTimesheetOverviewQuerySchema = z
  .object({
    weekStart: dateSchema,
  })
  .strict();

export const leaveRequestListQuerySchema = z
  .object({
    status: leaveStatusSchema.optional(),
    employeeId: z.string().trim().min(1).optional(),
    fromDate: dateSchema.optional(),
    toDate: dateSchema.optional(),
  })
  .strict()
  .refine((input) => !input.fromDate || !input.toDate || input.fromDate <= input.toDate, {
    message: "To date must be on or after from date",
    path: ["toDate"],
  });

export type SubmitEmployeeTimesheet = z.infer<
  typeof submitEmployeeTimesheetSchema
>;
export type SubmitEmployeeDraftTimesheets = z.infer<
  typeof submitEmployeeDraftTimesheetsSchema
>;
export type EmployeePayslipQuery = z.infer<typeof employeePayslipQuerySchema>;
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type LeaveRequestListQuery = z.infer<typeof leaveRequestListQuerySchema>;
export type WeeklyTimesheetOverviewQuery = z.infer<
  typeof weeklyTimesheetOverviewQuerySchema
>;

export const performanceGoalSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(200),
  update: z.string().max(2000),
});

export const savePerformanceDraftSchema = z
  .object({
    journeyStep: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    goals: z.array(performanceGoalSchema).max(5),
    selfAssessment: z
      .object({
        achievement: z.string().max(500),
        challenge: z.string().max(500),
        improvement: z.string().max(500),
      })
      .strict(),
  })
  .strict();

export type SavePerformanceDraftInput = z.infer<
  typeof savePerformanceDraftSchema
>;

export const managerPerformanceFeedbackSchema = z
  .object({
    feedback: z.string().min(1).max(5000),
    rating: z.number().int().min(1).max(5),
    complete: z.boolean().optional().default(false),
  })
  .strict();

export type ManagerPerformanceFeedbackInput = z.infer<
  typeof managerPerformanceFeedbackSchema
>;

const optionalProfileText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((value) => (value === "" ? null : value));

export const updateEmployeeProfileSchema = z
  .object({
    location: optionalProfileText(120),
    phone: optionalProfileText(40),
    address: optionalProfileText(500),
    emergencyContactName: optionalProfileText(160),
    emergencyContactPhone: optionalProfileText(40),
    emergencyContactRelationship: optionalProfileText(80),
    bankAccountHolderName: optionalProfileText(160),
    bankName: optionalProfileText(120),
    bankAccountNumber: optionalProfileText(40),
    bankIfsc: optionalProfileText(20),
  })
  .strict();

export type UpdateEmployeeProfileInput = z.infer<
  typeof updateEmployeeProfileSchema
>;
