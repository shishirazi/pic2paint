import type { ProcessingResult, ProcessingSettings, PaletteColor } from "@/types/paint";
import { render } from "./render";

export function exportTemplatePdf(
  result: ProcessingResult,
  settings: ProcessingSettings
): void {
  import("jspdf").then(({ jsPDF }) => {
    const src = document.createElement("canvas");
    render(src, result, "paint-by-number", settings);

    const scaled = document.createElement("canvas");
    scaled.width = result.width * 3;
    scaled.height = result.height * 3;
    const ctx = scaled.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, scaled.width, scaled.height);

    const imgData = scaled.toDataURL("image/jpeg", 0.95);

    const landscape = result.width > result.height;
    const orientation = landscape ? "landscape" : "portrait";
    const format = settings.paperSize === "a4" ? "a4" : "letter";

    const doc = new jsPDF({ orientation, format, unit: "mm" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    const margin = 15;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const aspect = result.width / result.height;

    let imgW = maxW;
    let imgH = imgW / aspect;
    if (imgH > maxH) {
      imgH = maxH;
      imgW = imgH * aspect;
    }

    const x = (pageW - imgW) / 2;
    const y = (pageH - imgH) / 2;

    doc.addImage(imgData, "JPEG", x, y, imgW, imgH);
    doc.save("paint-by-number-template.pdf");
  });
}

export function exportPalettePdf(
  palette: PaletteColor[],
  settings: ProcessingSettings
): void {
  import("jspdf").then(({ jsPDF }) => {
    const format = settings.paperSize === "a4" ? "a4" : "letter";
    const doc = new jsPDF({ orientation: "portrait", format, unit: "mm" });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFontSize(18);
    doc.text("Paint by Number \u2014 Palette Reference", pageW / 2, 20, {
      align: "center",
    });

    const margin = 15;
    const cols = 4;
    const cellW = (pageW - margin * 2) / cols;
    const cellH = 22;
    const startY = 35;

    palette.forEach((color, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = margin + col * cellW;
      const y = startY + row * cellH;

      const swatchSize = 12;
      doc.setFillColor(color.r, color.g, color.b);
      doc.rect(x + 2, y, swatchSize, swatchSize, "F");
      doc.setDrawColor(180, 180, 180);
      doc.rect(x + 2, y, swatchSize, swatchSize, "S");

      doc.setFontSize(11);
      doc.setTextColor(0, 0, 0);
      doc.text(String(color.id), x + swatchSize + 5, y + 5);

      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(color.hex, x + swatchSize + 5, y + 10);

      doc.text(`${color.percentage}%`, x + 2, y + swatchSize + 5);
    });

    doc.save("palette-reference.pdf");
  });
}
