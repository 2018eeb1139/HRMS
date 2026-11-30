import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { Logger, UnauthorizedException } from '@nestjs/common'
import { PasswordResetService } from './password-reset.service'
import type { GmailOtpMailerService } from './gmail-otp-mailer.service'

function mailerMock(): GmailOtpMailerService {
  return {
    isConfigured: () => false,
    sendPasswordResetOtp: vi.fn(),
  } as unknown as GmailOtpMailerService
}

function prismaMock() {
  return {
    user: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'u1',
        email: 'employee@picode.xyz',
        isActive: true,
        passwordHash: 'hash',
      }),
      findUnique: vi.fn().mockResolvedValue({
        id: 'u1',
        isActive: true,
        passwordHash: 'hash',
      }),
      update: vi.fn().mockResolvedValue({}),
    },
  }
}

describe('PasswordResetService', () => {
  let capturedOtp = ''
  let logSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    capturedOtp = ''
    logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation((msg) => {
      const match = String(msg).match(/: (\d{6})$/)
      if (match) capturedOtp = match[1]
    })
  })

  afterEach(() => {
    logSpy.mockRestore()
  })

  it('returns generic message for eligible users', async () => {
    const svc = new PasswordResetService(prismaMock() as never, mailerMock())
    const result = await svc.requestCode({ email: 'employee@picode.xyz' })
    expect(result.message).toMatch(/verification code was sent/)
    expect(capturedOtp).toHaveLength(6)
  })

  it('verify issues reset token when OTP matches', async () => {
    const svc = new PasswordResetService(prismaMock() as never, mailerMock())
    await svc.requestCode({ email: 'employee@picode.xyz' })

    const { resetToken } = await svc.verifyCode({
      email: 'employee@picode.xyz',
      code: capturedOtp,
    })
    expect(resetToken).toHaveLength(64)
  })

  it('rejects wrong OTP', async () => {
    const svc = new PasswordResetService(prismaMock() as never, mailerMock())
    await svc.requestCode({ email: 'employee@picode.xyz' })
    await expect(
      svc.verifyCode({ email: 'employee@picode.xyz', code: '000000' }),
    ).rejects.toThrow(UnauthorizedException)
  })

  it('completes reset with valid token', async () => {
    const prisma = prismaMock()
    const svc = new PasswordResetService(prisma as never, mailerMock())
    await svc.requestCode({ email: 'employee@picode.xyz' })
    const { resetToken } = await svc.verifyCode({
      email: 'employee@picode.xyz',
      code: capturedOtp,
    })

    const result = await svc.completeReset({
      resetToken,
      newPassword: 'newpass9',
      confirmPassword: 'newpass9',
    })
    expect(result.changed).toBe(true)
    expect(prisma.user.update).toHaveBeenCalled()
  })
})