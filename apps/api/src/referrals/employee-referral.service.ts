import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { SubmitEmployeeReferral } from '@picode-hr/shared'
import { ApplicationsService } from '../applications/applications.service'
import { CandidatesService } from '../candidates/candidates.service'
import { CvService } from '../candidates/cv.service'
import { PrismaService } from '../prisma/prisma.service'

const REFERRABLE_ROLE_STATUSES = new Set(['OPEN', 'IN_PROGRESS'])

@Injectable()
export class EmployeeReferralService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly candidates: CandidatesService,
    private readonly applications: ApplicationsService,
    private readonly cv: CvService,
  ) {}

  async listOpenRolesForReferral() {
    const roles = await this.prisma.roleReq.findMany({
      where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
      orderBy: [{ priority: 'desc' }, { title: 'asc' }],
      select: {
        id: true,
        title: true,
        location: true,
        employmentType: true,
        department: { select: { name: true } },
        project: { select: { name: true } },
      },
    })
    return roles.map((role) => ({
      id: role.id,
      title: role.title,
      location: role.location,
      employmentType: role.employmentType,
      departmentName: role.department?.name ?? null,
      projectName: role.project?.name ?? null,
    }))
  }

  async listMyReferrals(userId: string) {
    const rows = await this.prisma.employeeReferral.findMany({
      where: { referrerUserId: userId },
      orderBy: { submittedAt: 'desc' },
      include: {
        role: {
          select: {
            title: true,
            project: { select: { name: true } },
          },
        },
        candidate: { select: { id: true, name: true, email: true } },
        application: {
          select: {
            status: true,
            currentStage: { select: { label: true, key: true } },
          },
        },
      },
    })

    return rows.map((row) => ({
      id: row.id,
      submittedAt: row.submittedAt.toISOString(),
      status: row.status,
      relationship: row.relationship,
      notes: row.notes,
      roleTitle: row.role.title,
      projectName: row.role.project?.name ?? null,
      candidateName: row.candidate.name,
      candidateId: row.candidate.id,
      applicationStatus: row.application.status,
      stageLabel: row.application.currentStage?.label ?? 'CV received',
    }))
  }

  async listForHrReview() {
    const rows = await this.prisma.employeeReferral.findMany({
      orderBy: { submittedAt: 'desc' },
      include: {
        referrerUser: { select: { name: true, email: true } },
        referrerEmployee: { select: { name: true, department: true } },
        role: {
          select: {
            id: true,
            title: true,
            project: { select: { name: true } },
          },
        },
        candidate: { select: { id: true, name: true, email: true, phone: true } },
        application: {
          select: {
            id: true,
            status: true,
            currentStage: { select: { label: true, key: true } },
          },
        },
      },
    })

    return rows.map((row) => ({
      id: row.id,
      submittedAt: row.submittedAt.toISOString(),
      status: row.status,
      relationship: row.relationship,
      notes: row.notes,
      referrerName: row.referrerEmployee?.name ?? row.referrerUser.name,
      referrerDepartment: row.referrerEmployee?.department ?? null,
      referrerEmail: row.referrerUser.email,
      roleId: row.role.id,
      roleTitle: row.role.title,
      projectName: row.role.project?.name ?? null,
      candidateId: row.candidate.id,
      candidateName: row.candidate.name,
      candidateEmail: row.candidate.email,
      candidatePhone: row.candidate.phone,
      applicationId: row.application.id,
      applicationStatus: row.application.status,
      stageLabel: row.application.currentStage?.label ?? 'CV received',
    }))
  }

  async submitReferral(
    userId: string,
    input: SubmitEmployeeReferral,
    file: { buffer: Buffer; originalname: string; mimetype: string },
  ) {
    const role = await this.prisma.roleReq.findUnique({
      where: { id: input.roleId },
      select: { id: true, status: true, title: true },
    })
    if (!role) throw new NotFoundException('Role not found')
    if (!REFERRABLE_ROLE_STATUSES.has(role.status)) {
      throw new BadRequestException(
        'Referrals can only be submitted for open roles',
      )
    }

    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    })

    const candidate = await this.candidates.create({
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      linkedinUrl: input.linkedinUrl?.trim() || undefined,
      currentCompany: input.currentCompany.trim(),
      currentRole: input.currentRole.trim(),
      source: 'REFERRAL',
      tags: ['employee-referral'],
      skills: [],
      certifications: [],
    })

    await this.cv.uploadCv(candidate.id, file)

    const application = await this.applications.create({
      candidateId: candidate.id,
      roleId: input.roleId,
    })

    const referral = await this.prisma.employeeReferral.create({
      data: {
        referrerUserId: userId,
        referrerEmployeeId: employee?.id ?? null,
        roleId: input.roleId,
        candidateId: candidate.id,
        applicationId: application.id,
        relationship: input.relationship.trim(),
        notes: input.notes?.trim() || null,
        status: 'SUBMITTED',
      },
    })

    return {
      id: referral.id,
      roleTitle: role.title,
      candidateId: candidate.id,
      applicationId: application.id,
      submittedAt: referral.submittedAt.toISOString(),
    }
  }

  async uploadReferralResume(
    userId: string,
    referralId: string,
    file: { buffer: Buffer; originalname: string; mimetype: string },
  ) {
    const referral = await this.prisma.employeeReferral.findFirst({
      where: { id: referralId, referrerUserId: userId },
      select: { candidateId: true },
    })
    if (!referral) throw new NotFoundException('Referral not found')
    await this.cv.uploadCv(referral.candidateId, file)
    return { uploaded: true }
  }
}