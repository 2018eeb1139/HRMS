import { Injectable, Logger } from '@nestjs/common'
import { fetchGoogleAccessToken } from '../google/google-access-token'
import {
  renderPasswordResetOtpEmail,
  renderPasswordResetOtpPlainText,
} from './password-reset-otp-email.template'

function base64UrlEncode(value: string): string {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/u, '')
}

function buildMultipartRawEmail(input: {
  from: string
  to: string
  subject: string
  text: string
  html: string
}): string {
  const boundary = `picode-hr-${Date.now().toString(36)}`
  const lines = [
    `From: Picode HR <${input.from}>`,
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    input.text,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    input.html,
    '',
    `--${boundary}--`,
  ]
  return lines.join('\r\n')
}

@Injectable()
export class GmailOtpMailerService {
  private readonly logger = new Logger(GmailOtpMailerService.name)

  isConfigured(): boolean {
    return Boolean(
      process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_REFRESH_TOKEN &&
        this.senderEmail(),
    )
  }

  senderEmail(): string | undefined {
    const from =
      process.env.PASSWORD_RESET_FROM_EMAIL?.trim() ||
      process.env.GMAIL_SENDER_EMAIL?.trim()
    return from || undefined
  }

  async sendPasswordResetOtp(
    to: string,
    code: string,
    expiresMinutes: number,
    recipientName?: string,
  ): Promise<void> {
    const from = this.senderEmail()
    if (!from) {
      throw new Error(
        'Set PASSWORD_RESET_FROM_EMAIL (e.g. your Gmail address) to send OTP mail',
      )
    }

    const accessToken = await fetchGoogleAccessToken()
    const subject = 'Your Picode HR password reset code'
    const name = recipientName?.trim() || 'there'
    const text = renderPasswordResetOtpPlainText({
      name,
      code,
      expiryMinutes: expiresMinutes,
    })
    const html = renderPasswordResetOtpEmail({
      name,
      code,
      expiryMinutes: expiresMinutes,
    })

    const raw = base64UrlEncode(
      buildMultipartRawEmail({ from, to, subject, text, html }),
    )

    const response = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      },
    )

    if (!response.ok) {
      let detail = ''
      try {
        const payload: unknown = await response.json()
        if (
          typeof payload === 'object' &&
          payload !== null &&
          'error' in payload &&
          typeof (payload as { error?: { message?: string } }).error
            ?.message === 'string'
        ) {
          detail = (payload as { error: { message: string } }).error.message
        }
      } catch {
        // ignore
      }
      this.logger.error(
        `Gmail send failed (${response.status})${detail ? `: ${detail}` : ''}`,
      )
      throw new Error(
        detail ||
          `Gmail send failed (${response.status}). Ensure the refresh token includes gmail.send scope.`,
      )
    }

    this.logger.log(`Password reset OTP emailed to ${to}`)
  }
}