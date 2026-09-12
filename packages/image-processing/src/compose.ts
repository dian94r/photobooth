import { TemplateDefinition, TemplateContextVariables, TemplateEngine } from '@photobooth/template-engine';
import { generateQrDataUrl, buildGalleryUrl } from './qr';

export interface ComposeOptions {
  template: TemplateDefinition;
  photos: { slot_index: number; dataUrl: string }[];
  variables: TemplateContextVariables;
  galleryBaseUrl?: string;
  galleryToken?: string;
}

export interface ComposeResult {
  svgMarkup: string;
  qrDataUrl?: string;
}

export async function composePhotoboothImage(
  options: ComposeOptions
): Promise<ComposeResult> {
  const { template, photos, variables, galleryBaseUrl, galleryToken } = options;

  let qrDataUrl: string | undefined;
  if (galleryToken && galleryBaseUrl) {
    const galleryUrl = buildGalleryUrl(galleryBaseUrl, galleryToken);
    qrDataUrl = await generateQrDataUrl(galleryUrl, { width: 250 });
    variables.qr_code = qrDataUrl;
  }

  const photoMap: Record<number, string> = {};
  for (const p of photos) {
    photoMap[p.slot_index] = p.dataUrl;
  }

  const svgMarkup = TemplateEngine.renderToSvg(template, variables, photoMap);

  return {
    svgMarkup,
    qrDataUrl
  };
}
