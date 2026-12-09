import type { PaperSize } from "@/types/paint";
import { labelRegions, boundaryDistance } from "./segment";

const PENNY_DIAMETER_MM = 19.05;
const PENNY_AREA_MM2 = Math.PI * (PENNY_DIAMETER_MM / 2) ** 2;
/**
 * Detail 1..5 → max regions that may fit in a penny-sized area on the printed
 * page, i.e. the minimum printed region area is PENNY_AREA / n
 * (≈ 95, 57, 36, 24, 16 mm²).
 */
const MAX_REGIONS_PER_PENNY = [3, 5, 8, 12, 18];
/** Smallest inscribed-circle radius (printed mm) so a number fits and a brush can paint it. */
const MIN_REGION_RADIUS_MM = [1.6, 1.4, 1.25, 1.1, 1.0];

/** Pixels per printed mm, with the paper oriented to match the image (as the PDF export does). */
export function pixelsPerMm(width: number, height: number, paperSize: PaperSize): number {
  const [short, long] = paperSize === "a4" ? [210 - 30, 297 - 30] : [215.9 - 30, 279.4 - 30];
  const [pw, ph] = width > height ? [long, short] : [short, long];
  return Math.max(width / pw, height / ph);
}

/** Minimum region area in source pixels for a given detail level and paper. */
export function minRegionPixels(width: number, height: number, detail: number, paperSize: PaperSize): number {
  const pxPerMm = pixelsPerMm(width, height, paperSize);
  const d = Math.max(1, Math.min(5, Math.round(detail))) - 1;
  return Math.floor((PENNY_AREA_MM2 / MAX_REGIONS_PER_PENNY[d]) * pxPerMm * pxPerMm);
}

/** 3x3 majority filter: removes single-pixel noise and smooths jagged boundaries. */
function modeFilter(map: Uint16Array, width: number, height: number, passes: number): Uint16Array {
  let src = map;
  const vals = new Uint16Array(9);
  for (let p = 0; p < passes; p++) {
    const dst = new Uint16Array(src);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        let k = 0;
        for (let dy = -width; dy <= width; dy += width)
          for (let dx = -1; dx <= 1; dx++) vals[k++] = src[i + dy + dx];
        const cur = src[i];
        let bestVal = cur, bestCount = 0;
        for (let a = 0; a < 9; a++) {
          let c = 0;
          for (let b = 0; b < 9; b++) if (vals[b] === vals[a]) c++;
          if (c > bestCount || (c === bestCount && vals[a] === cur)) { bestCount = c; bestVal = vals[a]; }
        }
        // Only switch on a clear majority, so thin real features survive.
        dst[i] = bestCount >= 5 ? bestVal : cur;
      }
    }
    src = dst;
  }
  return src;
}

class MinHeap {
  private keys: number[] = [];
  private vals: number[] = [];
  get size() { return this.keys.length; }
  push(key: number, val: number) {
    const k = this.keys, v = this.vals;
    let i = k.length;
    k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop(): [number, number] {
    const k = this.keys, v = this.vals;
    const topK = k[0], topV = v[0];
    const lastK = k.pop()!, lastV = v.pop()!;
    if (k.length > 0) {
      let i = 0;
      const n = k.length;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mk = lastK;
        if (l < n && k[l] < mk) { m = l; mk = k[l]; }
        if (r < n && k[r] < mk) { m = r; mk = k[r]; }
        if (m === i) break;
        k[i] = k[m]; v[i] = v[m]; i = m;
      }
      k[i] = lastK; v[i] = lastV;
    }
    return [topK, topV];
  }
}

/**
 * One merge round: every region that is too small or too thin is absorbed
 * into the neighbor whose color is closest (favoring neighbors it shares a
 * long border with). Uses a region adjacency graph + priority queue so each
 * merge sees up-to-date sizes. Returns the number of merges performed.
 */
