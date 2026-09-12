import { TemplateDefinition, TemplateContextVariables } from '../types';
import { prepareElementsForRendering } from '../elements';

export class TemplateEngine {
  /**
   * Renders the template definition and photo map into an SVG markup string.
   * Can be rendered directly in browsers or passed into Sharp on the server/agent.
   */
  public static renderToSvg(
    template: TemplateDefinition,
    variables: TemplateContextVariables,
    photosBySlot: Record<number, string> // slot_index -> dataUrl/URL
  ): string {
    const { canvas_width, canvas_height, background_color, elements } = template;
    const sortedElements = prepareElementsForRendering(elements, variables);

    const svgElements: string[] = [];

    // Background base
    svgElements.push(
      `<rect width="${canvas_width}" height="${canvas_height}" fill="${background_color || '#ffffff'}" />`
    );

    for (const elem of sortedElements) {
      const opacity = elem.opacity ?? 1;
      const transform = elem.rotation ? `transform="rotate(${elem.rotation} ${elem.x + elem.width / 2} ${elem.y + elem.height / 2})"` : '';

      switch (elem.type) {
        case 'BACKGROUND':
          if (elem.asset_id) {
            svgElements.push(
              `<image href="${elem.asset_id}" x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" opacity="${opacity}" preserveAspectRatio="none" ${transform}/>`
            );
          } else {
            svgElements.push(
              `<rect x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" fill="${elem.color || '#eeeeee'}" opacity="${opacity}" ${transform}/>`
            );
          }
          break;

        case 'PHOTO_SLOT':
          const slotIdx = elem.slot_index ?? 0;
          const photoSrc = photosBySlot[slotIdx];
          if (photoSrc) {
            svgElements.push(
              `<g ${transform}>
                <clipPath id="slot-clip-${elem.id}">
                  <rect x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" rx="12" ry="12"/>
                </clipPath>
                <image href="${photoSrc}" x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#slot-clip-${elem.id})" opacity="${opacity}"/>
              </g>`
            );
          } else {
            // Placeholder slot
            svgElements.push(
              `<rect x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" fill="#f1f5f9" stroke="#cbd5e1" stroke-dasharray="8,8" stroke-width="4" rx="12" ry="12" ${transform}/>
              <text x="${elem.x + elem.width / 2}" y="${elem.y + elem.height / 2}" font-family="system-ui, sans-serif" font-size="28" fill="#94a3b8" text-anchor="middle" dominant-baseline="middle">Slot #${slotIdx + 1}</text>`
            );
          }
          break;

        case 'TEXT':
          const displayText = elem.resolvedText || elem.text || '';
          const fontSize = elem.font_size || 28;
          const textColor = elem.color || '#0f172a';
          const fontFamily = elem.font || 'Inter, system-ui, sans-serif';
          svgElements.push(
            `<text x="${elem.x}" y="${elem.y + fontSize}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="600" fill="${textColor}" opacity="${opacity}" ${transform}>${escapeXml(displayText)}</text>`
          );
          break;

        case 'QR':
          const qrData = elem.asset_id || variables.qr_code;
          if (qrData) {
            svgElements.push(
              `<g ${transform}>
                <rect x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" fill="#ffffff" rx="8" ry="8"/>
                <image href="${qrData}" x="${elem.x + 8}" y="${elem.y + 8}" width="${elem.width - 16}" height="${elem.height - 16}"/>
              </g>`
            );
          }
          break;

        case 'LOGO':
        case 'FRAME':
        case 'DECORATION':
          if (elem.asset_id) {
            svgElements.push(
              `<image href="${elem.asset_id}" x="${elem.x}" y="${elem.y}" width="${elem.width}" height="${elem.height}" opacity="${opacity}" preserveAspectRatio="xMidYMid meet" ${transform}/>`
            );
          }
          break;
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas_width} ${canvas_height}" width="${canvas_width}" height="${canvas_height}">
      <defs></defs>
      ${svgElements.join('\n')}
    </svg>`;
  }
}

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}
