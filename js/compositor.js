/**
 * Template Management & 300 DPI Canvas Compositor
 * Compliant with Module 4, 5, 7 & FSD page 8 JSON coordinate layout
 * 
 * Standard Print Dimensions:
 * - 4x6 inch at 300 DPI = 1200 x 1800 px
 * - 2x6 inch strips cut down the center (600 x 1800 px each)
 */

class TemplateCompositor {
  static PRESETS = {
    tpl_classic_4strip: {
      id: 'tpl_classic_4strip',
      name: 'Classic 4-Shot Strip (Dual 2x6")',
      canvas: { width_px: 1200, height_px: 1800, dpi: 300 },
      slotsCount: 4,
      cutGuide: true,
      // Left strip (0-600px) and mirrored Right strip (600-1200px) for standard dye-sub cut
      layers: [
        // Background
        { type: 'background', color: '#0b0e14', accentColor: '#c5953b' },
        // Header Left
        { type: 'text', textKey: 'event_name', x: 300, y: 70, align: 'center', font: '700 24px Cinzel, serif', color: '#f5efdb' },
        { type: 'text', textKey: 'event_date', x: 300, y: 105, align: 'center', font: '400 14px "JetBrains Mono", monospace', color: '#d4aa58' },
        // Slots Left Strip
        { type: 'photo_slot', index: 0, x: 60, y: 130, w: 480, h: 340, radius: 8 },
        { type: 'photo_slot', index: 1, x: 60, y: 495, w: 480, h: 340, radius: 8 },
        { type: 'photo_slot', index: 2, x: 60, y: 860, w: 480, h: 340, radius: 8 },
        { type: 'photo_slot', index: 3, x: 60, y: 1225, w: 480, h: 340, radius: 8 },
        // Footer Left Strip
        { type: 'qr', x: 70, y: 1590, w: 140, h: 140 },
        { type: 'text', textKey: 'footer_quote', x: 230, y: 1640, align: 'left', font: '500 16px "Cinzel", serif', color: '#eddcb5' },
        { type: 'text', text: 'SCAN FOR DIGITAL COPY', x: 230, y: 1675, align: 'left', font: '600 11px "JetBrains Mono", monospace', color: '#ab7a2e' },

        // Header Right Strip
        { type: 'text', textKey: 'event_name', x: 900, y: 70, align: 'center', font: '700 24px Cinzel, serif', color: '#f5efdb' },
        { type: 'text', textKey: 'event_date', x: 900, y: 105, align: 'center', font: '400 14px "JetBrains Mono", monospace', color: '#d4aa58' },
        // Slots Right Strip (Mirrored duplicate for physical 2-strip cut)
        { type: 'photo_slot', index: 0, x: 660, y: 130, w: 480, h: 340, radius: 8 },
        { type: 'photo_slot', index: 1, x: 660, y: 495, w: 480, h: 340, radius: 8 },
        { type: 'photo_slot', index: 2, x: 660, y: 860, w: 480, h: 340, radius: 8 },
        { type: 'photo_slot', index: 3, x: 660, y: 1225, w: 480, h: 340, radius: 8 },
        // Footer Right Strip
        { type: 'qr', x: 670, y: 1590, w: 140, h: 140 },
        { type: 'text', textKey: 'footer_quote', x: 830, y: 1640, align: 'left', font: '500 16px "Cinzel", serif', color: '#eddcb5' },
        { type: 'text', text: 'SCAN FOR DIGITAL COPY', x: 830, y: 1675, align: 'left', font: '600 11px "JetBrains Mono", monospace', color: '#ab7a2e' }
      ]
    },

    tpl_glamour_duo: {
      id: 'tpl_glamour_duo',
      name: 'Glamour Duo 2-Shot (4x6" Landscape)',
      canvas: { width_px: 1800, height_px: 1200, dpi: 300 },
      slotsCount: 2,
      cutGuide: false,
      layers: [
        { type: 'background', color: '#06080c', accentColor: '#c5953b' },
        { type: 'text', textKey: 'event_name', x: 900, y: 80, align: 'center', font: '700 32px Cinzel, serif', color: '#f5efdb' },
        { type: 'text', textKey: 'event_date', x: 900, y: 120, align: 'center', font: '400 16px "JetBrains Mono", monospace', color: '#d4aa58' },
        { type: 'photo_slot', index: 0, x: 90, y: 160, w: 780, h: 860, radius: 12 },
        { type: 'photo_slot', index: 1, x: 930, y: 160, w: 780, h: 860, radius: 12 },
        { type: 'qr', x: 1550, y: 1045, w: 120, h: 120 },
        { type: 'text', text: 'LUMINA PRIVATE DIGITAL ACCESS', x: 900, y: 1110, align: 'center', font: '600 13px "JetBrains Mono", monospace', color: '#eddcb5' }
      ]
    },

    tpl_haute_postcard: {
      id: 'tpl_haute_postcard',
      name: 'Haute 1-Up Postcard (4x6" Full Bleed)',
      canvas: { width_px: 1200, height_px: 1800, dpi: 300 },
      slotsCount: 1,
      cutGuide: false,
      layers: [
        { type: 'background', color: '#090c12', accentColor: '#d4aa58' },
        { type: 'photo_slot', index: 0, x: 60, y: 60, w: 1080, h: 1440, radius: 14 },
        { type: 'text', textKey: 'event_name', x: 600, y: 1570, align: 'center', font: '700 36px Cinzel, serif', color: '#fff' },
        { type: 'text', textKey: 'event_date', x: 600, y: 1620, align: 'center', font: '400 18px "JetBrains Mono", monospace', color: '#c5953b' },
        { type: 'qr', x: 980, y: 1580, w: 150, h: 150 }
      ]
    }
  };

