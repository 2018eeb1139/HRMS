import { Module } from '@nestjs/common'
import { ApplicationsModule } from '../applications/applications.module'
import { CandidatesModule } from '../candidates/candidates.module'
import { EmployeeReferralService } from './employee-referral.service'
import { ReferralsController } from './referrals.controller'

@Module({
  imports: [ApplicationsModule, CandidatesModule],
  providers: [EmployeeReferralService],
  controllers: [ReferralsController],
  exports: [EmployeeReferralService],
})
export class ReferralsModule {}