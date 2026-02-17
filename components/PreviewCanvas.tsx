"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { ViewMode, ProcessingStatus } from "@/types/paint";
import { Loader2 } from "lucide-react";

interface PreviewCanvasProps {
  originalUrl: string | null;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  status: ProcessingStatus;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  hasResult: boolean;
}

const STATUS_LABELS: Record<ProcessingStatus, string> = {
  idle: "",
  converting: "Converting image…",
  "reducing-colors": "Reducing colors…",
  "finding-regions": "Finding regions…",
  "cleaning-up": "Cleaning up small areas…",
  "drawing-template": "Drawing template…",
  done: "",
  error: "Something went wrong",
};

export default function PreviewCanvas({
  originalUrl,
  viewMode,
  onViewModeChange,
  status,
  canvasRef,
  hasResult,
}: PreviewCanvasProps) {
  const isProcessing = !["idle", "done", "error"].includes(status);

  return (
    <div className="paper-card rounded-2xl p-5 flex flex-col h-full">
      <Tabs
        value={viewMode}
        onValueChange={(v) => onViewModeChange(v as ViewMode)}
        className="flex flex-col h-full"
      >
        <TabsList className="self-center mb-4">
          <TabsTrigger value="paint-by-number">Paint by Number</TabsTrigger>
          <TabsTrigger value="color-map">Color Map</TabsTrigger>
          <TabsTrigger value="outline">Outline</TabsTrigger>
        </TabsList>

        <div className="flex-1 relative rounded-xl overflow-hidden bg-stone-50 border border-stone-200 min-h-[300px] flex items-center justify-center">
          {/* Processing spinner overlay */}
          {isProcessing && (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 text-stone-400 animate-spin" />
              <p className="text-sm font-medium text-stone-500">
                {STATUS_LABELS[status]}
              </p>
            </div>
          )}

          {/* Empty state */}
          {!originalUrl && !isProcessing && (
            <p className="text-stone-400 text-sm">
              Upload a photo to get started
            </p>
          )}

          {/* Show original image before processing completes */}
          {originalUrl && !hasResult && !isProcessing && (
            <img
              src={originalUrl}
              alt="Original"
              className="max-w-full max-h-full object-contain"
            />
          )}

          {/* Canvas for rendered results */}
          <canvas
            ref={canvasRef}
            className={`max-w-full max-h-full object-contain ${
              hasResult ? "block" : "hidden"
            }`}
          />
        </div>
      </Tabs>
    </div>
  );
}
