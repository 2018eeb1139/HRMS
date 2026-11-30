import { z } from "zod";

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(1).max(160),
  role: z.enum(["EMPLOYEE", "MANAGER"]).default("EMPLOYEE"),
  department: z.string().trim().max(120).optional(),
  designation: z.string().trim().max(160).optional(),
  managerId: z.string().min(1).nullable().optional(),
  joinedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format")
    .optional(),
  email: z.string().email().optional(),
});

export type CreateEmployee = z.infer<typeof createEmployeeSchema>;