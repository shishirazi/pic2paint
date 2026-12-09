import type { PaletteColor } from "@/types/paint";
import { labDist2, labToRgb } from "./color";

// Deterministic PRNG so the same photo + settings always gives the same template.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * k-means clustering in Lab space with k-means++ seeding.
 * Returns k centers as a packed Float32Array (3 per center).
 */
function kmeansLab(samples: Float32Array, k: number, iterations = 20): Float32Array {
  const n = samples.length / 3;
  const rand = mulberry32(1234567);
  const centers = new Float32Array(k * 3);

  // k-means++ init: spread initial centers so small but distinct colors
  // (eyes, a red scarf) get a seat instead of being swallowed by large areas.
  const first = Math.floor(rand() * n) * 3;
  centers.set(samples.subarray(first, first + 3), 0);
  const d2 = new Float32Array(n).fill(Infinity);
  for (let c = 1; c < k; c++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const d = labDist2(samples, i * 3, centers, (c - 1) * 3);
      if (d < d2[i]) d2[i] = d;
      sum += d2[i];
    }
    let target = rand() * sum;
    let pick = n - 1;
    for (let i = 0; i < n; i++) {
      target -= d2[i];
      if (target <= 0) { pick = i; break; }
    }
    centers.set(samples.subarray(pick * 3, pick * 3 + 3), c * 3);
  }

  const assign = new Uint16Array(n);
  const sums = new Float64Array(k * 3);
  const counts = new Uint32Array(k);
  for (let it = 0; it < iterations; it++) {
    sums.fill(0);
    counts.fill(0);
    let changed = 0;
    for (let i = 0; i < n; i++) {
      let best = 0, bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = labDist2(samples, i * 3, centers, c * 3);
        if (d < bestD) { bestD = d; best = c; }
      }
      if (assign[i] !== best) changed++;
      assign[i] = best;
      counts[best]++;
      sums[best * 3] += samples[i * 3];
      sums[best * 3 + 1] += samples[i * 3 + 1];
      sums[best * 3 + 2] += samples[i * 3 + 2];
    }
    for (let c = 0; c < k; c++) {
      if (counts[c] === 0) {
        // Re-seed an empty cluster at a random sample.
        const p = Math.floor(rand() * n) * 3;
        centers.set(samples.subarray(p, p + 3), c * 3);
        continue;
      }
      centers[c * 3] = sums[c * 3] / counts[c];
      centers[c * 3 + 1] = sums[c * 3 + 1] / counts[c];
      centers[c * 3 + 2] = sums[c * 3 + 2] / counts[c];
    }
    if (it > 0 && changed < n * 0.001) break;
  }
  return centers;
}

/** k-means palette (Lab centers) from an even sample of image pixels. */
function samplePaletteLab(lab: Float32Array, total: number, numColors: number): Float32Array {
  const SAMPLE = 40000;
  const step = Math.max(1, Math.floor(total / SAMPLE));
  const ns = Math.floor(total / step);
  const samples = new Float32Array(ns * 3);
  for (let s = 0; s < ns; s++) {
    const i = s * step * 3;
    samples[s * 3] = lab[i];
    samples[s * 3 + 1] = lab[i + 1];
    samples[s * 3 + 2] = lab[i + 2];
  }

  return kmeansLab(samples, numColors);
}

/** Quantize a Lab image to `numColors` colors. Returns per-pixel color index and Lab centers. */
export function quantizeLab(
  lab: Float32Array,
  total: number,
  numColors: number
): { colorIndexMap: Uint16Array; centers: Float32Array } {
  const centers = samplePaletteLab(lab, total, numColors);
  const colorIndexMap = new Uint16Array(total);
  for (let i = 0; i < total; i++) {
    let best = 0, bestD = Infinity;
    for (let c = 0; c < numColors; c++) {
      const d = labDist2(lab, i * 3, centers, c * 3);
      if (d < bestD) { bestD = d; best = c; }
    }
    colorIndexMap[i] = best;
  }
  return { colorIndexMap, centers };
}

/**
 * Quantize via superpixels: each superpixel takes the palette color nearest
 * its mean, and all its pixels get that color. Region borders therefore
 * follow superpixel borders, which follow edges.
 */
export function quantizeSuperpixels(
  lab: Float32Array,
  labels: Int32Array,
  count: number,
  numColors: number
): { colorIndexMap: Uint16Array; centers: Float32Array } {
  const total = labels.length;
  const sums = new Float64Array(count * 3);
  const sizes = new Float32Array(count);
  for (let i = 0; i < total; i++) {
    const s = labels[i];
    sizes[s]++;
    sums[s * 3] += lab[i * 3];
    sums[s * 3 + 1] += lab[i * 3 + 1];
    sums[s * 3 + 2] += lab[i * 3 + 2];
  }
  const means = new Float32Array(count * 3);
  for (let s = 0; s < count; s++) {
    means[s * 3] = sums[s * 3] / sizes[s];
    means[s * 3 + 1] = sums[s * 3 + 1] / sizes[s];
    means[s * 3 + 2] = sums[s * 3 + 2] / sizes[s];
  }
  // Palette from pixel samples: superpixel means blur narrow features (thin
  // stripes, eyes) into their surroundings, so clustering the means loses
  // those colors. Superpixels only decide which pixels belong together.
  const k = Math.min(numColors, count);
  const centers = samplePaletteLab(lab, total, k);
  const spColor = new Uint16Array(count);
  for (let s = 0; s < count; s++) {
    let best = 0, bestD = Infinity;
    for (let c = 0; c < k; c++) {
      const d = labDist2(means, s * 3, centers, c * 3);
      if (d < bestD) { bestD = d; best = c; }
    }
    spColor[s] = best;
  }
  const colorIndexMap = new Uint16Array(total);
  for (let i = 0; i < total; i++) colorIndexMap[i] = spColor[labels[i]];
  return { colorIndexMap, centers };
}

function toHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

/**
 * Build the final palette from the cleaned map: each paint color is the mean
 * (in Lab) of the pixels that actually ended up with it, unused colors are
 * dropped, and colors are numbered by area (1 = largest).
 * Returns the palette and the remapped color index map.
 */
export function buildPalette(
  colorIndexMap: Uint16Array,
  lab: Float32Array,
  numColors: number
): { palette: PaletteColor[]; colorIndexMap: Uint16Array } {
  const total = colorIndexMap.length;
  const sums = new Float64Array(numColors * 3);
  const counts = new Uint32Array(numColors);
  for (let i = 0; i < total; i++) {
    const c = colorIndexMap[i];
    counts[c]++;
    sums[c * 3] += lab[i * 3];
    sums[c * 3 + 1] += lab[i * 3 + 1];
    sums[c * 3 + 2] += lab[i * 3 + 2];
  }

  const order = Array.from({ length: numColors }, (_, i) => i)
    .filter((c) => counts[c] > 0)
    .sort((a, b) => counts[b] - counts[a]);
  const remap = new Uint16Array(numColors);
  order.forEach((old, idx) => (remap[old] = idx));

  const out = new Uint16Array(total);
  for (let i = 0; i < total; i++) out[i] = remap[colorIndexMap[i]];

  const palette: PaletteColor[] = order.map((old, idx) => {
    const [r, g, b] = labToRgb(sums[old * 3] / counts[old], sums[old * 3 + 1] / counts[old], sums[old * 3 + 2] / counts[old]);
    return {
      id: idx + 1,
      r, g, b,
      hex: toHex(r, g, b),
      pixelCount: counts[old],
      percentage: Math.round((counts[old] / total) * 1000) / 10,
    };
  });
  return { palette, colorIndexMap: out };
}
