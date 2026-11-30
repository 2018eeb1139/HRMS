import { Module } from '@nestjs/common'
import { OffersService } from './offers.service'
import { OffersController } from './offers.controller'
import { EmployeesModule } from '../employees/employees.module'
import { RolesModule } from '../roles/roles.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { OfferLetterPdfService } from './offer-letter-pdf.service'
import { OffboardingService } from './offboarding.service'
import { RelievingLetterPdfService } from './relieving-letter-pdf.service'
import { EmployeeHandoffService } from './employee-handoff.service'

@Module({
  imports: [RolesModule, EmployeesModule, NotificationsModule],
  providers: [
    OffersService,
    OfferLetterPdfService,
    OffboardingService,
    RelievingLetterPdfService,
    EmployeeHandoffService,
  ],
  controllers: [OffersController],
  exports: [OffersService, OffboardingService],
})
export class OffersModule {}
