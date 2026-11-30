import { describe, expect, it, vi } from 'vitest'
import { ForbiddenException } from '@nestjs/common'
import {
  assertEmployeeInScope,
  employeeScopeFilter,
  resolveLeaveApproachScope,
  resolveTimesheetViewScope,
} from './employee-hierarchy'

describe('resolveLeaveApproachScope', () => {
  it('grants organization scope to HR users', async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          role: 'HR',
          employeeProfile: null,
        }),
      },
    }

    const scope = await resolveLeaveApproachScope(prisma as never, 'hr-user')

    expect(scope).toEqual({ kind: 'organization' })
  })

  it('limits managers to direct reports', async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          role: 'EMPLOYEE',
          employeeProfile: { id: 'mgr-1' },
        }),
      },
      employee: {
        findMany: vi.fn().mockResolvedValue([{ id: 'rep-1' }, { id: 'rep-2' }]),
      },
    }

    const scope = await resolveLeaveApproachScope(prisma as never, 'mgr-user')

    expect(scope).toEqual({ kind: 'reports', employeeIds: ['rep-1', 'rep-2'] })
  })
})

describe('resolveTimesheetViewScope', () => {
  it('grants organization scope to admin users', async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          role: 'ADMIN',
          employeeProfile: null,
        }),
      },
    }

    const scope = await resolveTimesheetViewScope(prisma as never, 'admin-user')

    expect(scope).toEqual({ kind: 'organization' })
  })

  it('does not grant organization scope to leadership by default', async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          role: 'MANAGER',
          employeeProfile: { id: 'lead-1' },
        }),
      },
      employee: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    }

    const scope = await resolveTimesheetViewScope(prisma as never, 'lead-user')

    expect(scope).toEqual({ kind: 'reports', employeeIds: [] })
  })
})

describe('employeeScopeFilter', () => {
  it('returns unrestricted filter for organization scope', () => {
    expect(employeeScopeFilter({ kind: 'organization' })).toEqual({})
  })
})

describe('assertEmployeeInScope', () => {
  it('allows any employee for organization scope', () => {
    expect(() =>
      assertEmployeeInScope({ kind: 'organization' }, 'any-employee'),
    ).not.toThrow()
  })

  it('rejects out-of-scope reports', () => {
    expect(() =>
      assertEmployeeInScope({ kind: 'reports', employeeIds: ['rep-1'] }, 'other'),
    ).toThrow(ForbiddenException)
  })
})