import type { Region, PaperSize } from "@/types/paint";
import { segment } from "./segment";

const PENNY_DIAMETER_MM = 19.05;
const PENNY_RADIUS_MM = PENNY_DIAMETER_MM / 2;
const PENNY_AREA_MM2 = Math.PI * PENNY_RADIUS_MM * PENNY_RADIUS_MM;
const MAX_REGIONS_PER_PENNY = 4;

/** Compute pixels-per-mm based on image dimensions and paper size */
function pixelsPerMm(width: number, height: number, paperSize: PaperSize): number {
  // Printable area with 15mm margins on each side
  const paperMm = paperSize === "a4"
    ? { w: 210 - 30, h: 297 - 30 }
    : { w: 215.9 - 30, h: 279.4 - 30 };

  // Image is fit to printable area preserving aspect ratio
  const scaleW = width / paperMm.w;
  const scaleH = height / paperMm.h;
  return Math.max(scaleW, scaleH);
}

function mergeSmallRegions(
  map: Uint16Array,
  regions: Region[],
  width: number,
  minPixels: number
): void {
  const sorted = [...regions].sort((a, b) => a.pixelCount - b.pixelCount);

  for (const region of sorted) {
    if (region.pixelCount >= minPixels) continue;

    const neighborCounts = new Map<number, number>();
    for (const idx of region.pixels) {
      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0 && map[idx - 1] !== region.colorId)
        neighborCounts.set(map[idx - 1], (neighborCounts.get(map[idx - 1]) || 0) + 1);
      if (x < width - 1 && map[idx + 1] !== region.colorId)
        neighborCounts.set(map[idx + 1], (neighborCounts.get(map[idx + 1]) || 0) + 1);
      if (y > 0 && map[idx - width] !== region.colorId)
        neighborCounts.set(map[idx - width], (neighborCounts.get(map[idx - width]) || 0) + 1);
      if (y < (map.length / width) - 1 && map[idx + width] !== region.colorId)
        neighborCounts.set(map[idx + width], (neighborCounts.get(map[idx + width]) || 0) + 1);
    }

    if (neighborCounts.size === 0) continue;

    let bestColor = region.colorId;
    let bestCount = 0;
    for (const [color, count] of neighborCounts) {
      if (count > bestCount) {
        bestCount = count;
        bestColor = color;
      }
    }

    for (const idx of region.pixels) {
      map[idx] = bestColor;
    }
  }
}

export function cleanup(
  regions: Region[],
  colorIndexMap: Uint16Array,
  width: number,
  height: number,
  detail: number,
  paperSize: PaperSize = "letter"
): { colorIndexMap: Uint16Array; regions: Region[] } {
  const total = width * height;

  // --- Pass 1: detail-based cleanup (original logic) ---
  const thresholdFraction = 0.005 * Math.pow(0.25, (detail - 1) / 4);
  const detailMinPixels = Math.max(4, Math.floor(total * thresholdFraction));

  const map = new Uint16Array(colorIndexMap);
  mergeSmallRegions(map, regions, width, detailMinPixels);

  // --- Pass 2: penny-density rule ---
  // Each region must be at least 1/MAX_REGIONS_PER_PENNY of a penny area (in pixels)
  // so you never have more than 4 regions crammed into a penny-sized space
  const pxPerMm = pixelsPerMm(width, height, paperSize);
  const pennyAreaPx = PENNY_AREA_MM2 * pxPerMm * pxPerMm;
  const pennyMinPixels = Math.floor(pennyAreaPx / MAX_REGIONS_PER_PENNY);

  const regionsAfterPass1 = segment(map, width, height);
  mergeSmallRegions(map, regionsAfterPass1, width, pennyMinPixels);

  const finalRegions = segment(map, width, height);
  return { colorIndexMap: map, regions: finalRegions };
}
