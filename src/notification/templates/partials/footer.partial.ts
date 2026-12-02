import { getEmailLogoSrc } from './logo.helper';

export class FooterPartial {
  static render(params: { footerText?: string; accentColor?: string }) {
    const platformName = process.env.PLATFORM_NAME || 'ScentsOfWax';
    const year = new Date().getFullYear();
    const logoSrc = getEmailLogoSrc();

    const logoHtml = logoSrc
      ? `<img src="${logoSrc}" alt="${platformName} Logo" style="height: 32px; max-height: 32px; width: auto; opacity: 0.85; display: block; margin-bottom: 12px;" />`
      : `<span style="font-size: 13px; font-weight: 700; color: #475569; display: block; margin-bottom: 8px;">${platformName}</span>`;

    return `
      <!-- Footer Logo Row -->
      <tr>
        <td align="center" style="background-color: #f8fafc; padding: 32px 40px; border-top: 1px solid #f1f5f9;">
          <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; text-align: center;">
            <tr>
              <td align="center" style="padding-bottom: 4px;">
                <table cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                  <tr>
                    <td align="center">
                      ${logoHtml}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="font-size: 12px; line-height: 1.5; color: #64748b; font-family: 'Inter', sans-serif;">
                <p style="margin: 0 0 12px; max-width: 480px; margin-left: auto; margin-right: auto;">
                  ${params.footerText || 'This is an automated message. Please do not reply directly to this email.'}
                </p>
                <p style="margin: 0; font-size: 11px; color: #94a3b8; letter-spacing: 0.02em;">
                  © ${year} ${platformName}. All Rights Reserved.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `;
  }
}
