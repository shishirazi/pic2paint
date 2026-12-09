// Edge-preserving smoothing (bilateral filter in Lab space).
// Flattens texture and noise — grass, fabric weave, JPEG grain — into even
// patches while keeping real object edges sharp, so quantization produces
// paintable shapes instead of speckle.

export function bilateralLab(
  lab: Float32Array,
  width: number,
  height: number,
  radius: number,
  sigmaColor: number,
  iterations: number
): Float32Array {
  const sigmaSpace = radius / 1.5;
  const spatial: number[] = [];
  const offsets: [number, number][] = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > radius * radius) continue;
      spatial.push(Math.exp(-d2 / (2 * sigmaSpace * sigmaSpace)));
      offsets.push([dx, dy]);
    }
  }

  // Range-weight lookup indexed by squared Lab distance.
  const LUT_MAX = 4096;
  const rangeLut = new Float32Array(LUT_MAX);
  const inv = 1 / (2 * sigmaColor * sigmaColor);
  for (let i = 0; i < LUT_MAX; i++) rangeLut[i] = Math.exp(-i * inv);

  let src: Float32Array = lab;
  let dst: Float32Array = new Float32Array(lab.length);
  const n = offsets.length;

  for (let it = 0; it < iterations; it++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const ci = (y * width + x) * 3;
        const L0 = src[ci], a0 = src[ci + 1], b0 = src[ci + 2];
        let wSum = 0, LS = 0, aS = 0, bS = 0;
        for (let k = 0; k < n; k++) {
          let nx = x + offsets[k][0];
          let ny = y + offsets[k][1];
          if (nx < 0) nx = 0; else if (nx >= width) nx = width - 1;
          if (ny < 0) ny = 0; else if (ny >= height) ny = height - 1;
          const ni = (ny * width + nx) * 3;
          const dL = src[ni] - L0, da = src[ni + 1] - a0, db = src[ni + 2] - b0;
          const d2 = (dL * dL + da * da + db * db) | 0;
          if (d2 >= LUT_MAX) continue;
          const w = spatial[k] * rangeLut[d2];
          wSum += w;
          LS += w * src[ni];
          aS += w * src[ni + 1];
          bS += w * src[ni + 2];
        }
        dst[ci] = LS / wSum;
        dst[ci + 1] = aS / wSum;
        dst[ci + 2] = bS / wSum;
      }
    }
    if (it === 0 && src === lab) {
      src = dst;
      dst = new Float32Array(lab.length);
    } else {
      const t = src; src = dst; dst = t;
    }
  }
  return src;
}
