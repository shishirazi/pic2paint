import type { ProcessingResult, ProcessingSettings, ProcessingStatus } from "@/types/paint";
import { imageToLab } from "./color";
import { bilateralLab } from "./smooth";
import { quantizeLab, quantizeSuperpixels, buildPalette } from "./quantize";
import { slic } from "./slic";
import { minRegionPixels } from "./cleanup";
import { cleanup } from "./cleanup";
import { segment } from "./segment";
import { generateOutline } from "./outline";

/**
 * Photo → paint-by-number template.
 *   smooth (edge-preserving) → [SLIC superpixels] → k-means in Lab → cleanup (speckle, small and
 *   thin regions) → palette from final regions → regions + label anchors → outlines
 * `onStage` is awaited between stages so the UI can update.
 */
export async function runPipeline(
  imageData: ImageData,
  settings: ProcessingSettings,
  onStage?: (status: ProcessingStatus, partial?: Partial<ProcessingResult>) => void | Promise<void>
): Promise<ProcessingResult> {
  const { width, height, data } = imageData;
  const total = width * height;

  await onStage?.("reducing-colors");
  const lab = imageToLab(data, total);
  // Lower detail → stronger smoothing → broader, simpler shapes.
  const iterations = settings.detail <= 2 ? 3 : 2;
  const smoothed = bilateralLab(lab, width, height, 3, 9, iterations);
  let quantized;
  if (settings.shapeStyle !== "detail") {
    // Superpixels a fraction of the smallest allowed region, so details that
    // survive cleanup are still drawn from several superpixels.
    const spSize = Math.max(30, minRegionPixels(width, height, settings.detail, settings.paperSize) / 4);
    const sp = slic(smoothed, width, height, spSize);
    quantized = quantizeSuperpixels(smoothed, sp.labels, sp.count, settings.numColors);
  } else {
    quantized = quantizeLab(smoothed, total, settings.numColors);
  }
  const { colorIndexMap: rawMap, centers } = quantized;

  await onStage?.("cleaning-up");
  const cleaned = cleanup(rawMap, centers, width, height, settings.detail, settings.paperSize);
  const { palette, colorIndexMap } = buildPalette(cleaned, lab, settings.numColors);

  await onStage?.("finding-regions", { palette });
  const regions = segment(colorIndexMap, width, height);

  await onStage?.("drawing-template");
  const outlineMap = generateOutline(colorIndexMap, width, height);

  return { width, height, palette, colorIndexMap, regions, outlineMap };
}
