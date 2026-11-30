import { z } from 'zod'

export const employeeOnboardingDocumentKinds = [
  'ID_PROOF',
  'ADDRESS_PROOF',
  'EDUCATION_CERTIFICATE',
] as const

export type EmployeeOnboardingDocumentKind =
  (typeof employeeOnboardingDocumentKinds)[number]

export const requiredOnboardingDocumentKinds = [
  'ID_PROOF',
  'ADDRESS_PROOF',
] as const satisfies readonly EmployeeOnboardingDocumentKind[]

export const employeeOnboardingDocumentKindSchema = z.enum(
  employeeOnboardingDocumentKinds,
)

export const onboardingTaskKeys = [
  'documents',
  'profile',
  'company',
  'policies',
] as const
export type OnboardingTaskKey = (typeof onboardingTaskKeys)[number]