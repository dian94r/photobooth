import { calculateAspectRatioFit } from './resize';

export interface ThumbnailOptions {
  maxDimension?: number;
}

export function computeThumbnailDimensions(
  origWidth: number,
  origHeight: number,
  maxDimension = 400
): { width: number; height: number } {
  return calculateAspectRatioFit(origWidth, origHeight, maxDimension, maxDimension);
}
