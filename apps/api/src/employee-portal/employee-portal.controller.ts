import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  employeeOnboardingDocumentKindSchema,
  ok,
  submitEmployeeReferralSchema,
  submitResignationSchema,
} from "@picode-hr/shared";
import { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { EmployeeOnboardingService } from "../employees/employee-onboarding.service";
import { OffboardingService } from "../offers/offboarding.service";
import { RolesGuard } from "../rbac/roles.guard";
import { Roles } from "../rbac/roles.decorator";
import { EmployeeReferralService } from "../referrals/employee-referral.service";
import { EmployeePortalService } from "./employee-portal.service";
import { PortalAttendanceService } from "./portal-attendance.service";
import {
  createLeaveRequestSchema,
  employeePayslipQuerySchema,
  leaveRequestListQuerySchema,
  managerPerformanceFeedbackSchema,
  savePerformanceDraftSchema,
  updateEmployeeProfileSchema,
  weeklyTimesheetOverviewQuerySchema,
} from "./employee-portal.schemas";

type AuthenticatedRequest = Request & { user: { id: string; role: string } };

@Controller("employee-portal")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("EMPLOYEE", "MANAGER")
export class EmployeePortalController {
  constructor(
    private readonly employeePortal: EmployeePortalService,
    private readonly offboarding: OffboardingService,
    private readonly onboarding: EmployeeOnboardingService,
    private readonly referrals: EmployeeReferralService,
    private readonly portalAttendance: PortalAttendanceService,
  ) {}

  @Get("referrals/open-roles")
  async referralOpenRoles() {
    return ok(await this.referrals.listOpenRolesForReferral());
  }

  @Get("referrals")
  async myReferrals(@Req() request: AuthenticatedRequest) {
    return ok(await this.referrals.listMyReferrals(request.user.id));
  }

  @Post("referrals")
  @UseInterceptors(FileInterceptor("file"))
  async submitReferral(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("A resume file is required");
    }
    const input = submitEmployeeReferralSchema.parse(body);
    return ok(
      await this.referrals.submitReferral(request.user.id, input, {
        buffer: file.buffer,
        originalname: file.originalname,
        mimetype: file.mimetype,
      }),
    );
  }

  @Post("referrals/:id/resume")
  @UseInterceptors(FileInterceptor("file"))
  async uploadReferralResume(
    @Req() request: AuthenticatedRequest,
    @Param("id") referralId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("A resume file is required");
    }
    return ok(
      await this.referrals.uploadReferralResume(request.user.id, referralId, {
        buffer: file.buffer,
        originalname: file.originalname,
        mimetype: file.mimetype,
      }),
    );
  }

  @Get("resignation")
  async resignationStatus(@Req() request: AuthenticatedRequest) {
    return ok(await this.offboarding.getResignationStatus(request.user.id));
  }

  @Post("resignation")
  async submitResignation(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return ok(
      await this.offboarding.submitEmployeeResignation(
        request.user.id,
        submitResignationSchema.parse(body),
      ),
    );
  }

  @Get("onboarding")
  async onboardingChecklist(@Req() request: AuthenticatedRequest) {
    return ok(await this.onboarding.getChecklistForUser(request.user.id));
  }

  @Post("onboarding/documents/:kind")
  @UseInterceptors(FileInterceptor("file"))
  async uploadOnboardingDocument(
    @Req() request: AuthenticatedRequest,
    @Param("kind") kind: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException("A document file is required");
    }
    const parsedKind = employeeOnboardingDocumentKindSchema.parse(kind);
    return ok(
      await this.onboarding.uploadDocument(request.user.id, parsedKind, {
        buffer: file.buffer,
        originalname: file.originalname,
        mimetype: file.mimetype,
      }),
    );
  }

  @Post("onboarding/policies/acknowledge")
  async acknowledgePolicies(@Req() request: AuthenticatedRequest) {
    return ok(await this.onboarding.acknowledgePolicies(request.user.id));
  }

  @Post("onboarding/company-overview/acknowledge")
  async acknowledgeCompanyOverview(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.onboarding.acknowledgeCompanyOverview(request.user.id),
    );
  }

  @Get("profile")
  async profile(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getProfile(request.user.id));
  }

  @Put("profile")
  async updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return ok(
      await this.employeePortal.updateProfile(
        request.user.id,
        updateEmployeeProfileSchema.parse(body),
      ),
    );
  }

  @Get("dashboard")
  async dashboard(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getDashboard(request.user.id));
  }

  @Get("holidays/upcoming")
  async upcomingHolidays() {
    return ok(await this.employeePortal.getUpcomingHolidays());
  }

  @Get("projects")
  @Roles("EMPLOYEE", "MANAGER", "HR")
  async assignedProjects(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getAssignedProjects(request.user.id));
  }

  @Get("timesheets")
  async timesheets(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getTimesheets(request.user.id));
  }

  @Get("attendance/session")
  async attendanceSession(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.portalAttendance.getTodaySession(request.user.id),
    );
  }

  @Post("attendance/checkout")
  async attendanceCheckout(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.portalAttendance.recordPortalCheckout(request.user.id),
    );
  }

  @Post("attendance/reopen")
  async attendanceReopen(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.portalAttendance.reopenTodaySession(request.user.id),
    );
  }

  @Get("attendance")
  async attendance(
    @Req() request: AuthenticatedRequest,
    @Query("month") month?: string,
  ) {
    const monthKey =
      month?.trim() ||
      new Date().toISOString().slice(0, 7);
    return ok(
      await this.portalAttendance.listAttendance(request.user.id, monthKey),
    );
  }

  @Get("payslip.pdf")
  async payslip(
    @Req() request: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    const input = employeePayslipQuerySchema.parse(query);
    const pdf = await this.employeePortal.generatePayslip(
      request.user.id,
      input,
    );
    const startYear = Number(input.financialYear.slice(0, 4));
    const payYear = input.month >= 4 ? startYear : startYear + 1;
    const filename = `payslip-${payYear}-${String(input.month).padStart(2, "0")}.pdf`;
    return new StreamableFile(pdf, {
      type: "application/pdf",
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Get("leave/balance")
  async getLeaveBalance(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getLeaveBalance(request.user.id));
  }

  @Get("leave")
  async getLeaveRequests(
    @Req() request: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    return ok(
      await this.employeePortal.getLeaveRequests(
        request.user.id,
        leaveRequestListQuerySchema.parse(query),
      ),
    );
  }

  @Get("leave/:id")
  async getLeaveRequest(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return ok(await this.employeePortal.getLeaveRequest(request.user.id, id));
  }

  @Post("leave")
  async createLeaveRequest(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return ok(
      await this.employeePortal.createLeaveRequest(
        request.user.id,
        createLeaveRequestSchema.parse(body),
      ),
    );
  }

  @Post("leave/:id/cancel")
  async cancelLeaveRequest(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return ok(await this.employeePortal.cancelLeaveRequest(request.user.id, id));
  }

  @Get("performance/review")
  @Roles("EMPLOYEE", "MANAGER", "HR")
  async getPerformanceReview(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getPerformanceReview(request.user.id));
  }

  @Put("performance/draft")
  @Roles("EMPLOYEE", "MANAGER", "HR")
  async savePerformanceDraft(
    @Req() request: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return ok(
      await this.employeePortal.savePerformanceDraft(
        request.user.id,
        savePerformanceDraftSchema.parse(body),
      ),
    );
  }

  @Post("performance/submit")
  @Roles("EMPLOYEE", "MANAGER", "HR")
  async submitPerformanceReview(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.employeePortal.submitPerformanceReview(request.user.id),
    );
  }
}

