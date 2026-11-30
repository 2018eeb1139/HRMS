import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { Prisma } from '@prisma/client'
import type { CreateEmployee, InviteUser } from '@picode-hr/shared'
import {
  DEFAULT_EMPLOYEE_PASSWORD,
  employeeEmailLocalFromName,
} from '@picode-hr/shared'
import { hashPassword } from '../auth/password'
import { PrismaService } from '../prisma/prisma.service'

function initialsFromName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export type EmployeeDirectoryFilters = {
  search?: string
  department?: string
  location?: string
}

export type EmployeeManagementFilters = {
  search?: string
  department?: string
  status?: 'ACTIVE' | 'ON_LEAVE' | 'PROBATION' | 'PIP'
  skip?: number
  take?: number
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async directory(filters: EmployeeDirectoryFilters) {
    const conditions: Prisma.EmployeeWhereInput[] = []
    const search = filters.search?.trim()
    if (search) {
      conditions.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { designation: { contains: search, mode: 'insensitive' } },
          { department: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      })
    }
    if (filters.department) {
      conditions.push({
        department: { equals: filters.department, mode: 'insensitive' },
      })
    }
    if (filters.location) {
      conditions.push({
        location: { equals: filters.location, mode: 'insensitive' },
      })
    }

    const where = conditions.length ? { AND: conditions } : {}
    const [employees, departmentRows, locationRows] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        select: {
          id: true,
          name: true,
          initials: true,
          email: true,
          department: true,
          designation: true,
          location: true,
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.employee.findMany({
        where: { department: { not: null } },
        select: { department: true },
        distinct: ['department'],
        orderBy: { department: 'asc' },
      }),
      this.prisma.employee.findMany({
        where: { location: { not: null } },
        select: { location: true },
        distinct: ['location'],
        orderBy: { location: 'asc' },
      }),
    ])

    return {
      employees,
      departments: departmentRows.flatMap(({ department }) =>
        department ? [department] : [],
      ),
      locations: locationRows.flatMap(({ location }) =>
        location ? [location] : [],
      ),
    }
  }

  async employeesManagement(filters: EmployeeManagementFilters = {}) {
    const conditions: Prisma.EmployeeWhereInput[] = []
    const search = filters.search?.trim()
    if (search) {
      conditions.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { designation: { contains: search, mode: 'insensitive' } },
          { department: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { id: { contains: search, mode: 'insensitive' } },
        ],
      })
    }
    if (filters.department) {
      conditions.push({
        department: { equals: filters.department, mode: 'insensitive' },
      })
    }
    if (filters.status) {
      conditions.push({ status: filters.status })
    }

    const where = conditions.length ? { AND: conditions } : {}
    const take = filters.take ?? 10
    const skip = filters.skip ?? 0

    const [rows, departmentRows, filteredTotal, total, activeCount, onLeaveCount] =
      await Promise.all([
        this.prisma.employee.findMany({
          where,
          skip,
          take,
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            initials: true,
            email: true,
            department: true,
            designation: true,
            status: true,
            joinedDate: true,
            location: true,
            manager: { select: { id: true, name: true } },
            projectAssignments: {
              select: { project: { select: { id: true, name: true } } },
              orderBy: { assignedAt: 'asc' },
            },
          },
        }),
        this.prisma.employee.findMany({
          where: { department: { not: null } },
          select: { department: true },
          distinct: ['department'],
          orderBy: { department: 'asc' },
        }),
        this.prisma.employee.count({ where }),
        this.prisma.employee.count(),
        this.prisma.employee.count({ where: { status: 'ACTIVE' } }),
        this.prisma.employee.count({ where: { status: 'ON_LEAVE' } }),
      ])

    return {
      employees: rows.map((row) => ({
        id: row.id,
        name: row.name,
        initials: row.initials,
        email: row.email,
        department: row.department,
        designation: row.designation,
        status: row.status,
        joinedDate: row.joinedDate?.toISOString() ?? null,
        location: row.location,
        manager: row.manager?.name ?? null,
        managerId: row.manager?.id ?? null,
        projects: row.projectAssignments.map((item) => item.project),
      })),
      departments: departmentRows.flatMap(({ department }) =>
        department ? [department] : [],
      ),
      stats: {
        total,
        active: activeCount,
        onLeave: onLeaveCount,
      },
      pagination: {
        total: filteredTotal,
        skip,
        take,
      },
    }
  }

  async getEmployeeById(id: string) {
    const row = await this.prisma.employee.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        initials: true,
        email: true,
        department: true,
        designation: true,
        status: true,
        joinedDate: true,
        location: true,
        manager: { select: { id: true, name: true } },
        projectAssignments: {
          select: { project: { select: { id: true, name: true } } },
        },
      },
    })
    if (!row) return null
    return {
      id: row.id,
      name: row.name,
      initials: row.initials,
      email: row.email,
      department: row.department,
      designation: row.designation,
      status: row.status,
      joinedDate: row.joinedDate?.toISOString() ?? null,
      location: row.location,
      manager: row.manager?.name ?? null,
      managerId: row.manager?.id ?? null,
      projects: row.projectAssignments.map((item) => item.project),
    }
  }

  async assignManager(employeeId: string, managerId: string | null) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true },
    })
    if (!employee) {
      throw new NotFoundException('Employee not found')
    }

    if (managerId === null) {
      return this.prisma.employee.update({
        where: { id: employeeId },
        data: { managerId: null },
        select: {
          id: true,
          manager: { select: { id: true, name: true } },
        },
      })
    }

    if (managerId === employeeId) {
      throw new BadRequestException('An employee cannot be their own manager')
    }

    const manager = await this.prisma.employee.findUnique({
      where: { id: managerId },
      select: { id: true },
    })
    if (!manager) {
      throw new NotFoundException('Manager not found')
    }

    let cursor: string | null = managerId
    while (cursor) {
      if (cursor === employeeId) {
        throw new BadRequestException(
          'This assignment would create a reporting cycle',
        )
      }
      const node = await this.prisma.employee.findUnique({
        where: { id: cursor },
        select: { managerId: true },
      })
      if (!node) break
      cursor = node.managerId
    }

    return this.prisma.employee.update({
      where: { id: employeeId },
      data: { managerId },
      select: {
        id: true,
        manager: { select: { id: true, name: true } },
      },
    })
  }

  list() {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'desc' } })
  }

  invite(input: InviteUser) {
    return this.prisma.user.create({ data: input })
  }

  private async allocateEmployeeEmail(name: string): Promise<string> {
    const base = employeeEmailLocalFromName(name)
    let local = base
    for (let suffix = 2; suffix < 10_000; suffix += 1) {
      const email = `${local}@picode.xyz`
      const existing = await this.prisma.user.findUnique({
        where: { email },
        select: { id: true },
      })
      if (!existing) return email
      local = `${base}${suffix}`
    }
    throw new ConflictException('Could not allocate a unique email for this employee')
  }

  async createEmployee(input: CreateEmployee) {
    const name = input.name.trim()
    const email = (input.email?.trim().toLowerCase() ??
      (await this.allocateEmployeeEmail(name))) as string

    const emailTaken = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    })
    if (emailTaken) {
      throw new ConflictException(`A user with email ${email} already exists`)
    }

    if (input.managerId) {
      const manager = await this.prisma.employee.findUnique({
        where: { id: input.managerId },
        select: { id: true },
      })
      if (!manager) {
        throw new NotFoundException('Manager not found')
      }
    }

    const joinedDate = input.joinedDate
      ? new Date(`${input.joinedDate}T00:00:00.000Z`)
      : new Date()
    const passwordHash = hashPassword(DEFAULT_EMPLOYEE_PASSWORD)
    const role = input.role ?? 'EMPLOYEE'

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          name,
          role,
          passwordHash,
          isActive: true,
        },
      })

      const employee = await tx.employee.create({
        data: {
          userId: user.id,
          name,
          initials: initialsFromName(name),
          email,
          department: input.department?.trim() || null,
          designation: input.designation?.trim() || null,
          managerId: input.managerId ?? null,
          joinedDate,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          name: true,
          initials: true,
          email: true,
          department: true,
          designation: true,
          status: true,
          joinedDate: true,
          manager: { select: { id: true, name: true } },
          projectAssignments: {
            select: { project: { select: { id: true, name: true } } },
          },
        },
      })

      await tx.employeeLeaveBalance.create({
        data: {
          employeeId: employee.id,
          annualDays: 0,
          usedDays: 0,
          sickDays: 0,
        },
      })

      return employee
    })

    return {
      employee: {
        id: created.id,
        name: created.name,
        initials: created.initials,
        email: created.email,
        department: created.department,
        designation: created.designation,
        status: created.status,
        joinedDate: created.joinedDate?.toISOString() ?? null,
        manager: created.manager?.name ?? null,
        managerId: created.manager?.id ?? null,
        projects: created.projectAssignments.map((item) => item.project),
      },
      loginEmail: email,
      temporaryPassword: DEFAULT_EMPLOYEE_PASSWORD,
    }
  }

  async resetEmployeePassword(employeeId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, email: true, userId: true, name: true },
    })
    if (!employee) {
      throw new NotFoundException('Employee not found')
    }

    await this.prisma.user.update({
      where: { id: employee.userId },
      data: { passwordHash: hashPassword(DEFAULT_EMPLOYEE_PASSWORD) },
    })

    return {
      employeeId: employee.id,
      name: employee.name,
      loginEmail: employee.email,
      temporaryPassword: DEFAULT_EMPLOYEE_PASSWORD,
    }
  }
}
