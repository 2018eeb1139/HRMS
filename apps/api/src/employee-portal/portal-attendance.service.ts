import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export const AUTO_TIMESHEET_DESC = "[Auto] Portal attendance";
export const MIN_PORTAL_WORK_HOURS = 8;

const DEFAULT_ATTENDANCE_TZ =
  process.env.ATTENDANCE_TIMEZONE ?? "Asia/Kolkata";

@Injectable()
export class PortalAttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  /** Calendar day for attendance (default Asia/Kolkata). */
  attendanceCalendarDate(now = new Date()): Date {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: DEFAULT_ATTENDANCE_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === "year")?.value);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    return new Date(Date.UTC(year, month - 1, day));
  }

  weekStartFromWorkDate(workDate: Date): Date {
    const weekStart = new Date(workDate);
    const dayOfWeek = (weekStart.getUTCDay() + 6) % 7;
    weekStart.setUTCDate(weekStart.getUTCDate() - dayOfWeek);
    return weekStart;
  }

  calcWorkedHours(checkIn: Date, checkOut: Date): number {
    const rawMs = checkOut.getTime() - checkIn.getTime();
    const rawHours = rawMs / (1000 * 60 * 60);
    const clamped = Math.max(0, Math.min(24, rawHours));
    return Math.round(clamped * 4) / 4;
  }

  private async ensureTodayCheckIn(employeeId: string, at: Date): Promise<void> {
    const date = this.attendanceCalendarDate(at);
    const existing = await this.prisma.employeeAttendance.findUnique({
      where: { employeeId_date: { employeeId, date } },
    });

    if (!existing) {
      await this.prisma.employeeAttendance.create({
        data: {
          employeeId,
          date,
          status: "PRESENT",
          checkIn: at,
        },
      });
      return;
    }

    if (!existing.checkIn) {
      await this.prisma.employeeAttendance.update({
        where: { id: existing.id },
        data: { checkIn: at, status: "PRESENT" },
      });
    }
  }

  async recordPortalLogin(userId: string): Promise<void> {
    const now = new Date();
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: now },
    });

    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) return;

    await this.ensureTodayCheckIn(employee.id, now);

    const date = this.attendanceCalendarDate(now);
    const record = await this.prisma.employeeAttendance.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date } },
    });
    if (record?.checkOut) {
      await this.clearTodayCheckout(employee.id, record.id, date);
    }
  }

  async getTodaySession(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) {
      return { active: false as const, reason: "no_employee_profile" as const };
    }

    const now = new Date();
    await this.ensureTodayCheckIn(employee.id, now);

    const date = this.attendanceCalendarDate(now);
    const record = await this.prisma.employeeAttendance.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date } },
    });

    if (!record?.checkIn) {
      return { active: false as const, reason: "no_check_in" as const };
    }

    const hoursSoFar = record.checkOut
      ? this.calcWorkedHours(record.checkIn, record.checkOut)
      : this.calcWorkedHours(record.checkIn, now);

    const base = this.serializeAttendanceRecord(record, now);
    return {
      active: true as const,
      ...base,
      hoursSoFar,
      canCheckout: !record.checkOut,
      canReopen: Boolean(record.checkOut),
      meetsMinimumSoFar: hoursSoFar >= MIN_PORTAL_WORK_HOURS,
    };
  }

  async recordPortalCheckout(userId: string) {
    const now = new Date();
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) {
      throw new NotFoundException("Employee profile not found");
    }

    const date = this.attendanceCalendarDate(now);
    const attendance = await this.prisma.employeeAttendance.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date } },
    });

    if (!attendance?.checkIn) {
      throw new BadRequestException(
        "No check-in recorded for today. Log in to start your session.",
      );
    }
    if (attendance.checkOut) {
      throw new BadRequestException("You have already checked out for today.");
    }

    const updated = await this.prisma.employeeAttendance.update({
      where: { id: attendance.id },
      data: {
        checkOut: now,
        status: "PRESENT",
      },
    });

    await this.syncTimesheetFromAttendance(employee.id, updated);
    return this.serializeAttendanceRecord(updated);
  }

  async reopenTodaySession(userId: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) {
      throw new NotFoundException("Employee profile not found");
    }

    const date = this.attendanceCalendarDate();
    const record = await this.prisma.employeeAttendance.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date } },
    });

    if (!record?.checkIn) {
      throw new BadRequestException("No active check-in for today.");
    }
    if (!record.checkOut) {
      throw new BadRequestException("You are not checked out yet.");
    }

    const updated = await this.clearTodayCheckout(
      employee.id,
      record.id,
      date,
    );
    return this.serializeAttendanceRecord(updated, new Date());
  }

  private async clearTodayCheckout(
    employeeId: string,
    attendanceId: string,
    workDate: Date,
  ) {
    const updated = await this.prisma.employeeAttendance.update({
      where: { id: attendanceId },
      data: { checkOut: null },
    });

    await this.prisma.employeeTimesheet.deleteMany({
      where: {
        employeeId,
        workDate,
        description: { startsWith: AUTO_TIMESHEET_DESC },
      },
    });

    return updated;
  }

  private async syncTimesheetFromAttendance(
    employeeId: string,
    attendance: {
      date: Date;
      checkIn: Date | null;
      checkOut: Date | null;
    },
  ): Promise<void> {
    if (!attendance.checkIn || !attendance.checkOut) return;

    const hours = this.calcWorkedHours(attendance.checkIn, attendance.checkOut);
    const workDate = attendance.date;
    const weekStart = this.weekStartFromWorkDate(workDate);

    const assignment = await this.prisma.employeeProject.findFirst({
      where: { employeeId },
      orderBy: { assignedAt: "desc" },
      select: { projectId: true },
    });
    if (!assignment) return;

    const existing = await this.prisma.employeeTimesheet.findUnique({
      where: {
        employeeId_projectId_workDate: {
          employeeId,
          projectId: assignment.projectId,
          workDate,
        },
      },
    });

    await this.prisma.employeeTimesheet.upsert({
      where: {
        employeeId_projectId_workDate: {
          employeeId,
          projectId: assignment.projectId,
          workDate,
        },
      },
      create: {
        employeeId,
        projectId: assignment.projectId,
        workDate,
        weekStart,
        hours,
        status: "SUBMITTED",
        description: AUTO_TIMESHEET_DESC,
      },
      update: {
        hours,
        weekStart,
        description: AUTO_TIMESHEET_DESC,
        status: "SUBMITTED",
      },
    });
  }

  serializeAttendanceRecord(
    record: {
      id: string;
      date: Date;
      status: string;
      checkIn: Date | null;
      checkOut: Date | null;
    },
    asOf = new Date(),
  ) {
    const workedHours =
      record.checkIn && record.checkOut
        ? this.calcWorkedHours(record.checkIn, record.checkOut)
        : null;
    const hoursInProgress =
      record.checkIn && !record.checkOut
        ? this.calcWorkedHours(record.checkIn, asOf)
        : null;
    return {
      id: record.id,
      date: record.date.toISOString().slice(0, 10),
      status: record.status,
      checkIn: record.checkIn?.toISOString() ?? null,
      checkOut: record.checkOut?.toISOString() ?? null,
      workedHours,
      hoursInProgress,
      meetsMinimum:
        workedHours !== null ? workedHours >= MIN_PORTAL_WORK_HOURS : null,
      minimumHours: MIN_PORTAL_WORK_HOURS,
    };
  }

  async listAttendance(userId: string, monthKey: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!employee) {
      throw new NotFoundException("Employee profile not found");
    }

    const [year, month] = monthKey.split("-").map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const records = await this.prisma.employeeAttendance.findMany({
      where: {
        employeeId: employee.id,
        date: { gte: start, lt: end },
      },
      orderBy: { date: "desc" },
    });

    const now = new Date();
    const todayKey = this.attendanceCalendarDate(now).toISOString().slice(0, 10);
    return records.map((record) => {
      const dateKey = record.date.toISOString().slice(0, 10);
      return this.serializeAttendanceRecord(
        record,
        dateKey === todayKey ? now : undefined,
      );
    });
  }
}