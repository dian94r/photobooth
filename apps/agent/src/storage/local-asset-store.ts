import fs from 'fs';
import path from 'path';
import { AssetType } from '@photobooth/shared';

export class LocalAssetStore {
  constructor(private baseDir: string) {
    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    const subDirs = ['original', 'processed', 'final', 'thumbnail'];
    for (const sub of subDirs) {
      const p = path.join(this.baseDir, sub);
      if (!fs.existsSync(p)) {
        fs.mkdirSync(p, { recursive: true });
      }
    }
  }

  public saveAsset(
    sessionId: string,
    slotIndex: number,
    assetType: AssetType,
    dataBuffer: Buffer | string
  ): string {
    const folder = assetType.toLowerCase();
    const extension = assetType === AssetType.ORIGINAL ? 'jpg' : 'png';
    // Immutable filename ensuring original is never overwritten
    const filename = `${sessionId}_slot_${slotIndex}_${Date.now()}.${extension}`;
    const targetPath = path.join(this.baseDir, folder, filename);

    if (typeof dataBuffer === 'string') {
      // Base64 dataURL or text
      const cleanData = dataBuffer.replace(/^data:image\/\w+;base64,/, '');
      fs.writeFileSync(targetPath, Buffer.from(cleanData, 'base64'));
    } else {
      fs.writeFileSync(targetPath, dataBuffer);
    }

    return targetPath;
  }

  public getAssetPath(relativePath: string): string {
    return path.join(this.baseDir, relativePath);
  }
}
