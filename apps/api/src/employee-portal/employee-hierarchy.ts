import { ForbiddenException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { PrismaService } from "../prisma/prisma.service";

const ORG_WIDE_LEAVE_APPROVER_ROLES = new Set(["ADMIN", "HR"]);

const ORG_WIDE_TIMESHEET_VIEW_ROLES = new Set(["ADMIN", "HR"]);

/** Approval scope: direct reports or org-wide (HR / admin). */
export type ManageScope =
  | { kind: "reports"; employeeIds: string[] }
  | { kind: "organization" };

export async function resolveLeaveApproachScope(
  prisma: PrismaService,
  userId: string,
): Promise<ManageScope> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      employeeProfile: { select: { id: true } },
    },
  });
  if (!user) throw new ForbiddenException("User not found");

  if (ORG_WIDE_LEAVE_APPROVER_ROLES.has(user.role)) {
    return { kind: "organization" };
  }

  const managerEmployeeId = user.employeeProfile?.id;
  if (!managerEmployeeId) {
    return { kind: "reports", employeeIds: [] };
  }

  const reports = await prisma.employee.findMany({
    where: { managerId: managerEmployeeId },
    select: { id: true },
  });
  return {
    kind: "reports",
    employeeIds: reports.map((report) => report.id),
  };
}

export function assertEmployeeInScope(
  scope: ManageScope,
  targetEmployeeId: string,
) {
  if (scope.kind === "organization") return;
  if (!scope.employeeIds.includes(targetEmployeeId)) {
    throw new ForbiddenException(
      "You can only act on behalf of your immediate direct reports",
    );
  }
}

export function employeeScopeFilter(
  scope: ManageScope,
): Prisma.LeaveRequestWhereInput {
  return employeeIdScopeFilter(scope);
}

export async function resolveTimesheetViewScope(
  prisma: PrismaService,
  userId: string,
): Promise<ManageScope> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      employeeProfile: { select: { id: true } },
    },
  });
  if (!user) throw new ForbiddenException("User not found");

  if (ORG_WIDE_TIMESHEET_VIEW_ROLES.has(user.role)) {
    return { kind: "organization" };
  }

  const managerEmployeeId = user.employeeProfile?.id;
  if (!managerEmployeeId) {
    return { kind: "reports", employeeIds: [] };
  }

  const reports = await prisma.employee.findMany({
    where: { managerId: managerEmployeeId },
    select: { id: true },
  });
  return {
    kind: "reports",
    employeeIds: reports.map((report) => report.id),
  };
}

export function employeeIdScopeFilter(
  scope: ManageScope,
): { employeeId?: { in: string[] } } {
  if (scope.kind === "organization") {
    return {};
  }
  if (scope.employeeIds.length === 0) {
    return { employeeId: { in: ["__none__"] } };
  }
  return { employeeId: { in: scope.employeeIds } };
}

/** Same scope as {@link employeeIdScopeFilter}, for `Employee` queries (`id` field). */
export function employeeRecordScopeFilter(
  scope: ManageScope,
): Prisma.EmployeeWhereInput {
  if (scope.kind === "organization") {
    return {};
  }
  if (scope.employeeIds.length === 0) {
    return { id: { in: ["__none__"] } };
  }
  return { id: { in: scope.employeeIds } };
}