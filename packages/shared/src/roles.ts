export const ROLES = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'] as const

/** HR / admin console — managers use the employee workspace instead. */
export const STAFF_ROLES = ['ADMIN', 'HR'] as const

/** Self-service portal (employees + people managers). */
export const EMPLOYEE_WORKSPACE_ROLES = ['EMPLOYEE', 'MANAGER'] as const

export function usesEmployeeWorkspace(role: string): boolean {
  return (EMPLOYEE_WORKSPACE_ROLES as readonly string[]).includes(role)
}

/** Roles that can act across the full org for employee workflows. */
export const EXECUTIVE_ROLES = ['ADMIN', 'HR'] as const satisfies readonly Role[]

export type Role = (typeof ROLES)[number]
export const isRole = (v: unknown): v is Role => ROLES.includes(v as Role)