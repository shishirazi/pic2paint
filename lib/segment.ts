import type { Region } from "@/types/paint";

export function segment(
  colorIndexMap: Uint16Array,
  width: number,
  height: number
): Region[] {
  const total = width * height;
  const visited = new Uint8Array(total);
  const regions: Region[] = [];
  let regionId = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i]) continue;

    const colorId = colorIndexMap[i];
    const pixels: number[] = [];
    const stack: number[] = [i];
    visited[i] = 1;

    let minX = width, minY = height, maxX = 0, maxY = 0;
    let sumX = 0, sumY = 0;

    while (stack.length > 0) {
      const idx = stack.pop()!;
      pixels.push(idx);

      const x = idx % width;
      const y = (idx - x) / width;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      // 4-connected neighbors
      if (x > 0 && !visited[idx - 1] && colorIndexMap[idx - 1] === colorId) {
        visited[idx - 1] = 1;
        stack.push(idx - 1);
      }
      if (x < width - 1 && !visited[idx + 1] && colorIndexMap[idx + 1] === colorId) {
        visited[idx + 1] = 1;
        stack.push(idx + 1);
      }
      if (y > 0 && !visited[idx - width] && colorIndexMap[idx - width] === colorId) {
        visited[idx - width] = 1;
        stack.push(idx - width);
      }
      if (y < height - 1 && !visited[idx + width] && colorIndexMap[idx + width] === colorId) {
        visited[idx + width] = 1;
        stack.push(idx + width);
      }
    }

    const count = pixels.length;
    regions.push({
      id: regionId++,
      colorId,
      pixels,
      pixelCount: count,
      bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
      centroidX: Math.round(sumX / count),
      centroidY: Math.round(sumY / count),
    });
  }

  return regions;
}
