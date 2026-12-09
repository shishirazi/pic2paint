"use client";

import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RotateCcw } from "lucide-react";
import type { ProcessingSettings, PaperSize, ShapeStyle } from "@/types/paint";

interface ControlsPanelProps {
  settings: ProcessingSettings;
  onChange: (settings: ProcessingSettings) => void;
  onRegenerate: () => void;
  disabled?: boolean;
}

export default function ControlsPanel({
  settings,
  onChange,
  onRegenerate,
  disabled,
}: ControlsPanelProps) {
  const update = (partial: Partial<ProcessingSettings>) =>
    onChange({ ...settings, ...partial });

  return (
    <div className="paper-card rounded-2xl p-5 space-y-6">
      <h2 className="text-sm font-semibold text-stone-500 uppercase tracking-wider">
        Settings
      </h2>

      {/* Number of Colors */}
      <div className="space-y-2">
        <div className="flex justify-between">
          <Label className="text-stone-600">Colors</Label>
          <span className="text-sm font-medium text-stone-800">
            {settings.numColors}
          </span>
        </div>
        <Slider
          min={6}
          max={24}
          step={1}
          value={[settings.numColors]}
          onValueChange={([v]) => update({ numColors: v })}
          disabled={disabled}
        />
      </div>

      {/* Detail */}
      <div className="space-y-2">
        <div className="flex justify-between">
          <Label className="text-stone-600">Detail</Label>
          <span className="text-sm font-medium text-stone-800">
            {["Low", "Medium-Low", "Medium", "Medium-High", "High"][settings.detail - 1]}
          </span>
        </div>
        <Slider
          min={1}
          max={5}
          step={1}
          value={[settings.detail]}
          onValueChange={([v]) => update({ detail: v })}
          disabled={disabled}
        />
      </div>

      {/* Shape style */}
      <div className="space-y-2">
        <Label className="text-stone-600">Shape style</Label>
        <Select
          value={settings.shapeStyle}
          onValueChange={(v) => update({ shapeStyle: v as ShapeStyle })}
          disabled={disabled}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="smooth">Smooth shapes</SelectItem>
            <SelectItem value="detail">Photo detail</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-stone-400">
          {settings.shapeStyle === "smooth"
            ? "Simpler regions that follow edges. Easier to paint."
            : "Closer to the photo's colors, with busier shapes."}
        </p>
      </div>

      {/* Toggles */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-stone-600">Show numbers</Label>
          <Switch
            checked={settings.showNumbers}
            onCheckedChange={(v) => update({ showNumbers: v })}
            disabled={disabled}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label className="text-stone-600">Show outlines</Label>
          <Switch
            checked={settings.showOutlines}
            onCheckedChange={(v) => update({ showOutlines: v })}
            disabled={disabled}
          />
        </div>
      </div>

      {/* Paper Size */}
      <div className="space-y-2">
        <Label className="text-stone-600">Paper size</Label>
        <Select
          value={settings.paperSize}
          onValueChange={(v) => update({ paperSize: v as PaperSize })}
          disabled={disabled}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="letter">Letter (8.5 &times; 11&quot;)</SelectItem>
            <SelectItem value="a4">A4 (210 &times; 297 mm)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Regenerate */}
      <Button
        onClick={onRegenerate}
        disabled={disabled}
        variant="outline"
        className="w-full"
      >
        <RotateCcw className="w-4 h-4 mr-2" />
        Regenerate
      </Button>
    </div>
  );
}
