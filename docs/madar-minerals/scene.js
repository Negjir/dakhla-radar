// WebGL viewer: real terrain with satellite drape, drillholes, block model, grade shells and pit. Uses three.js.
const V = (() => {
  const T = window.THREE, css = (h, k = 1) => new T.Color(h).convertSRGBToLinear().multiplyScalar(k), R = Math.PI / 180;
  let old = false, ren, scene, camera, ctl, root, sun, hemi, host, ov, og, raf = 0, mode = '', O = [0, 0, 0], zone = 28, size = 1000, G = {}, marks = [], fly = null, pick = null, hover = null, meas = null, box = null, gen = 0, mat = null, tick = null;
  const u = { uZ: { value: 0 }, uInt: { value: 10 }, uOn: { value: 1 }, uCol: { value: new T.Color('#1c130c') } };
  const st = { ve: 1, op: 1, sun: 315, lay: 'truecolor', lop: .85, hi: false, sec: 'off', secPos: 50, secAz: 0, secW: 100, tool: 'pick', vis: {} };
  const L = (E, N, Z) => new T.Vector3(E - O[0], Z - O[2], O[1] - N), W = v => [v.x + O[0], O[1] - v.z, v.y / st.ve + O[2]];
  const dirty = () => { if (!raf && host) raf = requestAnimationFrame(frame); };

  function init() {
    ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false }); ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
    scene = new T.Scene(); camera = new T.PerspectiveCamera(38, 1, 1, 1e6); root = new T.Group(); scene.add(root);
    const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; const g = sky.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#0f1720'); q.addColorStop(.55, '#2a3947'); q.addColorStop(1, '#5b6b78'); g.fillStyle = q; g.fillRect(0, 0, 4, 256); scene.background = new T.CanvasTexture(sky); scene.background.encoding = T.sRGBEncoding;
    hemi = new T.HemisphereLight('#dfe9f5', '#a08a74', .62); sun = new T.DirectionalLight('#fff3de', .95); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(hemi, sun, sun.target);
    ctl = new T.OrbitControls(camera, ren.domElement); ctl.enableDamping = false; ctl.maxPolarAngle = 3.0; ctl.zoomSpeed = .9; ctl.screenSpacePanning = false; ctl.addEventListener('change', dirty); ctl.addEventListener('start', () => fly = null);
    ov = document.createElement('canvas'); ov.className = 'ov'; og = ov.getContext('2d'); ren.domElement.className = 'gl'; ren.domElement.tabIndex = 0; ren.domElement.setAttribute('role', 'img');
    let d = null; const el = ren.domElement;
    el.addEventListener('pointerdown', e => d = [e.clientX, e.clientY]);
    el.addEventListener('pointerup', e => { if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 5) click(e); d = null; });
    let mt = 0; el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || performance.now() - mt < 60) return; mt = performance.now(); const h = cast(e, true); tick?.(h ? W(h.point) : null, zone); if (meas?.length === 1) { hover = h ? h.point.clone() : null; dirty(); } });
    el.addEventListener('dblclick', e => { const h = cast(e); if (h) go(h.point, camera.position.distanceTo(h.point) * .45); });
    el.addEventListener('keydown', e => { const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (k) { e.preventDefault(); orbit(...k); } if (e.key === '+' || e.key === '=') zoom(.8); if (e.key === '-') zoom(1.25); });
    new ResizeObserver(fit).observe(el);
  }
  const free = o => { o.traverse?.(m => { m.geometry?.dispose(); if (m.dispose && m.isInstancedMesh) m.dispose(); [].concat(m.material || []).forEach(x => { if (x !== mat) { x.map?.dispose(); x.dispose(); } }); }); };
  const put = (k, o) => { if (G[k]) { root.remove(G[k]); free(G[k]); } G[k] = o; if (o) { o.visible = st.vis[k] !== false; root.add(o); } dirty(); };
  const wipe = () => { Object.keys(G).forEach(k => put(k, null)); G = {}; marks = []; pick = null; meas = null; hover = null; box = null; };
  function mount(el, m) {
    if (!ren) init(); host = el; el.prepend(ren.domElement, ov); if (m !== mode) { wipe(); mode = m; st.ve = m === 'mine' ? 1 : 5; st.op = m === 'mine' ? .55 : 1; st.sec = 'off'; st.vis = {}; st.tool = 'pick'; st.lay = 'truecolor'; st.hi = false; } fit();
  }
  function fit() { if (!host || !host.clientWidth) return; const w = host.clientWidth, h = host.clientHeight, d = Math.min(2, devicePixelRatio || 1); ren.setPixelRatio(d); ren.setSize(w, h, false); ov.width = w * d; ov.height = h * d; og.setTransform(d, 0, 0, d, 0, 0); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty(); }
  function frame(t) {
    raf = 0; if (!host?.isConnected) return;
    if (fly) { const k = Math.min(1, (t - (fly.t ||= t)) / fly.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; ctl.target.lerpVectors(fly.a, fly.b, e); camera.position.lerpVectors(fly.p, fly.q, e); camera.lookAt(ctl.target); if (k >= 1) { fly = null; ctl.update(); } dirty(); }
    const d = camera.position.distanceTo(ctl.target); camera.near = Math.max(.5, d / 400); camera.far = d * 12 + size * 6; camera.updateProjectionMatrix(); ren.render(scene, camera); overlay();
  }
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  function go(b, dist, yaw, pitch) {
    const dv = camera.position.clone().sub(ctl.target), s = new T.Spherical().setFromVector3(dv); if (yaw != null) s.theta = yaw; if (pitch != null) s.phi = pitch; if (dist) s.radius = dist; s.makeSafe();
    const q = b.clone().add(new T.Vector3().setFromSpherical(s)); fly = { a: ctl.target.clone(), b: b.clone(), p: camera.position.clone(), q, ms: calm() ? 1 : 850 }; dirty();
  }
  const orbit = (a, b) => { const s = new T.Spherical().setFromVector3(camera.position.clone().sub(ctl.target)); s.theta += a; s.phi = Math.max(.02, Math.min(3, s.phi + b)); camera.position.copy(ctl.target).add(new T.Vector3().setFromSpherical(s)); ctl.update(); dirty(); };
  const zoom = k => { camera.position.sub(ctl.target).multiplyScalar(k).add(ctl.target); ctl.update(); dirty(); };
  const home = () => { const c = L(...box.c); c.y *= st.ve; return c; };
  // Named views. Yaw 0 looks north.
  const VIEWS = { d3: [-.5, 1.12], top: [0, .001], north: [0, Math.PI / 2 - .02], east: [-Math.PI / 2, Math.PI / 2 - .02], south: [Math.PI, Math.PI / 2 - .02] };
  const look = k => { const [a, b] = VIEWS[k], q = camera.aspect < 1.3 ? Math.min(2.3, 1.3 / camera.aspect) : 1; go(home(), size * (k === 'top' ? 1.62 : k === 'd3' ? (mode === 'mine' ? .95 : 1.2) : 1.35) * q, a, b); };
  const frameAll = () => { const s = new T.Spherical(size * (mode === 'mine' ? .95 : 1.2) * (camera.aspect < 1.3 ? Math.min(2.3, 1.3 / camera.aspect) : 1), VIEWS.d3[1], VIEWS.d3[0]); fly = null; ctl.target.copy(home()); camera.position.copy(ctl.target).add(new T.Vector3().setFromSpherical(s)); ctl.maxDistance = size * 6; ctl.minDistance = size / 400; ctl.update(); light(); dirty(); };
  function light() {
    if (!box) return; const a = st.sun * R, e = 34 * R, c = home(), d = size * 2; sun.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z - Math.cos(a) * Math.cos(e) * d); sun.target.position.copy(c); const k = sun.shadow.camera, r = size * .78; k.left = k.bottom = -r; k.right = k.top = r; k.near = size * .2; k.far = size * 4; k.updateProjectionMatrix(); sun.shadow.bias = -.0006; sun.shadow.normalBias = size / 900; ren.shadowMap.needsUpdate = true; dirty();
  }
  const setVe = v => { const k = v / st.ve; st.ve = v; root.scale.y = v; ctl.target.y *= k; camera.position.y = ctl.target.y + (camera.position.y - ctl.target.y); marks.forEach(m => m.p.y = m.y0 * v); if (meas) meas.forEach(p => p.y *= k); if (pick?.p) pick.p.y *= k; ctl.update(); section(); light(); };

  // ---------- terrain surface
  function terrainMat(tex, plain) {
    const m = new T.MeshStandardMaterial({ map: tex || null, color: tex ? '#ffffff' : plain, roughness: 1, metalness: 0, side: T.DoubleSide, transparent: st.op < 1, opacity: st.op, depthWrite: st.op > .5 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRL;uniform float uZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRL=position.y+uZ;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRL;uniform float uInt;uniform float uOn;uniform vec3 uCol;float cl(float i,float w){float f=vRL/i;return 1.-smoothstep(0.,w,abs(fract(f-.5)-.5)/max(fwidth(f),1e-6));}').replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif(uOn>.5){float k=1.-smoothstep(.12,.5,fwidth(vRL/uInt));gl_FragColor.rgb=mix(gl_FragColor.rgb,uCol,max(cl(uInt,1.1)*.34*k,cl(uInt*5.,1.5)*.6));}');
    };
    if (!ren.capabilities.isWebGL2) m.extensions = { derivatives: true }; return m;
  }
  // Regular grid of nx by ny points. at(i,j) gives [E, N, Z, u, v].
  function gridMesh(nx, ny, at, keep) {
    const P = new Float32Array(nx * ny * 3), U = new Float32Array(nx * ny * 2), I = [], J = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, q = at(i, j); P[k * 3] = q[0] - O[0]; P[k * 3 + 1] = q[2] - O[2]; P[k * 3 + 2] = O[1] - q[1]; U[k * 2] = q[3]; U[k * 2 + 1] = q[4]; }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; (keep && !keep(i, j) ? J : I).push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(Uint32Array.from(I.concat(J)), 1)); g.computeVertexNormals();
    const cut = I.length; if (!keep) return [g]; const h = g.clone(); g.setDrawRange(0, cut); h.setDrawRange(cut, J.length); return [g, h];
  }
  function skirt(nx, ny, P, base) {
    const e = []; for (let i = 0; i < nx; i++) e.push(i); for (let j = 1; j < ny; j++) e.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) e.push((ny - 1) * nx + i); for (let j = ny - 2; j >= 0; j--) e.push(j * nx);
    const q = [], c = [], I = [], a = css('#7a5c45'), b = css('#2b221d'); e.forEach((k, n) => { q.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], P[k * 3], base, P[k * 3 + 2]); c.push(a.r, a.g, a.b, b.r, b.g, b.b); if (n) I.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2, n * 2 - 1, n * 2 + 1); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(I); g.computeVertexNormals(); return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }));
  }
  const line = (pts, c, o = 1, seg) => { const g = new T.BufferGeometry().setFromPoints(pts); return new (seg ? T.LineSegments : T.Line)(g, new T.LineBasicMaterial({ color: css(c), transparent: o < 1, opacity: o })); };
  // Flat ribbon that follows the ground: real width, so it stays visible from afar.
  function ribbon(pts, w, c, o = 1) {
    const q = [], I = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; q.push(p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: css(c), side: T.DoubleSide, transparent: true, opacity: o, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); m.renderOrder = 3; return m;
  }
  // Polyline over the ground, with extra points between corners.
  function drape(ll, step, lift, id, close) {
    const a = close ? [...ll, ll[0]] : ll, out = []; for (let i = 0; i < a.length; i++) { const p = a[i], n = a[i + 1], add = (la, lo) => { const z = Site.h(la, lo, id); if (z == null) return; const [E, N] = Engine.utm(la, lo, zone); out.push(L(E, N, z + lift)); }; add(p[0], p[1]); if (n) { const k = Math.min(400, Math.ceil(Math.hypot((n[0] - p[0]) * 110700, (n[1] - p[1]) * 103000) / step)); for (let t = 1; t < k; t++) add(p[0] + (n[0] - p[0]) * t / k, p[1] + (n[1] - p[1]) * t / k); } } return out;
  }
  const mark = (E, N, Z, o) => { const p = L(E, N, Z), y0 = p.y; p.y *= st.ve; const m = { p, y0, ...o }; marks.push(m); return m; };

  // ---------- drape texture
  async function drapeCanvas(id) {
    const base = await Site.image(id, 'truecolor'), c = document.createElement('canvas'), S = Math.min(ren.capabilities.maxTextureSize, st.hi ? 4096 : 2048); c.width = c.height = S; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    if (base) { g.filter = 'contrast(1.06) saturate(1.2) brightness(1.08)'; g.drawImage(base, 0, 0, S, S); g.filter = 'none'; if (!st.hi) { const im = g.getImageData(0, 0, S, S), d = im.data, t = Uint8ClampedArray.from({ length: 256 }, (_, i) => 26 + 229 * (i / 255) ** .86); for (let i = 0; i < d.length; i += 4) { d[i] = t[d[i]]; d[i + 1] = t[d[i + 1]] - 2; d[i + 2] = t[d[i + 2]] - 5; } g.putImageData(im, 0, 0); } }
    if (st.hi) { const b = Site.meta(id).bounds, t = await stitch('esri', b, S); if (t) { const n = 200; for (let i = 0; i < n; i++) { const a = b[1][0] - (b[1][0] - b[0][0]) * i / n, e = b[1][0] - (b[1][0] - b[0][0]) * (i + 1) / n, y0 = t.v(a) * t.c.height, y1 = t.v(e) * t.c.height; g.drawImage(t.c, 0, y0, t.c.width, y1 - y0, 0, i * S / n, S, S / n + 1); } } else { st.hi = false; toast('The online imagery could not be reached. The built-in satellite image is shown.'); } }
    if (st.lay !== 'truecolor') { const k = st.lay, im = k === 'elev' || k === 'slope' ? Site.relief(id, k) : await Site.image(id, k); if (im) { if (!SOLID.includes(k)) { g.fillStyle = `rgba(14,18,22,${.5 * st.lop})`; g.fillRect(0, 0, S, S); } g.globalAlpha = st.lop; g.drawImage(im, 0, 0, S, S); g.globalAlpha = 1; } }
    return c;
  }
  async function redrape() {
    const my = ++gen, id = G.siteId; if (!id || !Site.ready(id)) return; const c = await drapeCanvas(id); if (my !== gen) return; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); t.minFilter = T.LinearMipmapLinearFilter;
    if (mat.map) mat.map.dispose(); mat.map = t; mat.color.set('#fff'); mat.needsUpdate = true; dirty();
  }

  // ---------- whole study area
  function district(id) {
    old = false; wipe(); G.siteId = null; const s = Site.meta(id), d = s.dem, p = Site.packs[id], [[a0, o0], [a1, o1]] = s.bounds; zone = Engine.zoneOf((o0 + o1) / 2);
    const [cE, cN] = Engine.utm((a0 + a1) / 2, (o0 + o1) / 2, zone), sw = Engine.utm(a0, o0, zone), ne = Engine.utm(a1, o1, zone); size = Math.max(ne[0] - sw[0], ne[1] - sw[1]); O = [cE, cN, d.min]; box = { c: [cE, cN, (d.min + d.max) / 2 - 20], lo: [sw[0], sw[1], d.min], hi: [ne[0], ne[1], d.max] }; root.scale.y = st.ve;
    u.uZ.value = d.min; u.uInt.value = d.max - d.min > 900 ? 50 : d.max - d.min > 200 ? 20 : 10; mat?.dispose(); mat = terrainMat(null, '#b99f84');
    const [g] = gridMesh(d.w, d.h, (i, j) => { const la = a1 - (a1 - a0) * j / (d.h - 1), lo = o0 + (o1 - o0) * i / (d.w - 1), [E, N] = Engine.utm(la, lo, zone); return [E, N, d.min + p.dem[j * d.w + i], i / (d.w - 1), 1 - j / (d.h - 1)]; });
    const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.ground = 1; put('terrain', m); put('skirt', skirt(d.w, d.h, g.attributes.position.array, -Math.max(120, (d.max - d.min) * .6)));
    const tg = new T.Group(), pg = new T.Group(); for (const t of s.targets) {
      const z = Site.h(t.lat, t.lon, id) ?? d.min, [E, N] = Engine.utm(t.lat, t.lon, zone), a = L(E, N, z), b = a.clone(); b.y += 1; const top = 700 / 4, geo = new T.CylinderGeometry(11, 11, top, 8), pole = new T.Mesh(geo, new T.MeshBasicMaterial({ color: css('#ffd25e') })); pole.position.copy(a); pole.position.y += top / 2; tg.add(pole);
      mark(E, N, z + top, { k: 'targets', t: t.label, hot: t.rank <= 3, data: { type: 'target', t } }); (t.poly || []).forEach(r => { const q = drape(r, 60, 2, id, 1); if (q.length > 2) pg.add(ribbon(q, 38, '#ffd25e', .95)); });
    }
    put('targets', tg); put('patches', pg);
    const rg = new T.Group(); (s.structure?.rings || []).forEach(r => { const a = Array.from({ length: 121 }, (_, i) => [r.lat + r.radius_km / 110.7 * Math.cos(i * 3 * R), r.lon + r.radius_km / (111.32 * Math.cos(r.lat * R)) * Math.sin(i * 3 * R)]), q = drape(a, 200, 3, id); if (q.length > 2) rg.add(ribbon(q, 48, '#7fd4ff', .9)); const [E, N] = Engine.utm(r.lat + r.radius_km / 110.7, r.lon, zone); mark(E, N, (Site.h(r.lat + r.radius_km / 110.7, r.lon, id) ?? d.min) + 20, { k: 'rings', t: `Ring ${r.id}`, soft: 1 }); }); put('rings', rg);
    const kg = new T.Group(); (s.blind_test || []).forEach(b => { const z = Site.h(b.lat, b.lon, id); if (z == null) return; const [E, N] = Engine.utm(b.lat, b.lon, zone); mark(E, N, z + 60, { k: 'known', t: b.name, soft: 1 }); }); put('known', kg);
    records(id); G.siteId = id; frameAll(); redrape();
  }
  // Licences and drillholes from the registers, laid on the real ground.
  function records(id) {
    marks = marks.filter(m => m.k !== 'licences' && m.k !== 'collars'); const lg = new T.Group(), hg = new T.Group(), step = size / 250;
    D.permits.forEach(p => { const c = corners(p); if (c.length < 3) return; const q = drape(c, step, 3, id, 1); if (q.length < 3) return; lg.add(ribbon(q, size / 380, '#ff7a4d')); const la = mean(c.map(x => x[0])), lo = mean(c.map(x => x[1])), z = Site.h(la, lo, id); if (z != null) { const [E, N] = Engine.utm(la, lo, zone); mark(E, N, z + 10, { k: 'licences', t: p.name, soft: 1, data: { type: 'rec', c: 'permits', id: p.id } }); } });
    if (mode !== 'mine') { const a = D.holes.filter(hasPos).slice(0, 3000), g = new T.SphereGeometry(size / 700, 10, 8), m = new T.MeshBasicMaterial({ color: css('#ffffff') }); a.forEach(h => { const z = Site.h(h.lat, h.lon, id); if (z == null) return; const [E, N] = Engine.utm(h.lat, h.lon, zone), o = new T.Mesh(g, m); o.position.copy(L(E, N, z)); o.scale.y = 1 / st.ve; o.userData = { rec: ['holes', h.id] }; hg.add(o); }); put('collars', hg); }
    put('licences', lg);
  }

  // ---------- deposit
  let model = null;
  function mine(m) {
    const keepCam = mode === 'mine' && box && model && model.key === m.key, cp = camera?.position.clone(), ct = ctl?.target.clone(), old = O.slice(); wipe(); G.siteId = null; model = m; zone = m.zone; const H = m.holes; if (!H.length) return;
    const ends = H.flatMap(h => [[h.x, h.y, h.z], Engine.at(h, h.depth)]), lo = [0, 1, 2].map(i => Math.min(...ends.map(e => e[i]))), hi = [0, 1, 2].map(i => Math.max(...ends.map(e => e[i]))), bl = m.mod?.blocks || [];
    for (const b of m.pit?.blocks || []) { const x = m.mod.o[0] + (b.i + .5) * m.mod.dx, y = m.mod.o[1] + (b.j + .5) * m.mod.dx; lo[0] = Math.min(lo[0], x); hi[0] = Math.max(hi[0], x); lo[1] = Math.min(lo[1], y); hi[1] = Math.max(hi[1], y); }
    const span = Math.max(hi[0] - lo[0], hi[1] - lo[1], 80), depth = Math.max(20, hi[2] - lo[2]); O = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2]]; root.scale.y = st.ve;
    const pad = Math.max(60, span * .42), x0 = lo[0] - pad, x1 = hi[0] + pad, y0 = lo[1] - pad, y1 = hi[1] + pad; size = Math.max(x1 - x0, y1 - y0); box = { c: [O[0], O[1], hi[2] - depth * .42], lo: [x0, y0, lo[2]], hi: [x1, y1, hi[2]] };
    // Ground: the elevation model shifted onto the surveyed collars, or a surface through the collars.
    const surf = Engine.surface(H), c0 = unUtm(O[0], O[1], zone), s = Site.at(...c0), real = s && Site.ready(s.id), hz = (x, y) => { const [a, b] = unUtm(x, y, zone); return Site.h(a, b, s.id); };
    let off = 0; if (real) { const d = H.map(h => { const z = hz(h.x, h.y); return z == null ? null : h.z - z; }).filter(v => v != null).sort((a, b) => a - b); off = d[d.length >> 1] || 0; } G.real = !!real; G.off = off;
    const cell = m.mod?.dx || size / 60, sub = Math.max(1, Math.ceil((size / cell) / 150)), cx = cell * sub; const ax = m.mod ? m.mod.o[0] : x0, ay = m.mod ? m.mod.o[1] : y0, i0 = Math.floor((x0 - ax) / cx), i1 = Math.ceil((x1 - ax) / cx), j0 = Math.floor((y0 - ay) / cx), j1 = Math.ceil((y1 - ay) / cx), nx = i1 - i0 + 1, ny = j1 - j0 + 1;
    const top = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = ax + (i + i0) * cx, y = ay + (j + j0) * cx, z = real ? hz(x, y) : null; let v = z == null ? surf(x, y) : z + off; const near = Math.min(...H.map(h => Math.hypot(h.x - x, h.y - y))); if (z != null && near < 120) { const k = Math.max(0, 1 - near / 120); v = v * (1 - k) + surf(x, y) * k; } top[j * nx + i] = v; }
    // Pit: floor of each mined column, averaged to the corners so the wall follows the slope.
    const low = new Map(), key = (i, j) => i + ',' + j; for (const b of m.pit?.blocks || []) { const k = key(b.i, b.j); if (!low.has(k) || low.get(k) > b.k) low.set(k, b.k); }
    const pit = low.size > 0 && sub === 1, Z = top.slice(), carved = new Uint8Array(nx * ny);
    if (pit) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const I = i + i0, J = j + j0, q = [[I, J], [I - 1, J], [I, J - 1], [I - 1, J - 1]].map(([a, b]) => low.get(key(a, b))).filter(v => v != null); if (!q.length) continue; const g = top[j * nx + i], fl = q.map(k => m.mod.o[2] + k * m.mod.dz); while (fl.length < 4) fl.push(g); Z[j * nx + i] = Math.min(g, q.length === 4 ? mean(fl) : g); carved[j * nx + i] = q.length === 4 ? 1 : 0; }
    // One light pass over the wall so the block steps read as a slope. Quantities still come from the blocks.
    if (pit) { const c = Z.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (carved[k]) Z[k] = Math.min(top[k], c[k] * .4 + (c[k - 1] + c[k + 1] + c[k - nx] + c[k + nx]) * .15); } }
    G.top = { nx, ny, cx, x: ax + i0 * cx, y: ay + j0 * cx, z: Z };
    u.uZ.value = O[2]; u.uInt.value = m.pit ? m.mod.dz : depth > 400 ? 10 : depth > 150 ? 5 : 2; mat?.dispose(); mat = terrainMat(null, '#c9ae92'); const B = s?.bounds, uv = (x, y) => { if (!real) return [0, 0]; const [a, o] = unUtm(x, y, zone); return [(o - B[0][1]) / (B[1][1] - B[0][1]), (a - B[0][0]) / (B[1][0] - B[0][0])]; };
    const [g, h] = gridMesh(nx, ny, (i, j) => { const x = ax + (i + i0) * cx, y = ay + (j + j0) * cx; return [x, y, Z[j * nx + i], ...uv(x, y)]; }, (i, j) => { const k = j * nx + i; return !(carved[k] || carved[k + 1] || carved[k + nx] || carved[k + nx + 1]); });
    const gm = new T.Mesh(g, mat); gm.receiveShadow = true; gm.renderOrder = 2; gm.userData.ground = 1; put('terrain', gm);
    if (pit) { const pm = terrainMat(null, '#b98a63'); pm.transparent = false; pm.opacity = 1; pm.depthWrite = true; const q = new T.Mesh(h, pm); q.castShadow = q.receiveShadow = true; q.userData = { ground: 1, pit: 1 }; put('pit', q); }
    holes(H, m); if (bl.length) blocks(); if (m.mod) shells(); else put('shells', null); if (real) { G.siteId = s.id; redrape(); }
    const fl = L(0, 0, lo[2] - depth * .12).y, st2 = nice(size / 6), pts = []; for (let x = Math.ceil(x0 / st2) * st2; x <= x1; x += st2) pts.push(new T.Vector3(x - O[0], fl, O[1] - y0), new T.Vector3(x - O[0], fl, O[1] - y1)); for (let y = Math.ceil(y0 / st2) * st2; y <= y1; y += st2) pts.push(new T.Vector3(x0 - O[0], fl, O[1] - y), new T.Vector3(x1 - O[0], fl, O[1] - y)); put('grid', line(pts, '#9db0c0', .35, 1)); G.floor = lo[2] - depth * .12; G.step = st2;
    if (keepCam) { const d = new T.Vector3(old[0] - O[0], (old[2] - O[2]) * st.ve, O[1] - old[1]); ctl.target.copy(ct).add(d); camera.position.copy(cp).add(d); ctl.update(); light(); } else frameAll(); section();
  }
  const nice = v => { const e = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(k => k * e).find(k => k >= v) || v; };
  const UP = () => new T.Vector3(0, 1, 0), rad = () => Math.max(.9, size / 420);
  const LITH = ['#8fb7d9', '#c9b28f', '#d98a55', '#9fcf9a', '#b79ad6', '#e3cf6a', '#d97b8f', '#7ec7bf']; let lith = {};
  function holes(H, m) {
    const seg = [], r = rad(), by = {}, ge = {}; lith = {}; assays().forEach(s => (by[s.hole] ||= []).push(s)); D.geo.forEach(s => (ge[s.hole] ||= []).push(s)); const log = st.by === 'rock';
    for (const h of H) { seg.push({ h, a: 0, b: h.depth, r: r * .45, c: '#dfe6ec', o: 0 }); for (const s of (log ? ge : by)[h.id] || []) { const a = n(s.from), b = Math.min(n(s.to), h.depth); if (!(b > a)) continue; if (log) { const k = String(s.rock || 'Unknown'); lith[k] ||= LITH[Object.keys(lith).length % LITH.length]; seg.push({ h, a, b, r: r * 1.15, c: lith[k], s, k: 'geo' }); } else seg.push({ h, a, b, r: r * (s.grade < .3 ? .75 : s.grade < 1 ? 1.1 : s.grade < 3 ? 1.5 : 1.9), c: col(n(s.grade)), s, k: 'samples' }); } mark(h.x, h.y, h.z + r * 5, { k: 'holes', t: h.code, hole: 1, data: { type: 'rec', c: 'holes', id: h.id } }); }
    const im = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 12), new T.MeshStandardMaterial({ roughness: .55, metalness: .05 }), seg.length), M = new T.Matrix4(), q = new T.Quaternion(); seg.forEach((s, i) => { const a = L(...Engine.at(s.h, s.a)), b = L(...Engine.at(s.h, s.b)), d = b.clone().sub(a), l = d.length(); q.setFromUnitVectors(UP(), d.normalize()); M.compose(a.add(b).multiplyScalar(.5), q, new T.Vector3(s.r, l, s.r)); im.setMatrixAt(i, M); im.setColorAt(i, css(s.c)); });
    im.castShadow = true; im.userData.seg = seg; put('holes', im); model.lith = lith;
  }
  function blocks() {
    const { mod: b, cut } = model; if (!b) return; const pits = model.pit ? new Set(model.pit.blocks.map(x => x.i + ',' + x.j + ',' + x.k)) : null; let a = b.blocks.filter(x => x.g >= cut && (!pits || !st.part || st.part === 'all' || (st.part === 'in') === pits.has(x.i + ',' + x.j + ',' + x.k)));
    if (a.length > 15000) { const s = new Set(a.map(x => x.i + ',' + x.j + ',' + x.k)); a = a.filter(x => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(d => !s.has((x.i + d[0]) + ',' + (x.j + d[1]) + ',' + (x.k + d[2])))); if (a.length > 90000) a = a.sort((p, q) => q.g - p.g).slice(0, 90000); }
    const im = new T.InstancedMesh(new T.BoxGeometry(b.dx * .93, b.dz * .93, b.dx * .93), new T.MeshStandardMaterial({ roughness: .7, side: T.DoubleSide }), Math.max(1, a.length)), M = new T.Matrix4(); a.forEach((x, i) => { const p = L(x.x, x.y, x.z); M.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(i, M); im.setColorAt(i, css(col(x.g))); }); im.count = a.length; im.castShadow = im.receiveShadow = true; im.userData.bl = a; put('blocks', im); ren.shadowMap.needsUpdate = true;
  }
  // Smooth surface around everything above a grade (surface nets).
  function net(b, iso) {
    const [nx, ny, nz] = b.n, F3 = new Float32Array((nx + 2) * (ny + 2) * (nz + 2)), sx = nx + 2, sy = ny + 2, at = (i, j, k) => i + sx * (j + sy * k); for (const x of b.blocks) F3[at(x.i + 1, x.j + 1, x.k + 1)] = x.g;
    const id = new Int32Array(F3.length).fill(-1), P = [], I = [], C8 = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const v = C8.map(c => F3[at(i + c[0], j + c[1], k + c[2])] - iso); let m = 0; v.forEach((x, q) => { if (x > 0) m |= 1 << q; }); if (!m || m === 255) continue; let s = [0, 0, 0], c = 0; for (const [a, d] of E) if ((v[a] > 0) !== (v[d] > 0)) { const t = v[a] / (v[a] - v[d]); for (let q = 0; q < 3; q++) s[q] += C8[a][q] + t * (C8[d][q] - C8[a][q]); c++; } id[at(i, j, k)] = P.length / 3; const p = L(b.o[0] + (i - .5 + s[0] / c) * b.dx, b.o[1] + (j - .5 + s[1] / c) * b.dx, b.o[2] + (k - .5 + s[2] / c) * b.dz); P.push(p.x, p.y, p.z); }
    const f = (a, b, c, d, w) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; w ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = F3[at(i, j, k)] > iso; if (j && k && (F3[at(i + 1, j, k)] > iso) !== a) f(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], a); if (i && k && (F3[at(i, j + 1, k)] > iso) !== a) f(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], a); if (i && j && (F3[at(i, j, k + 1)] > iso) !== a) f(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], a); }
    if (!I.length) return null;
    // Two light smoothing passes. The block figures are not changed by this.
    for (let s = 0; s < 2; s++) { const Q = new Float32Array(P.length), c = new Uint16Array(P.length / 3); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], d = I[t + (e + 1) % 3]; for (let q = 0; q < 3; q++) { Q[a * 3 + q] += P[d * 3 + q]; Q[d * 3 + q] += P[a * 3 + q]; } c[a]++; c[d]++; } for (let v = 0; v < c.length; v++) if (c[v]) for (let q = 0; q < 3; q++) P[v * 3 + q] = P[v * 3 + q] * .5 + Q[v * 3 + q] / c[v] * .5; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function shells() {
    const gp = new T.Group(); [[Math.max(.05, model.cut), .28, '#f7df95', 4], [1, .42, '#f5bd1f', 5], [3, .95, '#e8602c', 6]].filter((x, i) => !i || x[0] > model.cut).forEach(([iso, o, c, ro]) => { const g = net(model.mod, iso); if (!g) return; const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: css(c), roughness: .45, side: T.DoubleSide, transparent: o < .9, opacity: o < .9 ? o : 1, depthWrite: o > .9 })); m.renderOrder = ro; gp.add(m); }); put('shells', gp);
  }

  // ---------- section cut
  function section() {
    if (!ren) return; ren.clippingPlanes = []; G.cut = null; if (st.sec === 'off' || !box) { dirty(); return; }
    const a = st.sec === 'ew' ? 0 : st.sec === 'ns' ? 90 : st.secAz, n = new T.Vector3(Math.sin(a * R), 0, -Math.cos(a * R)), c = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([i, j]) => L(i ? box.hi[0] : box.lo[0], j ? box.hi[1] : box.lo[1], O[2]).dot(n)), lo = Math.min(...c), hi = Math.max(...c), d = lo + (hi - lo) * st.secPos / 100;
    // Remove everything on the near side; with a thickness, keep only that slice.
    ren.clippingPlanes = [new T.Plane(n.clone(), -d)]; if (st.secW < 100) ren.clippingPlanes.push(new T.Plane(n.clone().negate(), d + (hi - lo) * st.secW / 100)); G.cut = { a, d: d - lo, len: hi - lo }; dirty();
  }
  const faceSection = () => { const a = (st.sec === 'ew' ? 0 : st.sec === 'ns' ? 90 : st.secAz) * R; go(home(), size * 1.02 * (camera.aspect < 1 ? 1.4 : 1), -a, 1.5); };

  // ---------- picking and measuring
  const ray = new T.Raycaster(), xy = new T.Vector2();
  function cast(e, groundOnly) {
    const b = ren.domElement.getBoundingClientRect(); xy.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(xy, camera); ray.near = 0; ray.far = Infinity; let o = ['holes', 'blocks', 'collars', 'pit', 'terrain'].map(k => G[k]).filter(x => x && x.visible); if (groundOnly) { if (mode !== 'mine' && G.terrain?.visible) return march(); o = o.filter(x => x.userData.ground); }
    const cl = ren.clippingPlanes, h = ray.intersectObjects(o, true).filter(h => cl.every(p => p.distanceToPoint(h.point) >= 0)); if (st.op < .9) { const solid = h.find(x => x.object !== G.terrain); if (solid && !groundOnly) return solid; } return h[0] || null;
  }
  // Fast ground hit on the study-area grid, stepping along the ray.
  function march() { const o = ray.ray.origin, d = ray.ray.direction; if (d.y >= -1e-4) return null; const top = (box.hi[2] - O[2]) * st.ve; let t = Math.max(0, (top - o.y) / d.y), end = (0 - o.y) / d.y, k = (end - t) / 220; const f = t => { const p = o.clone().addScaledVector(d, t), w = W(p), [a, b] = unUtm(w[0], w[1], zone), z = Site.h(a, b, G.siteId); return z == null ? null : p.y - (z - O[2]) * st.ve; }; let pv = null; for (let i = 0; i <= 221; i++, t += Math.max(k, .5)) { const v = f(t); if (v != null && v <= 0) { let a = t - Math.max(k, .5), b = t; if (pv == null) a = t; for (let q = 0; q < 14; q++) { const m = (a + b) / 2, z = f(m); z != null && z <= 0 ? b = m : a = m; } return { point: o.clone().addScaledVector(d, b), object: G.terrain }; } pv = v; } return null; }
  function click(e) {
    ren.domElement.focus({ preventScroll: true }); const b = ren.domElement.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (st.tool === 'pick') { const m = marks.find(m => m.b && x > m.b[0] - 4 && x < m.b[2] + 4 && y > m.b[1] - 4 && y < m.b[3] + 4 && m.data); if (m) { pick = { p: m.p.clone() }; dirty(); V.onpick?.(m.data); return; } }
    const h = cast(e); if (!h) return; const w = W(h.point), [la, lo] = unUtm(w[0], w[1], zone), pos = { E: w[0], N: w[1], Z: w[2], la, lo };
    if (st.tool === 'measure') { if (!meas || meas.length >= 2) meas = []; meas.push(h.point.clone()); hover = null; dirty(); if (meas.length === 2) V.onmeasure?.(...meas.map(W)); else V.onmeasure?.(); return; }
    pick = { p: h.point.clone() }; const q = h.object, i = h.instanceId; let d = { type: 'ground', ...pos, pit: !!q.userData.pit };
    if (q === G.holes) { const s = q.userData.seg[i]; d = s.s ? { type: 'interval', s: s.s, k: s.k, h: s.h, ...pos } : { type: 'rec', c: 'holes', id: s.h.id }; } else if (q === G.blocks) d = { type: 'block', b: q.userData.bl[i] }; else if (q.userData.rec) d = { type: 'rec', c: q.userData.rec[0], id: q.userData.rec[1] }; dirty(); V.onpick?.(d);
  }

  // ---------- labels, compass and scale, drawn on top
  function overlay() {
    const w = host.clientWidth, h = host.clientHeight, g = og, sc = p => { const v = p.clone().project(camera); return v.z > 1 || v.z < -1 ? null : [(v.x + 1) * w / 2, (1 - v.y) * h / 2, v.z]; }; g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; g.lineJoin = 'round'; const cl = ren.clippingPlanes;
    if (mode === 'mine' && G.grid?.visible && box) { g.font = '12px Barlow,Arial,sans-serif'; g.fillStyle = '#c4d0da'; const t = (E, N, s, al) => { const p = L(E, N, G.floor); p.y *= st.ve; const q = sc(p); if (q) { g.textAlign = al; g.fillText(s, q[0], q[1]); } }, e = G.step, out = size * .025; for (let x = Math.ceil(box.lo[0] / e) * e; x <= box.hi[0]; x += e) t(x, box.lo[1] - out, F(x, 0) + ' E', 'center'); for (let y = Math.ceil(box.lo[1] / e) * e; y <= box.hi[1]; y += e) t(box.hi[0] + out, y, F(y, 0) + ' N', 'center'); }
    const used = [], L2 = marks.filter(m => st.vis[m.k] !== false && !(m.hole && st.vis.labels === false) && cl.every(p => p.distanceToPoint(m.p) >= 0)).map(m => ({ m, q: sc(m.p) })).filter(x => x.q && x.q[0] > -60 && x.q[0] < w + 60 && x.q[1] > 0 && x.q[1] < h).sort((a, b) => (b.m.hot || 0) - (a.m.hot || 0) || a.q[2] - b.q[2]); marks.forEach(m => m.b = null);
    for (const { m, q } of L2) { g.font = `600 ${m.hole ? 11 : 13}px Barlow,Arial,sans-serif`; const tw = g.measureText(m.t).width, bw = tw + (m.hole ? 8 : 14), bh = m.hole ? 16 : 22, r = [q[0] - bw / 2, q[1] - bh, q[0] + bw / 2, q[1]]; if (used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) { if (!m.hole) { g.fillStyle = m.hot ? '#ffd25e' : '#fff'; g.beginPath(); g.arc(q[0], q[1], 3.5, 0, 7); g.fill(); } continue; } used.push(r); m.b = r; g.beginPath(); g.roundRect ? g.roundRect(r[0], r[1], bw, bh, 4) : g.rect(r[0], r[1], bw, bh); g.fillStyle = m.k === 'targets' ? (m.hot ? '#ffd25e' : 'rgba(16,22,28,.88)') : 'rgba(16,22,28,.74)'; g.fill(); if (m.k === 'targets' && !m.hot) { g.strokeStyle = '#ffd25e'; g.lineWidth = 1.2; g.stroke(); } g.fillStyle = m.hot ? '#1a1206' : m.k === 'licences' ? '#ffb79c' : m.k === 'rings' ? '#a9e3ff' : '#f2f5f7'; g.textAlign = 'center'; g.fillText(m.t, q[0], q[1] - bh / 2 + .5); }
    if (pick) { const q = sc(pick.p); if (q) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 8, 0, 7); g.moveTo(q[0] - 13, q[1]); g.lineTo(q[0] - 4, q[1]); g.moveTo(q[0] + 4, q[1]); g.lineTo(q[0] + 13, q[1]); g.stroke(); } }
    if (meas?.length) { const a = meas.map(sc), b = meas.length === 2 ? a[1] : hover && sc(hover); g.strokeStyle = '#ffd25e'; g.fillStyle = '#ffd25e'; g.lineWidth = 2.5; if (a[0] && b) { g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.lineTo(b[0], b[1]); g.stroke(); const p = W(meas[0]), q = W(meas[1] || hover), d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), t = d > 2000 ? F(d / 1000, 2) + ' km' : F(d, 1) + ' m'; g.font = '600 13px Barlow,Arial,sans-serif'; g.textAlign = 'center'; const mx = (a[0][0] + b[0]) / 2, my = (a[0][1] + b[1]) / 2 - 14, tw = g.measureText(t).width; g.fillStyle = 'rgba(16,22,28,.9)'; g.fillRect(mx - tw / 2 - 7, my - 11, tw + 14, 22); g.fillStyle = '#ffd25e'; g.fillText(t, mx, my); } [a[0], meas.length === 2 && a[1]].forEach(q => { if (q) { g.beginPath(); g.arc(q[0], q[1], 5, 0, 7); g.fill(); } }); }
    // Orientation axes
    const X = w - 46, Y = h - 58, q = camera.quaternion.clone().invert(); g.beginPath(); g.arc(X, Y, 34, 0, 7); g.fillStyle = 'rgba(16,22,28,.66)'; g.fill(); [[new T.Vector3(1, 0, 0), 'E', '#ff8a7a'], [new T.Vector3(0, 0, -1), 'N', '#8fe0a4'], [new T.Vector3(0, 1, 0), 'Up', '#9cc9ff']].map(([v, t, c]) => [v.applyQuaternion(q), t, c]).sort((a, b) => a[0].z - b[0].z).forEach(([v, t, c]) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = 2.4; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + v.x * 20, Y - v.y * 20); g.stroke(); if (Math.hypot(v.x, v.y) > .22) { g.font = '700 12px Barlow,Arial,sans-serif'; g.textAlign = 'center'; g.fillText(t, X + v.x * 28, Y - v.y * 28); } });
    // Scale at the centre of the view
    const pp = h / (2 * Math.tan(camera.fov / 2 * R) * camera.position.distanceTo(ctl.target)), s = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].find(v => v * pp > 70) || 50000; g.fillStyle = 'rgba(16,22,28,.66)'; g.fillRect(12, h - 40, s * pp + 16, 28); g.fillStyle = '#f2f5f7'; g.fillRect(20, h - 20, s * pp, 3); g.font = '12px Barlow,Arial,sans-serif'; g.textAlign = 'left'; g.fillText(s >= 1000 ? s / 1000 + ' km' : s + ' m', 20, h - 30);
    if (demo && (mode === 'mine' || G.collars?.children.length)) { g.font = '700 14px Barlow,Arial,sans-serif'; const t = mode === 'mine' ? 'SAMPLE DRILLING, NOT REAL' : 'SAMPLE LICENCES AND HOLES, NOT REAL', tw = g.measureText(t).width; g.fillStyle = 'rgba(179,32,26,.92)'; g.fillRect(w / 2 - tw / 2 - 10, 10, tw + 20, 26); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, w / 2, 23.5); }
  }
  const shot = () => new Promise(r => { frame(performance.now()); const c = document.createElement('canvas'); c.width = ov.width; c.height = ov.height; const g = c.getContext('2d'); g.drawImage(ren.domElement, 0, 0, c.width, c.height); g.drawImage(ov, 0, 0); c.toBlob(r, 'image/png'); });
  return {
    st, G: () => G, mount, district, mine, look, zoom, dirty, light, setVe, section, faceSection, redrape, shells, blocks, shot, onpick: null, onmeasure: null,
    set ontick(f) { tick = f; }, ok: () => { try { const c = document.createElement('canvas'); return !!(window.THREE && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; } },
    stale() { old = true; }, isStale: () => old,
    show(k, on) { st.vis[k] = on; if (G[k]) G[k].visible = on; ren.shadowMap.needsUpdate = true; dirty(); }, opacity(v) { st.op = v; if (mat) { mat.opacity = v; mat.transparent = v < 1; mat.depthWrite = v > .5; mat.needsUpdate = true; } dirty(); }, contours(on) { u.uOn.value = on ? 1 : 0; dirty(); }, contourStep: () => u.uInt.value,
    regrade(c) { if (!model) return; model.cut = c; blocks(); if (model.mod) shells(); section(); }, recolour() { if (model) { marks = marks.filter(m => m.k !== 'holes'); holes(model.holes, model); ren.shadowMap.needsUpdate = true; } }, lith: () => lith,
    flyTo(la, lo, dist) { const z = Site.h(la, lo) ?? O[2], [E, N] = Engine.utm(la, lo, zone), p = L(E, N, z); p.y *= st.ve; pick = { p: p.clone() }; go(p, dist, null, 1.05); }, clearPick() { pick = null; dirty(); }, clearMeasure() { meas = null; hover = null; dirty(); }, info: () => ({ zone, size, box, O, cam: camera?.position.toArray(), tris: ren?.info.render.triangles, calls: ren?.info.render.calls }), mode: () => mode, relist: () => { if (mode === 'land' && G.siteId) records(G.siteId); },
  };
})();