function mergeRound(
  map: Uint16Array,
  width: number,
  height: number,
  centers: Float32Array,
  minPixels: number,
  minRadius: number
): number {
  const { regionMap, sizes, colors } = labelRegions(map, width, height);
  const dist = boundaryDistance(regionMap, width, height);
  const n = sizes.length;

  const radius = new Float32Array(n);
  for (let i = 0; i < regionMap.length; i++) {
    if (dist[i] > radius[regionMap[i]]) radius[regionMap[i]] = dist[i];
  }

  const adj: Map<number, number>[] = Array.from({ length: n }, () => new Map());
  const addEdge = (a: number, b: number) => {
    adj[a].set(b, (adj[a].get(b) || 0) + 1);
    adj[b].set(a, (adj[b].get(a) || 0) + 1);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const r = regionMap[i];
      if (x < width - 1 && regionMap[i + 1] !== r) addEdge(r, regionMap[i + 1]);
      if (y < height - 1 && regionMap[i + width] !== r) addEdge(r, regionMap[i + width]);
    }
  }

  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a: number): number => {
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  };

  const needsMerge = (r: number) => sizes[r] < minPixels || radius[r] < minRadius;
  const heap = new MinHeap();
  for (let r = 0; r < n; r++) if (needsMerge(r)) heap.push(sizes[r], r);

  let merges = 0;
  while (heap.size > 0) {
    const [key, r] = heap.pop();
    if (parent[r] !== r || key !== sizes[r] || !needsMerge(r)) continue;
    const neighbors = adj[r];
    if (neighbors.size === 0) continue;

    let totalBorder = 0;
    for (const len of neighbors.values()) totalBorder += len;
    let target = -1, bestCost = Infinity;
    const c0 = colors[r] * 3;
    for (const [nb, len] of neighbors) {
      const c1 = colors[nb] * 3;
      const dL = centers[c0] - centers[c1], da = centers[c0 + 1] - centers[c1 + 1], db = centers[c0 + 2] - centers[c1 + 2];
      const deltaE = Math.sqrt(dL * dL + da * da + db * db);
      const cost = (deltaE + 1) / (0.25 + len / totalBorder);
      if (cost < bestCost) { bestCost = cost; target = nb; }
    }

    // Merge r into target.
    parent[r] = target;
    sizes[target] += sizes[r];
    radius[target] = Math.max(radius[target], radius[r]);
    const tAdj = adj[target];
    tAdj.delete(r);
    for (const [nb, len] of neighbors) {
      if (nb === target) continue;
      const nAdj = adj[nb];
      nAdj.delete(r);
      nAdj.set(target, (nAdj.get(target) || 0) + len);
      tAdj.set(nb, (tAdj.get(nb) || 0) + len);
    }
    adj[r] = new Map();
    merges++;
    if (needsMerge(target)) heap.push(sizes[target], target);
  }

  if (merges > 0) {
    for (let i = 0; i < map.length; i++) map[i] = colors[find(regionMap[i])];
  }
  return merges;
}

/**
 * Turn a raw quantized map into paintable regions:
 *  1. majority filter to kill speckle and smooth edges
 *  2. merge regions smaller than the minimum printed area (set by detail)
 *  3. merge regions too thin to hold a number or a brush
 * Repeats until stable, because merging can join same-colored neighbors.
 */
export function cleanup(
  colorIndexMap: Uint16Array,
  centers: Float32Array,
  width: number,
  height: number,
  detail: number,
  paperSize: PaperSize = "letter"
): Uint16Array {
  const pxPerMm = pixelsPerMm(width, height, paperSize);
  const d = Math.max(1, Math.min(5, Math.round(detail))) - 1;
  const minPixels = minRegionPixels(width, height, detail, paperSize);
  const minRadius = MIN_REGION_RADIUS_MM[d] * pxPerMm;

  const map = modeFilter(colorIndexMap, width, height, 2);
  for (let round = 0; round < 6; round++) {
    if (mergeRound(map, width, height, centers, minPixels, minRadius) === 0) break;
  }
  return map;
}
