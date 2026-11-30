import { Module } from '@nestjs/common'
import { StorageModule } from '../storage/storage.module'
import { EmployeeOnboardingService } from './employee-onboarding.service'

@Module({
  imports: [StorageModule],
  providers: [EmployeeOnboardingService],
  exports: [EmployeeOnboardingService],
})
export class EmployeesModule {}