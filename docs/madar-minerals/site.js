// Real ground data: elevation model and satellite layers of the group's Madar study areas.
const LIVE = 'https://negjir.github.io/dakhla-radar/madar-minerals/pack/';
const LAYERS = [['truecolor', 'Satellite image'], ['score', 'Gold favourability'], ['iron', 'Iron oxides'], ['clay', 'Clay alteration'], ['emit', 'Mineral map (EMIT)'], ['ree', 'Rare earths (experimental)'], ['ratios', 'Band-ratio composite'], ['struct', 'Structures'], ['elev', 'Elevation'], ['slope', 'Slope']];
const layerName = k => LAYERS.find(l => l[0] === k)?.[1] || k;
const SOLID = ['ratios', 'struct', 'elev', 'slope'];
const LEGEND = {
  score: ['Score, low to high', [['#5a2a12', 'Low'], ['#c67a1e', ''], ['#ffd27a', ''], ['#fff6dc', 'High']]], iron: ['Index strength', [['#5a2a12', 'Low'], ['#c67a1e', ''], ['#fff6dc', 'High']]], clay: ['Index strength', [['#5a2a12', 'Low'], ['#c67a1e', ''], ['#fff6dc', 'High']]], ree: ['Index strength', [['#5a2a12', 'Low'], ['#c67a1e', ''], ['#fff6dc', 'High']]],
  elev: ['Elevation', [['#2c5f6f', 'Low'], ['#7fa07a', ''], ['#d9c48a', ''], ['#a8683f', ''], ['#f4efe9', 'High']]], slope: ['Slope', [['#1f2a33', '0°'], ['#e0a81c', '10°'], ['#e8602c', '20°'], ['#fff1e6', '30°+']]],
};
const Site = {
  id: 'tichla_nw', packs: {}, wait: {}, all: MADAR.sites,
  meta: id => MADAR.sites.find(s => s.id === (id || Site.id)),
  ready: id => !!Site.packs[id || Site.id],
  load(id) {
    id = id || Site.id; if (Site.packs[id]) return Promise.resolve(Site.packs[id]);
    return Site.wait[id] ||= new Promise((ok, no) => {
      Site.res = { ...Site.res, [id]: ok };
      const get = (base, next) => { const s = document.createElement('script'); s.src = base + id + '.js'; s.onerror = next; document.head.append(s); };
      get('pack/', () => get(LIVE, () => { delete Site.wait[id]; no(new Error('The ground data for this area could not be loaded. Check the internet connection.')); }));
    });
  },
  // Which study area holds this point?
  at: (lat, lon) => MADAR.sites.find(s => lat >= s.bounds[0][0] && lat <= s.bounds[1][0] && lon >= s.bounds[0][1] && lon <= s.bounds[1][1]),
  // Ground elevation in metres, bilinear. null outside the area or before it has loaded.
  h(lat, lon, id) {
    const s = id ? Site.meta(id) : Site.at(lat, lon), p = s && Site.packs[s.id]; if (!p) return null; const [[a0, o0], [a1, o1]] = s.bounds, { w, h, min } = s.dem;
    const x = (lon - o0) / (o1 - o0) * (w - 1), y = (a1 - lat) / (a1 - a0) * (h - 1); if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return null;
    const i = Math.min(w - 2, x | 0), j = Math.min(h - 2, y | 0), u = x - i, v = y - j, z = p.dem, k = j * w + i; return min + (z[k] * (1 - u) + z[k + 1] * u) * (1 - v) + (z[k + w] * (1 - u) + z[k + w + 1] * u) * v;
  },
  image: (id, k) => { const p = Site.packs[id], src = p?.img[k]; if (!src) return Promise.resolve(null); return (p.el[k] ||= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; })); },
  // Elevation and slope drawn from the elevation model.
  relief(id, kind) {
    const p = Site.packs[id], s = Site.meta(id), { w, h, min, max } = s.dem; if (p.cv[kind]) return p.cv[kind];
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), z = p.dem, dy = (s.bounds[1][0] - s.bounds[0][0]) * 110700 / (h - 1), dx = (s.bounds[1][1] - s.bounds[0][1]) * 111320 * Math.cos(s.bounds[0][0] * Math.PI / 180) / (w - 1);
    const hex = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), ramp = LEGEND[kind][1].map(x => hex(x[0])), v = Float32Array.from(z).sort(), lo = v[v.length * .01 | 0], hi = Math.max(lo + 1, v[v.length * .995 | 0]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, gx = (z[j * w + Math.min(w - 1, i + 1)] - z[j * w + Math.max(0, i - 1)]) / (2 * dx), gy = (z[Math.min(h - 1, j + 1) * w + i] - z[Math.max(0, j - 1) * w + i]) / (2 * dy);
      const t = Math.max(0, Math.min(.9999, kind === 'elev' ? (z[k] - lo) / (hi - lo) : Math.atan(Math.hypot(gx, gy)) * 57.3 / 30)) * (ramp.length - 1), a = t | 0, f = t - a, sh = kind === 'elev' ? Math.max(.62, Math.min(1.2, 1 + (gx + gy) * 2.2)) : 1;
      for (let q = 0; q < 3; q++) im.data[k * 4 + q] = (ramp[a][q] * (1 - f) + ramp[a + 1][q] * f) * sh; im.data[k * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); return p.cv[kind] = c;
  },
};
window.SITEPACK = (id, o) => {
  const b = atob(o.dem), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  // The file holds whole metres; a light 3 by 3 filter removes the 1 m steps.
  const { w, h } = Site.meta(id).dem, r = new Uint16Array(u.buffer), z = new Float32Array(r.length), K = [1, 2, 1]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let t = 0, s = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= w || y >= h) continue; const k = K[a + 1] * K[b + 1]; t += r[y * w + x] * k; s += k; } z[j * w + i] = t / s; }
  Site.packs[id] = { dem: z, img: o.img, el: {}, cv: {} }; Site.res?.[id]?.(Site.packs[id]);
};
// Easting and northing back to latitude and longitude (a few Newton steps).
function unUtm(E, N, zone) {
  let la = N / 110700, lo = zone * 6 - 183 + (E - 500000) / (111320 * Math.cos(la * Math.PI / 180));
  for (let i = 0; i < 6; i++) { const [e, m] = Engine.utm(la, lo, zone), d = 1e-5, a = Engine.utm(la + d, lo, zone), b = Engine.utm(la, lo + d, zone), ea = (a[0] - e) / d, na = (a[1] - m) / d, eo = (b[0] - e) / d, no = (b[1] - m) / d, D = ea * no - eo * na, x = E - e, y = N - m; la += (x * no - eo * y) / D; lo += (ea * y - x * na) / D; }
  return [la, lo];
}
// Online map tiles, used by the map and, on request, as a sharper drape in 3D.
const ONLINE = {
  eox: ['Sentinel-2 cloudless', 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', 15, 'Sentinel-2 cloudless by EOX (Copernicus data 2016)'],
  esri: ['High-resolution imagery', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 18, 'Esri, Maxar, Earthstar Geographics'],
  topo: ['Topographic', 'https://tile.opentopomap.org/{z}/{x}/{y}.png', 16, 'OpenStreetMap contributors, SRTM, OpenTopoMap'],
  osm: ['Roads and places', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', 19, 'OpenStreetMap contributors'],
};
// Stitch tiles over a latitude/longitude box. Returns a canvas in Mercator with its row for each latitude.
async function stitch(key, box, px) {
  const [, url, mz] = ONLINE[key], R = Math.PI / 180, X = (o, z) => (o + 180) / 360 * 2 ** z, Y = (a, z) => (1 - Math.log(Math.tan(a * R) + 1 / Math.cos(a * R)) / Math.PI) / 2 * 2 ** z, [[a0, o0], [a1, o1]] = box;
  let z = 1; while (z < mz && (X(o1, z + 1) - X(o0, z + 1)) * 256 <= px) z++;
  const x0 = X(o0, z), x1 = X(o1, z), y0 = Y(a1, z), y1 = Y(a0, z), c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * 256); c.height = Math.round((y1 - y0) * 256); const g = c.getContext('2d'), jobs = []; let ok = 0;
  for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let y = Math.floor(y0); y <= Math.floor(y1); y++) jobs.push(new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(r, 20000); i.onload = () => { clearTimeout(t); try { g.drawImage(i, Math.round((x - x0) * 256), Math.round((y - y0) * 256)); ok++; } catch {} r(); }; i.onerror = () => { clearTimeout(t); r(); }; i.src = url.replace('{z}', z).replace('{x}', x).replace('{y}', y); }));
  await Promise.all(jobs); if (ok < jobs.length * .6) return null; return { c, z, v: a => (Y(a, z) - y0) / (y1 - y0) };
}
