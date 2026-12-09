// SLIC superpixels (Achanta et al., 2012): k-means clustering over
// (L, a, b, x, y), restricted to a local window around each center.
// Produces compact patches of roughly `targetSize` pixels whose borders snap
// to real color edges. Painting regions built from these follow object
// contours instead of pixel-level noise.

export function slic(
  lab: Float32Array,
  width: number,
  height: number,
  targetSize: number,
  compactness = 10,
  iterations = 8
): { labels: Int32Array; count: number } {
  const total = width * height;
  const S = Math.max(4, Math.round(Math.sqrt(targetSize)));

  // Seed centers on a grid, nudged to the lowest-gradient pixel in a 3×3 window
  // so a seed never sits on an edge.
  const cs: number[] = []; // L, a, b, x, y per center
  const grad = (x: number, y: number) => {
    const i = y * width + x;
    const r = (i + 1) * 3, l = (i - 1) * 3, d = (i + width) * 3, u = (i - width) * 3;
    let g = 0;
    for (let c = 0; c < 3; c++) {
      const gx = lab[r + c] - lab[l + c], gy = lab[d + c] - lab[u + c];
      g += gx * gx + gy * gy;
    }
    return g;
  };
  for (let y = Math.floor(S / 2); y < height; y += S) {
    for (let x = Math.floor(S / 2); x < width; x += S) {
      let bx = x, by = y, bg = Infinity;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 1 || ny < 1 || nx >= width - 1 || ny >= height - 1) continue;
          const g = grad(nx, ny);
          if (g < bg) { bg = g; bx = nx; by = ny; }
        }
      }
      const i = (by * width + bx) * 3;
      cs.push(lab[i], lab[i + 1], lab[i + 2], bx, by);
    }
  }
  const k = cs.length / 5;
  const centers = Float64Array.from(cs);

  const labels = new Int32Array(total).fill(-1);
  const dist = new Float64Array(total);
  const spatialWeight = (compactness / S) ** 2;
  const sums = new Float64Array(k * 5);
  const counts = new Float64Array(k);

  for (let it = 0; it < iterations; it++) {
    dist.fill(Infinity);
    for (let c = 0; c < k; c++) {
      const L = centers[c * 5], A = centers[c * 5 + 1], B = centers[c * 5 + 2];
      const cx = centers[c * 5 + 3], cy = centers[c * 5 + 4];
      const x0 = Math.max(0, Math.floor(cx - S)), x1 = Math.min(width - 1, Math.ceil(cx + S));
      const y0 = Math.max(0, Math.floor(cy - S)), y1 = Math.min(height - 1, Math.ceil(cy + S));
      for (let y = y0; y <= y1; y++) {
        const dy = y - cy;
        for (let x = x0; x <= x1; x++) {
          const i = y * width + x;
          const dL = lab[i * 3] - L, da = lab[i * 3 + 1] - A, db = lab[i * 3 + 2] - B;
          const dx = x - cx;
          const D = dL * dL + da * da + db * db + spatialWeight * (dx * dx + dy * dy);
          if (D < dist[i]) { dist[i] = D; labels[i] = c; }
        }
      }
    }
    sums.fill(0);
    counts.fill(0);
    for (let i = 0; i < total; i++) {
      const c = labels[i];
      if (c < 0) continue;
      const x = i % width;
      sums[c * 5] += lab[i * 3];
      sums[c * 5 + 1] += lab[i * 3 + 1];
      sums[c * 5 + 2] += lab[i * 3 + 2];
      sums[c * 5 + 3] += x;
      sums[c * 5 + 4] += (i - x) / width;
      counts[c]++;
    }
    for (let c = 0; c < k; c++) {
      if (counts[c] === 0) continue;
      for (let j = 0; j < 5; j++) centers[c * 5 + j] = sums[c * 5 + j] / counts[c];
    }
  }

  // Enforce connectivity: each superpixel must be one connected blob. Small
  // stray fragments join the neighboring superpixel they touch.
  const out = new Int32Array(total).fill(-1);
  const stack = new Int32Array(total);
  const minFrag = Math.max(4, Math.floor((S * S) / 4));
  let next = 0;
  for (let i = 0; i < total; i++) {
    if (out[i] !== -1) continue;
    const src = labels[i];
    let sp = 0, n = 0;
    stack[sp++] = i;
    out[i] = next;
    const members: number[] = [];
    let adjacent = -1;
    while (sp > 0) {
      const p = stack[--sp];
      members.push(p);
      n++;
      const x = p % width;
      const nbrs = [
        x > 0 ? p - 1 : -1,
        x < width - 1 ? p + 1 : -1,
        p >= width ? p - width : -1,
        p < total - width ? p + width : -1,
      ];
      for (const q of nbrs) {
        if (q < 0) continue;
        if (out[q] === -1 && labels[q] === src) { out[q] = next; stack[sp++] = q; }
        else if (out[q] !== -1 && out[q] !== next) adjacent = out[q];
      }
    }
    if (n < minFrag && adjacent >= 0) {
      for (const p of members) out[p] = adjacent;
    } else {
      next++;
    }
  }
  return { labels: out, count: next };
}
