function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const PASSWORD_RESET_OTP_HTML = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>Your Picode HR password reset code</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0; mso-table-rspace: 0; }
    body { margin: 0; padding: 0; width: 100% !important; }
    a { color: #4338ca; }

    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; }
      .px { padding-left: 24px !important; padding-right: 24px !important; }
      .code { font-size: 32px !important; letter-spacing: 6px !important; }
    }

    @media (prefers-color-scheme: dark) {
      .bg { background-color: #0a0a0a !important; }
      .card { background-color: #141414 !important; border-color: #2a2a2a !important; }
      .txt { color: #f2f2f2 !important; }
      .muted { color: #a3a3a3 !important; }
      .codebox { background-color: #1c1c1c !important; border-color: #3b3b8a !important; }
      .code { color: #c7d2fe !important; }
      .note { background-color: #1c1c1c !important; }
      .rule { border-color: #2a2a2a !important; }
      a { color: #a5b4fc !important; }
    }
  </style>
</head>
<body class="bg" style="margin:0; padding:0; background-color:#f4f5f9;">

  <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all; font-size:1px; line-height:1px; color:#f4f5f9;">
    Use code {{code}} to reset your password. It expires in {{expiryMinutes}} minutes.
    &#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f5f9" style="background-color:#f4f5f9;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" class="container" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px; max-width:560px;">

          <tr>
            <td align="left" style="padding:0 0 20px 4px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="36" height="36" align="center" valign="middle" bgcolor="#4f46e5" style="width:36px; height:36px; background-color:#4f46e5; border-radius:10px; color:#ffffff; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size:17px; font-weight:700; line-height:36px;">P</td>
                  <td style="padding-left:12px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size:18px; font-weight:600; color:#111827;" class="txt">Picode HR</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="card" bgcolor="#ffffff" style="background-color:#ffffff; border:1px solid #e5e7eb; border-radius:16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">

                <tr>
                  <td class="px" style="padding:40px 40px 8px 40px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                    <h1 class="txt" style="margin:0; font-size:24px; line-height:32px; font-weight:700; color:#111827;">Reset your password</h1>
                  </td>
                </tr>

                <tr>
                  <td class="px" style="padding:8px 40px 24px 40px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size:15px; line-height:24px; color:#4b5563;">
                    <p class="muted" style="margin:0; color:#4b5563;">Hi {{name}}, we received a request to reset the password for your Picode HR account. Enter this verification code to continue:</p>
                  </td>
                </tr>

                <tr>
                  <td class="px" style="padding:0 40px 24px 40px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td class="codebox" align="center" bgcolor="#eef0ff" style="background-color:#eef0ff; border:1px solid #c7d2fe; border-radius:12px; padding:22px 16px;">
                          <div class="code" style="font-family:'SF Mono', Menlo, Consolas, 'Courier New', monospace; font-size:38px; line-height:44px; font-weight:700; letter-spacing:10px; color:#3730a3; padding-left:10px;">{{code}}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td class="px" style="padding:0 40px 28px 40px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size:14px; line-height:22px; color:#4b5563;">
                    <p class="muted" style="margin:0; color:#4b5563;">This code expires in <strong class="txt" style="color:#111827;">{{expiryMinutes}} minutes</strong> and can only be used once.</p>
                  </td>
                </tr>

                <tr>
                  <td class="px" style="padding:0 40px 40px 40px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td class="note" bgcolor="#f9fafb" style="background-color:#f9fafb; border-radius:10px; padding:16px 18px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size:13px; line-height:20px; color:#4b5563;">
                          <span class="muted" style="color:#4b5563;"><strong class="txt" style="color:#111827;">Didn&rsquo;t request this?</strong> You can safely ignore this email &mdash; your password won&rsquo;t change. Never share this code with anyone. Picode HR will never ask you for it.</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

              </table>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:24px 16px 0 16px; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size:12px; line-height:18px; color:#6b7280;">
              <span class="muted" style="color:#6b7280;">This is an automated message from Picode HR. Please don&rsquo;t reply to this email.</span><br>
              <span class="muted" style="color:#6b7280;">&copy; {{year}} Picode. All rights reserved.</span>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</body>
</html>`

export function renderPasswordResetOtpEmail(input: {
  name: string
  code: string
  expiryMinutes: number
  year?: number
}): string {
  const name = escapeHtml(input.name.trim() || 'there')
  const code = escapeHtml(input.code)
  const expiryMinutes = String(Math.round(input.expiryMinutes))
  const year = String(input.year ?? new Date().getFullYear())

  return PASSWORD_RESET_OTP_HTML.replaceAll('{{name}}', name)
    .replaceAll('{{code}}', code)
    .replaceAll('{{expiryMinutes}}', expiryMinutes)
    .replaceAll('{{year}}', year)
}

export function renderPasswordResetOtpPlainText(input: {
  name: string
  code: string
  expiryMinutes: number
}): string {
  const name = input.name.trim() || 'there'
  const expiryMinutes = Math.round(input.expiryMinutes)
  return [
    `Hi ${name},`,
    '',
    `Your Picode HR verification code is: ${input.code}`,
    '',
    `This code expires in ${expiryMinutes} minutes and can only be used once.`,
    '',
    "If you didn't request a password reset, you can ignore this email.",
    '',
    '— Picode HR',
  ].join('\n')
}