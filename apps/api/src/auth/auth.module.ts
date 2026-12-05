import { Module } from '@nestjs/common'
import { EmployeePortalModule } from '../employee-portal/employee-portal.module'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { AuthService } from './auth.service'
import { AuthController } from './auth.controller'
import { GmailOtpMailerService } from './gmail-otp-mailer.service'
import { PasswordResetService } from './password-reset.service'
import { GoogleStrategy } from './google.strategy'
import { JwtStrategy } from './jwt.strategy'

@Module({
  imports: [
    EmployeePortalModule,
    PassportModule,
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET
        if (!secret) throw new Error('JWT_SECRET env var is required')
        return { secret, signOptions: { expiresIn: '12h' } }
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    GmailOtpMailerService,
    PasswordResetService,
    GoogleStrategy,
    JwtStrategy,
  ],
})
export class AuthModule {}
