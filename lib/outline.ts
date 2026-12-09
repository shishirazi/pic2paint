/**
 * Mark region boundaries. Only the pixel on one side of each boundary is
 * marked (right/bottom neighbor differs), giving a single-pixel line instead
 * of the double-thick line you get from marking both sides.
 */
export function generateOutline(
  colorIndexMap: Uint16Array,
  width: number,
  height: number
): Uint8Array {
  const total = width * height;
  const outline = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const x = i % width;
    const c = colorIndexMap[i];
    if (
      (x < width - 1 && colorIndexMap[i + 1] !== c) ||
      (i < total - width && colorIndexMap[i + width] !== c)
    ) {
      outline[i] = 1;
    }
  }

  return outline;
}
