import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { GmailOtpMailerService } from './gmail-otp-mailer.service'

describe('GmailOtpMailerService', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    process.env.PASSWORD_RESET_FROM_EMAIL = 'sender@gmail.com'
    process.env.GOOGLE_CLIENT_ID = 'id'
    process.env.GOOGLE_CLIENT_SECRET = 'secret'
    process.env.GOOGLE_REFRESH_TOKEN = 'refresh'
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.restoreAllMocks()
  })

  it('reports configured when env is present', () => {
    const svc = new GmailOtpMailerService()
    expect(svc.isConfigured()).toBe(true)
    expect(svc.senderEmail()).toBe('sender@gmail.com')
  })

  it('calls Gmail API when sending', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'access-token' }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'msg-1' }) })
    vi.stubGlobal('fetch', fetchMock)

    const svc = new GmailOtpMailerService()
    await svc.sendPasswordResetOtp('user@picode.xyz', '123456', 10)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const gmailCall = fetchMock.mock.calls[1]
    expect(String(gmailCall[0])).toContain('gmail.googleapis.com')
  })
})