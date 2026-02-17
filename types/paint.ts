export interface PaletteColor {
  id: number;
  r: number;
  g: number;
  b: number;
  hex: string;
  pixelCount: number;
  percentage: number;
}

export interface Region {
  id: number;
  colorId: number;
  pixels: number[];      // flat indices into w*h
  pixelCount: number;
  bbox: { x: number; y: number; w: number; h: number };
  centroidX: number;
  centroidY: number;
}

export interface ProcessingResult {
  width: number;
  height: number;
  palette: PaletteColor[];
  colorIndexMap: Uint16Array;   // w*h, maps pixel → colorId
  regions: Region[];
  outlineMap: Uint8Array;       // w*h, 1 = outline pixel
}

export type ViewMode = "paint-by-number" | "color-map" | "outline";

export type PaperSize = "letter" | "a4";

export interface ProcessingSettings {
  numColors: number;     // 6–24
  detail: number;        // 1–5 (1=low detail/more cleanup, 5=high detail)
  showNumbers: boolean;
  showOutlines: boolean;
  paperSize: PaperSize;
}

export type ProcessingStatus =
  | "idle"
  | "converting"
  | "reducing-colors"
  | "finding-regions"
  | "cleaning-up"
  | "drawing-template"
  | "done"
  | "error";
