import * as fs from 'fs';
import * as path from 'path';

const DEFAULT_LOGO_CLOUDFRONT_URL =
  'https://d3ori68ve27vyu.cloudfront.net/assets/ScentsOfWaxLogo.jpg';
const S3_LOGO_KEY = 'assets/ScentsOfWaxLogo.jpg';

let cachedLogoDataUri: string | null = null;

/**
 * Detects whether a raw image buffer is JPEG or PNG from its magic bytes.
 */
function detectImageMimeType(buffer: Buffer): string {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  return 'image/png';
}

/**
 * Loads the local logo from the assets directory as a base64 data URI fallback.
 */
export function getLocalLogoDataUri(): string {
  if (cachedLogoDataUri !== null) return cachedLogoDataUri;

  try {
    const possiblePaths = [
      path.join(process.cwd(), 'assets', 'GiftFactoryLogo.png'),
      path.join(__dirname, '..', '..', '..', '..', 'assets', 'GiftFactoryLogo.png'),
      path.join(__dirname, '..', '..', '..', 'assets', 'GiftFactoryLogo.png'),
      path.join(__dirname, '..', '..', 'assets', 'GiftFactoryLogo.png'),
    ];

    const validPath = possiblePaths.find((p) => fs.existsSync(p));
    if (validPath) {
      const buffer = fs.readFileSync(validPath);
      const mimeType = detectImageMimeType(buffer);
      cachedLogoDataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;
    } else {
      cachedLogoDataUri = '';
    }
  } catch {
    cachedLogoDataUri = '';
  }

  return cachedLogoDataUri;
}

/**
 * Resolves the email-safe public logo URL (or local data URI fallback if configured empty).
 * Relative filesystem paths cannot be rendered by email clients, so only HTTP(S) URLs or
 * data URIs are returned.
 */
export function getEmailLogoSrc(): string {
  const envLogoUrl = process.env.LOGO_URL?.trim();
  if (envLogoUrl && /^https?:\/\//i.test(envLogoUrl)) {
    return envLogoUrl;
  }

  const awsPrefix = process.env.AWS_PREFIX_URL?.trim();
  if (awsPrefix && /^https?:\/\//i.test(awsPrefix)) {
    return `${awsPrefix.replace(/\/$/, '')}/${S3_LOGO_KEY}`;
  }

  return DEFAULT_LOGO_CLOUDFRONT_URL || getLocalLogoDataUri();
}
