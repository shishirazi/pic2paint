import type { ProcessingResult, ProcessingSettings } from "@/types/paint";
import { render } from "./render";

function renderToOffscreen(
  result: ProcessingResult,
  viewMode: "paint-by-number" | "color-map",
  settings: ProcessingSettings,
  scale: number = 3
): HTMLCanvasElement {
  const dst = document.createElement("canvas");
  render(dst, result, viewMode, settings, scale);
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
