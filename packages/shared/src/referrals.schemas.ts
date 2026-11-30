import { z } from 'zod'

export const submitEmployeeReferralSchema = z.object({
  roleId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email(),
  phone: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .refine((value) => /\d/.test(value), 'Phone must contain a digit'),
  linkedinUrl: z.union([z.string().url(), z.literal('')]).optional(),
  currentCompany: z.string().trim().min(1).max(120),
  currentRole: z.string().trim().min(1).max(120),
  relationship: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(2000).optional(),
})
export type SubmitEmployeeReferral = z.infer<typeof submitEmployeeReferralSchema>