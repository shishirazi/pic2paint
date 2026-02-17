"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Download, FileImage, FileText } from "lucide-react";

export type ExportAction =
  | "template-pdf"
  | "palette-pdf"
  | "template-png"
  | "colormap-png";

interface DownloadMenuProps {
  onExport: (action: ExportAction) => void;
  disabled?: boolean;
}

export default function DownloadMenu({ onExport, disabled }: DownloadMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={disabled} size="sm">
          <Download className="w-4 h-4 mr-2" />
          Download
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onExport("template-pdf")}>
          <FileText className="w-4 h-4 mr-2" />
          Template PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport("palette-pdf")}>
          <FileText className="w-4 h-4 mr-2" />
          Palette PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport("template-png")}>
          <FileImage className="w-4 h-4 mr-2" />
          Template PNG
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport("colormap-png")}>
          <FileImage className="w-4 h-4 mr-2" />
          Color Map PNG
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
