import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type {
  CreateLeaveRequestInput,
  EmployeePayslipQuery,
  LeaveRequestListQuery,
  ManagerPerformanceFeedbackInput,
  SavePerformanceDraftInput,
  SubmitEmployeeDraftTimesheets,
  SubmitEmployeeTimesheet,
  UpdateEmployeeProfileInput,
  WeeklyTimesheetOverviewQuery,
} from "./employee-portal.schemas";
import {
  assertEmployeeInScope,
  employeeIdScopeFilter,
  employeeRecordScopeFilter,
  employeeScopeFilter,
  resolveLeaveApproachScope,
  resolveTimesheetViewScope,
} from "./employee-hierarchy";
import { EmployeeOnboardingService } from "../employees/employee-onboarding.service";
import { PayslipPdfService } from "./payslip-pdf.service";

@Injectable()
export class EmployeePortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payslipPdf: PayslipPdfService,
    private readonly onboarding: EmployeeOnboardingService,
  ) {}

  private toNumber(value: Prisma.Decimal | number | string | null | undefined): number {
    if (value == null) return 0;
    if (typeof value === "number") return Number(value);
    if (typeof value === "string") return Number(value);
    if (typeof value === "object" && "toNumber" in value) {
      return (value as Prisma.Decimal).toNumber();
    }
    return Number(value);
  }

  private dateOnly(date: string | Date): Date {
    const value = new Date(date);
    return new Date(
      Date.UTC(
        value.getUTCFullYear(),
        value.getUTCMonth(),
        value.getUTCDate(),
      ),
    );
  }

  private expandApprovedLeaveRequest(row: {
    startDate: Date;
    endDate: Date | null;
    durationType: string;
    halfDaySession: string | null;
  }): Array<{
    date: string;
    durationType: "FULL_DAY" | "HALF_DAY";
    halfDaySession: "FIRST_HALF" | "SECOND_HALF" | null;
  }> {
    const start = this.dateOnly(row.startDate);
    const end = this.dateOnly(row.endDate ?? row.startDate);
    const days: Array<{
      date: string;
      durationType: "FULL_DAY" | "HALF_DAY";
      halfDaySession: "FIRST_HALF" | "SECOND_HALF" | null;
    }> = [];
    const cursor = new Date(start);

    while (cursor.getTime() <= end.getTime()) {
      const date = cursor.toISOString().slice(0, 10);
      const singleHalfDay =
        row.durationType === "HALF_DAY" && start.getTime() === end.getTime();
      days.push({
        date,
        durationType: singleHalfDay ? "HALF_DAY" : "FULL_DAY",
        halfDaySession: singleHalfDay
          ? (row.halfDaySession as "FIRST_HALF" | "SECOND_HALF" | null)
          : null,
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return days;
  }

  private readonly employeeProfileSelect = {
    id: true,
    name: true,
    initials: true,
    email: true,
    department: true,
    designation: true,
    joinedDate: true,
    status: true,
    location: true,
    phone: true,
    address: true,
    emergencyContactName: true,
    emergencyContactPhone: true,
    emergencyContactRelationship: true,
    bankAccountHolderName: true,
    bankName: true,
    bankAccountNumber: true,
    bankIfsc: true,
    manager: { select: { name: true } },
    projectAssignments: {
      select: { project: { select: { id: true, name: true } } },
      orderBy: { assignedAt: "asc" as const },
    },
  };

  private serializeEmployeeProfile(
    row: Prisma.EmployeeGetPayload<{ select: typeof this.employeeProfileSelect }>,
  ) {
    return {
      id: row.id,
      name: row.name,
      initials: row.initials,
      email: row.email,
      department: row.department,
      designation: row.designation,
      manager: row.manager?.name ?? null,
      joinedDate: row.joinedDate?.toISOString() ?? null,
      status: row.status,
      location: row.location,
      phone: row.phone,
      address: row.address,
      emergencyContactName: row.emergencyContactName,
      emergencyContactPhone: row.emergencyContactPhone,
      emergencyContactRelationship: row.emergencyContactRelationship,
      bankAccountHolderName: row.bankAccountHolderName,
      bankName: row.bankName,
      bankAccountNumber: row.bankAccountNumber,
      bankIfsc: row.bankIfsc,
      projects: row.projectAssignments.map((item) => item.project),
    };
  }

  async getProfile(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: this.employeeProfileSelect,
    });
    if (!employee) throw new NotFoundException("Employee profile not found");
    return this.serializeEmployeeProfile(employee);
  }

  async updateProfile(userId: string, input: UpdateEmployeeProfileInput) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) throw new NotFoundException("Employee profile not found");

    const updated = await this.prisma.employee.update({
      where: { id: employee.id },
      data: input,
      select: this.employeeProfileSelect,
    });
    return this.serializeEmployeeProfile(updated);
  }

  private async getApprovedLeaveCalendar(employeeId: string) {
    const requests = await this.prisma.leaveRequest.findMany({
      where: { employeeId, status: "APPROVED" },
      select: {
        startDate: true,
        endDate: true,
        durationType: true,
        halfDaySession: true,
      },
    });

    const byDate = new Map<
      string,
      {
        date: string;
        durationType: "FULL_DAY" | "HALF_DAY";
        halfDaySession: "FIRST_HALF" | "SECOND_HALF" | null;
      }
    >();

    for (const request of requests) {
      for (const day of this.expandApprovedLeaveRequest(request)) {
        const existing = byDate.get(day.date);
        if (!existing || day.durationType === "FULL_DAY") {
          byDate.set(day.date, day);
        }
      }
    }

    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  private async syncAttendanceForApprovedLeave(request: {
    employeeId: string;
    startDate: Date;
    endDate: Date | null;
    durationType: string;
    halfDaySession: string | null;
  }) {
    const days = this.expandApprovedLeaveRequest(request);
    for (const day of days) {
      await this.prisma.employeeAttendance.upsert({
        where: {
          employeeId_date: {
            employeeId: request.employeeId,
            date: this.dateOnly(day.date),
          },
        },
        create: {
          employeeId: request.employeeId,
          date: this.dateOnly(day.date),
          status: day.durationType === "HALF_DAY" ? "HALF_DAY" : "ON_LEAVE",
        },
        update: {
          status: day.durationType === "HALF_DAY" ? "HALF_DAY" : "ON_LEAVE",
        },
      });
    }
  }

  /** Past Mon–Fri in the current month with no timesheet row and not on leave. */
  private unloggedPastWeekdaysInMonth(
    loggedDateKeys: Set<string>,
    leaveDateKeys: Set<string>,
    reference = new Date(),
  ): string[] {
    const year = reference.getUTCFullYear();
    const month = reference.getUTCMonth();
    const today = new Date(Date.UTC(year, month, reference.getUTCDate()));
    const unlogged: string[] = [];
    const cursor = new Date(Date.UTC(year, month, 1));

    while (cursor < today) {
      const weekday = cursor.getUTCDay();
      const key = cursor.toISOString().slice(0, 10);
      if (
        weekday >= 1 &&
        weekday <= 5 &&
        !loggedDateKeys.has(key) &&
        !leaveDateKeys.has(key)
      ) {
        unlogged.push(key);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return unlogged;
  }

  private async ensureDefaultLeavePolicies(year: number) {
    const defaults = [
      { leaveType: "CASUAL_LEAVE", annualDays: new Prisma.Decimal("24") },
      { leaveType: "SICK_LEAVE", annualDays: new Prisma.Decimal("6") },
    ] as const;

    for (const policy of defaults) {
      await this.prisma.leavePolicy.upsert({
        where: {
          leaveType_effectiveYear: {
            leaveType: policy.leaveType,
            effectiveYear: year,
          },
        },
        update: {
          annualDays: policy.annualDays,
          isActive: true,
        },
        create: {
          leaveType: policy.leaveType,
          effectiveYear: year,
          annualDays: policy.annualDays,
          isActive: true,
        },
      });
    }
  }

  private leaveRequestOverlap(
    requestStart: Date,
    requestEnd: Date,
    otherStart: Date,
    otherEnd: Date,
  ) {
    return requestStart <= otherEnd && otherStart <= requestEnd;
  }

  private serializeLeaveRequest(row: {
    id: string;
    leaveType: string;
    durationType: string;
    startDate: Date;
    endDate: Date | null;
    halfDaySession: string | null;
    days: Prisma.Decimal | number | string;
    reason: string | null;
    status: string;
    requestedAt: Date;
    approvedBy: { name: string } | null;
    approvedAt: Date | null;
    rejectionReason: string | null;
  }) {
    return {
      id: row.id,
      leaveType: row.leaveType,
      durationType: row.durationType,
      startDate: row.startDate.toISOString().slice(0, 10),
      endDate: row.endDate ? row.endDate.toISOString().slice(0, 10) : null,
      halfDaySession: row.halfDaySession,
      days: this.toNumber(row.days),
      reason: row.reason,
      status: row.status,
      requestedAt: row.requestedAt.toISOString(),
      approvedBy: row.approvedBy?.name ?? null,
      approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
      rejectionReason: row.rejectionReason,
    };
  }

  private async getEmployeeId(userId: string): Promise<string> {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) throw new NotFoundException("Employee profile not found");
    return employee.id;
  }

  async getLeaveBalance(userId: string) {
    const employeeId = await this.getEmployeeId(userId);
    const year = new Date().getFullYear();
    await this.ensureDefaultLeavePolicies(year);

    const policies = await this.prisma.leavePolicy.findMany({
      where: { effectiveYear: year, isActive: true },
      orderBy: { leaveType: "asc" },
    });
    const requests = await this.prisma.leaveRequest.findMany({
      where: {
        employeeId,
        status: { in: ["APPROVED", "PENDING"] },
      },
      select: {
        leaveType: true,
        status: true,
        days: true,
        startDate: true,
        endDate: true,
      },
    });

    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

    const summary = new Map<string, { entitlement: number; approved: number; pending: number; remaining: number }>();
    for (const policy of policies) {
      summary.set(policy.leaveType, {
        entitlement: this.toNumber(policy.annualDays),
        approved: 0,
        pending: 0,
        remaining: this.toNumber(policy.annualDays),
      });
    }

    for (const request of requests) {
      const startDate = this.dateOnly(request.startDate);
      const endDate = request.endDate ? this.dateOnly(request.endDate) : startDate;
      const overlapsCurrentYear = startDate <= yearEnd && endDate >= yearStart;
      if (!overlapsCurrentYear) continue;
      const bucket = summary.get(request.leaveType);
      if (!bucket) continue;
      const days = this.toNumber(request.days);
      if (request.status === "APPROVED") bucket.approved += days;
      else bucket.pending += days;
    }

    for (const bucket of summary.values()) {
      bucket.remaining = Math.max(bucket.entitlement - bucket.approved - bucket.pending, 0);
    }

    const leaveTypes = Object.fromEntries(
      [...summary.entries()].map(([leaveType, value]) => [
        leaveType,
        {
          ...value,
          type: leaveType,
        },
      ]),
    );

    return {
      year,
      leaveTypes,
    };
  }

  async getLeaveRequests(userId: string, filters: Partial<LeaveRequestListQuery> = {}) {
    const employeeId = await this.getEmployeeId(userId);
    const where: Prisma.LeaveRequestWhereInput = {
      employeeId,
    };
    if (filters.status) where.status = filters.status;
    if (filters.fromDate || filters.toDate) {
      where.startDate = {};
      if (filters.fromDate) {
        where.startDate.gte = this.dateOnly(filters.fromDate);
      }
      if (filters.toDate) {
        where.startDate.lte = this.dateOnly(filters.toDate);
      }
    }

    const rows = await this.prisma.leaveRequest.findMany({
      where,
      orderBy: { requestedAt: "desc" },
      include: {
        approvedBy: { select: { name: true } },
      },
    });

    return rows.map((row) => this.serializeLeaveRequest(row));
  }

  async getLeaveRequest(userId: string, requestId: string) {
    const employeeId = await this.getEmployeeId(userId);
    const row = await this.prisma.leaveRequest.findFirst({
      where: { id: requestId, employeeId },
      include: { approvedBy: { select: { name: true } } },
    });
    if (!row) throw new NotFoundException("Leave request not found");
    return this.serializeLeaveRequest(row);
  }

  async createLeaveRequest(userId: string, input: CreateLeaveRequestInput) {
    const employeeId = await this.getEmployeeId(userId);
    const year = new Date(`${input.startDate}T00:00:00.000Z`).getUTCFullYear();
    await this.ensureDefaultLeavePolicies(year);

    const startDate = this.dateOnly(input.startDate);
    const endDate = input.endDate ? this.dateOnly(input.endDate) : startDate;

    if (input.durationType === "HALF_DAY") {
      if (startDate.getTime() !== endDate.getTime()) {
        throw new BadRequestException("Half-day leave must use a single date");
      }
    }

    if (startDate.getTime() > endDate.getTime()) {
      throw new BadRequestException("End date must be on or after the start date");
    }

    const requestedDays =
      input.durationType === "HALF_DAY"
        ? 0.5
        : Math.max(
            1,
            (endDate.getTime() - startDate.getTime()) / 86_400_000 + 1,
          );

    const policy = await this.prisma.leavePolicy.findUnique({
      where: {
        leaveType_effectiveYear: {
          leaveType: input.leaveType,
          effectiveYear: year,
        },
      },
    });

    if (!policy) {
      throw new NotFoundException(`Leave policy for ${input.leaveType} not found`);
    }

    const existingRequests = await this.prisma.leaveRequest.findMany({
      where: {
        employeeId,
        status: { in: ["PENDING", "APPROVED"] },
      },
      select: {
        leaveType: true,
        durationType: true,
        startDate: true,
        endDate: true,
        days: true,
      },
    });

    const requestedDates = new Set<string>();
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      requestedDates.add(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    for (const existing of existingRequests) {
      const existingStart = this.dateOnly(existing.startDate);
      const existingEnd = existing.endDate ? this.dateOnly(existing.endDate) : existingStart;
      const existingDates = new Set<string>();
      const existingCursor = new Date(existingStart);
      while (existingCursor <= existingEnd) {
        existingDates.add(existingCursor.toISOString().slice(0, 10));
        existingCursor.setUTCDate(existingCursor.getUTCDate() + 1);
      }
      const overlap = [...requestedDates].some((value) => existingDates.has(value));
      if (overlap) {
        throw new ConflictException(
          "Leave request overlaps with an existing request for the same employee",
        );
      }
    }

    const requestsForYear = await this.prisma.leaveRequest.findMany({
      where: {
        employeeId,
        status: { in: ["APPROVED", "PENDING"] },
      },
      select: {
        leaveType: true,
        status: true,
        days: true,
        startDate: true,
        endDate: true,
      },
    });

    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

    let approvedUsage = 0;
    let pendingReservations = 0;
    for (const request of requestsForYear) {
      const requestStart = this.dateOnly(request.startDate);
      const requestEnd = request.endDate ? this.dateOnly(request.endDate) : requestStart;
      const overlapsCurrentYear = requestStart <= yearEnd && requestEnd >= yearStart;
      if (!overlapsCurrentYear) continue;
      const value = this.toNumber(request.days);
      if (request.status === "APPROVED") approvedUsage += value;
      else pendingReservations += value;
    }

    const available = this.toNumber(policy.annualDays) - approvedUsage - pendingReservations;
    if (available < requestedDays) {
      throw new ConflictException(
        `Insufficient ${input.leaveType.replace("_", " ").toLowerCase()} balance for this request`,
      );
    }

    const row = await this.prisma.leaveRequest.create({
      data: {
        employeeId,
        leaveType: input.leaveType,
        durationType: input.durationType,
        startDate,
        endDate: input.durationType === "HALF_DAY" ? startDate : endDate,
        halfDaySession: input.durationType === "HALF_DAY" ? input.halfDaySession : null,
        days: new Prisma.Decimal(requestedDays.toString()),
        reason: input.reason?.trim() || null,
        status: "PENDING",
      },
      include: { approvedBy: { select: { name: true } } },
    });

    return this.serializeLeaveRequest(row);
  }

  async cancelLeaveRequest(userId: string, requestId: string) {
    const employeeId = await this.getEmployeeId(userId);
    const existing = await this.prisma.leaveRequest.findFirst({
      where: { id: requestId, employeeId },
      include: { approvedBy: { select: { name: true } } },
    });
    if (!existing) throw new NotFoundException("Leave request not found");
    if (existing.status !== "PENDING") {
      throw new BadRequestException("Only pending leave requests can be cancelled");
    }

    const updated = await this.prisma.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: "CANCELLED",
        approvedById: null,
        approvedAt: null,
        rejectionReason: null,
      },
      include: { approvedBy: { select: { name: true } } },
    });
    return this.serializeLeaveRequest(updated);
  }

  async getApproverLeaveRequests(
    userId: string,
    filters: LeaveRequestListQuery = {},
  ) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    const where: Prisma.LeaveRequestWhereInput = {
      ...employeeScopeFilter(scope),
    };
    if (filters.status) where.status = filters.status;
    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.fromDate || filters.toDate) {
      where.startDate = {};
      if (filters.fromDate) where.startDate.gte = this.dateOnly(filters.fromDate);
      if (filters.toDate) where.startDate.lte = this.dateOnly(filters.toDate);
    }

    const rows = await this.prisma.leaveRequest.findMany({
      where,
      orderBy: { requestedAt: "desc" },
      include: {
        employee: { select: { id: true, name: true, email: true } },
        approvedBy: { select: { name: true } },
      },
    });

    return rows.map((row) => ({
      ...this.serializeLeaveRequest({
        ...row,
        approvedBy: row.approvedBy,
      }),
      employee: row.employee,
    }));
  }

  async getApproverLeaveRequest(userId: string, requestId: string) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    const row = await this.prisma.leaveRequest.findUnique({
      where: { id: requestId },
      include: {
        employee: { select: { id: true, name: true, email: true } },
        approvedBy: { select: { name: true } },
      },
    });
    if (!row) throw new NotFoundException("Leave request not found");
    assertEmployeeInScope(scope, row.employeeId);
    return {
      ...this.serializeLeaveRequest({
        ...row,
        approvedBy: row.approvedBy,
      }),
      employee: row.employee,
    };
  }

  async approveLeaveRequest(userId: string, requestId: string) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id: requestId },
      include: { approvedBy: { select: { name: true } } },
    });
    if (!request) throw new NotFoundException("Leave request not found");
    assertEmployeeInScope(scope, request.employeeId);
    if (request.status !== "PENDING") {
      throw new BadRequestException("Only pending leave requests can be approved");
    }

    const updated = await this.prisma.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: "APPROVED",
        approvedById: userId,
        approvedAt: new Date(),
        rejectionReason: null,
      },
      include: { approvedBy: { select: { name: true } } },
    });
    await this.syncAttendanceForApprovedLeave(updated);
    return this.serializeLeaveRequest(updated);
  }

  async rejectLeaveRequest(
    userId: string,
    requestId: string,
    payload: { reason?: string },
  ) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    const request = await this.prisma.leaveRequest.findUnique({
      where: { id: requestId },
      include: { approvedBy: { select: { name: true } } },
    });
    if (!request) throw new NotFoundException("Leave request not found");
    assertEmployeeInScope(scope, request.employeeId);
    if (request.status !== "PENDING") {
      throw new BadRequestException("Only pending leave requests can be rejected");
    }

    const updated = await this.prisma.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        approvedById: userId,
        approvedAt: new Date(),
        rejectionReason: payload.reason?.trim() || null,
      },
      include: { approvedBy: { select: { name: true } } },
    });
    return this.serializeLeaveRequest(updated);
  }

  async getUpcomingHolidays() {
    const now = new Date();
    const start = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    );
    const endExclusive = new Date(
      Date.UTC(now.getFullYear(), now.getMonth() + 2, 1),
    );
    const holidays = await this.prisma.holiday.findMany({
      where: { date: { gte: start, lt: endExclusive } },
      orderBy: { date: "asc" },
    });

    return holidays.map((holiday) => ({
      id: holiday.id,
      name: holiday.holiday,
      date: holiday.date.toISOString().slice(0, 10),
      type: holiday.type,
      day: holiday.day,
    }));
  }

  async getAssignedProjects(userId: string) {
    const employeeId = await this.getEmployeeId(userId);
    const assignments = await this.prisma.employeeProject.findMany({
      where: { employeeId },
      select: {
        project: {
          select: { id: true, name: true, status: true },
        },
      },
      orderBy: { assignedAt: "desc" },
    });
    return assignments.map(({ project }) => project);
  }

  async getTimesheets(userId: string) {
    const employeeId = await this.getEmployeeId(userId);
    const [entries, leaveDays] = await Promise.all([
      this.prisma.employeeTimesheet.findMany({
        where: { employeeId },
        include: { project: { select: { id: true, name: true } } },
        orderBy: [{ workDate: "desc" }, { weekStart: "desc" }],
      }),
      this.getApprovedLeaveCalendar(employeeId),
    ]);
    return {
      entries,
      leaveDays,
      leaveDates: leaveDays
        .filter((day) => day.durationType === "FULL_DAY")
        .map((day) => day.date),
    };
  }

  async generatePayslip(userId: string, input: EmployeePayslipQuery) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: {
        id: true,
        name: true,
        designation: true,
        joinedDate: true,
      },
    });
    if (!employee) throw new NotFoundException("Employee profile not found");

    return this.payslipPdf.render({
      ...input,
      employeeId: employee.id,
      employeeName: employee.name,
      designation: employee.designation,
      joinedDate: employee.joinedDate,
    });
  }

  async submitTimesheets(userId: string, input: SubmitEmployeeTimesheet) {
    const employeeId = await this.getEmployeeId(userId);
    const today = new Date();
    const todayDate = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
    );
    const dates = input.entries.map((entry) => new Date(`${entry.date}T00:00:00.000Z`));
    if (dates.some((date) => date >= todayDate)) {
      throw new BadRequestException(
        "Timesheets can only be submitted for past dates",
      );
    }

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const assignment = await transaction.employeeProject.findUnique({
          where: {
            employeeId_projectId: { employeeId, projectId: input.projectId },
          },
          select: { projectId: true },
        });
        if (!assignment) {
          throw new ForbiddenException("You are not assigned to this project");
        }

        const leaveDays = await transaction.employeeAttendance.findMany({
          where: {
            employeeId,
            status: "ON_LEAVE",
            date: { in: dates },
          },
          select: { date: true },
        });
        if (leaveDays.length) {
          throw new ConflictException(
            "Timesheets cannot be submitted for leave dates",
          );
        }

        const existing = await transaction.employeeTimesheet.findMany({
          where: {
            employeeId,
            projectId: input.projectId,
            workDate: { in: dates },
          },
          select: { workDate: true },
        });
        if (existing.length) {
          const duplicateDate = existing[0].workDate
            ?.toISOString()
            .slice(0, 10);
          throw new ConflictException(
            `A timesheet already exists for ${duplicateDate ?? "a selected date"} and project`,
          );
        }

        const description = input.description?.trim() || null;
        const entries = await Promise.all(
          input.entries.map(({ date, hours }) => {
            const workDate = new Date(`${date}T00:00:00.000Z`);
            const weekStart = new Date(workDate);
            const dayOfWeek = (weekStart.getUTCDay() + 6) % 7;
            weekStart.setUTCDate(weekStart.getUTCDate() - dayOfWeek);
            return transaction.employeeTimesheet.create({
              data: {
                employeeId,
                projectId: input.projectId,
                workDate,
                weekStart,
                hours,
                status: input.status,
                description,
              },
              include: { project: { select: { id: true, name: true } } },
            });
          }),
        );
        return entries;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "A timesheet already exists for a selected date and project",
        );
      }
      throw error;
    }
  }

  async submitDraftTimesheets(
    userId: string,
    input: SubmitEmployeeDraftTimesheets,
  ) {
    const employeeId = await this.getEmployeeId(userId);
    const assignment = await this.prisma.employeeProject.findUnique({
      where: {
        employeeId_projectId: { employeeId, projectId: input.projectId },
      },
      select: { projectId: true },
    });
    if (!assignment) {
      throw new ForbiddenException("You are not assigned to this project");
    }

    return this.prisma.employeeTimesheet.updateMany({
      where: {
        employeeId,
        projectId: input.projectId,
        status: "DRAFT",
        workDate: {
          gte: new Date(`${input.startDate}T00:00:00.000Z`),
          lte: new Date(`${input.endDate}T23:59:59.999Z`),
        },
      },
      data: { status: "SUBMITTED" },
    });
  }

  async getDashboard(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      include: {
        manager: { select: { name: true, designation: true } },
        onboardingDocuments: { select: { kind: true } },
        attendance: { orderBy: { date: "desc" }, take: 5 },
        leaveBalance: true,
        timesheets: {
          orderBy: [{ workDate: "desc" }, { weekStart: "desc" }],
          take: 5,
        },
        holidays: {
          where: { date: { gte: new Date() } },
          orderBy: { date: "asc" },
          take: 5,
        },
        announcements: { orderBy: { publishedAt: "desc" }, take: 5 },
      },
    });

    if (!employee) throw new NotFoundException("Employee profile not found");

    const onboardingProgress = this.onboarding.computeProgress({
      phone: employee.phone,
      emergencyContactName: employee.emergencyContactName,
      emergencyContactPhone: employee.emergencyContactPhone,
      policiesAcknowledgedAt: employee.policiesAcknowledgedAt,
      companyOverviewAcknowledgedAt: employee.companyOverviewAcknowledgedAt,
      onboardingDocuments: employee.onboardingDocuments,
    });

    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );

    const [draftTimesheets, pendingDraftCount, monthTimesheets, leaveInMonth] =
      await Promise.all([
        this.prisma.employeeTimesheet.findMany({
          where: { employeeId: employee.id, status: "DRAFT" },
          orderBy: [{ workDate: "desc" }, { weekStart: "desc" }],
        }),
        this.prisma.employeeTimesheet.count({
          where: { employeeId: employee.id, status: "DRAFT" },
        }),
        this.prisma.employeeTimesheet.findMany({
          where: {
            employeeId: employee.id,
            workDate: { gte: monthStart, lt: todayStart },
          },
          select: { workDate: true },
        }),
        this.prisma.employeeAttendance.findMany({
          where: {
            employeeId: employee.id,
            status: "ON_LEAVE",
            date: { gte: monthStart, lt: todayStart },
          },
          select: { date: true },
        }),
      ]);

    const loggedDateKeys = new Set(
      monthTimesheets
        .map((entry) => entry.workDate?.toISOString().slice(0, 10))
        .filter((value): value is string => Boolean(value)),
    );
    const leaveDateKeys = new Set(
      leaveInMonth.map((entry) => entry.date.toISOString().slice(0, 10)),
    );
    const unloggedDays = this.unloggedPastWeekdaysInMonth(
      loggedDateKeys,
      leaveDateKeys,
      now,
    );

    const pendingActions = [
      ...unloggedDays
        .slice()
        .reverse()
        .map((day) => ({
          type: "TIMESHEET",
          label: `Log timesheet for ${day}`,
          href: "/employee/attendance",
        })),
      ...draftTimesheets.map((timesheet) => {
        const day = (timesheet.workDate ?? timesheet.weekStart)
          .toISOString()
          .slice(0, 10);
        return {
          type: "TIMESHEET",
          label: `Submit draft for ${day}`,
          href: "/employee/attendance",
        };
      }),
      ...(!employee.emergencyContactName
        ? [
            {
              type: "PROFILE",
              label: "Add an emergency contact",
              href: "/employee/profile",
            },
          ]
        : []),
      ...(!onboardingProgress.complete
        ? [
            {
              type: "ONBOARDING",
              label: "Complete your onboarding checklist",
              href: "/employee/onboarding",
            },
          ]
        : []),
    ];

    return {
      profile: {
        id: employee.id,
        name: employee.name,
        initials: employee.initials,
        email: employee.email,
        department: employee.department,
        designation: employee.designation,
        manager: employee.manager?.name ?? null,
        managerDesignation: employee.manager?.designation ?? null,
        joinedDate: employee.joinedDate,
        status: employee.status,
        location: employee.location,
      },
      attendance: {
        today: employee.attendance[0] ?? null,
        recent: employee.attendance,
      },
      leave: employee.leaveBalance,
      timesheets: {
        recent: employee.timesheets,
        pendingCount: unloggedDays.length,
        draftCount: pendingDraftCount,
      },
      performance: {
        status: employee.performanceStatus,
        reviewDueAt: employee.reviewDueAt,
        goals: employee.goals,
      },
      onboarding: onboardingProgress,
      pendingActions,
      holidays: employee.holidays,
      announcements: employee.announcements,
    };
  }

  private parsePerformanceGoals(raw: unknown) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object",
      )
      .map((item) => ({
        id: String(item.id ?? ""),
        title: String(item.title ?? ""),
        update: String(item.update ?? ""),
      }))
      .filter((goal) => goal.id.length > 0);
  }

  private parseSelfAssessmentRecord(raw: unknown) {
    if (!raw || typeof raw !== "object") {
      return {
        achievement: "",
        challenge: "",
        improvement: "",
        journeyStep: 1 as const,
        savedAt: null as string | null,
        submittedAt: null as string | null,
      };
    }
    const record = raw as Record<string, unknown>;
    const step = record.journeyStep;
    const journeyStep =
      step === 1 || step === 2 || step === 3 ? step : (1 as const);
    return {
      achievement:
        typeof record.achievement === "string" ? record.achievement : "",
      challenge: typeof record.challenge === "string" ? record.challenge : "",
      improvement:
        typeof record.improvement === "string" ? record.improvement : "",
      journeyStep,
      savedAt: typeof record.savedAt === "string" ? record.savedAt : null,
      submittedAt:
        typeof record.submittedAt === "string" ? record.submittedAt : null,
    };
  }

  private parseManagerFeedbackRecord(raw: unknown) {
    if (!raw || typeof raw !== "object") {
      return {
        feedback: "",
        rating: null as number | null,
        savedAt: null as string | null,
        completedAt: null as string | null,
      };
    }
    const record = raw as Record<string, unknown>;
    const rating =
      typeof record.rating === "number" &&
      Number.isInteger(record.rating) &&
      record.rating >= 1 &&
      record.rating <= 5
        ? record.rating
        : null;
    return {
      feedback: typeof record.feedback === "string" ? record.feedback : "",
      rating,
      savedAt: typeof record.savedAt === "string" ? record.savedAt : null,
      completedAt:
        typeof record.completedAt === "string" ? record.completedAt : null,
    };
  }

  private serializePerformanceReview(employee: {
    goals: unknown;
    selfAssessment: unknown;
    managerFeedback: unknown;
    reviewDueAt: Date | null;
    performanceStatus: string;
    manager: { name: string; designation: string | null } | null;
  }) {
    const assessment = this.parseSelfAssessmentRecord(employee.selfAssessment);
    const managerFeedback = this.parseManagerFeedbackRecord(
      employee.managerFeedback,
    );
    const status = employee.performanceStatus;
    return {
      cycleLabel: "Q1 2025",
      reviewDueAt: employee.reviewDueAt?.toISOString() ?? null,
      performanceStatus: status,
      submitted: status === "SUBMITTED" || status === "COMPLETED",
      journeyStep: assessment.journeyStep,
      goals: this.parsePerformanceGoals(employee.goals),
      selfAssessment: {
        achievement: assessment.achievement,
        challenge: assessment.challenge,
        improvement: assessment.improvement,
      },
      lastSavedAt: assessment.savedAt,
      submittedAt: assessment.submittedAt,
      reviewer: employee.manager
        ? {
            name: employee.manager.name,
            role: employee.manager.designation ?? "Manager",
          }
        : null,
      managerFeedback:
        status === "COMPLETED"
          ? {
              feedback: managerFeedback.feedback,
              rating: managerFeedback.rating,
              completedAt: managerFeedback.completedAt,
            }
          : null,
    };
  }

  private performanceReviewSelect = {
    goals: true,
    selfAssessment: true,
    managerFeedback: true,
    reviewDueAt: true,
    performanceStatus: true,
    manager: { select: { name: true, designation: true } },
  } as const;

  async getPerformanceReview(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: this.performanceReviewSelect,
    });
    if (!employee) throw new NotFoundException("Employee profile not found");
    return this.serializePerformanceReview(employee);
  }

  async savePerformanceDraft(userId: string, input: SavePerformanceDraftInput) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true, performanceStatus: true },
    });
    if (!employee) throw new NotFoundException("Employee profile not found");
    if (
      employee.performanceStatus === "SUBMITTED" ||
      employee.performanceStatus === "COMPLETED"
    ) {
      throw new BadRequestException(
        "This review has been submitted and can no longer be edited",
      );
    }

    const savedAt = new Date().toISOString();
    const updated = await this.prisma.employee.update({
      where: { id: employee.id },
      data: {
        goals: input.goals,
        selfAssessment: {
          ...input.selfAssessment,
          journeyStep: input.journeyStep,
          savedAt,
        },
        performanceStatus: "IN_PROGRESS",
      },
      select: this.performanceReviewSelect,
    });

    return this.serializePerformanceReview(updated);
  }

  async submitPerformanceReview(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: {
        id: true,
        goals: true,
        selfAssessment: true,
        managerId: true,
        performanceStatus: true,
      },
    });
    if (!employee) throw new NotFoundException("Employee profile not found");
    if (!employee.managerId) {
      throw new BadRequestException(
        "Assign a reporting manager on your profile before submitting",
      );
    }
    if (
      employee.performanceStatus === "SUBMITTED" ||
      employee.performanceStatus === "COMPLETED"
    ) {
      throw new BadRequestException("This review has already been submitted");
    }

    const goals = this.parsePerformanceGoals(employee.goals);
    const completeGoals = goals.filter(
      (goal) => goal.title.trim().length > 0 && goal.update.trim().length > 0,
    );
    if (completeGoals.length < 3) {
      throw new BadRequestException("At least three completed goals are required");
    }

    const assessment = this.parseSelfAssessmentRecord(employee.selfAssessment);
    if (
      !assessment.achievement.trim() ||
      !assessment.challenge.trim() ||
      !assessment.improvement.trim()
    ) {
      throw new BadRequestException(
        "Complete your self-assessment before submitting",
      );
    }

    const submittedAt = new Date().toISOString();
    const updated = await this.prisma.employee.update({
      where: { id: employee.id },
      data: {
        performanceStatus: "SUBMITTED",
        selfAssessment: {
          achievement: assessment.achievement,
          challenge: assessment.challenge,
          improvement: assessment.improvement,
          journeyStep: 3,
          savedAt: assessment.savedAt ?? submittedAt,
          submittedAt,
        },
      },
      select: this.performanceReviewSelect,
    });
    return this.serializePerformanceReview(updated);
  }

  async getManagerCapabilities(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        employeeProfile: {
          select: {
            id: true,
            _count: { select: { directReports: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException("User not found");

    const directReportCount =
      user.employeeProfile?._count.directReports ?? 0;
    const isPeopleManager = directReportCount > 0;
    const isOrgLeaveApprover =
      user.role === "HR" || user.role === "ADMIN";

    let pendingLeaveCount = 0;
    let pendingPerformanceCount = 0;
    let pendingResignationCount = 0;

    const pendingResignationWhere = {
      submittedByEmployeeAt: { not: null },
      managerApprovalReceived: false,
      settlementStatus: "NOT_STARTED" as const,
    };

    if (isOrgLeaveApprover) {
      pendingLeaveCount = await this.prisma.leaveRequest.count({
        where: { status: "PENDING" },
      });
      pendingResignationCount = await this.prisma.offboarding.count({
        where: pendingResignationWhere,
      });
    } else if (user.employeeProfile?.id) {
      const reportIds = await this.prisma.employee.findMany({
        where: { managerId: user.employeeProfile.id },
        select: { id: true },
      });
      const ids = reportIds.map((row) => row.id);
      if (ids.length > 0) {
        [pendingLeaveCount, pendingPerformanceCount, pendingResignationCount] =
          await Promise.all([
            this.prisma.leaveRequest.count({
              where: { status: "PENDING", employeeId: { in: ids } },
            }),
            this.prisma.employee.count({
              where: { id: { in: ids }, performanceStatus: "SUBMITTED" },
            }),
            this.prisma.offboarding.count({
              where: {
                ...pendingResignationWhere,
                employeeId: { in: ids },
              },
            }),
          ]);
      }
    }

    const canViewTeamTimesheets =
      user.role === "ADMIN" ||
      user.role === "HR" ||
      isPeopleManager;

    return {
      isPeopleManager,
      canApproveLeave: isPeopleManager || isOrgLeaveApprover,
      canReviewPerformance: isPeopleManager,
      canReviewResignations: isPeopleManager || isOrgLeaveApprover,
      canViewTeamTimesheets,
      directReportCount,
      pendingLeaveCount,
      pendingPerformanceCount,
      pendingResignationCount,
    };
  }

  private async buildTeamTreeNode(employeeId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        name: true,
        initials: true,
        email: true,
        department: true,
        designation: true,
        status: true,
      },
    });
    if (!employee) throw new NotFoundException("Employee not found");

    const reportRows = await this.prisma.employee.findMany({
      where: { managerId: employeeId },
      select: { id: true },
      orderBy: { name: "asc" },
    });
    const children = await Promise.all(
      reportRows.map((row) => this.buildTeamTreeNode(row.id)),
    );

    return { ...employee, children };
  }

  async getTeamTree(userId: string) {
    const manager = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!manager) throw new NotFoundException("Employee profile not found");

    const reportCount = await this.prisma.employee.count({
      where: { managerId: manager.id },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    const orgLead = user?.role === "ADMIN" || user?.role === "HR";

    if (reportCount === 0 && !orgLead) {
      throw new ForbiddenException(
        "You do not have any direct reports to show on the org chart",
      );
    }

    if (reportCount === 0 && orgLead) {
      const employee = await this.prisma.employee.findUnique({
        where: { id: manager.id },
        select: {
          id: true,
          name: true,
          initials: true,
          email: true,
          department: true,
          designation: true,
          status: true,
        },
      });
      if (!employee) throw new NotFoundException("Employee profile not found");
      return { ...employee, children: [] };
    }

    return this.buildTeamTreeNode(manager.id);
  }

  async getTeamPerformanceReviews(userId: string) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    const where: Prisma.EmployeeWhereInput = {
      id: {
        in: scope.employeeIds.length > 0 ? scope.employeeIds : ["__none__"],
      },
      performanceStatus: { in: ["SUBMITTED", "COMPLETED"] },
    };

    const rows = await this.prisma.employee.findMany({
      where,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        designation: true,
        performanceStatus: true,
        reviewDueAt: true,
        selfAssessment: true,
        managerFeedback: true,
      },
    });

    return rows.map((row) => {
      const assessment = this.parseSelfAssessmentRecord(row.selfAssessment);
      const feedback = this.parseManagerFeedbackRecord(row.managerFeedback);
      return {
        employeeId: row.id,
        name: row.name,
        email: row.email,
        department: row.department,
        designation: row.designation,
        performanceStatus: row.performanceStatus,
        reviewDueAt: row.reviewDueAt?.toISOString() ?? null,
        submittedAt: assessment.submittedAt,
        managerFeedbackDraft: feedback.feedback
          ? {
              feedback: feedback.feedback,
              rating: feedback.rating,
            }
          : null,
      };
    });
  }

  async getTeamPerformanceReview(userId: string, employeeId: string) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    assertEmployeeInScope(scope, employeeId);

    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        designation: true,
        goals: true,
        selfAssessment: true,
        managerFeedback: true,
        performanceStatus: true,
        reviewDueAt: true,
      },
    });
    if (!employee) throw new NotFoundException("Employee not found");

    return {
      employeeId: employee.id,
      name: employee.name,
      email: employee.email,
      department: employee.department,
      designation: employee.designation,
      cycleLabel: "Q1 2025",
      reviewDueAt: employee.reviewDueAt?.toISOString() ?? null,
      performanceStatus: employee.performanceStatus,
      goals: this.parsePerformanceGoals(employee.goals),
      selfAssessment: this.parseSelfAssessmentRecord(employee.selfAssessment),
      managerFeedback: this.parseManagerFeedbackRecord(employee.managerFeedback),
    };
  }

  async saveManagerPerformanceFeedback(
    userId: string,
    employeeId: string,
    input: ManagerPerformanceFeedbackInput,
  ) {
    const scope = await resolveLeaveApproachScope(this.prisma, userId);
    assertEmployeeInScope(scope, employeeId);

    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { performanceStatus: true },
    });
    if (!employee) throw new NotFoundException("Employee not found");
    if (employee.performanceStatus === "COMPLETED") {
      throw new BadRequestException(
        "This performance review has already been completed",
      );
    }
    if (employee.performanceStatus !== "SUBMITTED") {
      throw new BadRequestException(
        "Performance review is not awaiting manager feedback",
      );
    }

    const savedAt = new Date().toISOString();
    const feedbackPayload = {
      feedback: input.feedback,
      rating: input.rating,
      savedAt,
      completedAt: input.complete ? savedAt : null,
    };

    const updated = await this.prisma.employee.update({
      where: { id: employeeId },
      data: {
        managerFeedback: feedbackPayload,
        performanceStatus: input.complete ? "COMPLETED" : "SUBMITTED",
      },
      select: { id: true, performanceStatus: true, managerFeedback: true },
    });

    return {
      employeeId: updated.id,
      performanceStatus: updated.performanceStatus,
      managerFeedback: this.parseManagerFeedbackRecord(updated.managerFeedback),
    };
  }

  private utcWeekRange(weekStart: string) {
    const start = new Date(`${weekStart}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    return {
      start,
      end,
      weekEnd: end.toISOString().slice(0, 10),
    };
  }

  async getWeeklyTimesheetOverview(
    userId: string,
    query: WeeklyTimesheetOverviewQuery,
  ) {
    const scope = await resolveTimesheetViewScope(this.prisma, userId);
    const { start, end, weekEnd } = this.utcWeekRange(query.weekStart);

    if (scope.kind === "reports" && scope.employeeIds.length === 0) {
      return {
        weekStart: query.weekStart,
        weekEnd,
        scope: scope.kind,
        projects: [],
        employees: [],
        summary: {
          employeeCount: 0,
          loggedEmployeeCount: 0,
          totalHours: 0,
        },
      };
    }
    const employeeWhere: Prisma.EmployeeWhereInput = {
      status: "ACTIVE",
      ...employeeRecordScopeFilter(scope),
    };

    const [employees, timesheetRows] = await Promise.all([
      this.prisma.employee.findMany({
        where: employeeWhere,
        select: {
          id: true,
          name: true,
          department: true,
          designation: true,
        },
        orderBy: { name: "asc" },
      }),
      this.prisma.employeeTimesheet.findMany({
        where: {
          ...employeeIdScopeFilter(scope),
          workDate: { gte: start, lte: end },
        },
        select: {
          employeeId: true,
          projectId: true,
          hours: true,
          status: true,
          project: { select: { id: true, name: true } },
        },
      }),
    ]);

    const hoursByEmployeeProject = new Map<
      string,
      Map<string, { projectId: string | null; projectName: string; hours: number }>
    >();

    for (const row of timesheetRows) {
      const projectKey = row.projectId ?? "__unassigned__";
      const projectName = row.project?.name ?? "Unassigned";
      const hours = Number(row.hours);
      if (!hoursByEmployeeProject.has(row.employeeId)) {
        hoursByEmployeeProject.set(row.employeeId, new Map());
      }
      const projectMap = hoursByEmployeeProject.get(row.employeeId)!;
      const existing = projectMap.get(projectKey) ?? {
        projectId: row.projectId,
        projectName,
        hours: 0,
      };
      existing.hours += hours;
      projectMap.set(projectKey, existing);
    }

    const projectNames = new Map<string, string>();
    for (const row of timesheetRows) {
      const key = row.projectId ?? "__unassigned__";
      projectNames.set(key, row.project?.name ?? "Unassigned");
    }
    const projects = [...projectNames.entries()]
      .map(([id, name]) => ({
        id: id === "__unassigned__" ? null : id,
        name,
      }))
      .sort((left, right) => left.name.localeCompare(right.name));

    const employeeRows = employees.map((employee) => {
      const projectMap = hoursByEmployeeProject.get(employee.id);
      const projectBreakdown = projectMap
        ? [...projectMap.values()].sort((left, right) =>
            left.projectName.localeCompare(right.projectName),
          )
        : [];
      const totalHours = projectBreakdown.reduce(
        (sum, project) => sum + project.hours,
        0,
      );
      const hoursByProjectId: Record<string, number> = {};
      for (const project of projectBreakdown) {
        const key = project.projectId ?? "__unassigned__";
        hoursByProjectId[key] = project.hours;
      }
      return {
        ...employee,
        totalHours,
        projects: projectBreakdown,
        hoursByProjectId,
      };
    });

    return {
      weekStart: query.weekStart,
      weekEnd,
      scope: scope.kind,
      projects,
      employees: employeeRows,
      summary: {
        employeeCount: employeeRows.length,
        loggedEmployeeCount: employeeRows.filter((row) => row.totalHours > 0)
          .length,
        totalHours: employeeRows.reduce((sum, row) => sum + row.totalHours, 0),
      },
    };
  }
}
