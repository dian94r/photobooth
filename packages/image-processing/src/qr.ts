import QRCode from 'qrcode';

export interface QROptions {
  width?: number;
  margin?: number;
  color?: {
    dark?: string;
    light?: string;
  };
}

export async function generateQrDataUrl(
  urlOrToken: string,
  options: QROptions = {}
): Promise<string> {
  const defaultOpts = {
    width: options.width || 300,
    margin: options.margin || 2,
    color: {
      dark: options.color?.dark || '#000000',
      light: options.color?.light || '#ffffff'
    },
    errorCorrectionLevel: 'M' as const
  };

  return QRCode.toDataURL(urlOrToken, defaultOpts);
}

export function buildGalleryUrl(baseUrl: string, token: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/gallery/${token}`;
}
