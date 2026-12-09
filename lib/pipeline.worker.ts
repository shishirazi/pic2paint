/// <reference lib="webworker" />
import { runPipeline } from "./pipeline";
import type { ProcessingSettings } from "@/types/paint";

export interface PipelineRequest {
  id: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
  settings: ProcessingSettings;
}

self.onmessage = async (e: MessageEvent<PipelineRequest>) => {
  const { id, width, height, buffer, settings } = e.data;
  try {
    const imageData = { width, height, data: new Uint8ClampedArray(buffer) } as ImageData;
    const result = await runPipeline(imageData, settings, (stage, partial) => {
      self.postMessage({ id, type: "stage", stage, partial });
    });
    self.postMessage({ id, type: "done", result }, [
      result.colorIndexMap.buffer,
      result.outlineMap.buffer,
    ]);
  } catch (err) {
    self.postMessage({ id, type: "error", message: String(err) });
  }
};
