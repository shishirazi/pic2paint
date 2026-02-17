import type { PaletteColor } from "@/types/paint";

interface ColorBox {
  pixels: Uint8Array[];
}

function channelRange(pixels: Uint8Array[], ch: number): number {
  let min = 255, max = 0;
  for (const p of pixels) {
    if (p[ch] < min) min = p[ch];
    if (p[ch] > max) max = p[ch];
  }
  return max - min;
}

function medianCut(pixels: Uint8Array[], numColors: number): [number, number, number][] {
  const boxes: ColorBox[] = [{ pixels }];

  while (boxes.length < numColors) {
    let bestIdx = 0;
    let bestRange = -1;
    let bestCh = 0;

    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].pixels.length < 2) continue;
      for (let ch = 0; ch < 3; ch++) {
        const range = channelRange(boxes[i].pixels, ch);
        if (range > bestRange) {
          bestRange = range;
          bestIdx = i;
          bestCh = ch;
        }
      }
    }

    if (bestRange <= 0) break;

    const box = boxes[bestIdx];
    box.pixels.sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = Math.floor(box.pixels.length / 2);
    boxes.splice(bestIdx, 1,
      { pixels: box.pixels.slice(0, mid) },
      { pixels: box.pixels.slice(mid) }
    );
  }

  return boxes.map((box) => {
    let rSum = 0, gSum = 0, bSum = 0;
    for (const p of box.pixels) {
      rSum += p[0];
      gSum += p[1];
      bSum += p[2];
    }
    const n = box.pixels.length;
    return [Math.round(rSum / n), Math.round(gSum / n), Math.round(bSum / n)] as [number, number, number];
  });
}

function findNearestColor(r: number, g: number, b: number, palette: [number, number, number][]): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const dr = r - palette[i][0];
    const dg = g - palette[i][1];
    const db = b - palette[i][2];
    const dist = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function toHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function quantize(
  imageData: ImageData,
  numColors: number
): { palette: PaletteColor[]; colorIndexMap: Uint16Array } {
  const { data, width, height } = imageData;
  const totalPixels = width * height;

  // Sample up to ~50,000 pixels for median cut
  const sampleRate = Math.max(1, Math.floor(totalPixels / 50000));
  const sampled: Uint8Array[] = [];
  for (let i = 0; i < totalPixels; i += sampleRate) {
    const off = i * 4;
    sampled.push(new Uint8Array([data[off], data[off + 1], data[off + 2]]));
  }

  const colors = medianCut(sampled, numColors);

  // Map every pixel to nearest palette color
  const colorIndexMap = new Uint16Array(totalPixels);
  const counts = new Array(colors.length).fill(0);

  for (let i = 0; i < totalPixels; i++) {
    const off = i * 4;
    const idx = findNearestColor(data[off], data[off + 1], data[off + 2], colors);
    colorIndexMap[i] = idx;
    counts[idx]++;
  }

  // Sort palette by pixel count descending
  const order = colors.map((_, i) => i).sort((a, b) => counts[b] - counts[a]);
  const remap = new Uint16Array(colors.length);
  order.forEach((oldIdx, newIdx) => {
    remap[oldIdx] = newIdx;
  });

  // Remap colorIndexMap
  for (let i = 0; i < totalPixels; i++) {
    colorIndexMap[i] = remap[colorIndexMap[i]];
  }

  // Build palette
  const palette: PaletteColor[] = order.map((oldIdx, newIdx) => ({
    id: newIdx + 1,
    r: colors[oldIdx][0],
    g: colors[oldIdx][1],
    b: colors[oldIdx][2],
    hex: toHex(colors[oldIdx][0], colors[oldIdx][1], colors[oldIdx][2]),
    pixelCount: counts[oldIdx],
    percentage: Math.round((counts[oldIdx] / totalPixels) * 1000) / 10,
  }));

  return { palette, colorIndexMap };
}

export function recomputePaletteCounts(
  palette: PaletteColor[],
  colorIndexMap: Uint16Array
): PaletteColor[] {
  const total = colorIndexMap.length;
  const counts = new Array(palette.length).fill(0);
  for (let i = 0; i < total; i++) {
    counts[colorIndexMap[i]]++;
  }
  return palette.map((c, i) => ({
    ...c,
    pixelCount: counts[i],
    percentage: Math.round((counts[i] / total) * 1000) / 10,
  }));
}
