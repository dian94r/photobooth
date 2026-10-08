/**
 * High-resolution 4x6 inch (1200x1800 px @ 300 DPI) Photo Strip Generator
 * Composes captured photos, event branding, and gallery QR code into a printable JPEG data URL.
 */
export async function composePrintableStrip(
  photos: { slotIndex: number; dataUrl: string }[],
  sessionCode: string,
  qrDataUrl?: string
): Promise<string> {
  if (typeof window === 'undefined') {
    throw new Error('composePrintableStrip must be run on the client.');
  }

  const canvas = document.createElement('canvas');
  // 4x6 ratio standard photobooth strip: 600 x 1800 (single 2x6 strip) or 1200 x 1800 (4x6 double/single)
  canvas.width = 1200;
  canvas.height = 1800;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get 2D canvas context');
  }

  // 1. Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. Header Branding
  ctx.fillStyle = '#1e1b4b'; // Deep indigo
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PHOTOBOOTH', canvas.width / 2, 90);

  ctx.fillStyle = '#64748b'; // Slate 500
  ctx.font = '500 24px Arial, sans-serif';
  ctx.fillText('MEMORIES IN A FLASH', canvas.width / 2, 130);

  // 3. Helper to load image
  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  };

  // 4. Render 3 photos vertically centered
  const photoWidth = 1060;
  const photoHeight = 440;
  const startX = (canvas.width - photoWidth) / 2;
  const startY = 170;
  const gap = 30;

  for (let i = 0; i < 3; i++) {
    const photo = photos.find((p) => p.slotIndex === i);
    const y = startY + i * (photoHeight + gap);

    if (photo?.dataUrl) {
      try {
        const img = await loadImage(photo.dataUrl);

        // Clip rounded corners with border
        ctx.save();
        ctx.beginPath();
        const radius = 16;
        ctx.roundRect(startX, y, photoWidth, photoHeight, radius);
        ctx.clip();

        // Draw image covering slot
        ctx.drawImage(img, startX, y, photoWidth, photoHeight);
        ctx.restore();

        // Border stroke
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(startX, y, photoWidth, photoHeight, 16);
        ctx.stroke();
      } catch (e) {
        console.warn('Failed to render photo slot:', i, e);
      }
    } else {
      // Empty slot placeholder
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(startX, y, photoWidth, photoHeight);
    }
  }

  // 5. Footer: Session Code & Date & QR Code
  const footerY = 1620;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 36px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(sessionCode || 'PHOTOBOOTH 2026', startX + 20, footerY + 50);

  ctx.fillStyle = '#64748b';
  ctx.font = '24px Arial, sans-serif';
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.fillText(dateStr, startX + 20, footerY + 95);

  // If QR data URL is present, render it on the right side of footer
  if (qrDataUrl) {
    try {
      const qrImg = await loadImage(qrDataUrl);
      const qrSize = 130;
      const qrX = canvas.width - startX - qrSize - 10;
      const qrY = footerY - 5;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    } catch {
      // QR image failed to load, continue without crashing
    }
  }

  return canvas.toDataURL('image/jpeg', 0.95);
}
