import { z } from 'zod'
import { ROLES } from './roles'

export const createDepartmentSchema = z.object({ name: z.string().min(1).max(120) })
export type CreateDepartment = z.infer<typeof createDepartmentSchema>

export const createSkillSchema = z.object({ name: z.string().min(1).max(120) })
export type CreateSkill = z.infer<typeof createSkillSchema>

export const createSenioritySchema = z.object({
  name: z.string().min(1).max(120),
  rank: z.number().int().min(0),
})
export type CreateSeniority = z.infer<typeof createSenioritySchema>

export const headcountCountsOnSchema = z.enum(['OFFER_ACCEPTED', 'JOINED'])
export const updateOrgSettingSchema = z.object({ headcountCountsOn: headcountCountsOnSchema })
export type UpdateOrgSetting = z.infer<typeof updateOrgSettingSchema>

export const inviteUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(160),
  role: z.enum(ROLES),
})
export type InviteUser = z.infer<typeof inviteUserSchema>

export const assignEmployeeManagerSchema = z.object({
  managerId: z.string().min(1).nullable(),
})
export type AssignEmployeeManager = z.infer<typeof assignEmployeeManagerSchema>

const holidayDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')

export const holidayTypeSchema = z.enum(['National', 'Company', 'Optional', 'Regional'])
export type HolidayType = z.infer<typeof holidayTypeSchema>

export const createHolidaySchema = z.object({
  date: holidayDateSchema,
  holiday: z.string().trim().min(1).max(120),
  type: holidayTypeSchema,
  day: z.string().trim().min(1).max(20).optional(),
})
export type CreateHoliday = z.infer<typeof createHolidaySchema>

export const updateHolidaySchema = z.object({
  date: holidayDateSchema.optional(),
  holiday: z.string().trim().min(1).max(120).optional(),
  type: holidayTypeSchema.optional(),
  day: z.string().trim().min(1).max(20).optional(),
})
export type UpdateHoliday = z.infer<typeof updateHolidaySchema>
