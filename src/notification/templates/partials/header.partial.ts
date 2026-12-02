import { getEmailLogoSrc } from './logo.helper';

export class HeaderPartial {
  static render(accentColor: string = '#4f46e5') {
    const platformName = process.env.PLATFORM_NAME || 'ScentsOfWax';
    const logoSrc = getEmailLogoSrc();

    const logoHtml = logoSrc
      ? `<img src="${logoSrc}" alt="${platformName} Logo" style="height: 48px; max-height: 48px; width: auto; display: block;" />`
      : `<span style="font-size: 20px; font-weight: 800; color: ${accentColor}; letter-spacing: -0.02em;">${platformName}</span>`;

    return `
      <!-- Header Logo Row -->
      <tr>
        <td style="padding: 24px 40px 20px; background-color: #ffffff; border-bottom: 1px solid #f1f5f9;">
          <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
            <tr>
              <td align="left" style="vertical-align: middle;">
                ${logoHtml}
              </td>
              <td align="right" style="vertical-align: middle; color: #64748b; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; font-family: 'Inter', sans-serif;">
                Corporate Gifting
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `;
  }
}
