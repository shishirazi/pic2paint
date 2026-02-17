import type { ProcessingResult, ProcessingSettings } from "@/types/paint";
import { render } from "./render";

function renderToOffscreen(
  result: ProcessingResult,
  viewMode: "paint-by-number" | "color-map",
  settings: ProcessingSettings,
  scale: number = 3
): HTMLCanvasElement {
  const src = document.createElement("canvas");
  render(src, result, viewMode, settings);

  const dst = document.createElement("canvas");
  dst.width = result.width * scale;
  dst.height = result.height * scale;
  const ctx = dst.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, dst.width, dst.height);

  return dst;
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function exportTemplatePng(
  result: ProcessingResult,
  settings: ProcessingSettings
): void {
  const canvas = renderToOffscreen(result, "paint-by-number", settings);
  downloadDataUrl(canvas.toDataURL("image/png"), "paint-by-number-template.png");
}

export function exportColorMapPng(
  result: ProcessingResult,
  settings: ProcessingSettings
): void {
  const canvas = renderToOffscreen(result, "color-map", settings);
  downloadDataUrl(canvas.toDataURL("image/png"), "paint-by-number-colormap.png");
}
