import { describe, it, expect, vi } from 'vitest'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { UsersService } from './users.service'

describe('UsersService.directory', () => {
  it('searches employee details and applies department and location filters', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([{ id: 'employee-1', name: 'Ananya Sharma' }])
      .mockResolvedValueOnce([{ department: 'People Operations' }])
      .mockResolvedValueOnce([{ location: 'Bengaluru' }])
    const svc = new UsersService({ employee: { findMany } } as never)

    const result = await svc.directory({
      search: ' Ananya ',
      department: 'People Operations',
      location: 'Bengaluru',
    })

    expect(result).toEqual({
      employees: [{ id: 'employee-1', name: 'Ananya Sharma' }],
      departments: ['People Operations'],
      locations: ['Bengaluru'],
    })
    expect(findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: 'Ananya', mode: 'insensitive' } },
                { designation: { contains: 'Ananya', mode: 'insensitive' } },
                { department: { contains: 'Ananya', mode: 'insensitive' } },
                { email: { contains: 'Ananya', mode: 'insensitive' } },
              ],
            },
            {
              department: {
                equals: 'People Operations',
                mode: 'insensitive',
              },
            },
            {
              location: { equals: 'Bengaluru', mode: 'insensitive' },
            },
          ],
        },
      }),
    )
  })
})

describe('UsersService.employeesManagement', () => {
  it('returns employees with manager and project assignments', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'emp-1',
          name: 'Rohan Mehta',
          initials: 'RM',
          email: 'rohan@picode.xyz',
          department: 'Engineering',
          designation: 'Engineer',
          status: 'ACTIVE',
          joinedDate: new Date('2021-03-04'),
          location: 'Pune',
          manager: { id: 'mgr-1', name: 'Arjun Rao' },
          projectAssignments: [{ project: { id: 'proj-1', name: 'Alpha' } }],
        },
      ])
      .mockResolvedValueOnce([{ department: 'Engineering' }])
    const count = vi.fn().mockResolvedValue(5)
    const svc = new UsersService({
      employee: { findMany, count },
    } as never)

    const result = await svc.employeesManagement({ department: 'Engineering' })

    expect(result.employees[0].manager).toBe('Arjun Rao')
    expect(result.employees[0].managerId).toBe('mgr-1')
    expect(result.employees[0].projects).toEqual([{ id: 'proj-1', name: 'Alpha' }])
    expect(result.stats.total).toBe(5)
    expect(result.pagination).toEqual({ total: 5, skip: 0, take: 10 })
    expect(findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ skip: 0, take: 10 }),
    )
  })
})

describe('UsersService.assignManager', () => {
  it('rejects self-management', async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: 'emp-1' })
    const svc = new UsersService({
      employee: { findUnique, update: vi.fn() },
    } as never)

    await expect(svc.assignManager('emp-1', 'emp-1')).rejects.toThrow(
      BadRequestException,
    )
    expect(findUnique).toHaveBeenCalledTimes(1)
  })

  it('rejects unknown employees', async () => {
    const findUnique = vi.fn().mockResolvedValue(null)
    const svc = new UsersService({
      employee: { findUnique, update: vi.fn() },
    } as never)

    await expect(svc.assignManager('missing', 'mgr-1')).rejects.toThrow(
      NotFoundException,
    )
  })

  it('clears the manager when managerId is null', async () => {
    const update = vi.fn().mockResolvedValue({
      id: 'emp-1',
      manager: null,
    })
    const findUnique = vi.fn().mockResolvedValue({ id: 'emp-1' })
    const svc = new UsersService({
      employee: { findUnique, update },
    } as never)

    await svc.assignManager('emp-1', null)

    expect(update).toHaveBeenCalledWith({
      where: { id: 'emp-1' },
      data: { managerId: null },
      select: {
        id: true,
        manager: { select: { id: true, name: true } },
      },
    })
  })
})

describe('UsersService.invite', () => {
  it('creates an invited user with the given role', async () => {
    const prisma = { user: { create: vi.fn().mockResolvedValue({ id: 'u2', email: 'hr@picode.example', role: 'HR' }) } }
    const svc = new UsersService(prisma as never)
    const user = await svc.invite({ email: 'hr@picode.example', name: 'HR One', role: 'HR' })
    expect(user.role).toBe('HR')
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: { email: 'hr@picode.example', name: 'HR One', role: 'HR' },
    })
  })
})

describe('UsersService.createEmployee', () => {
  it('creates user, employee, and leave balance with default password', async () => {
    const tx = {
      user: {
        create: vi.fn().mockResolvedValue({ id: 'u-new' }),
      },
      employee: {
        create: vi.fn().mockResolvedValue({
          id: 'emp-new',
          name: 'Jordan Lee',
          initials: 'JL',
          email: 'jordan.lee@picode.xyz',
          department: 'Engineering',
          designation: 'Engineer',
          status: 'ACTIVE',
          joinedDate: new Date('2025-01-01'),
          manager: null,
          projectAssignments: [],
        }),
      },
      employeeLeaveBalance: {
        create: vi.fn().mockResolvedValue({}),
      },
    }
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      employee: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    }
    const svc = new UsersService(prisma as never)
    const result = await svc.createEmployee({
      name: 'Jordan Lee',
      role: 'EMPLOYEE',
      department: 'Engineering',
      designation: 'Engineer',
      joinedDate: '2025-01-01',
    })

    expect(result.loginEmail).toBe('jordan.lee@picode.xyz')
    expect(result.temporaryPassword).toBe('123456')
    expect(tx.user.create).toHaveBeenCalled()
    expect(tx.employee.create).toHaveBeenCalled()
    expect(tx.employeeLeaveBalance.create).toHaveBeenCalled()
  })
})

describe('UsersService.resetEmployeePassword', () => {
  it('updates the linked user password hash', async () => {
    const prisma = {
      employee: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'emp-1',
          email: 'jordan.lee@picode.xyz',
          userId: 'u-1',
          name: 'Jordan Lee',
        }),
      },
      user: {
        update: vi.fn().mockResolvedValue({}),
      },
    }
    const svc = new UsersService(prisma as never)
    const result = await svc.resetEmployeePassword('emp-1')
    expect(result.loginEmail).toBe('jordan.lee@picode.xyz')
    expect(result.temporaryPassword).toBe('123456')
    expect(prisma.user.update).toHaveBeenCalled()
  })
})
