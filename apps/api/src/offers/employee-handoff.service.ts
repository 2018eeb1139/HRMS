import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

type DbClient = PrismaService | Prisma.TransactionClient;

function initialsFromName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

@Injectable()
export class EmployeeHandoffService {
  constructor(private readonly prisma: PrismaService) {}

  async createFromJoinedOffer(offerId: string, db: DbClient = this.prisma) {
    const offer = await db.offer.findUnique({
      where: { id: offerId },
      include: {
        application: {
          include: {
            candidate: true,
            role: {
              include: {
                department: true,
                project: true,
                hiringManager: {
                  include: { employeeProfile: { select: { id: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (!offer) throw new NotFoundException(`Offer ${offerId} not found`);

    const candidate = offer.application.candidate;
    const role = offer.application.role;
    const email = candidate.email?.trim().toLowerCase();
    if (!email) {
      throw new BadRequestException(
        "Candidate email is required before marking joining complete",
      );
    }

    const joinedDate =
      offer.confirmedJoiningDate ??
      offer.expectedJoiningDate ??
      new Date();

    const existingByEmail = await db.employee.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (existingByEmail) {
      await db.employee.update({
        where: { id: existingByEmail.id },
        data: {
          joinedDate,
          status: "ACTIVE",
          designation: role.title,
          department: role.department?.name ?? existingByEmail.department,
          location: candidate.location ?? role.location ?? existingByEmail.location,
        },
      });
      await this.ensureProjectAssignment(
        db,
        existingByEmail.id,
        role.projectId,
      );
      await this.finalizeApplication(db, offer.applicationId);
      return existingByEmail;
    }

    const existingUser = await db.user.findUnique({
      where: { email },
      include: { employeeProfile: true },
    });
    if (existingUser?.employeeProfile) {
      const employee = await db.employee.update({
        where: { id: existingUser.employeeProfile.id },
        data: {
          joinedDate,
          designation: role.title,
          department: role.department?.name ?? undefined,
          location: candidate.location ?? role.location ?? undefined,
          status: "ACTIVE",
        },
      });
      await this.ensureProjectAssignment(db, employee.id, role.projectId);
      await this.finalizeApplication(db, offer.applicationId);
      return employee;
    }
    if (existingUser && existingUser.role !== "EMPLOYEE") {
      throw new ConflictException(
        `Cannot create employee record: ${email} is already a ${existingUser.role} user`,
      );
    }

    const user =
      existingUser ??
      (await db.user.create({
        data: {
          email,
          name: candidate.name,
          role: "EMPLOYEE",
          isActive: true,
        },
      }));

    const managerId = role.hiringManager?.employeeProfile?.id ?? null;

    const employee = await db.employee.create({
      data: {
        userId: user.id,
        name: candidate.name,
        initials: initialsFromName(candidate.name),
        email,
        department: role.department?.name ?? null,
        designation: role.title,
        managerId,
        joinedDate,
        location: candidate.location ?? role.location ?? null,
        status: "PROBATION",
      },
    });

    await db.employeeLeaveBalance.upsert({
      where: { employeeId: employee.id },
      update: {},
      create: {
        employeeId: employee.id,
        annualDays: 0,
        usedDays: 0,
        sickDays: 0,
      },
    });

    await this.ensureProjectAssignment(db, employee.id, role.projectId);
    await this.finalizeApplication(db, offer.applicationId);

    return employee;
  }

  private async ensureProjectAssignment(
    db: DbClient,
    employeeId: string,
    projectId: string | null | undefined,
  ) {
    if (!projectId) return;
    await db.employeeProject.upsert({
      where: {
        employeeId_projectId: { employeeId, projectId },
      },
      create: { employeeId, projectId },
      update: {},
    });
  }

  private async finalizeApplication(db: DbClient, applicationId: string) {
    const application = await db.application.findUnique({
      where: { id: applicationId },
      select: { id: true, currentStageId: true, status: true },
    });
    if (!application) return;

    const joinedStage = await db.pipelineStage.findUnique({
      where: { key: "JOINED" },
    });
    if (!joinedStage) {
      await db.application.update({
        where: { id: applicationId },
        data: { status: "HIRED" },
      });
      return;
    }

    if (application.currentStageId !== joinedStage.id) {
      await db.stageTransition.create({
        data: {
          applicationId,
          fromStageId: application.currentStageId,
          toStageId: joinedStage.id,
        },
      });
    }

    await db.application.update({
      where: { id: applicationId },
      data: {
        currentStageId: joinedStage.id,
        status: "HIRED",
      },
    });
  }
}