import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { EmployeePortalService } from "./employee-portal.service";

const userId = "user-1";
const employeeId = "employee-1";
const projectId = "project-1";

function setup() {
  const transaction = {
    employeeProject: {
      findUnique: vi.fn().mockResolvedValue({ projectId }),
    },
    employeeAttendance: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    employeeTimesheet: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({ id: `entry-${data.workDate.toISOString()}`, ...data }),
      ),
    },
  };
  const prisma = {
    employee: {
      findUnique: vi.fn().mockResolvedValue({ id: employeeId }),
    },
    employeeProject: {
      findUnique: vi.fn().mockResolvedValue({ projectId }),
      findMany: vi.fn().mockResolvedValue([{ project: { id: projectId, name: "Alpha", status: "ACTIVE" } }]),
    },
    employeeAttendance: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockResolvedValue({}),
    },
    leaveRequest: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    employeeTimesheet: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      aggregate: vi.fn().mockResolvedValue({ _sum: { hours: 0 } }),
      updateMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
    holiday: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
  };
  const payslipPdf = { render: vi.fn().mockResolvedValue(Buffer.from("pdf")) };
  const onboarding = {
    computeProgress: vi.fn().mockReturnValue({
      complete: false,
      completedCount: 0,
      totalCount: 3,
      percent: 0,
      tasks: [],
    }),
  };
  const portalAttendance = {
    serializeAttendanceRecord: vi.fn(
      (record: {
        date: Date;
        checkIn: Date | null;
        checkOut: Date | null;
      }) => ({
        id: "att",
        date: record.date.toISOString().slice(0, 10),
        status: "PRESENT",
        checkIn: record.checkIn?.toISOString() ?? null,
        checkOut: record.checkOut?.toISOString() ?? null,
        workedHours: null,
        meetsMinimum: null,
        minimumHours: 8,
      }),
    ),
  };
  return {
    service: new EmployeePortalService(
      prisma as never,
      payslipPdf as never,
      onboarding as never,
      portalAttendance as never,
    ),
    prisma,
    transaction,
    payslipPdf,
  };
}

describe("EmployeePortalService profile", () => {
  it("updates editable personal, emergency, and bank profile fields", async () => {
    const { service, prisma } = setup();
    prisma.employee.findUnique
      .mockResolvedValueOnce({ id: employeeId })
      .mockResolvedValueOnce({
        id: employeeId,
        name: "Aman",
        initials: "AP",
        email: "a@picode.example",
        department: "Engineering",
        designation: "Engineer",
        joinedDate: new Date("2024-01-01"),
        status: "ACTIVE",
        location: "Pune",
        phone: "+91 90000 00000",
        address: "123 Main St",
        emergencyContactName: "Parent",
        emergencyContactPhone: "+91 90000 00001",
        emergencyContactRelationship: "Parent",
        bankAccountHolderName: "Aman",
        bankName: "HDFC",
        bankAccountNumber: "1234567890",
        bankIfsc: "HDFC0001234",
        manager: { name: "Manager" },
        projectAssignments: [],
      });
    prisma.employee.update = vi.fn().mockImplementation(async ({ data }) => ({
      id: employeeId,
      name: "Aman",
      initials: "AP",
      email: "a@picode.example",
      department: "Engineering",
      designation: "Engineer",
      joinedDate: new Date("2024-01-01"),
      status: "ACTIVE",
      manager: { name: "Manager" },
      projectAssignments: [],
      ...data,
    }));

    const result = await service.updateProfile(userId, {
      phone: "+91 90000 00000",
      emergencyContactName: "Parent",
    });

    expect(result.phone).toBe("+91 90000 00000");
    expect(result.emergencyContactName).toBe("Parent");
    expect(prisma.employee.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: employeeId },
        data: {
          phone: "+91 90000 00000",
          emergencyContactName: "Parent",
        },
      }),
    );
  });
});

