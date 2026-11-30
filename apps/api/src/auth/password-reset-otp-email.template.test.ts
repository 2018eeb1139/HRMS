import { describe, expect, it } from 'vitest'
import {
  renderPasswordResetOtpEmail,
  renderPasswordResetOtpPlainText,
} from './password-reset-otp-email.template'

describe('password-reset OTP email template', () => {
  it('fills placeholders in HTML', () => {
    const html = renderPasswordResetOtpEmail({
      name: 'Aman',
      code: '123456',
      expiryMinutes: 10,
      year: 2026,
    })
    expect(html).toContain('Hi Aman,')
    expect(html).toContain('123456')
    expect(html).toContain('10 minutes')
    expect(html).toContain('2026 Picode')
    expect(html).not.toContain('{{')
  })

  it('escapes HTML in user-provided name', () => {
    const html = renderPasswordResetOtpEmail({
      name: '<script>',
      code: '000001',
      expiryMinutes: 10,
    })
    expect(html).toContain('Hi &lt;script&gt;,')
    expect(html).not.toContain('<script>')
  })

  it('builds plain text fallback', () => {
    const text = renderPasswordResetOtpPlainText({
      name: 'Sam',
      code: '999999',
      expiryMinutes: 10,
    })
    expect(text).toContain('Sam')
    expect(text).toContain('999999')
  })
})