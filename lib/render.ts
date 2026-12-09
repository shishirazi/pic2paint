import type { ProcessingResult, ViewMode, ProcessingSettings } from "@/types/paint";
import { placeLabels } from "./labels";

/** Gray outlines are easy to follow but get covered by paint, unlike black. */
const OUTLINE = [96, 96, 96];
const LABEL_COLOR = "#3a3a3a";

/**
 * Draw the template. `scale` renders at a multiple of the source resolution:
 * regions and outlines are pixel-upscaled, but numbers are drawn as vector
 * text at full resolution so they stay crisp in prints and exports.
 */
export function render(
  canvas: HTMLCanvasElement,
  result: ProcessingResult,
  viewMode: ViewMode,
  settings: ProcessingSettings,
  scale: number = 1
): void {
  const { width, height, palette, colorIndexMap, outlineMap, regions } = result;
  const s = Math.max(1, Math.round(scale));
  const W = width * s, H = height * s;

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const imgData = ctx.createImageData(W, H);
  const px = imgData.data;
  const drawOutline = viewMode !== "color-map" || settings.showOutlines;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let r = 255, g = 255, b = 255;
      if (drawOutline && outlineMap[i]) {
        [r, g, b] = OUTLINE;
      } else if (viewMode === "color-map") {
        const c = palette[colorIndexMap[i]];
        r = c.r; g = c.g; b = c.b;
      }
      for (let dy = 0; dy < s; dy++) {
        let off = ((y * s + dy) * W + x * s) * 4;
        for (let dx = 0; dx < s; dx++, off += 4) {
          px[off] = r; px[off + 1] = g; px[off + 2] = b; px[off + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const showLabels =
    viewMode === "paint-by-number" ||
    (viewMode === "color-map" && settings.showNumbers);
  if (!showLabels) return;

  const labels = placeLabels(regions, palette, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const label of labels) {
    const fs = label.fontSize * s;
    ctx.font = `600 ${fs}px sans-serif`;
    const x = label.x * s, y = label.y * s;
    if (viewMode === "color-map") {
      // Keep numbers readable on top of dark colors.
      ctx.lineWidth = Math.max(2, fs * 0.18);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.strokeText(label.text, x, y);
    }
    ctx.fillStyle = LABEL_COLOR;
    ctx.fillText(label.text, x, y);
  }
}