describe("EmployeePortalService timesheets", () => {
  it("generates a payslip for the authenticated employee profile", async () => {
    const { service, prisma, payslipPdf } = setup();
    prisma.employee.findUnique.mockResolvedValue({
      id: employeeId,
      name: "Aman Pratap Chandra",
      designation: "Full stack Development Senior-2",
      joinedDate: new Date("2026-07-21T00:00:00.000Z"),
    });

    await expect(
      service.generatePayslip(userId, {
        financialYear: "2026-2027",
        month: 9,
      }),
    ).resolves.toEqual(Buffer.from("pdf"));
    expect(prisma.employee.findUnique).toHaveBeenCalledWith({
      where: { userId },
      select: {
        id: true,
        name: true,
        designation: true,
        joinedDate: true,
      },
    });
    expect(payslipPdf.render).toHaveBeenCalledWith({
      financialYear: "2026-2027",
      month: 9,
      employeeId,
      employeeName: "Aman Pratap Chandra",
      designation: "Full stack Development Senior-2",
      joinedDate: new Date("2026-07-21T00:00:00.000Z"),
    });
  });

  it("returns only projects assigned to the employee from the session", async () => {
    const { service, prisma } = setup();
    await expect(service.getAssignedProjects(userId)).resolves.toEqual([
      { id: projectId, name: "Alpha", status: "ACTIVE" },
    ]);
    expect(prisma.employeeProject.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { employeeId } }),
    );
  });

  it("returns only the authenticated employee's timesheets", async () => {
    const { service, prisma } = setup();
    prisma.leaveRequest.findMany.mockResolvedValue([
      {
        startDate: new Date("2026-11-17T00:00:00.000Z"),
        endDate: new Date("2026-11-17T00:00:00.000Z"),
        durationType: "FULL_DAY",
        halfDaySession: null,
      },
    ]);
    const result = await service.getTimesheets(userId);
    expect(prisma.employeeTimesheet.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { employeeId } }),
    );
    expect(result.leaveDays).toEqual([
      {
        date: "2026-11-17",
        durationType: "FULL_DAY",
        halfDaySession: null,
      },
    ]);
    expect(result.leaveDates).toEqual(["2026-11-17"]);
  });

  it("rejects users without an employee profile", async () => {
    const { service, prisma } = setup();
    prisma.employee.findUnique.mockResolvedValue(null);
    await expect(service.getTimesheets(userId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("aggregates month hours on dashboard", async () => {
    const { service, prisma } = setup();
    prisma.employeeTimesheet.aggregate.mockResolvedValue({
      _sum: { hours: 40 },
    });
    prisma.employee.findUnique.mockResolvedValue({
      id: employeeId,
      name: "Aman",
      initials: "AP",
      email: "a@picode.example",
      phone: "1",
      emergencyContactName: "Parent",
      emergencyContactPhone: "2",
      policiesAcknowledgedAt: new Date(),
      companyOverviewAcknowledgedAt: new Date(),
      onboardingDocuments: [],
      manager: null,
      leaveBalance: null,
      timesheets: [],
      holidays: [],
      announcements: [],
      performanceStatus: "NOT_STARTED",
      reviewDueAt: null,
      goals: [],
      department: null,
      designation: null,
      joinedDate: null,
      status: "ACTIVE",
      location: null,
    });
    prisma.employeeAttendance.findUnique.mockResolvedValue(null);
    prisma.employeeAttendance.findMany.mockResolvedValue([]);

    const dashboard = await service.getDashboard(userId);
    expect(dashboard.timesheets.hoursThisMonth).toBe(40);
    expect(
      dashboard.pendingActions.some((action) => action.type === "TIMESHEET"),
    ).toBe(false);
  });

});

describe("EmployeePortalService dashboard", () => {
  it("reminds active sessions to log out instead of manual timesheet tasks", async () => {
    const { service, prisma } = setup();
    prisma.employee.findUnique.mockResolvedValue({
      id: employeeId,
      name: "Evan Employee",
      initials: "EE",
      email: "employee@picode.example",
      phone: "1",
      emergencyContactName: "Emergency Contact",
      emergencyContactPhone: "2",
      policiesAcknowledgedAt: new Date(),
      companyOverviewAcknowledgedAt: new Date(),
      onboardingDocuments: [],
      department: "People",
      designation: "Employee",
      manager: undefined,
      joinedDate: null,
      status: "ACTIVE",
      location: null,
      performanceStatus: "IN_PROGRESS",
      reviewDueAt: null,
      goals: [],
      leaveBalance: null,
      timesheets: [],
      holidays: [],
      announcements: [],
    });
    prisma.employeeTimesheet.aggregate.mockResolvedValue({
      _sum: { hours: 16 },
    });
    prisma.employeeAttendance.findUnique.mockResolvedValue({
      id: "att-1",
      date: new Date(),
      status: "PRESENT",
      checkIn: new Date("2026-11-16T03:00:00.000Z"),
      checkOut: null,
    });
    prisma.employeeAttendance.findMany.mockResolvedValue([]);

    const dashboard = await service.getDashboard(userId);
    expect(dashboard.timesheets.hoursThisMonth).toBe(16);
    expect(
      dashboard.pendingActions.some((action) => action.type === "TIMESHEET"),
    ).toBe(false);
    expect(
      dashboard.pendingActions.some((action) =>
        action.label.includes("Check out"),
      ),
    ).toBe(true);
  });
});

describe("EmployeePortalService performance review", () => {
  it("loads and saves goals with self-assessment draft", async () => {
    const { service, prisma } = setup();
    prisma.employee.findUnique
      .mockResolvedValueOnce({
        goals: [{ id: "g1", title: "Ship faster", update: "Done" }],
        selfAssessment: {
          achievement: "Shipped",
          challenge: "",
          improvement: "",
          journeyStep: 1,
          savedAt: "2026-11-16T00:00:00.000Z",
        },
        managerFeedback: {},
        performanceStatus: "IN_PROGRESS",
        reviewDueAt: new Date("2026-05-30T00:00:00.000Z"),
        manager: { name: "Priya Mehta", designation: "Engineering Manager" },
      })
      .mockResolvedValueOnce({ id: employeeId, performanceStatus: "IN_PROGRESS" })
      .mockResolvedValueOnce({
        goals: [{ id: "g1", title: "Ship faster", update: "Done" }],
        selfAssessment: {
          achievement: "Shipped",
          challenge: "Bandwidth",
          improvement: "Planning",
          journeyStep: 2,
          savedAt: "2026-11-16T10:00:00.000Z",
        },
        managerFeedback: {},
        performanceStatus: "IN_PROGRESS",
        reviewDueAt: new Date("2026-05-30T00:00:00.000Z"),
        manager: { name: "Priya Mehta", designation: "Engineering Manager" },
      });
    prisma.employee.update = vi.fn().mockResolvedValue({
      goals: [{ id: "g1", title: "Ship faster", update: "Done" }],
      selfAssessment: {
        achievement: "Shipped",
        challenge: "Bandwidth",
        improvement: "Planning",
        journeyStep: 2,
        savedAt: "2026-11-16T10:00:00.000Z",
      },
      managerFeedback: {},
      performanceStatus: "IN_PROGRESS",
      reviewDueAt: new Date("2026-05-30T00:00:00.000Z"),
      manager: { name: "Priya Mehta", designation: "Engineering Manager" },
    });

    const loaded = await service.getPerformanceReview(userId);
    expect(loaded.goals).toHaveLength(1);
    expect(loaded.journeyStep).toBe(1);
    expect(loaded.reviewer?.name).toBe("Priya Mehta");

    const saved = await service.savePerformanceDraft(userId, {
      journeyStep: 2,
      goals: [{ id: "g1", title: "Ship faster", update: "Done" }],
      selfAssessment: {
        achievement: "Shipped",
        challenge: "Bandwidth",
        improvement: "Planning",
      },
    });
    expect(saved.journeyStep).toBe(2);
    expect(saved.selfAssessment.challenge).toBe("Bandwidth");
    expect(prisma.employee.update).toHaveBeenCalled();
  });
});

describe("EmployeePortalService team tree", () => {
  it("builds nested tree for managers with direct reports", async () => {
    const { service, prisma } = setup();
    prisma.employee.count = vi.fn().mockResolvedValueOnce(1);
    prisma.employee.findMany = vi.fn();
    prisma.user = { findUnique: vi.fn().mockResolvedValue({ role: "EMPLOYEE" }) };
    prisma.employee.findUnique
      .mockResolvedValueOnce({ id: "mgr-1" })
      .mockResolvedValueOnce({
        id: "mgr-1",
        name: "Maya Patel",
        initials: "MP",
        email: "maya@picode.xyz",
        department: "People",
        designation: "Director",
        status: "ACTIVE",
      });
    prisma.employee.count.mockResolvedValueOnce(1);
    prisma.employee.findMany
      .mockResolvedValueOnce([{ id: "rep-1" }])
      .mockResolvedValueOnce([]);
    prisma.employee.findUnique.mockResolvedValueOnce({
      id: "rep-1",
      name: "Ananya Sharma",
      initials: "AS",
      email: "ananya@picode.xyz",
      department: "People",
      designation: "HRBP",
      status: "ACTIVE",
    });

    const tree = await service.getTeamTree(userId);
    expect(tree.name).toBe("Maya Patel");
    expect(tree.children).toHaveLength(1);
    expect(tree.children[0].name).toBe("Ananya Sharma");
  });
});

describe("EmployeePortalService upcoming holidays", () => {
  it("returns company holidays from today through the end of next month", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-13T12:00:00.000Z"));
    const { service, prisma } = setup();
    prisma.holiday.findMany.mockResolvedValue([
      {
        id: "h1",
        date: new Date("2026-12-25T00:00:00.000Z"),
        holiday: "Christmas Day",
        type: "Company",
        day: "Friday",
      },
    ]);

    await expect(service.getUpcomingHolidays()).resolves.toEqual([
      {
        id: "h1",
        name: "Christmas Day",
        date: "2026-12-25",
        type: "Company",
        day: "Friday",
      },
    ]);
    expect(prisma.holiday.findMany).toHaveBeenCalledWith({
      where: {
        date: {
          gte: new Date("2026-11-13T00:00:00.000Z"),
          lt: new Date("2027-01-01T00:00:00.000Z"),
        },
      },
      orderBy: { date: "asc" },
    });
    vi.useRealTimers();
  });
});
