// Pure calculations, no page code: coordinates, drillhole traces, block model, open pit, plant.
const Engine = (() => {
  const RAD = Math.PI / 180;
  const zoneOf = lon => Math.floor((lon + 180) / 6) + 1;

  // WGS84 geographic to UTM (metres).
  function utm(lat, lon, zone) {
    const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep = e2 / (1 - e2);
    const p = lat * RAD, l = (lon - (zone * 6 - 183)) * RAD, s = Math.sin(p), c = Math.cos(p), t = Math.tan(p);
    const N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep * c * c, A = c * l;
    const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p)
      + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
    const x = 500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120);
    const y = k0 * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720));
    return [x, lat < 0 ? y + 1e7 : y];
  }

  // Point at depth d along a straight hole. az from north, dip in degrees below horizontal (90 = vertical).
  function at(h, d) {
    const dip = Math.abs(h.dip) * RAD, az = h.az * RAD, c = d * Math.cos(dip);
    return [h.x + c * Math.sin(az), h.y + c * Math.cos(az), h.z - d * Math.sin(dip)];
  }

  // Cut intervals into pieces no longer than len, so that long samples do not act as one point.
  function pieces(holes, samples, len, cap) {
    const by = new Map(holes.map(h => [h.id, h])), out = [];
    for (const s of samples) {
      const h = by.get(s.hole), L = s.to - s.from;
      if (!h || !(L > 0)) continue;
      const k = Math.max(1, Math.ceil(L / len));
      for (let i = 0; i < k; i++) {
        const [x, y, z] = at(h, s.from + L * (i + 0.5) / k);
        out.push({ x, y, z, w: L / k, g: cap > 0 ? Math.min(s.grade, cap) : s.grade, h: s.hole });
      }
    }
    return out;
  }

  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      if (Math.abs(A[p][i]) < 1e-12) return null;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        if (!f) continue;
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
    return b;
  }

  // Ordinary kriging, spherical variogram, total sill 1.
  function krige(near, nug, range) {
    const cov = h => h < 1e-9 ? 1 - nug : h >= range ? 0 : (1 - nug) * (1 - 1.5 * h / range + 0.5 * (h / range) ** 3);
    const n = near.length, A = [], b = [];
    for (let i = 0; i < n; i++) {
      A.push(near.map((q, j) => i === j ? 1 + 1e-9 : cov(Math.hypot(q.x - near[i].x, q.y - near[i].y, q.z - near[i].z))).concat(1));
      b.push(cov(near[i].d));
    }
    A.push(Array(n).fill(1).concat(0)); b.push(1);
    const w = solve(A, b);
    return w && near.reduce((t, q, i) => t + w[i] * q.g, 0);
  }

  // Stretch space across the vein, so that a sample informs far along the vein plane and only a little across it.
  function stretch(dir, dip, ratio) {
    const a = (dir || 0) * RAD, d = (dip || 0) * RAD, n = [Math.sin(d) * Math.sin(a), Math.sin(d) * Math.cos(a), Math.cos(d)], s = 1 / (ratio || 1) - 1;
    return (x, y, z) => { const t = (x * n[0] + y * n[1] + z * n[2]) * s; return [x + t * n[0], y + t * n[1], z + t * n[2]]; };
  }

  // p: {dx, dz, r, method:'idw'|'nn'|'ok', minH, max, nug, range, dir, dip, ratio}
  function estimate(holes, pts, p) {
    if (!pts.length) return { error: 'No assayed samples with depth and location' };
    const lo = [1e18, 1e18, 1e18], hi = [-1e18, -1e18, -1e18];
    for (const q of pts) [q.x, q.y, q.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - p.r); hi[i] = Math.max(hi[i], v + p.r); });
    const o = [Math.floor(lo[0] / p.dx) * p.dx, Math.floor(lo[1] / p.dx) * p.dx, Math.floor(lo[2] / p.dz) * p.dz];
    const n = [Math.ceil((hi[0] - o[0]) / p.dx), Math.ceil((hi[1] - o[1]) / p.dx), Math.ceil((hi[2] - o[2]) / p.dz)];
    if (n[0] * n[1] * n[2] > 250000) return { error: 'The model is too large. Increase the block size or reduce the search distance.' };
    const surf = surface(holes), cell = new Map(), key = (a, b, c) => a + ',' + b + ',' + c, ci = v => Math.floor(v / p.r);
    const st = stretch(p.dir, p.dip, p.ratio), base = pts[0]; // offsets from one point keep the numbers small
    pts = pts.map(q => { const [x, y, z] = st(q.x - base.x, q.y - base.y, q.z - base.z); return { ...q, x, y, z }; });
    for (const q of pts) { const k = key(ci(q.x), ci(q.y), ci(q.z)); (cell.get(k) || cell.set(k, []).get(k)).push(q); }
    const blocks = [];
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) {
      const x = o[0] + (i + 0.5) * p.dx, y = o[1] + (j + 0.5) * p.dx, top = surf(x, y);
      for (let k = 0; k < n[2]; k++) {
        const z = o[2] + (k + 0.5) * p.dz;
        if (z > top) break;
        let near = []; const [sx, sy, sz] = st(x - base.x, y - base.y, z - base.z);
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++)
          for (const q of cell.get(key(ci(sx) + a, ci(sy) + b, ci(sz) + c)) || []) {
            const d = Math.hypot(q.x - sx, q.y - sy, q.z - sz);
            if (d <= p.r) near.push({ x: q.x, y: q.y, z: q.z, g: q.g, w: q.w, h: q.h, d });
          }
        if (!near.length) continue;
        near.sort((a, b) => a.d - b.d); const nn = near[0].g;
        // Keep the nearest points, but never more than a third from one hole when several holes are near.
        if (near.length > p.max) {
          const seen = {}, lim = Math.ceil(p.max / 3), first = [], rest = [];
          for (const q of near) (seen[q.h] = (seen[q.h] || 0) + 1) <= lim ? first.push(q) : rest.push(q);
          near = first.concat(rest).slice(0, p.max);
        }
        const nh = new Set(near.map(q => q.h)).size;
        if (nh < p.minH) continue;
        let g;
        if (p.method === 'nn') g = nn;
        else if (p.method === 'ok') g = krige(near, p.nug, p.range);
        if (p.method === 'idw' || g == null) {
          let s = 0, t = 0;
          for (const q of near) { const w = q.w / Math.max(q.d, 1e-3) ** 2; s += w; t += w * q.g; }
          g = t / s;
        }
        blocks.push({ i, j, k, x, y, z, g: Math.max(0, g), nn, nh });
      }
    }
    return { blocks, o, n, dx: p.dx, dz: p.dz };
  }

  // Ground level between collars (inverse distance).
  function surface(holes) {
    return (x, y) => {
      let s = 0, t = 0;
      for (const h of holes) { const d = Math.hypot(h.x - x, h.y - y); if (d < 0.01) return h.z; const w = 1 / d ** 2; s += w; t += w * h.z; }
      return s ? t / s : 0;
    };
  }

  function tonnage(m, cut, density, key = 'g') {
    const v = m.dx * m.dx * m.dz * density; let n = 0, g = 0;
    for (const b of m.blocks) if (b[key] >= cut) { n++; g += b[key]; }
    return { tons: n * v, grade: n ? g / n : 0, gold: g * v };
  }

  // Which blocks must go before one block: cone at the slope angle, without arcs that others already imply.
  function cone(dx, dz, slope) {
    const step = dz / Math.tan(slope * RAD), K = Math.min(8, Math.max(1, Math.ceil(2 * dx / step))), reach = [new Set(['0,0'])], arcs = [];
    for (let k = 1; k <= K; k++) {
      const have = new Set(), R = Math.floor(k * step / dx + 1e-9);
      for (const [a, b, kk] of arcs) for (const s of reach[k - kk] || []) { const [u, v] = s.split(',').map(Number); have.add((u + a) + ',' + (v + b)); }
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++)
        if (Math.hypot(a, b) * dx <= k * step + 1e-9 && !have.has(a + ',' + b)) { arcs.push([a, b, k]); have.add(a + ',' + b); }
      reach.push(have);
    }
    return arcs;
  }

  // Exact maximum-value pit (maximum closure by max flow). e: {price, rec, proc, mine, density, slope}
  function pit(m, holes, e) {
    const surf = surface(holes), arcs = cone(m.dx, m.dz, e.slope), tons = m.dx * m.dx * m.dz * e.density;
    const known = new Map(m.blocks.map(b => [b.i + ',' + b.j + ',' + b.k, b])), id = new Map(), node = [], pre = [], q = [];
    const top = new Map(), ground = (i, j) => { const k = i + ',' + j; if (!top.has(k)) top.set(k, surf(m.o[0] + (i + 0.5) * m.dx, m.o[1] + (j + 0.5) * m.dx)); return top.get(k); };
    const value = b => { const pay = b ? b.g * e.rec * e.price - e.proc : -1; return { ore: pay > 0, v: tons * (Math.max(0, pay) - e.mine) }; };
    const add = (i, j, k) => {
      const s = i + ',' + j + ',' + k; if (id.has(s)) return id.get(s);
      const b = known.get(s), v = value(b), n = node.length;
      id.set(s, n); node.push({ i, j, k, g: b ? b.g : 0, ore: v.ore, v: v.v }); pre.push([]); q.push(n); return n;
    };
    for (const b of m.blocks) if (value(b).v > 0) add(b.i, b.j, b.k);
    for (let h = 0; h < q.length; h++) {
      if (node.length > 60000) return { error: 'The candidate pit is too large for this device. Increase the block size.' };
      const a = node[q[h]];
      for (const [di, dj, dk] of arcs) {
        const i = a.i + di, j = a.j + dj, k = a.k + dk;
        if (m.o[2] + (k + 0.5) * m.dz <= ground(i, j)) pre[q[h]].push(add(i, j, k));
      }
    }
    const N = node.length, S = N, T = N + 1, head = new Int32Array(N + 2).fill(-1), nxt = [], to = [], cap = [];
    const edge = (u, v, c) => { to.push(v); cap.push(c); nxt.push(head[u]); head[u] = to.length - 1; to.push(u); cap.push(0); nxt.push(head[v]); head[v] = to.length - 1; };
    node.forEach((a, i) => { if (a.v > 0) edge(S, i, a.v); else edge(i, T, -a.v); for (const p of pre[i]) edge(i, p, Infinity); });
    const lev = new Int32Array(N + 2), it = new Int32Array(N + 2), EPS = 1e-6 * tons;
    const bfs = () => { lev.fill(-1); lev[S] = 0; const Q = [S]; for (let h = 0; h < Q.length; h++) for (let x = head[Q[h]]; x >= 0; x = nxt[x]) if (cap[x] > EPS && lev[to[x]] < 0) { lev[to[x]] = lev[Q[h]] + 1; Q.push(to[x]); } return lev[T] >= 0; };
    while (bfs()) {
      it.set(head);
      const path = []; let u = S;
      for (;;) {
        if (u === T) {
          let f = Infinity; for (const x of path) f = Math.min(f, cap[x]);
          let cut = 0; path.forEach((x, i) => { cap[x] -= f; cap[x ^ 1] += f; });
          while (cap[path[cut]] > EPS) cut++;
          u = to[path[cut] ^ 1]; path.length = cut; continue;
        }
        while (it[u] >= 0 && !(cap[it[u]] > EPS && lev[to[it[u]]] === lev[u] + 1)) it[u] = nxt[it[u]];
        if (it[u] >= 0) { path.push(it[u]); u = to[it[u]]; }
        else if (path.length) { lev[u] = -1; const x = path.pop(); u = to[x ^ 1]; }
        else break;
      }
    }
    const inP = node.filter((a, i) => lev[i] >= 0), r = { blocks: inP, ore: 0, waste: 0, gold: 0, value: 0, depth: 0, benches: {} };
    for (const a of inP) {
      const b = r.benches[a.k] ||= { ore: 0, waste: 0, gold: 0, z: m.o[2] + (a.k + 0.5) * m.dz };
      if (a.ore) { r.ore += tons; b.ore += tons; r.gold += tons * a.g; b.gold += tons * a.g; } else { r.waste += tons; b.waste += tons; }
      r.value += a.v; r.depth = Math.max(r.depth, ground(a.i, a.j) - (m.o[2] + a.k * m.dz));
    }
    return r;
  }

  // Plant: gravity, then leaching in tanks in series, then recovery from solution. Shares are 0..1.
  function plant(p) {
    const R = t => p.max * (1 - (1 / (1 + p.k * t / p.tanks)) ** p.tanks);
    const feed = p.tph * p.grade, grav = feed * p.grav, inl = feed - grav, sol = inl * R(p.time), out = sol * p.carbon;
    return { feed, grav, out, solid: inl - sol, liquid: sol - out, total: grav + out, rec: feed ? (grav + out) / feed : 0, at: t => p.grav + (1 - p.grav) * R(t) * p.carbon };
  }

  // Length-weighted assay statistics. pts carry w (length) and g (grade).
  function stats(pts) {
    const s = pts.slice().sort((a, b) => a.g - b.g), W = s.reduce((t, q) => t + q.w, 0); if (!W) return null;
    const mean = s.reduce((t, q) => t + q.w * q.g, 0) / W, sd = Math.sqrt(s.reduce((t, q) => t + q.w * (q.g - mean) ** 2, 0) / W);
    const pct = p => { let c = 0; for (const q of s) { c += q.w; if (c >= p * W - 1e-9) return q.g; } return s.at(-1).g; };
    return { n: s.length, mean, sd, cv: mean ? sd / mean : 0, p50: pct(.5), p90: pct(.9), p95: pct(.95), p98: pct(.98), max: s.at(-1).g };
  }

  // Experimental variogram divided by the variance, in the same stretched space as the estimate, with a spherical fit.
  function variogram(pts, p) {
    if (pts.length < 10) return null;
    const step = Math.ceil(pts.length / 2500), f = stretch(p.dir, p.dip, p.ratio), b = pts[0];
    const q = pts.filter((_, i) => i % step === 0).map(a => { const [x, y, z] = f(a.x - b.x, a.y - b.y, a.z - b.z); return { x, y, z, g: a.g }; });
    const m = q.reduce((t, a) => t + a.g, 0) / q.length, v = q.reduce((t, a) => t + (a.g - m) ** 2, 0) / q.length; if (!(v > 0)) return null;
    const N = 12, h = Array.from({ length: N }, () => [0, 0, 0]);
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const d = Math.hypot(q[i].x - q[j].x, q[i].y - q[j].y, q[i].z - q[j].z), k = Math.floor(d / p.lag); if (k < N) { h[k][0]++; h[k][1] += d; h[k][2] += (q[i].g - q[j].g) ** 2; } }
    const lags = h.filter(a => a[0] >= 10).map(a => ({ n: a[0], h: a[1] / a[0], y: a[2] / 2 / a[0] / v })); if (lags.length < 3) return null;
    const model = (d, nug, r) => d >= r ? 1 : nug + (1 - nug) * (1.5 * d / r - .5 * (d / r) ** 3); let best = null;
    for (let nug = 0; nug <= .9001; nug += .05) for (let r = p.lag; r <= p.lag * N * 1.5; r += p.lag / 4) { const e = lags.reduce((t, l) => t + Math.sqrt(l.n) * (l.y - model(l.h, nug, r)) ** 2, 0); if (!best || e < best.e) best = { e, nug: +nug.toFixed(2), range: r }; }
    return { lags, nug: best.nug, range: best.range, model };
  }

  // Bench-by-bench schedule from the top down, limited by yearly ore feed. e: {price, rec, proc, mine, cap, rate, capex}
  function schedule(pit, e) {
    const ys = [], B = Object.values(pit.benches).sort((a, b) => b.z - a.z); let y = null, room = 0;
    const next = () => { y = { ore: 0, waste: 0, gold: 0 }; ys.push(y); room = e.cap; }; next();
    for (const b of B) {
      if (b.ore <= 0) { y.waste += b.waste; continue; }
      let left = b.ore; while (left > 1e-6) { if (room <= 1e-6) next(); const t = Math.min(left, room), s = t / b.ore; y.ore += t; y.waste += b.waste * s; y.gold += b.gold * s; left -= t; room -= t; if (ys.length > 200) return { error: 'More than 200 years at this rate. Increase the plant capacity.' }; }
    }
    let npv = -e.capex, cum = -e.capex, pay = null;
    ys.forEach((v, i) => { v.cash = v.gold * e.rec * e.price - v.ore * e.proc - (v.ore + v.waste) * e.mine; const before = cum; cum += v.cash; if (pay == null && cum >= 0 && before < 0) pay = i + -before / v.cash; v.cum = cum; npv += v.cash / (1 + e.rate) ** (i + 1); });
    return { years: ys, npv, pay: e.capex > 0 ? pay : 0, total: cum };
  }

  return { stats, variogram, schedule, stretch, zoneOf, utm, at, pieces, estimate, surface, tonnage, cone, pit, plant, krige };
})();
if (typeof module !== 'undefined') module.exports = Engine;
