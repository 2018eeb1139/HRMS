import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common'
import { createHmac, randomBytes, randomInt } from 'node:crypto'
import type {
  ForgotPasswordComplete,
  ForgotPasswordRequest,
  ForgotPasswordVerify,
} from '@picode-hr/shared'
import { PrismaService } from '../prisma/prisma.service'
import { GmailOtpMailerService } from './gmail-otp-mailer.service'
import { hashPassword } from './password'

const OTP_TTL_MS = 10 * 60 * 1000
const RESET_TTL_MS = 15 * 60 * 1000
const MAX_OTP_ATTEMPTS = 5
const REQUEST_COOLDOWN_MS = 60 * 1000

type OtpRecord = {
  userId: string
  codeHash: string
  attempts: number
  expiresAt: number
}

type ResetRecord = {
  userId: string
  expiresAt: number
}

const GENERIC_REQUEST_MESSAGE =
  'If an account exists with password sign-in enabled, a verification code was sent to that email.'

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name)
  private readonly otpByEmail = new Map<string, OtpRecord>()
  private readonly resetByToken = new Map<string, ResetRecord>()
  private readonly lastRequestAt = new Map<string, number>()

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: GmailOtpMailerService,
  ) {}

  async requestCode(input: ForgotPasswordRequest): Promise<{ message: string }> {
    const email = input.email.trim().toLowerCase()
    this.purgeExpired()

    const last = this.lastRequestAt.get(email) ?? 0
    if (Date.now() - last < REQUEST_COOLDOWN_MS) {
      return { message: GENERIC_REQUEST_MESSAGE }
    }
    this.lastRequestAt.set(email, Date.now())

    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        passwordHash: true,
      },
    })

    if (!user?.isActive || !user.passwordHash) {
      return { message: GENERIC_REQUEST_MESSAGE }
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    const codeHash = this.hashOtp(code)
    this.otpByEmail.set(email, {
      userId: user.id,
      codeHash,
      attempts: 0,
      expiresAt: Date.now() + OTP_TTL_MS,
    })

    const expiresMinutes = OTP_TTL_MS / 60_000
    if (this.mailer.isConfigured()) {
      try {
        await this.mailer.sendPasswordResetOtp(
          user.email,
          code,
          expiresMinutes,
          user.name,
        )
      } catch (err) {
        this.logger.error(
          `Failed to email OTP to ${user.email}: ${err instanceof Error ? err.message : String(err)}`,
        )
        this.logger.warn(
          `[password-reset] OTP fallback for ${user.email} (expires in ${expiresMinutes} min): ${code}`,
        )
      }
    } else {
      this.logger.warn(
        'Gmail OTP mailer not configured; set PASSWORD_RESET_FROM_EMAIL and Google OAuth env vars',
      )
      this.logger.log(
        `[password-reset] OTP for ${user.email} (expires in ${expiresMinutes} min): ${code}`,
      )
    }

    return { message: GENERIC_REQUEST_MESSAGE }
  }

  async verifyCode(
    input: ForgotPasswordVerify,
  ): Promise<{ resetToken: string }> {
    const email = input.email.trim().toLowerCase()
    this.purgeExpired()

    const record = this.otpByEmail.get(email)
    if (!record || record.expiresAt < Date.now()) {
      this.otpByEmail.delete(email)
      throw new UnauthorizedException('Invalid or expired verification code')
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      this.otpByEmail.delete(email)
      throw new UnauthorizedException(
        'Too many incorrect attempts. Request a new code.',
      )
    }

    const codeHash = this.hashOtp(input.code)
    if (codeHash !== record.codeHash) {
      record.attempts += 1
      throw new UnauthorizedException('Invalid or expired verification code')
    }

    this.otpByEmail.delete(email)

    const resetToken = randomBytes(32).toString('hex')
    this.resetByToken.set(resetToken, {
      userId: record.userId,
      expiresAt: Date.now() + RESET_TTL_MS,
    })

    return { resetToken }
  }

  async completeReset(input: ForgotPasswordComplete): Promise<{ changed: true }> {
    this.purgeExpired()

    const session = this.resetByToken.get(input.resetToken)
    if (!session || session.expiresAt < Date.now()) {
      this.resetByToken.delete(input.resetToken)
      throw new UnauthorizedException('Reset link expired. Start again from forgot password.')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, isActive: true, passwordHash: true },
    })
    if (!user?.isActive || !user.passwordHash) {
      this.resetByToken.delete(input.resetToken)
      throw new BadRequestException('This account cannot reset password here.')
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(input.newPassword) },
    })

    this.resetByToken.delete(input.resetToken)

    return { changed: true }
  }

  private hashOtp(code: string): string {
    const secret = process.env.JWT_SECRET ?? 'dev-password-reset-pepper'
    return createHmac('sha256', secret).update(code).digest('hex')
  }

  private purgeExpired(): void {
    const now = Date.now()
    for (const [email, record] of this.otpByEmail) {
      if (record.expiresAt < now) this.otpByEmail.delete(email)
    }
    for (const [token, record] of this.resetByToken) {
      if (record.expiresAt < now) this.resetByToken.delete(token)
    }
  }
}