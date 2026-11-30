import { Controller, Get, UseGuards } from '@nestjs/common'
import { ok } from '@picode-hr/shared'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { RolesGuard } from '../rbac/roles.guard'
import { Roles } from '../rbac/roles.decorator'
import { EmployeeReferralService } from './employee-referral.service'

@Controller('referrals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReferralsController {
  constructor(private readonly referrals: EmployeeReferralService) {}

  @Get()
  @Roles('ADMIN', 'HR', 'MANAGER')
  async listForReview() {
    return ok(await this.referrals.listForHrReview())
  }
}