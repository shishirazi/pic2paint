"use client";

import { useCallback } from "react";
import { Upload, Image as ImageIcon } from "lucide-react";

interface UploadDropzoneProps {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
}

export default function UploadDropzone({ onFileSelected, disabled }: UploadDropzoneProps) {
  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) onFileSelected(file);
    },
    [onFileSelected]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onFileSelected(file);
    },
    [onFileSelected]
  );

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      className={`
        paper-card rounded-2xl border-2 border-dashed border-stone-300
        p-12 text-center transition-all
        hover:border-stone-400 hover:shadow-md
        ${disabled ? "opacity-50 pointer-events-none" : "cursor-pointer"}
      `}
    >
      <label className="flex flex-col items-center gap-4 cursor-pointer">
        <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center">
          <Upload className="w-7 h-7 text-stone-500" />
        </div>
        <div>
          <p className="text-lg font-medium text-stone-700">
            Drop your photo here
          </p>
          <p className="text-sm text-stone-400 mt-1">
            or click to browse &middot; JPG, PNG, HEIC supported
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-400">
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Max 20 MB</span>
        </div>
        <input
          type="file"
          accept="image/*,.heic,.heif"
          onChange={handleChange}
          className="hidden"
          disabled={disabled}
        />
      </label>
    </div>
  );
}
