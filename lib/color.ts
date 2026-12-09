// sRGB <-> CIELAB (D65). Lab distances track perceived color difference far
// better than RGB, which matters when choosing paints and merging regions.

const SRGB_TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function f(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

export function rgbToLab(r: number, g: number, b: number, out: Float32Array | number[], o = 0): void {
  const lr = SRGB_TO_LINEAR[r], lg = SRGB_TO_LINEAR[g], lb = SRGB_TO_LINEAR[b];
  const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
  const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;
  const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;
  const fx = f(x), fy = f(y), fz = f(z);
  out[o] = 116 * fy - 16;
  out[o + 1] = 500 * (fx - fy);
  out[o + 2] = 200 * (fy - fz);
}

function finv(t: number): number {
  const t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
}

function toSrgb(c: number): number {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
}

export function labToRgb(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = finv(fx) * 0.95047, y = finv(fy), z = finv(fz) * 1.08883;
  return [
    toSrgb(x * 3.2406 + y * -1.5372 + z * -0.4986),
    toSrgb(x * -0.9689 + y * 1.8758 + z * 0.0415),
    toSrgb(x * 0.0557 + y * -0.204 + z * 1.057),
  ];
}

/** Convert RGBA image data to a packed Lab Float32Array (3 floats per pixel). */
export function imageToLab(data: Uint8ClampedArray, total: number): Float32Array {
  const lab = new Float32Array(total * 3);
  // Cache by 18-bit RGB key: photos repeat colors heavily, cbrt/pow are slow.
  const cache = new Map<number, number>();
  for (let i = 0; i < total; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const key = (r << 16) | (g << 8) | b;
    const hit = cache.get(key);
    if (hit !== undefined) {
      lab[i * 3] = lab[hit * 3];
      lab[i * 3 + 1] = lab[hit * 3 + 1];
      lab[i * 3 + 2] = lab[hit * 3 + 2];
    } else {
      rgbToLab(r, g, b, lab, i * 3);
      if (cache.size < 200000) cache.set(key, i);
    }
  }
  return lab;
}

export function labDist2(lab: ArrayLike<number>, i: number, c: ArrayLike<number>, j: number): number {
  const dL = lab[i] - c[j], da = lab[i + 1] - c[j + 1], db = lab[i + 2] - c[j + 2];
  return dL * dL + da * da + db * db;
}
