import { Module } from "@nestjs/common";
import { EmployeesModule } from "../employees/employees.module";
import { OffersModule } from "../offers/offers.module";
import { ReferralsModule } from "../referrals/referrals.module";
import {
  EmployeeManagerPortalController,
  EmployeePortalController,
  LeaveManagementController,
  TimesheetManagementController,
} from "./employee-portal.controller";
import { EmployeePortalService } from "./employee-portal.service";
import { PayslipPdfService } from "./payslip-pdf.service";

@Module({
  imports: [OffersModule, EmployeesModule, ReferralsModule],
  controllers: [
    EmployeePortalController,
    EmployeeManagerPortalController,
    LeaveManagementController,
    TimesheetManagementController,
  ],
  providers: [EmployeePortalService, PayslipPdfService],
})
export class EmployeePortalModule {}
