import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import {
  type EmployeeOnboardingDocumentKind,
  onboardingTaskKeys,
  requiredOnboardingDocumentKinds,
} from '@picode-hr/shared'
import { PrismaService } from '../prisma/prisma.service'
import { STORAGE, type Storage } from '../storage/storage.interface'

export type OnboardingProgress = {
  complete: boolean
  completedCount: number
  totalCount: number
  percent: number
  tasks: Array<{
    key: (typeof onboardingTaskKeys)[number]
    label: string
    done: boolean
  }>
}

type EmployeeOnboardingState = {
  phone: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  policiesAcknowledgedAt: Date | null
  companyOverviewAcknowledgedAt: Date | null
  onboardingDocuments: Array<{ kind: EmployeeOnboardingDocumentKind }>
}

@Injectable()
export class EmployeeOnboardingService {
  constructor(
    private prisma: PrismaService,
    @Inject(STORAGE) private storage: Storage,
  ) {}

  computeProgress(employee: EmployeeOnboardingState): OnboardingProgress {
    const documentKinds = new Set(
      employee.onboardingDocuments.map((doc) => doc.kind),
    )
    const documentsDone = requiredOnboardingDocumentKinds.every((kind) =>
      documentKinds.has(kind),
    )
    const profileDone =
      Boolean(employee.phone?.trim()) &&
      Boolean(employee.emergencyContactName?.trim()) &&
      Boolean(employee.emergencyContactPhone?.trim())
    const companyDone = Boolean(employee.companyOverviewAcknowledgedAt)
    const policiesDone = Boolean(employee.policiesAcknowledgedAt)

    const taskStates = [
      {
        key: 'documents' as const,
        label: 'Upload onboarding documents',
        done: documentsDone,
      },
      {
        key: 'profile' as const,
        label: 'Complete your profile details',
        done: profileDone,
      },
      {
        key: 'company' as const,
        label: 'Review company overview',
        done: companyDone,
      },
      {
        key: 'policies' as const,
        label: 'Acknowledge company policies',
        done: policiesDone,
      },
    ]

    const completedCount = taskStates.filter((task) => task.done).length
    const totalCount = taskStates.length

    return {
      complete: completedCount === totalCount,
      completedCount,
      totalCount,
      percent: Math.round((completedCount / totalCount) * 100),
      tasks: taskStates,
    }
  }

  async getChecklistForUser(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: {
        id: true,
        phone: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        policiesAcknowledgedAt: true,
        companyOverviewAcknowledgedAt: true,
        onboardingDocuments: {
          select: {
            id: true,
            kind: true,
            originalName: true,
            mimeType: true,
            uploadedAt: true,
          },
          orderBy: { kind: 'asc' },
        },
      },
    })
    if (!employee) throw new NotFoundException('Employee profile not found')

    return {
      progress: this.computeProgress(employee),
      documents: employee.onboardingDocuments.map((doc) => ({
        id: doc.id,
        kind: doc.kind,
        fileName: doc.originalName,
        mimeType: doc.mimeType,
        uploadedAt: doc.uploadedAt.toISOString(),
      })),
      policiesAcknowledgedAt:
        employee.policiesAcknowledgedAt?.toISOString() ?? null,
      companyOverviewAcknowledgedAt:
        employee.companyOverviewAcknowledgedAt?.toISOString() ?? null,
    }
  }

  async uploadDocument(
    userId: string,
    kind: EmployeeOnboardingDocumentKind,
    file: { buffer: Buffer; originalname: string; mimetype: string },
  ) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    })
    if (!employee) throw new NotFoundException('Employee profile not found')

    const storageKey = `onboarding/${employee.id}/${kind}/${Date.now()}-${file.originalname}`
    await this.storage.put(storageKey, file.buffer, file.mimetype)

    const document = await this.prisma.employeeOnboardingDocument.upsert({
      where: {
        employeeId_kind: { employeeId: employee.id, kind },
      },
      create: {
        employeeId: employee.id,
        kind,
        storageKey,
        originalName: file.originalname,
        mimeType: file.mimetype,
      },
      update: {
        storageKey,
        originalName: file.originalname,
        mimeType: file.mimetype,
        uploadedAt: new Date(),
      },
      select: {
        id: true,
        kind: true,
        originalName: true,
        mimeType: true,
        uploadedAt: true,
      },
    })

    return {
      id: document.id,
      kind: document.kind,
      fileName: document.originalName,
      mimeType: document.mimeType,
      uploadedAt: document.uploadedAt.toISOString(),
    }
  }

  async acknowledgePolicies(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    })
    if (!employee) throw new NotFoundException('Employee profile not found')

    await this.prisma.employee.update({
      where: { id: employee.id },
      data: { policiesAcknowledgedAt: new Date() },
    })

    return this.getChecklistForUser(userId)
  }

  async acknowledgeCompanyOverview(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    })
    if (!employee) throw new NotFoundException('Employee profile not found')

    await this.prisma.employee.update({
      where: { id: employee.id },
      data: { companyOverviewAcknowledgedAt: new Date() },
    })

    return this.getChecklistForUser(userId)
  }

  async getProgressForEmployeeId(employeeId: string): Promise<OnboardingProgress | null> {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        phone: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        policiesAcknowledgedAt: true,
        companyOverviewAcknowledgedAt: true,
        onboardingDocuments: { select: { kind: true } },
      },
    })
    if (!employee) return null
    return this.computeProgress(employee)
  }

  async getProgressByEmails(
    emails: string[],
  ): Promise<Map<string, OnboardingProgress>> {
    const normalized = [
      ...new Set(
        emails
          .map((email) => email?.trim().toLowerCase())
          .filter((email): email is string => Boolean(email)),
      ),
    ]
    if (normalized.length === 0) return new Map()

    const employees = await this.prisma.employee.findMany({
      where: {
        OR: normalized.map((email) => ({
          email: { equals: email, mode: 'insensitive' as const },
        })),
      },
      select: {
        email: true,
        phone: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        policiesAcknowledgedAt: true,
        companyOverviewAcknowledgedAt: true,
        onboardingDocuments: { select: { kind: true } },
      },
    })

    const result = new Map<string, OnboardingProgress>()
    for (const employee of employees) {
      const key = employee.email.trim().toLowerCase()
      result.set(key, this.computeProgress(employee))
    }
    return result
  }
}