@Controller("employee-portal/manager")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("EMPLOYEE", "ADMIN", "HR", "MANAGER")
export class EmployeeManagerPortalController {
  constructor(
    private readonly employeePortal: EmployeePortalService,
    private readonly offboarding: OffboardingService,
  ) {}

  @Get("capabilities")
  async capabilities(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getManagerCapabilities(request.user.id));
  }

  @Get("timesheets/weekly")
  async weeklyTeamTimesheets(
    @Req() request: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    return ok(
      await this.employeePortal.getWeeklyTimesheetOverview(
        request.user.id,
        weeklyTimesheetOverviewQuerySchema.parse(query),
      ),
    );
  }

  @Get("team-tree")
  async teamTree(@Req() request: AuthenticatedRequest) {
    return ok(await this.employeePortal.getTeamTree(request.user.id));
  }

  @Get("leave/requests")
  async teamLeaveRequests(
    @Req() request: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    return ok(
      await this.employeePortal.getApproverLeaveRequests(
        request.user.id,
        leaveRequestListQuerySchema.parse(query),
      ),
    );
  }

  @Get("leave/requests/:id")
  async teamLeaveRequest(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return ok(
      await this.employeePortal.getApproverLeaveRequest(request.user.id, id),
    );
  }

  @Post("leave/requests/:id/approve")
  async approveTeamLeave(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return ok(
      await this.employeePortal.approveLeaveRequest(request.user.id, id),
    );
  }

  @Post("leave/requests/:id/reject")
  async rejectTeamLeave(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return ok(
      await this.employeePortal.rejectLeaveRequest(request.user.id, id, {
        reason: (body as { reason?: string } | null)?.reason,
      }),
    );
  }

  @Get("performance/reviews")
  async teamPerformanceReviews(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.employeePortal.getTeamPerformanceReviews(request.user.id),
    );
  }

  @Get("performance/reviews/:employeeId")
  async teamPerformanceReview(
    @Req() request: AuthenticatedRequest,
    @Param("employeeId") employeeId: string,
  ) {
    return ok(
      await this.employeePortal.getTeamPerformanceReview(
        request.user.id,
        employeeId,
      ),
    );
  }

  @Put("performance/reviews/:employeeId/feedback")
  async saveTeamPerformanceFeedback(
    @Req() request: AuthenticatedRequest,
    @Param("employeeId") employeeId: string,
    @Body() body: unknown,
  ) {
    return ok(
      await this.employeePortal.saveManagerPerformanceFeedback(
        request.user.id,
        employeeId,
        managerPerformanceFeedbackSchema.parse(body),
      ),
    );
  }

  @Get("resignations")
  async teamResignations(@Req() request: AuthenticatedRequest) {
    return ok(
      await this.offboarding.listResignationsForApprover(request.user.id),
    );
  }

  @Post("resignations/:offboardingId/acknowledge")
  async acknowledgeTeamResignation(
    @Req() request: AuthenticatedRequest,
    @Param("offboardingId") offboardingId: string,
  ) {
    return ok(
      await this.offboarding.acknowledgeResignationAsManager(
        request.user.id,
        offboardingId,
      ),
    );
  }
}

