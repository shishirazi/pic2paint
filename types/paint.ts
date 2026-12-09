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
  /** Label anchor: the pixel deepest inside the region (always inside it). */
  labelX: number;
  labelY: number;
  /** Radius (px) of the largest circle that fits in the region at the anchor. */
  labelRadius: number;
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

/**
 * smooth: SLIC superpixels → simpler shapes that follow object edges.
 * detail: per-pixel clustering → more faithful color, busier shapes.
 */
export type ShapeStyle = "smooth" | "detail";

export interface ProcessingSettings {
  numColors: number;     // 6–24
  detail: number;        // 1–5 (1=low detail/more cleanup, 5=high detail)
  showNumbers: boolean;
  showOutlines: boolean;
  paperSize: PaperSize;
  shapeStyle: ShapeStyle;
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
