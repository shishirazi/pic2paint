import type { Region, PaletteColor } from "@/types/paint";

export interface LabelPlacement {
  x: number;
  y: number;
  text: string;
  fontSize: number;
}

/**
 * One label per region, at the point deepest inside the region, sized to fit
 * the largest circle that fits there. Coordinates are in source pixels.
 */
export function placeLabels(
  regions: Region[],
  palette: PaletteColor[],
  width: number,
  height: number
): LabelPlacement[] {
  const maxFont = Math.max(10, Math.round(Math.min(width, height) / 70));
  const minFont = Math.max(6, maxFont * 0.5);
  const labels: LabelPlacement[] = [];

  for (const region of regions) {
    const color = palette[region.colorId];
    if (!color) continue;
    const text = String(color.id);
    // Two-digit labels are ~1.2× as wide as tall; keep the text inside the circle.
    const fit = region.labelRadius * (text.length > 1 ? 1.25 : 1.6);
    labels.push({
      x: region.labelX + 0.5,
      y: region.labelY + 0.5,
      text,
      fontSize: Math.max(minFont, Math.min(maxFont, fit)),
    });
  }

  return labels;
}
