export function generateOutline(
  colorIndexMap: Uint16Array,
  width: number,
  height: number
): Uint8Array {
  const total = width * height;
  const outline = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const x = i % width;
    const y = (i - x) / width;
    const c = colorIndexMap[i];

    if (
      (x > 0 && colorIndexMap[i - 1] !== c) ||
      (x < width - 1 && colorIndexMap[i + 1] !== c) ||
      (y > 0 && colorIndexMap[i - width] !== c) ||
      (y < height - 1 && colorIndexMap[i + width] !== c)
    ) {
      outline[i] = 1;
    }
  }

  return outline;
}
