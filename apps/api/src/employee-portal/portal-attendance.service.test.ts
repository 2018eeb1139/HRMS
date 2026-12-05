import { describe, expect, it, vi } from "vitest";
import { PortalAttendanceService } from "./portal-attendance.service";

describe("PortalAttendanceService", () => {
  it("calculates worked hours rounded to quarter hours", () => {
    const svc = new PortalAttendanceService({} as never);
    const checkIn = new Date("2026-06-01T03:00:00.000Z");
    const checkOut = new Date("2026-06-01T12:30:00.000Z");
    expect(svc.calcWorkedHours(checkIn, checkOut)).toBe(9.5);
  });

  it("records first check-in on login and updates lastLoginAt", async () => {
    const prisma = {
      user: { update: vi.fn().mockResolvedValue({}) },
      employee: {
        findUnique: vi.fn().mockResolvedValue({ id: "emp-1" }),
      },
      employeeAttendance: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({}),
      },
    };
    const svc = new PortalAttendanceService(prisma as never);
    await svc.recordPortalLogin("user-1");
    expect(prisma.user.update).toHaveBeenCalled();
    expect(prisma.employeeAttendance.create).toHaveBeenCalled();
  });

  it("records checkout without changing check-in", async () => {
    const checkIn = new Date("2026-06-01T03:00:00.000Z");
    const prisma = {
      employee: {
        findUnique: vi.fn().mockResolvedValue({ id: "emp-1" }),
      },
      employeeAttendance: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          employeeId: "emp-1",
          date: new Date("2026-06-01T00:00:00.000Z"),
          checkIn,
          checkOut: null,
        }),
        update: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: "att-1",
            date: new Date("2026-06-01T00:00:00.000Z"),
            status: "PRESENT",
            checkIn,
            checkOut: data.checkOut,
          }),
        ),
      },
      employeeProject: {
        findFirst: vi.fn().mockResolvedValue({ projectId: "proj-1" }),
      },
      employeeTimesheet: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({}),
      },
    };
    const svc = new PortalAttendanceService(prisma as never);
    const result = await svc.recordPortalCheckout("user-1");
    expect(prisma.employeeAttendance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ checkOut: expect.any(Date) }),
      }),
    );
    expect(result.checkIn).toBe(checkIn.toISOString());
    expect(result.checkOut).not.toBeNull();
  });

  it("does not overwrite an existing check-in on later logins", async () => {
    const prisma = {
      user: { update: vi.fn().mockResolvedValue({}) },
      employee: {
        findUnique: vi.fn().mockResolvedValue({ id: "emp-1" }),
      },
      employeeAttendance: {
        findUnique: vi.fn().mockResolvedValue({
          id: "att-1",
          checkIn: new Date("2026-06-01T03:00:00.000Z"),
        }),
        update: vi.fn(),
        create: vi.fn(),
      },
    };
    const svc = new PortalAttendanceService(prisma as never);
    await svc.recordPortalLogin("user-1");
    expect(prisma.employeeAttendance.update).not.toHaveBeenCalled();
    expect(prisma.employeeAttendance.create).not.toHaveBeenCalled();
  });
});