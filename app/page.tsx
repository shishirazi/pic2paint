"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Paintbrush, Plus } from "lucide-react";
import UploadDropzone from "@/components/UploadDropzone";
import ControlsPanel from "@/components/ControlsPanel";
import PreviewCanvas from "@/components/PreviewCanvas";
import PalettePanel from "@/components/PalettePanel";
import DownloadMenu, { type ExportAction } from "@/components/DownloadMenu";
import { loadImageData } from "@/lib/imageLoad";
import { runPipeline } from "@/lib/pipeline";
import { render } from "@/lib/render";
import { exportTemplatePng, exportColorMapPng } from "@/lib/exportPng";
import { exportTemplatePdf, exportPalettePdf } from "@/lib/exportPdf";
import type {
  ProcessingSettings,
  ProcessingStatus,
  PaletteColor,
  ProcessingResult,
  ViewMode,
} from "@/types/paint";

const DEFAULT_SETTINGS: ProcessingSettings = {
  numColors: 12,
  detail: 3,
  showNumbers: true,
  showOutlines: true,
  paperSize: "letter",
  shapeStyle: "smooth",
};

/** Render the preview at 2× so numbers stay sharp when zoomed / on retina. */
const PREVIEW_SCALE = 2;

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

let worker: Worker | null = null;
let nextJobId = 0;

/** Run the pipeline off the main thread so the UI stays responsive. */
function runInWorker(
  data: ImageData,
  settings: ProcessingSettings,
  onStage: (stage: ProcessingStatus, partial?: Partial<ProcessingResult>) => void
): Promise<ProcessingResult> {
  worker ??= new Worker(new URL("../lib/pipeline.worker.ts", import.meta.url));
  const w = worker;
  const id = ++nextJobId;
  return new Promise((resolve, reject) => {
    const onMessage = (e: MessageEvent) => {
      const msg = e.data;
      if (msg.id !== id) return;
      if (msg.type === "stage") {
        onStage(msg.stage, msg.partial);
        return;
      }
      w.removeEventListener("message", onMessage);
      if (msg.type === "done") resolve(msg.result);
      else reject(new Error(msg.message));
    };
    w.addEventListener("message", onMessage);
    // Copy pixels: the original ImageData is kept for "Regenerate".
    const buffer = data.data.slice().buffer;
    w.postMessage({ id, width: data.width, height: data.height, buffer, settings }, [buffer]);
  });
}

export default function Home() {
  const [settings, setSettings] = useState<ProcessingSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<ProcessingStatus>("idle");
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("paint-by-number");
  const [palette, setPalette] = useState<PaletteColor[]>([]);
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [imageData, setImageData] = useState<ImageData | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const processImage = useCallback(
    async (data: ImageData, s: ProcessingSettings) => {
      try {
        const onStage = async (stage: ProcessingStatus, partial?: Partial<ProcessingResult>) => {
          setStatus(stage);
          if (partial?.palette) setPalette(partial.palette);
          await yieldToUI();
        };
        const processingResult =
          typeof Worker !== "undefined"
            ? await runInWorker(data, s, onStage)
            : await runPipeline(data, s, onStage);
        setPalette(processingResult.palette);

        setResult(processingResult);

        if (canvasRef.current) {
          render(canvasRef.current, processingResult, viewMode, s, PREVIEW_SCALE);
        }

        setStatus("done");
      } catch (err) {
        console.error("Processing error:", err);
        setStatus("error");
      }
    },
    [viewMode]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setImageFile(file);
      const url = URL.createObjectURL(file);
      setOriginalUrl(url);
      setPalette([]);
      setResult(null);

      setStatus("converting");
      try {
        const data = await loadImageData(file);
        setImageData(data);
        await processImage(data, settings);
      } catch (err) {
        console.error("Load error:", err);
        setStatus("error");
      }
    },
    [settings, processImage]
  );

  const handleNew = useCallback(() => {
    setImageFile(null);
    setOriginalUrl(null);
    setPalette([]);
    setResult(null);
    setImageData(null);
    setStatus("idle");
  }, []);

  const handleRegenerate = useCallback(() => {
    if (imageData) {
      processImage(imageData, settings);
    }
  }, [imageData, settings, processImage]);

  const handleExport = useCallback(
    (action: ExportAction) => {
      if (!result) return;
      switch (action) {
        case "template-pdf":
          exportTemplatePdf(result, settings);
          break;
        case "palette-pdf":
          exportPalettePdf(result.palette, settings);
          break;
        case "template-png":
          exportTemplatePng(result, settings);
          break;
        case "colormap-png":
          exportColorMapPng(result, settings);
          break;
      }
    },
    [result, settings]
  );

  // Re-render when view options change without re-running pipeline
  useEffect(() => {
    if (result && canvasRef.current) {
      render(canvasRef.current, result, viewMode, settings, PREVIEW_SCALE);
    }
  }, [result, viewMode, settings.showNumbers, settings.showOutlines]);

  const hasImage = !!originalUrl;
  const hasResult = !!result;

  return (
    <div className="paper-bg min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-stone-200/60 bg-white/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Paintbrush className="w-5 h-5 text-stone-600" />
            <h1 className="text-base font-semibold text-stone-800 tracking-tight">
              Paint by Number Studio
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleNew}>
              <Plus className="w-4 h-4 mr-1" />
              New
            </Button>
            <DownloadMenu onExport={handleExport} disabled={!hasResult} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] mx-auto w-full px-6 py-6">
        {!hasImage ? (
          /* Upload state */
          <div className="max-w-lg mx-auto mt-[10vh]">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-semibold text-stone-800 mb-2">
                Create your paint-by-number
              </h2>
              <p className="text-stone-500">
                Upload any photo to generate a beautiful, printable template
              </p>
            </div>
            <UploadDropzone onFileSelected={handleFileSelected} />
          </div>
        ) : (
          /* Three-column workspace */
          <div className="grid grid-cols-[260px_1fr_240px] gap-5 h-[calc(100vh-7rem)]">
            {/* Left: Controls */}
            <div className="overflow-y-auto">
              <ControlsPanel
                settings={settings}
                onChange={setSettings}
                onRegenerate={handleRegenerate}
                disabled={status !== "idle" && status !== "done"}
              />
            </div>

            {/* Center: Preview */}
            <PreviewCanvas
              originalUrl={originalUrl}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              status={status}
              canvasRef={canvasRef}
              hasResult={hasResult}
            />

            {/* Right: Palette */}
            <div className="overflow-y-auto">
              <PalettePanel palette={palette} visible={hasResult} />
              {!hasResult && (
                <div className="paper-card rounded-2xl p-5 text-center">
                  <p className="text-sm text-stone-400">
                    Palette will appear after generation
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
