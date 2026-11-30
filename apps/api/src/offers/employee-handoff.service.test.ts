import { ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { EmployeeHandoffService } from "./employee-handoff.service";

const joinedOffer = {
  id: "offer-1",
  confirmedJoiningDate: new Date("2026-12-01T00:00:00.000Z"),
  expectedJoiningDate: new Date("2026-11-15T00:00:00.000Z"),
  application: {
    id: "app-1",
    candidate: {
      name: "Jordan Lee",
      email: "jordan.lee@picode.xyz",
      location: "Bengaluru",
    },
    role: {
      id: "role-1",
      title: "Backend Engineer",
      location: "Remote",
      projectId: "proj-1",
      department: { name: "Engineering" },
      project: { id: "proj-1", name: "Alpha" },
      hiringManager: {
        employeeProfile: { id: "mgr-emp-1" },
      },
    },
  },
};

describe("EmployeeHandoffService", () => {
  it("creates user, employee, project assignment, and marks application hired", async () => {
    const employeeCreate = vi.fn().mockResolvedValue({
      id: "emp-1",
      email: "jordan.lee@picode.xyz",
    });
    const prisma = {
      offer: { findUnique: vi.fn().mockResolvedValue(joinedOffer) },
      employee: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: employeeCreate,
      },
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: "user-1",
          email: "jordan.lee@picode.xyz",
          role: "EMPLOYEE",
        }),
      },
      employeeLeaveBalance: { upsert: vi.fn().mockResolvedValue({}) },
      employeeProject: { upsert: vi.fn().mockResolvedValue({}) },
      application: {
        findUnique: vi.fn().mockResolvedValue({
          id: "app-1",
          currentStageId: "stage-offer",
          status: "ACTIVE",
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      pipelineStage: {
        findUnique: vi.fn().mockResolvedValue({ id: "stage-joined", key: "JOINED" }),
      },
      stageTransition: { create: vi.fn().mockResolvedValue({}) },
    };
    const svc = new EmployeeHandoffService(prisma as never);

    await svc.createFromJoinedOffer("offer-1");

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "jordan.lee@picode.xyz",
          role: "EMPLOYEE",
        }),
      }),
    );
    expect(employeeCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          designation: "Backend Engineer",
          department: "Engineering",
          managerId: "mgr-emp-1",
          status: "PROBATION",
        }),
      }),
    );
    expect(prisma.employeeProject.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          employeeId_projectId: { employeeId: "emp-1", projectId: "proj-1" },
        },
      }),
    );
    expect(prisma.application.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "HIRED" }),
      }),
    );
  });

  it("rejects handoff when email belongs to a non-employee user without a profile", async () => {
    const prisma = {
      offer: { findUnique: vi.fn().mockResolvedValue(joinedOffer) },
      employee: { findFirst: vi.fn().mockResolvedValue(null) },
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: "u-hr",
          email: "jordan.lee@picode.xyz",
          role: "HR",
          employeeProfile: null,
        }),
      },
    };
    const svc = new EmployeeHandoffService(prisma as never);

    await expect(svc.createFromJoinedOffer("offer-1")).rejects.toThrow(
      ConflictException,
    );
  });
});