import type { Region, PaletteColor } from "@/types/paint";

export interface LabelPlacement {
  x: number;
  y: number;
  text: string;
  fontSize: number;
}

export function placeLabels(
  regions: Region[],
  palette: PaletteColor[],
  width: number,
  height: number,
  minPixels: number = 80
): LabelPlacement[] {
  const labels: LabelPlacement[] = [];

  for (const region of regions) {
    if (region.pixelCount < minPixels) continue;

    const color = palette[region.colorId];
    if (!color) continue;

    const fontSize = Math.min(24, Math.max(8, Math.sqrt(region.pixelCount) * 0.35));

    labels.push({
      x: region.centroidX,
      y: region.centroidY,
      text: String(color.id),
      fontSize,
    });
  }

  return labels;
}