  /**
   * Renders the composite high-definition print canvas
   * @param {HTMLCanvasElement} canvas 
   * @param {object} templateDef 
   * @param {string[]} photoDataUrls 
   * @param {object} metadata 
   * @returns {Promise<void>}
   */
  static async render(canvas, templateDef, photoDataUrls, metadata = {}) {
    const { width_px, height_px } = templateDef.canvas;
    canvas.width = width_px;
    canvas.height = height_px;
    const ctx = canvas.getContext('2d');

    // 1. Draw Background
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, width_px, height_px);

    // Subtle luxury gradient
    const bgGrad = ctx.createRadialGradient(width_px / 2, height_px / 2, 100, width_px / 2, height_px / 2, width_px);
    bgGrad.addColorStop(0, '#131826');
    bgGrad.addColorStop(1, '#06080c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width_px, height_px);

    // Draw luxury borders
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#c5953b';
    ctx.strokeRect(16, 16, width_px - 32, height_px - 32);

    // If dual strip cut guide is requested
    if (templateDef.cutGuide) {
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(212, 170, 88, 0.4)';
      ctx.beginPath();
      ctx.moveTo(width_px / 2, 20);
      ctx.lineTo(width_px / 2, height_px - 20);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Preload photo images
    const loadedImages = await Promise.all(
      photoDataUrls.map(url => {
        return new Promise((resolve) => {
          if (!url) return resolve(null);
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = url;
        });
      })
    );

    // Temporary offscreen canvas for QR rendering
    let qrCanvas = null;
    if (metadata.qrUrl) {
      qrCanvas = document.createElement('canvas');
      QREngine.drawQRCode(qrCanvas, metadata.qrUrl, {
        size: 300,
        darkColor: '#06080c',
        lightColor: '#f5efdb',
        margin: 2
      });
    }

    // Process each layer in defined order
    for (const layer of templateDef.layers) {
      if (layer.type === 'photo_slot') {
        const img = loadedImages[layer.index];
        const { x, y, w, h, radius = 6 } = layer;

        // Slot Frame Card & Shadow
        ctx.save();
        ctx.fillStyle = '#000';
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;

        // Rounded Clip Rect
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        ctx.fill();
        ctx.clip();

        if (img) {
          // Calculate Center-Crop (Aspect Fill)
          const imgAspect = img.naturalWidth / img.naturalHeight;
          const slotAspect = w / h;
          let srcW = img.naturalWidth;
          let srcH = img.naturalHeight;
          let srcX = 0;
          let srcY = 0;

          if (imgAspect > slotAspect) {
            srcW = img.naturalHeight * slotAspect;
            srcX = (img.naturalWidth - srcW) / 2;
          } else {
            srcH = img.naturalWidth / slotAspect;
            srcY = (img.naturalHeight - srcH) / 2;
          }
          ctx.drawImage(img, srcX, srcY, srcW, srcH, x, y, w, h);
        } else {
          // Placeholder pattern
          ctx.fillStyle = '#161c2b';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#64748b';
          ctx.font = '600 20px "JetBrains Mono"';
          ctx.textAlign = 'center';
          ctx.fillText(`SLOT #${layer.index + 1}`, x + w / 2, y + h / 2);
        }
        ctx.restore();

        // Metallic Gold Border around each photo
        ctx.save();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d4aa58';
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radius);
        ctx.stroke();
        ctx.restore();
      } else if (layer.type === 'text') {
        const textToDisplay = layer.textKey ? (metadata[layer.textKey] || '') : (layer.text || '');
        ctx.save();
        ctx.font = layer.font || '16px Inter, sans-serif';
        ctx.fillStyle = layer.color || '#fff';
        ctx.textAlign = layer.align || 'left';
        ctx.fillText(textToDisplay, layer.x, layer.y);
        ctx.restore();
      } else if (layer.type === 'qr') {
        if (qrCanvas) {
          const { x, y, w, h } = layer;
          ctx.save();
          // Draw subtle background pad for QR
          ctx.fillStyle = '#f5efdb';
          ctx.beginPath();
          ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 8);
          ctx.fill();
          ctx.drawImage(qrCanvas, x, y, w, h);
          ctx.restore();
        }
      }
    }
  }
}

window.TemplateCompositor = TemplateCompositor;
