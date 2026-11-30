import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type {
  CreateOffboarding,
  SubmitResignation,
  UpdateOffboarding,
} from '@picode-hr/shared'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { NotificationsService } from '../notifications/notifications.service'
import { RelievingLetterPdfService } from './relieving-letter-pdf.service'

export const EMPLOYEE_OFFBOARDING_PREFIX = 'employee:'

const offboardingDetailInclude = {
  offer: {
    include: {
      application: {
        include: {
          candidate: true,
          role: { include: { project: true, department: true } },
        },
      },
    },
  },
  employee: true,
} satisfies Prisma.OffboardingInclude

type OffboardingDetail = Prisma.OffboardingGetPayload<{
  include: typeof offboardingDetailInclude
}>

@Injectable()
export class OffboardingService {
  constructor(
    private prisma: PrismaService,
    private relievingLetterPdf: RelievingLetterPdfService,
    private notifications: NotificationsService,
  ) {}

  private resignationRowInclude = {
    employee: {
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        designation: true,
        managerId: true,
      },
    },
  } satisfies Prisma.OffboardingInclude

  trackingKeyFor(offboarding: {
    offerId: string | null
    employeeId: string | null
  }): string {
    if (offboarding.offerId) return offboarding.offerId
    if (offboarding.employeeId) {
      return `${EMPLOYEE_OFFBOARDING_PREFIX}${offboarding.employeeId}`
    }
    throw new Error('Offboarding must be linked to an offer or employee')
  }

  async tracker() {
    const offers = await this.prisma.offer.findMany({
      where: { status: 'JOINED' },
      orderBy: [{ confirmedJoiningDate: 'desc' }, { expectedJoiningDate: 'desc' }],
      include: {
        application: {
          include: {
            candidate: true,
            role: { include: { project: true, department: true } },
          },
        },
        offboarding: true,
      },
    })

    const fromOffers = offers.map((offer) => ({
      offerId: offer.id,
      candidateName: offer.application.candidate.name,
      roleTitle: offer.application.role.title,
      projectName: offer.application.role.project?.name ?? null,
      departmentName: offer.application.role.department?.name ?? null,
      joiningDate: offer.confirmedJoiningDate ?? offer.expectedJoiningDate,
      offboarding: offer.offboarding,
      employeeSubmitted: Boolean(offer.offboarding?.submittedByEmployeeAt),
    }))

    const employeeOnly = await this.prisma.offboarding.findMany({
      where: {
        offerId: null,
        employeeId: { not: null },
      },
      include: { employee: true },
      orderBy: { submittedByEmployeeAt: 'desc' },
    })

    const fromEmployees = employeeOnly.map((ob) => ({
      offerId: this.trackingKeyFor(ob),
      candidateName: ob.employee!.name,
      roleTitle: ob.employee!.designation ?? 'Employee',
      projectName: null as string | null,
      departmentName: ob.employee!.department ?? null,
      joiningDate: ob.employee!.joinedDate,
      offboarding: ob,
      employeeSubmitted: Boolean(ob.submittedByEmployeeAt),
    }))

    return [...fromOffers, ...fromEmployees]
  }

  async getResignationStatus(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
    })
    if (!employee) {
      throw new NotFoundException('Employee profile not found')
    }

    const offboarding = await this.findActiveOffboardingForEmployee(employee)
    if (!offboarding) {
      return {
        canSubmit: true,
        offboarding: null as null,
      }
    }

    return {
      canSubmit: false,
      offboarding: {
        lastWorkingDate: offboarding.lastWorkingDate,
        assetsIssued: offboarding.assetsIssued,
        resignationReason: offboarding.resignationReason,
        submittedByEmployeeAt: offboarding.submittedByEmployeeAt,
        settlementStatus: offboarding.settlementStatus,
        knowledgeTransferCompleted: offboarding.knowledgeTransferCompleted,
        managerApprovalReceived: offboarding.managerApprovalReceived,
        assetsReturned: offboarding.assetsReturned,
      },
    }
  }

  async submitEmployeeResignation(userId: string, input: SubmitResignation) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
    })
    if (!employee) {
      throw new NotFoundException('Employee profile not found')
    }

    const existing = await this.findActiveOffboardingForEmployee(employee)
    if (existing) {
      throw new ConflictException('A resignation or offboarding request is already in progress')
    }

    const joinedOffer = await this.prisma.offer.findFirst({
      where: {
        status: 'JOINED',
        application: {
          candidate: {
            email: { equals: employee.email, mode: 'insensitive' },
          },
        },
      },
      select: { id: true },
    })

    const baseData = {
      lastWorkingDate: input.lastWorkingDate,
      assetsIssued: input.assetsIssued,
      resignationReason: input.reason?.trim() || null,
      submittedByEmployeeAt: new Date(),
      employeeId: employee.id,
    }

    try {
      const created = joinedOffer
        ? await this.prisma.offboarding.create({
            data: {
              ...baseData,
              offerId: joinedOffer.id,
            },
          })
        : await this.prisma.offboarding.create({
            data: baseData,
          })

      await this.notifyResignationStakeholders(created.id, employee)
      return created
    } catch (error: unknown) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('A resignation or offboarding request is already in progress')
      }
      throw error
    }
  }

  async listResignationsForApprover(approverUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: approverUserId },
      select: {
        role: true,
        employeeProfile: { select: { id: true } },
      },
    })
    if (!user) throw new NotFoundException('User not found')

    const isOrgHr = user.role === 'HR' || user.role === 'ADMIN'

    const pendingManagerAck = {
      submittedByEmployeeAt: { not: null },
      managerApprovalReceived: false,
      settlementStatus: 'NOT_STARTED' as const,
    }

    if (!isOrgHr && !user.employeeProfile?.id) {
      return []
    }

    const rows = await this.prisma.offboarding.findMany({
      where: isOrgHr
        ? pendingManagerAck
        : {
            ...pendingManagerAck,
            employee: { managerId: user.employeeProfile!.id },
          },
      orderBy: { submittedByEmployeeAt: 'desc' },
      include: this.resignationRowInclude,
    })

    return rows
      .filter((row) => row.employee)
      .map((row) => ({
        offboardingId: row.id,
        trackingKey: this.trackingKeyFor(row),
        employeeName: row.employee!.name,
        employeeEmail: row.employee!.email,
        department: row.employee!.department,
        designation: row.employee!.designation,
        lastWorkingDate: row.lastWorkingDate,
        resignationReason: row.resignationReason,
        submittedAt: row.submittedByEmployeeAt,
        assetsIssued: row.assetsIssued,
      }))
  }

  async acknowledgeResignationAsManager(
    approverUserId: string,
    offboardingId: string,
  ) {
    const offboarding = await this.prisma.offboarding.findUnique({
      where: { id: offboardingId },
      include: {
        employee: { select: { id: true, name: true, managerId: true } },
      },
    })
    if (!offboarding?.employee) {
      throw new NotFoundException('Resignation request not found')
    }
    if (!offboarding.submittedByEmployeeAt) {
      throw new BadRequestException('This offboarding was not submitted by the employee')
    }
    if (offboarding.managerApprovalReceived) {
      throw new ConflictException('Manager approval was already recorded')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: approverUserId },
      select: {
        role: true,
        employeeProfile: { select: { id: true } },
      },
    })
    if (!user) throw new NotFoundException('User not found')

    const isOrgHr = user.role === 'HR' || user.role === 'ADMIN'
    const isDirectManager =
      user.employeeProfile?.id != null &&
      offboarding.employee.managerId === user.employeeProfile.id

    if (!isOrgHr && !isDirectManager) {
      throw new NotFoundException('Resignation request not found')
    }

    return this.prisma.offboarding.update({
      where: { id: offboarding.id },
      data: { managerApprovalReceived: true },
    })
  }

  private async notifyResignationStakeholders(
    offboardingId: string,
    employee: { id: string; name: string; managerId: string | null },
  ) {
    const offboarding = await this.prisma.offboarding.findUnique({
      where: { id: offboardingId },
      select: { lastWorkingDate: true },
    })
    if (!offboarding) return

    const lastDay = offboarding.lastWorkingDate.toLocaleDateString('en-IN', {
      dateStyle: 'medium',
    })
    const message = `${employee.name} submitted a resignation. Last working day: ${lastDay}. Review in offboarding / team resignations.`

    const recipientIds = new Set<string>()

    if (employee.managerId) {
      const manager = await this.prisma.employee.findUnique({
        where: { id: employee.managerId },
        select: { userId: true },
      })
      if (manager?.userId) recipientIds.add(manager.userId)
    }

    const hrUsers = await this.prisma.user.findMany({
      where: {
        isActive: true,
        role: { in: ['HR', 'ADMIN'] },
      },
      select: { id: true },
    })
    for (const hr of hrUsers) recipientIds.add(hr.id)

    if (recipientIds.size === 0) return

    await this.notifications.createMany(
      [...recipientIds].map((userId) => ({
        type: 'EMPLOYEE_RESIGNATION_SUBMITTED',
        userId,
        entityType: 'offboarding',
        entityId: offboardingId,
        message,
      })),
    )
  }

  async create(offerId: string, input: CreateOffboarding) {
    const offer = await this.prisma.offer.findUnique({
      where: { id: offerId },
      select: { id: true, status: true },
    })
    if (!offer) throw new NotFoundException(`Offer ${offerId} not found`)
    if (offer.status !== 'JOINED') {
      throw new BadRequestException('Only joined candidates can be offboarded')
    }

    try {
      return await this.prisma.offboarding.create({
        data: {
          offerId,
          lastWorkingDate: input.lastWorkingDate,
          assetsIssued: input.assetsIssued,
        },
      })
    } catch (error: unknown) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Offboarding has already been started for this candidate')
      }
      throw error
    }
  }

  async update(trackingKey: string, input: UpdateOffboarding) {
    const offboarding = await this.getByTrackingKey(trackingKey)
    if (offboarding.settlementStartedAt) {
      throw new BadRequestException('Offboarding checkpoints cannot change after F&F starts')
    }
    if (input.assetsReturned && !offboarding.assetsIssued) {
      throw new BadRequestException('No company assets were recorded for return')
    }

    return this.prisma.offboarding.update({
      where: { id: offboarding.id },
      data: input,
    })
  }

  async startSettlement(trackingKey: string, hrUserId: string): Promise<Buffer> {
    const offboarding = (await this.getByTrackingKey(trackingKey, {
      includeDetail: true,
    })) as OffboardingDetail
    if (offboarding.settlementStatus === 'COMPLETED') {
      throw new BadRequestException('F&F settlement has already been completed')
    }
    if (
      !offboarding.knowledgeTransferCompleted ||
      !offboarding.managerApprovalReceived ||
      (offboarding.assetsIssued && !offboarding.assetsReturned)
    ) {
      throw new BadRequestException(
        'Complete KT, manager approval, and any required asset return before starting F&F',
      )
    }

    const letter = this.resolveRelievingLetterFields(offboarding)

    const hrUser = await this.prisma.user.findUnique({
      where: { id: hrUserId },
      select: { id: true, name: true, role: true },
    })
    if (!hrUser) throw new NotFoundException('Logged-in HR user was not found')

    const pdf = await this.relievingLetterPdf.render({
      candidateName: letter.candidateName,
      employeeId: letter.employeeId,
      designation: letter.designation,
      department: letter.department,
      joiningDate: letter.joiningDate,
      lastWorkingDate: offboarding.lastWorkingDate,
      hrName: hrUser.name,
      hrTitle: hrUser.role === 'HR' ? 'HR Manager' : 'Authorized Signatory',
    })

    if (!offboarding.settlementStartedAt) {
      await this.prisma.offboarding.update({
        where: { id: offboarding.id },
        data: {
          settlementStartedAt: new Date(),
          settlementStatus: 'IN_PROGRESS',
        },
      })
    }

    return pdf
  }

  async completeSettlement(trackingKey: string) {
    const offboarding = await this.getByTrackingKey(trackingKey)
    if (offboarding.settlementStatus !== 'IN_PROGRESS') {
      throw new BadRequestException('F&F settlement must be in progress before it can be completed')
    }

    return this.prisma.offboarding.update({
      where: { id: offboarding.id },
      data: { settlementStatus: 'COMPLETED' },
    })
  }

  private resolveRelievingLetterFields(offboarding: OffboardingDetail) {
    if (offboarding.offer?.application) {
      const { candidate, role } = offboarding.offer.application
      const joiningDate =
        offboarding.offer.confirmedJoiningDate ?? offboarding.offer.expectedJoiningDate
      if (!joiningDate) {
        throw new BadRequestException(
          'A confirmed or expected joining date is required to generate the relieving letter',
        )
      }
      return {
        candidateName: candidate.name,
        employeeId: offboarding.employee?.id ?? 'Not assigned',
        designation: role.title,
        department: role.department?.name ?? 'Not specified',
        joiningDate,
      }
    }

    const employee = offboarding.employee
    if (!employee) {
      throw new BadRequestException('Offboarding is not linked to an employee or offer')
    }
    const joiningDate = employee.joinedDate
    if (!joiningDate) {
      throw new BadRequestException(
        'Employee joining date is required to generate the relieving letter',
      )
    }
    return {
      candidateName: employee.name,
      employeeId: employee.id,
      designation: employee.designation ?? 'Employee',
      department: employee.department ?? 'Not specified',
      joiningDate,
    }
  }

  private async findActiveOffboardingForEmployee(employee: {
    id: string
    email: string
  }) {
    const byEmployee = await this.prisma.offboarding.findUnique({
      where: { employeeId: employee.id },
    })
    if (byEmployee) return byEmployee

    const joinedOffer = await this.prisma.offer.findFirst({
      where: {
        status: 'JOINED',
        application: {
          candidate: {
            email: { equals: employee.email, mode: 'insensitive' },
          },
        },
      },
      select: { id: true },
    })
    if (!joinedOffer) return null

    return this.prisma.offboarding.findUnique({
      where: { offerId: joinedOffer.id },
    })
  }

  private async getByTrackingKey(
    trackingKey: string,
    opts?: { includeDetail?: boolean },
  ) {
    if (trackingKey.startsWith(EMPLOYEE_OFFBOARDING_PREFIX)) {
      const employeeId = trackingKey.slice(EMPLOYEE_OFFBOARDING_PREFIX.length)
      const offboarding = await this.prisma.offboarding.findUnique({
        where: { employeeId },
        ...(opts?.includeDetail
          ? { include: offboardingDetailInclude }
          : undefined),
      })
      if (!offboarding) throw new NotFoundException('Offboarding has not been started')
      return offboarding
    }

    const offboarding = await this.prisma.offboarding.findUnique({
      where: { offerId: trackingKey },
      ...(opts?.includeDetail ? { include: offboardingDetailInclude } : undefined),
    })
    if (!offboarding) throw new NotFoundException('Offboarding has not been started')
    return offboarding
  }
}