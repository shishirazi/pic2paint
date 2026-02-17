import type { ProcessingResult, ViewMode, ProcessingSettings } from "@/types/paint";
import { placeLabels } from "./labels";

export function render(
  canvas: HTMLCanvasElement,
  result: ProcessingResult,
  viewMode: ViewMode,
  settings: ProcessingSettings
): void {
  const { width, height, palette, colorIndexMap, outlineMap, regions } = result;

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const imgData = ctx.createImageData(width, height);
  const pixels = imgData.data;
  const total = width * height;

  if (viewMode === "paint-by-number") {
    for (let i = 0; i < total; i++) {
      const off = i * 4;
      if (outlineMap[i]) {
        pixels[off] = 0;
        pixels[off + 1] = 0;
        pixels[off + 2] = 0;
      } else {
        pixels[off] = 255;
        pixels[off + 1] = 255;
        pixels[off + 2] = 255;
      }
      pixels[off + 3] = 255;
    }
  } else if (viewMode === "color-map") {
    for (let i = 0; i < total; i++) {
      const off = i * 4;
      if (settings.showOutlines && outlineMap[i]) {
        pixels[off] = 0;
        pixels[off + 1] = 0;
        pixels[off + 2] = 0;
      } else {
        const c = palette[colorIndexMap[i]];
        pixels[off] = c.r;
        pixels[off + 1] = c.g;
        pixels[off + 2] = c.b;
      }
      pixels[off + 3] = 255;
    }
  } else {
    // outline only
    for (let i = 0; i < total; i++) {
      const off = i * 4;
      if (outlineMap[i]) {
        pixels[off] = 0;
        pixels[off + 1] = 0;
        pixels[off + 2] = 0;
      } else {
        pixels[off] = 255;
        pixels[off + 1] = 255;
        pixels[off + 2] = 255;
      }
      pixels[off + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Draw labels
  const showLabels =
    viewMode === "paint-by-number" ||
    (viewMode === "color-map" && settings.showNumbers);

  if (showLabels) {
    const labels = placeLabels(regions, palette, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const label of labels) {
      ctx.font = `bold ${label.fontSize}px sans-serif`;
      const metrics = ctx.measureText(label.text);

      const pad = 2;
      const tw = metrics.width + pad * 2;
      const th = label.fontSize + pad * 2;

      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillRect(label.x - tw / 2, label.y - th / 2, tw, th);

      ctx.fillStyle = "#000";
      ctx.font = `bold ${label.fontSize}px sans-serif`;
      ctx.fillText(label.text, label.x, label.y);
    }
  }
}