@Controller("timesheet-management")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN", "HR", "MANAGER", "EMPLOYEE")
export class TimesheetManagementController {
  constructor(private readonly employeePortal: EmployeePortalService) {}

  @Get("weekly")
  async weeklyOverview(
    @Req() request: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    return ok(
      await this.employeePortal.getWeeklyTimesheetOverview(
        request.user.id,
        weeklyTimesheetOverviewQuerySchema.parse(query),
      ),
    );
  }
}

@Controller("leave-management")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("EMPLOYEE", "ADMIN", "HR", "MANAGER")
export class LeaveManagementController {
  constructor(private readonly employeePortal: EmployeePortalService) {}

  @Get("requests")
  async getRequests(@Req() request: AuthenticatedRequest, @Query() query: unknown) {
    return ok(
      await this.employeePortal.getApproverLeaveRequests(
        request.user.id,
        leaveRequestListQuerySchema.parse(query),
      ),
    );
  }

  @Get("requests/:id")
  async getRequest(@Req() request: AuthenticatedRequest, @Param("id") id: string) {
    return ok(await this.employeePortal.getApproverLeaveRequest(request.user.id, id));
  }

  @Post("requests/:id/approve")
  async approveRequest(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return ok(await this.employeePortal.approveLeaveRequest(request.user.id, id));
  }

  @Post("requests/:id/reject")
  async rejectRequest(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    return ok(
      await this.employeePortal.rejectLeaveRequest(request.user.id, id, {
        reason: (body as { reason?: string } | null)?.reason,
      }),
    );
  }
}
