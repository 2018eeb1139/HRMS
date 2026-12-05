import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { AuthService } from './auth.service'
import { JwtAuthGuard } from './jwt-auth.guard'
import {
  changePasswordSchema,
  forgotPasswordCompleteSchema,
  forgotPasswordRequestSchema,
  forgotPasswordVerifySchema,
  ok,
} from '@picode-hr/shared'
import type { AuthedUser } from './auth.service'
import { PasswordResetService } from './password-reset.service'
import { PortalAttendanceService } from '../employee-portal/portal-attendance.service'

const DevLoginSchema = z.object({ email: z.string().email() })

const PasswordLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private passwordReset: PasswordResetService,
    private portalAttendance: PortalAttendanceService,
  ) {}

  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleLogin() {
    /* passport redirects to Google */
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async callback(@Req() req: Request, @Res() res: Response) {
    const user = req.user as AuthedUser
    await this.portalAttendance.recordPortalLogin(user.id)
    const token = this.auth.issueToken(user)
    const web = process.env.WEB_ORIGIN ?? 'http://localhost:5173'
    res.redirect(`${web}/login#token=${token}`)
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: Request) {
    const user = req.user as AuthedUser
    return ok(await this.auth.getCurrentUser(user.id))
  }

  @Post('login')
  async passwordLogin(@Body() body: unknown) {
    const { email, password } = PasswordLoginSchema.parse(body)
    const token = await this.auth.loginWithPassword(email, password)
    const payload = this.auth.decodeTokenSubject(token)
    if (payload) {
      await this.portalAttendance.recordPortalLogin(payload)
    }
    return ok({ token })
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout() {
    return ok({ loggedOut: true })
  }

  @Post('forgot-password/request')
  async forgotPasswordRequest(@Body() body: unknown) {
    return ok(
      await this.passwordReset.requestCode(
        forgotPasswordRequestSchema.parse(body),
      ),
    )
  }

  @Post('forgot-password/verify')
  async forgotPasswordVerify(@Body() body: unknown) {
    return ok(
      await this.passwordReset.verifyCode(
        forgotPasswordVerifySchema.parse(body),
      ),
    )
  }

  @Post('forgot-password/complete')
  async forgotPasswordComplete(@Body() body: unknown) {
    return ok(
      await this.passwordReset.completeReset(
        forgotPasswordCompleteSchema.parse(body),
      ),
    )
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  async changePassword(@Req() req: Request, @Body() body: unknown) {
    const user = req.user as AuthedUser
    const input = changePasswordSchema.parse(body)
    await this.auth.changePassword(
      user.id,
      input.currentPassword,
      input.newPassword,
    )
    return ok({ changed: true })
  }

  // Unguarded — returns [] when DEV_LOGIN_ENABLED is not 'true' (safe in production).
  @Get('dev-users')
  async devUsers() {
    return ok(await this.auth.listDevUsers())
  }

  // Unguarded — throws ForbiddenException when DEV_LOGIN_ENABLED is not 'true'.
  // This endpoint is an auth bypass and MUST remain disabled (flag off) in production.
  @Post('dev-login')
  async devLogin(@Body() body: unknown) {
    const { email } = DevLoginSchema.parse(body)
    const token = await this.auth.devLogin(email)
    const userId = this.auth.decodeTokenSubject(token)
    if (userId) {
      await this.portalAttendance.recordPortalLogin(userId)
    }
    return ok({ token })
  }
}
