import type { Region } from "@/types/paint";

/**
 * Label 4-connected same-color areas. Returns a per-pixel region id map plus
 * region sizes and colors (without pixel lists, which are expensive).
 */
export function labelRegions(
  colorIndexMap: Uint16Array,
  width: number,
  height: number
): { regionMap: Int32Array; sizes: number[]; colors: number[] } {
  const total = width * height;
  const regionMap = new Int32Array(total).fill(-1);
  const sizes: number[] = [];
  const colors: number[] = [];
  const stack = new Int32Array(total);

  for (let i = 0; i < total; i++) {
    if (regionMap[i] !== -1) continue;
    const id = sizes.length;
    const colorId = colorIndexMap[i];
    let sp = 0;
    stack[sp++] = i;
    regionMap[i] = id;
    let count = 0;
    while (sp > 0) {
      const idx = stack[--sp];
      count++;
      const x = idx % width;
      if (x > 0 && regionMap[idx - 1] === -1 && colorIndexMap[idx - 1] === colorId) {
        regionMap[idx - 1] = id; stack[sp++] = idx - 1;
      }
      if (x < width - 1 && regionMap[idx + 1] === -1 && colorIndexMap[idx + 1] === colorId) {
        regionMap[idx + 1] = id; stack[sp++] = idx + 1;
      }
      if (idx >= width && regionMap[idx - width] === -1 && colorIndexMap[idx - width] === colorId) {
        regionMap[idx - width] = id; stack[sp++] = idx - width;
      }
      if (idx < total - width && regionMap[idx + width] === -1 && colorIndexMap[idx + width] === colorId) {
        regionMap[idx + width] = id; stack[sp++] = idx + width;
      }
    }
    sizes.push(count);
    colors.push(colorId);
  }
  return { regionMap, sizes, colors };
}

/**
 * Distance (in pixels, chamfer 3-4 approximation) from each pixel to the
 * nearest region boundary or image edge. The max value inside a region is the
 * radius of the largest circle that fits in it — used both to reject regions
 * too thin to paint/label and to place labels at the region's "widest" point.
 */
export function boundaryDistance(regionMap: Int32Array, width: number, height: number): Float32Array {
  const total = width * height;
  const INF = 1e9;
  const d = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const x = i % width;
    const y = (i - x) / width;
    const r = regionMap[i];
    const edge =
      x === 0 || y === 0 || x === width - 1 || y === height - 1 ||
      regionMap[i - 1] !== r || regionMap[i + 1] !== r ||
      regionMap[i - width] !== r || regionMap[i + width] !== r;
    d[i] = edge ? 3 : INF;
  }
  // Forward pass
  for (let y = 1; y < height; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (d[i] === 3) continue;
      let v = d[i];
      const r = regionMap[i];
      if (regionMap[i - 1] === r && d[i - 1] + 3 < v) v = d[i - 1] + 3;
      if (regionMap[i - width] === r && d[i - width] + 3 < v) v = d[i - width] + 3;
      if (regionMap[i - width - 1] === r && d[i - width - 1] + 4 < v) v = d[i - width - 1] + 4;
      if (regionMap[i - width + 1] === r && d[i - width + 1] + 4 < v) v = d[i - width + 1] + 4;
      d[i] = v;
    }
  }
  // Backward pass
  for (let y = height - 2; y >= 0; y--) {
    for (let x = width - 2; x >= 1; x--) {
      const i = y * width + x;
      if (d[i] === 3) continue;
      let v = d[i];
      const r = regionMap[i];
      if (regionMap[i + 1] === r && d[i + 1] + 3 < v) v = d[i + 1] + 3;
      if (regionMap[i + width] === r && d[i + width] + 3 < v) v = d[i + width] + 3;
      if (regionMap[i + width + 1] === r && d[i + width + 1] + 4 < v) v = d[i + width + 1] + 4;
      if (regionMap[i + width - 1] === r && d[i + width - 1] + 4 < v) v = d[i + width - 1] + 4;
      d[i] = v;
    }
  }
  for (let i = 0; i < total; i++) d[i] /= 3;
  return d;
}

/**
 * Build final Region objects, including the label anchor: the point deepest
 * inside each region (never outside it, unlike the centroid of a C- or
 * ring-shaped region).
 */
export function segment(colorIndexMap: Uint16Array, width: number, height: number): Region[] {
  const { regionMap, sizes, colors } = labelRegions(colorIndexMap, width, height);
  const dist = boundaryDistance(regionMap, width, height);
  const n = sizes.length;

  const pixelLists: number[][] = Array.from({ length: n }, () => []);
  const minX = new Int32Array(n).fill(width), minY = new Int32Array(n).fill(height);
  const maxX = new Int32Array(n), maxY = new Int32Array(n);
  const sumX = new Float64Array(n), sumY = new Float64Array(n);
  const best = new Float32Array(n).fill(-1);
  const bestIdx = new Int32Array(n);

  for (let i = 0; i < regionMap.length; i++) {
    const r = regionMap[i];
    const x = i % width;
    const y = (i - x) / width;
    pixelLists[r].push(i);
    if (x < minX[r]) minX[r] = x;
    if (x > maxX[r]) maxX[r] = x;
    if (y < minY[r]) minY[r] = y;
    if (y > maxY[r]) maxY[r] = y;
    sumX[r] += x;
    sumY[r] += y;
    if (dist[i] > best[r]) { best[r] = dist[i]; bestIdx[r] = i; }
  }

  return Array.from({ length: n }, (_, r) => ({
    id: r,
    colorId: colors[r],
    pixels: pixelLists[r],
    pixelCount: sizes[r],
    bbox: { x: minX[r], y: minY[r], w: maxX[r] - minX[r] + 1, h: maxY[r] - minY[r] + 1 },
    centroidX: Math.round(sumX[r] / sizes[r]),
    centroidY: Math.round(sumY[r] / sizes[r]),
    labelX: bestIdx[r] % width,
    labelY: Math.floor(bestIdx[r] / width),
    labelRadius: best[r],
  }));
}
