// Calculated pages: overview, map, 3D model, pit and NPV, assay quality, schedule, fleet, plant, trends, costs, report, study, file import.
const G = [
  { t: 'Overview', v: ['home', 'report'] },
  { t: 'Exploration', short: 'Explore', v: ['targets', 'map', 'land', 'permits', 'visits'] },
  { t: 'Geology', v: ['holes', 'geo', 'samples', 'qc', 'model'] },
  { t: 'Mine', v: ['plan', 'gantt', 'lots', 'trips', 'fleet', 'trace'] },
  { t: 'Plant and sales', short: 'Plant', v: ['runs', 'plantsim', 'readings', 'trend', 'sales'] },
  { t: 'Management', short: 'Manage', v: ['money', 'costs', 'buys', 'gear', 'work', 'parts', 'crew', 'safety', 'study'] },
];
const title = v => (TOOLS[v] || S[v]).t;
let dockW = 0; const wide = () => dockW || Math.max(280, $('body').clientWidth), opts = (a, v) => a.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
const empty = (h, p, c) => `<div class="emp"><h3>${h}</h3><p>${p}</p>${c ? `<a href="#${c}">Open ${title(c)}</a>` : ''}</div>`;
const table = (h, rows) => `<div class="scroll"><table><thead><tr>${h.map((x, i) => `<th class="${i ? 'num' : ''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((x, i) => `<td class="${i ? 'num' : ''}">${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const bars = a => { const m = Math.max(...a.map(x => x[1]), 1e-9); return a.map(([l, v, t, r]) => `<div class="br"><span>${esc(l)}</span><span><i ${r ? 'class="r"' : ''} style="width:${Math.max(0, v / m * 100)}%"></i></span><span>${t}</span></div>`).join(''); };
const mean = a => a.length ? sum(a, x => x) / a.length : 0;
const hasPos = h => has(h.lat) && has(h.lon);
const CUT = 20; // duplicate pairs above this difference are listed for review
const short = v => Math.abs(v) >= 1e9 ? F(v / 1e9, 2) + 'B' : Math.abs(v) >= 1e6 ? F(v / 1e6, 1) + 'M' : Math.abs(v) >= 1e4 ? F(v / 1e3, 0) + 'k' : F(v, 1);
const ticks = m => { const s = 10 ** Math.floor(Math.log10(m || 1)), k = [1, 2, 5, 10].map(x => x * s / 2).find(x => m / x <= 5) || s * 5; return Array.from({ length: Math.floor(m / k + 1e-9) + 1 }, (_, i) => i * k); };
// Bars (left scale) with an optional line (right scale).
function combo(lab, b, l, nb, nl, alt) {
  const W = chartW(), H = 250, lo = Math.min(0, ...b), hi = Math.max(...b, 1e-9), ml = Math.max(...(l || [0]), 1e-9), x0 = 58, x1 = W - (l ? 54 : 8), Y = v => H - 32 - (H - 66) * (v - lo) / (hi - lo), Z = v => H - 32 - (H - 66) * v / ml, w = (x1 - x0) / lab.length, X = i => x0 + w * (i + .5), ev = Math.ceil(lab.length * 52 / (x1 - x0));
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(alt)}"><text x="0" y="14">${nb}</text>${l ? `<text x="${W}" y="14" text-anchor="end">${nl}</text>` : ''}${ticks(hi).map(t => `<line x1="${x0}" x2="${x1}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="${x0 - 8}" y="${Y(t) + 4}" text-anchor="end">${short(t)}</text>`).join('')}${b.map((v, i) => `<rect x="${X(i) - Math.min(w * .34, 26)}" y="${Math.min(Y(v), Y(0))}" width="${Math.min(w * .68, 52)}" height="${Math.abs(Y(v) - Y(0))}" fill="${v < 0 ? '#e8602c' : '#f5bd1f'}"/>`).join('')}${l ? `<path d="M${l.map((v, i) => X(i) + ' ' + Z(v)).join('L')}" fill="none" stroke="var(--link)" stroke-width="2.5"/>${l.map((v, i) => `<circle cx="${X(i)}" cy="${Z(v)}" r="4" fill="var(--link)"/>`).join('')}<text x="${x1 + 8}" y="${Z(ml) + 4}">${short(ml)}</text>` : ''}${lab.map((t, i) => i % ev ? '' : `<text x="${X(i)}" y="${H - 10}" text-anchor="middle">${esc(t)}</text>`).join('')}</svg>`;
}
let colW = 0; const chartW = () => colW || wide();

// ---------- derived records
const corners = p => String(p.corners || '').split(/\n+/).map(l => (l.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').match(/-?\d+(\.\d+)?/g) || []).map(Number)).filter(c => c.length === 2 && Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180);
const bad = r => has(r.low) && r.value < r.low || has(r.high) && r.value > r.high;
const stock = p => n(p.qty) + sum(D.buys.filter(b => b.part === p.id && b.state === 'Received'), b => b.qty) - sum(D.work.filter(w => w.part === p.id), w => w.qty);
const goldStock = () => sum(D.runs, r => r.gold) - sum(D.sales.filter(shipped), s => s.gold);
function progress(r) {
  const inT = x => x.date && x.date >= r.start && x.date <= r.end, pOf = x => x.permit || get('lots', x.lot)?.permit, ok = x => inT(x) && (!r.permit || pOf(x) === r.permit);
  const v = r.unit === 'Metres drilled' ? sum(D.holes.filter(ok), h => h.depth) : r.unit === 'Tonnes of ore' ? sum(D.lots.filter(ok), l => l.tons) : r.unit === 'Grams of gold' ? sum(D.runs.filter(ok), x => x.gold) : null;
  return v == null ? { v: null, pct: Math.min(100, n(r.done)) } : { v, pct: n(r.target) ? v / r.target * 100 : 0 };
}
const expected = r => { const a = Date.parse(r.start), b = Date.parse(r.end) + 864e5; return Math.max(0, Math.min(100, (Date.parse(day(0)) + 864e5 - a) / (b - a) * 100)); };
// Money out, by cost centre. m limits it to one month (YYYY-MM).
function spend(m) {
  const s = {}, ok = d => !m || String(d || '').startsWith(m), add = (k, v) => { if (v) s[k] = (s[k] || 0) + v; };
  D.costs.filter(c => ok(c.date)).forEach(c => add(c.stage || 'Other', n(c.amount))); add('Maintenance', sum(D.work.filter(w => ok(w.date)), w => w.cost)); add('Purchasing', sum(D.buys.filter(b => b.state === 'Received' && ok(b.date)), b => b.amount));
  return { s, total: sum(Object.values(s), x => x) };
}
const month = m => ({ m: sum(D.holes.filter(x => String(x.date || '').startsWith(m)), x => x.depth), t: sum(D.lots.filter(x => String(x.date || '').startsWith(m)), x => x.tons), w: sum(D.lots.filter(x => String(x.date || '').startsWith(m)), x => x.waste), p: sum(D.runs.filter(x => String(x.date || '').startsWith(m)), x => x.tons), i: sum(D.runs.filter(x => String(x.date || '').startsWith(m)), x => x.tons * x.grade), g: sum(D.runs.filter(x => String(x.date || '').startsWith(m)), x => x.gold), s: sum(D.sales.filter(x => x.state === 'Paid' && String(x.date || '').startsWith(m)), x => x.gold * x.price), c: spend(m).total });
const months = k => { const d = new Date(), a = []; for (let i = k - 1; i >= 0; i--) a.push(iso(new Date(d.getFullYear(), d.getMonth() - i, 1)).slice(0, 7)); return a; };
const mName = m => new Date(m + '-15').toLocaleString('en-GB', { month: 'short' }) + ' ' + m.slice(2, 4), mLong = m => new Date(m + '-15').toLocaleString('en-GB', { month: 'long', year: 'numeric' });
function quality() {
  const std = [], blk = [], dup = [], badB = new Set();
  for (const s of D.samples) {
    if (!has(s.grade)) continue; const k = String(s.kind || '');
    if (k.startsWith('Standard') && has(s.exp) && n(s.sd) > 0) { const z = (s.grade - s.exp) / s.sd; std.push({ s, z }); if (Math.abs(z) > 3 && s.batch) badB.add(s.batch); }
    if (k.startsWith('Blank') && n(s.dl) > 0) { const f = s.grade > 5 * s.dl; blk.push({ s, f }); if (f && s.batch) badB.add(s.batch); }
    if (k.startsWith('Duplicate')) { const o = get('samples', s.orig); if (o && has(o.grade) && n(o.grade) + n(s.grade) > 0) dup.push({ s, o, d: Math.abs(o.grade - s.grade) / (n(o.grade) + n(s.grade)) * 100 }); }
  }
  return { std, blk, dup, badB };
}
function intervals() {
  const out = [];
  for (const [c, name] of [['samples', 'assays'], ['geo', 'geology']]) {
    const by = {}; D[c].filter(s => c === 'geo' || normal(s)).filter(s => has(s.from) && has(s.to) && s.hole).forEach(s => (by[s.hole] ||= []).push(s));
    for (const h in by) {
      const H = get('holes', h); if (!H) continue; let e = null;
      for (const s of by[h].sort((a, b) => a.from - b.from)) {
        if (e != null && s.from < e - 1e-6) out.push([1, `${H.code}, ${name}: overlap between ${s.from} and ${e} m`, c, s.id]);
        else if (e != null && s.from > e + 1e-6) out.push([0, `${H.code}, ${name}: no data from ${e} to ${s.from} m`, c, s.id]);
        if (s.to > n(H.depth) + 0.01) out.push([1, `${H.code}, ${name}: ${s.to} m is below the end of the hole`, c, s.id]);
        e = Math.max(e ?? 0, s.to);
      }
    }
  }
  return out;
}
function moreAlerts(p) {
  const q = quality(); q.badB.forEach(b => p(1, `Assay batch ${b} failed quality control. Request re-assay`, 'samples', [...q.std, ...q.blk].find(x => x.s.batch === b)?.s.id));
  const last = {}; D.readings.forEach(r => { if (!last[r.point] || r.when > last[r.point].when) last[r.point] = r; });
  Object.values(last).forEach(r => { if (bad(r)) p(1, `${r.point}: latest reading ${r.value} is out of range`, 'readings', r.id); });
  D.parts.forEach(x => { if (has(x.min) && stock(x) <= x.min) p(0, `${x.name} is at its reorder level`, 'parts', x.id); });
  D.crew.forEach(x => { if (x.until) { const d = left(x.until); if (d <= 60) p(d < 0, d < 0 ? `${x.name}: certificate has expired` : `${x.name}: certificate expires in ${d} days`, 'crew', x.id); } });
  D.plan.forEach(x => { if (x.end < day(0) && progress(x).pct < 99.5) p(1, `${x.name} is late at ${Math.round(progress(x).pct)}% complete`, 'plan', x.id); });
  intervals().filter(x => x[0]).slice(0, 5).forEach(x => p(1, x[1], x[2], x[3]));
}
function loadCfg() { (D.cfg || []).forEach(({ id, ...v }) => { if (!P[id]) P[id] = v; }); }
const saveCfg = k => { if (demo || (db && loaded.cfg)) put('cfg', k, { ...P[k] }).catch(() => {}); };

// ---------- positions in metres
function located(permit) {
  const a = D.holes.filter(h => hasPos(h) && n(h.depth) > 0 && (!permit || h.permit === permit)); if (!a.length) return { zone: 28, holes: [] };
  const zone = Engine.zoneOf(a[0].lon);
  return { zone, holes: a.map(h => { const [x, y] = Engine.utm(h.lat, h.lon, zone); return { id: h.id, code: h.code, x, y, z: n(h.rl), az: n(h.az), dip: has(h.dip) ? Math.abs(h.dip) : 90, depth: n(h.depth) }; }) };
}
const assays = no => D.samples.filter(s => graded(s) && has(s.from) && !(no && s.batch && no.has(s.batch)));

// ---------- overview
const taskRow = r => { const p = progress(r), e = expected(r), late = p.pct + 10 < e; return `<div class="gt"><button class="it" style="padding:0;border:0;min-height:0" data-ed="plan" data-id="${esc(r.id)}"><b>${esc(r.name)}</b><span class="mut">${p.v != null ? `${F(p.v)} of ${F(r.target)} ${({ 'Metres drilled': 'm', 'Tonnes of ore': 't', 'Grams of gold': 'g' })[r.unit]}, ` : ''}${F(p.pct, 0)}% complete${late ? `, <span class="err">expected ${F(e, 0)}% today</span>` : ''}</span></button><div class="tk"><i style="left:0;width:100%;background:none"><b style="width:${Math.min(100, p.pct)}%"></b></i>${e < 100 ? `<u style="left:${e}%"></u>` : ''}</div></div>`; };

// ---------- monthly report
let repM = '';
const firstMonth = () => { const a = [...D.lots, ...D.runs, ...D.holes, ...D.costs, ...D.sales].map(x => String(x.date || '').slice(0, 7)).filter(x => /^\d{4}-\d{2}$/.test(x)).sort(); return a.length ? [...new Set([...a, iso(new Date()).slice(0, 7)])].sort().reverse() : [iso(new Date()).slice(0, 7)]; };
function reportBody() {
  const m = repM, x = month(m), i = m.split('-').map(Number), pv = month(iso(new Date(i[0], i[1] - 2, 1)).slice(0, 7)), al = alerts(), s = spend(m), ch = (a, b) => b ? `${a >= b ? '+' : ''}${F((a - b) / b * 100, 0)}%` : 'n/a';
  const act = D.plan.filter(t => t.start.slice(0, 7) <= m && t.end.slice(0, 7) >= m), sf = D.safety.filter(r => String(r.date || '').startsWith(m)), rows = [['Metres drilled (m)', x.m, pv.m], ['Ore mined (t)', x.t, pv.t], ['Waste mined (t)', x.w, pv.w], ['Ore processed (t)', x.p, pv.p], ['Fine gold produced (g)', x.g, pv.g], ['Plant recovery (%)', x.i ? x.g / x.i * 100 : 0, pv.i ? pv.g / pv.i * 100 : 0], ['Sales paid (MAD)', x.s, pv.s], ['Spend (MAD)', x.c, pv.c]];
  return `<h2>${mLong(m)}</h2>${demo ? '<p class="err">Sample data. Every record in this report is invented.</p>' : ''}<section class="sec"><h3>Production and money</h3>${table(['Measure', 'This month', 'Month before', 'Change'], rows.map(r => [r[0], F(r[1]), F(r[2]), ch(r[1], r[2])]))}</section>
<section class="sec"><h3>Spend by cost centre</h3>${s.total ? table(['Cost centre', 'MAD', 'Share'], Object.entries(s.s).sort((a, b) => b[1] - a[1]).map(([k, v]) => [esc(k), F(v, 0), F(v / s.total * 100, 0) + '%'])) : '<p>No spend recorded this month.</p>'}</section>
<section class="sec"><h3>Plan</h3>${act.length ? table(['Task', 'Finish', 'Complete', 'Expected today'], act.map(t => [esc(t.name), esc(t.end), F(progress(t).pct, 0) + '%', F(expected(t), 0) + '%'])) : '<p>No task was planned this month.</p>'}</section>
<section class="sec"><h3>Safety</h3>${sf.length ? table(['Report', 'Severity', 'Status'], sf.map(r => [esc(r.title), esc(r.level), esc(r.state)])) : '<p>No safety report this month.</p>'}</section>
<section class="sec"><h3>Open points today</h3>${al.length ? `<ul>${al.map(a => `<li>${esc(a.t)}</li>`).join('')}</ul>` : '<p>None.</p>'}</section>`;
}
const reportHtml = () => { const a = firstMonth(); if (!a.includes(repM)) repM = a[0]; return `<div class="hd"><label style="width:200px"><span class="mut">Month</span><select id="rep-m" data-rep>${opts(a.map(m => [m, mLong(m)]), repM)}</select></label>${dl ? '<button class="go" data-act="repDl">Download report</button>' : ''}</div><div style="max-width:860px">${reportBody()}</div>`; };
const reportFile = () => `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Monthly report ${repM}</title><style>body{font:15px/1.5 Arial,sans-serif;color:#22130e;max-width:800px;margin:30px auto;padding:0 20px}h1{border-bottom:5px solid #f5bd1f;padding-bottom:10px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px 6px 0;border-bottom:1px solid #ddd}.num{text-align:right}.err{color:#b3201a}section{break-inside:avoid;margin-top:26px}</style><h1>Madar Minerals: monthly report</h1>${reportBody()}</html>`;

// ---------- 3D model
const MD = { permit: '', dx: 10, dz: 5, r: 40, dir: '', dip: '', ratio: 1, method: 'idw', cap: '', cut: 0.5, dens: 2.7, minH: 2, nug: 0.2, range: 80, qc: true, price: '', rec: '', proc: '', mine: '', slope: 45, lag: 10, feed: '', rate: 10, capex: '' };
let mod = null, pitR = null, sens = null, sch = null, vg = null, touched = false, mt = 'est';
const modelP = () => (P.model = { ...MD, ...P.model });
const field = (k, l) => `<label><span>${l}</span><input id="m-${k}" data-m3="${k}" inputmode="decimal" value="${esc(modelP()[k])}"></label>`;
const MT = [['est', 'Estimate'], ['stat', 'Statistics'], ['pit', 'Open pit'], ['npv', 'Schedule, NPV'], ['exp', 'Export']];
const run = (act, t, id) => `<div class="row"><button class="go" data-act="${act}">${t}</button><span id="${id}" role="status"></span></div>`;
function modelTab() {
  const p = modelP();
  if (mt === 'est') return `<div class="pn"><label><span>Method</span><select id="m-method" data-m3="method">${opts([['idw', 'Inverse distance squared'], ['ok', 'Ordinary kriging'], ['nn', 'Nearest neighbour']], p.method)}</select></label>${field('cut', 'Cut-off grade (g/t)')}${field('dens', 'Rock density (t/m³)')}${field('dx', 'Block width (m)')}${field('dz', 'Block height (m)')}${field('cap', 'Top cut (g/t, optional)')}${field('r', 'Search along the vein (m)')}${field('ratio', 'Search across the vein (1 = same, 0.2 = a fifth)')}${field('dir', 'Vein dips towards (azimuth °)')}${field('dip', 'Vein dip (°)')}${field('minH', 'Minimum holes per block')}</div>
<label class="row" style="margin-bottom:12px;flex-wrap:nowrap"><input id="m-qc" type="checkbox" data-m3="qc" ${p.qc ? 'checked' : ''} style="width:20px;min-height:20px;flex:none">Leave out assay batches that failed quality control</label>${run('calc', 'Run estimate', 'm-st')}<div id="m-out">${modelOut()}</div><p class="note">This is an internal estimate, not a declared resource or reserve. A qualified geologist must confirm density, vein orientation and search distances. The calculation assumes straight holes and one planar vein direction.</p>`;
  if (mt === 'stat') return `<p class="mut">Assay statistics help choose a top cut. The variogram shows how far apart two samples can be and still resemble each other.</p><div class="pn" style="grid-template-columns:repeat(auto-fit,minmax(150px,220px))">${field('lag', 'Distance step (m)')}</div>${run('vario', 'Calculate', 'v-st')}<div id="v-out">${varioOut()}</div>`;
  if (mt === 'pit') return `<p class="mut">Finds the pit with the highest value: every block must pay for its own mining, its processing and the rock above it, at a safe wall angle.</p><div class="pn">${field('price', 'Gold price (MAD per g)')}${field('rec', 'Plant recovery (%)')}${field('proc', 'Processing cost (MAD per t)')}${field('mine', 'Mining cost (MAD per t)')}${field('slope', 'Overall wall angle (°)')}</div>${run('pit', 'Optimise pit', 'p-st')}<div id="p-out">${pitOut()}</div>`;
  if (mt === 'npv') return `<p class="mut">Mines the optimised pit bench by bench from the top, limited by plant capacity. The mining fleet is assumed large enough to keep up.</p><div class="pn">${field('feed', 'Plant capacity (t per year)')}${field('capex', 'Initial investment (MAD)')}${field('rate', 'Discount rate (%)')}</div>${run('npv', 'Build schedule', 'n-st')}<div id="n-out">${npvOut()}</div>`;
  return `<p class="mut">Four files with WGS84 UTM coordinates, zone ${located(p.permit).zone}, ready to import into Leapfrog, Datamine, Surpac or Micromine.</p><div class="row">${dl ? `<button data-act="xCollar">Collars</button><button data-act="xSurvey">Survey</button><button data-act="xAssay">Assays</button><button data-act="xLith">Lithology</button>${mod ? '<button data-act="xBlock">Block model</button>' : ''}` : '<span class="mut">Downloads are not available in this view.</span>'}</div>`;
}
function modelOut() {
  if (!mod) return ''; const p = modelP(), dn = n(num(p.dens)), t = Engine.tonnage(mod, n(num(p.cut)), dn), c = Engine.tonnage(mod, n(num(p.cut)), dn, 'nn'), d = c.tons ? (t.tons - c.tons) / c.tons * 100 : 0, cuts = Array.from({ length: 13 }, (_, i) => i * .25), gt = cuts.map(k => Engine.tonnage(mod, k, dn));
  return `<div class="sec">${kpi([['Ore above cut-off', F(t.tons / 1000, 1), 'kt'], ['Average grade', F(t.grade, 2), 'g/t'], ['Gold in the ground', F(t.gold / 1000, 1), 'kg'], ['Troy ounces', F(t.gold / 31.1035, 0), 'oz']])}</div><p class="mut">From ${F(mod.nS, 0)} assays in ${F(mod.nH, 0)} holes${mod.skip ? `. ${F(mod.skip, 0)} assays were left out because their batch failed quality control` : ''}.</p>
<p class="note">Check: nearest neighbour gives ${F(c.tons / 1000, 1)} kt at ${F(c.grade, 2)} g/t, or ${F(c.gold / 1000, 1)} kg. ${Math.abs(d) > 25 ? `<b>The tonnage differs by ${F(d, 0)}%.</b> ${n(p.ratio) >= 1 ? 'If the gold sits in a thin vein, enter its direction and dip and set the search across the vein to 0.2 or less.' : 'Review the vein direction and search distance before using this figure.'}` : 'The two methods agree closely.'}</p>
<h3>Grade and tonnage by cut-off</h3>${combo(cuts.map(k => k.toFixed(2)), gt.map(x => x.tons / 1000), gt.map(x => x.grade), 'Ore (kt), bars', 'Average grade (g/t), line', 'Ore tonnage and average grade at each cut-off')}`;
}
const pitP = p => ({ price: n(num(p.price)), rec: n(num(p.rec)) / 100, proc: n(num(p.proc)), mine: n(num(p.mine)), density: n(num(p.dens)), slope: n(num(p.slope)) });
function pitOut() {
  if (!pitR) return mod ? '' : '<p class="note">Run the resource estimate first.</p>'; if (!pitR.blocks.length) return '<p class="note">No pit pays at these figures: mining and processing cost more than the gold is worth.</p>'; const r = pitR;
  return `<div class="sec">${kpi([['Value before investment', short(r.value), 'MAD'], ['Ore', F(r.ore / 1000, 1), 'kt'], ['Head grade', F(r.gold / r.ore, 2), 'g/t'], ['Strip ratio', F(r.waste / r.ore, 1), 'waste : ore'], ['Gold in ore', F(r.gold / 1000, 1), 'kg'], ['Depth', F(r.depth, 0), 'm']])}</div><p class="mut">The value leaves out the plant, equipment, roads, taxes and the effect of time.</p>
${sens ? `<h3>If the gold price changes</h3>${table(['Gold price', 'Ore (kt)', 'Strip ratio', 'Gold (kg)', 'Value (MAD)'], sens.map(([f, x]) => [`${F(pitP(modelP()).price * f, 0)} (${f === 1 ? 'base' : (f > 1 ? '+' : '') + Math.round((f - 1) * 100) + '%'})`, F(x.ore / 1000, 1), x.ore ? F(x.waste / x.ore, 1) : 'n/a', F(x.gold / 1000, 1), short(x.value)]))}` : ''}<section class="sec"><h3>Bench by bench</h3>${table(['Bench centre (m)', 'Ore (t)', 'Waste (t)', 'Gold (kg)'], Object.values(r.benches).sort((a, b) => b.z - a.z).map(b => [F(b.z), F(b.ore, 0), F(b.waste, 0), F(b.gold / 1000, 2)]))}</section>`;
}
function varioOut() {
  if (!vg) return ''; const s = vg.s, v = vg.v; let c = '<p class="note">There are not enough assays, or they do not vary enough, to calculate a variogram.</p>';
  if (v) { const W = wide(), H = 260, mx = Math.max(...v.lags.map(l => l.h)) * 1.08, my = Math.max(1.2, ...v.lags.map(l => l.y)) * 1.05, X = h => 50 + (W - 66) * h / mx, Y = y => H - 32 - (H - 56) * y / my, pt = Array.from({ length: 80 }, (_, i) => mx * (i + .01) / 79);
    c = `<h3>Variogram</h3><svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Experimental variogram and fitted spherical model"><text x="0" y="14">Difference between pairs (1 = overall variance)</text>${[0, .5, 1].map(y => `<line x1="50" x2="${W}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text x="42" y="${Y(y) + 4}" text-anchor="end">${y}</text>`).join('')}<path d="M${pt.map(h => X(h).toFixed(1) + ' ' + Y(v.model(h, v.nug, v.range)).toFixed(1)).join('L')}" fill="none" stroke="var(--link)" stroke-width="2.5"/>${v.lags.map(l => `<circle cx="${X(l.h)}" cy="${Y(l.y)}" r="5" fill="#f5bd1f" stroke="#22130e"/>`).join('')}${ticks(mx).map(t => `<text x="${X(t)}" y="${H - 9}" text-anchor="middle">${F(t, 0)} m</text>`).join('')}</svg><p>Fitted range <b>${F(v.range, 0)} m</b>, nugget <b>${F(v.nug, 2)}</b>. ${v.range > Math.max(...v.lags.map(l => l.h)) ? 'The range is longer than the distances tested, so treat it as uncertain. ' : ''}Distances use the vein direction set in the estimate.</p><div class="row" style="margin:10px 0"><button data-act="useV">Use these values for kriging</button></div>`; }
  return `<div class="sec">${kpi([['Assay pieces', F(s.n, 0)], ['Mean', F(s.mean, 2), 'g/t'], ['Median', F(s.p50, 2), 'g/t'], ['95th percentile', F(s.p95, 2), 'g/t'], ['98th percentile', F(s.p98, 2), 'g/t'], ['Highest', F(s.max, 2), 'g/t'], ['Coefficient of variation', F(s.cv, 2)]])}</div>${c}<div class="pn" style="grid-template-columns:repeat(auto-fit,minmax(150px,220px))">${field('range', 'Kriging range (m)')}${field('nug', 'Kriging nugget (0 to 0.9)')}</div>`;
}
function npvOut() {
  if (!pitR?.blocks.length) return '<p class="note">Optimise a pit first.</p>'; if (!sch) return ''; const y = sch.years;
  return `<div class="sec">${kpi([['Net present value', short(sch.npv), 'MAD'], ['Mine life', F(y.length - 1 + y.at(-1).ore / sch.cap), 'years'], ['Payback', sch.pay == null ? 'Not reached' : F(sch.pay), sch.pay == null ? '' : 'years'], ['Total cash after investment', short(sch.total), 'MAD']])}</div><h3>Cash flow and gold by year</h3>${combo(y.map((_, i) => 'Y' + (i + 1)), y.map(v => v.cash), y.map(v => v.gold * sch.rec / 1000), 'Cash flow (MAD), bars', 'Gold recovered (kg), line', 'Yearly cash flow and gold')}${table(['Year', 'Ore (kt)', 'Waste (kt)', 'Head grade (g/t)', 'Gold (kg)', 'Cash flow (MAD)', 'Cumulative (MAD)'], y.map((v, i) => [i + 1, F(v.ore / 1000, 1), F(v.waste / 1000, 1), F(v.ore ? v.gold / v.ore : 0, 2), F(v.gold * sch.rec / 1000, 1), short(v.cash), short(v.cum)]))}<p class="note">Before tax, royalties, closure cost and price changes. Use it to compare options, not to value the company.</p>`;
}
function readModel(keys) {
  const p = modelP(); for (const [k, l, lo, hi] of keys) { const v = num(p[k]); if (!has(p[k]) || !Number.isFinite(v) || v < lo || v > hi) return `${l}: enter a number from ${lo} to ${hi}`; p[k] = v; }
}
const vein = () => { const p = modelP(); return readModel([['ratio', 'Search across the vein', 0.05, 1]]) || (p.ratio < 1 ? readModel([['dir', 'Vein dip direction', 0, 360], ['dip', 'Vein dip', 0, 90]]) : ''); };
const usable = holes => { const p = modelP(), ids = new Set(holes.map(h => h.id)), all = assays().filter(s => ids.has(s.hole)); return { all, use: p.qc ? assays(quality().badB).filter(s => ids.has(s.hole)) : all }; };
function work(id, er, f) { const s = $(id); s.className = er ? 'err' : ''; s.textContent = er || 'Calculating…'; if (!er) setTimeout(() => { if (!$(id)) return; const m = f(); if ($(id)) { $(id).className = m ? 'err' : ''; $(id).textContent = m || ''; } }, 30); }
function calcModel() {
  const p = modelP(), cap = has(p.cap) ? num(p.cap) : 0;
  work('m-st', readModel([['cut', 'Cut-off grade', 0, 1000], ['dens', 'Rock density', 1, 6], ['dx', 'Block width', 1, 200], ['dz', 'Block height', 1, 100], ['r', 'Search along the vein', 2, 1000], ['minH', 'Minimum holes', 1, 10], ['nug', 'Kriging nugget', 0, 0.9], ['range', 'Kriging range', 1, 5000]]) || vein() || (cap >= 0 ? '' : 'Top cut is not a valid number'), () => {
    const { holes } = located(p.permit), { all, use } = usable(holes), m = Engine.estimate(holes, Engine.pieces(holes, use, p.dz, cap), { dx: p.dx, dz: p.dz, r: p.r, method: p.method, minH: p.minH, max: 16, nug: p.nug, range: p.range, dir: n(p.dir), dip: n(p.dip), ratio: p.ratio });
    if (m.error || !m.blocks.length) return m.error || 'No block has enough holes near it. Increase the search distance.';
    mod = m; mod.nS = use.length; mod.nH = new Set(use.map(s => s.hole)).size; mod.skip = all.length - use.length; pitR = sens = sch = null; $('m-out').innerHTML = modelOut(); saveCfg('model'); draw();
  });
}
function calcVario() {
  work('v-st', readModel([['lag', 'Distance step', 1, 500], ['dz', 'Block height', 1, 100]]) || vein(), () => {
    const p = modelP(), { holes } = located(p.permit), pts = Engine.pieces(holes, usable(holes).use, p.dz, 0), s = Engine.stats(pts); if (!s) return 'No assays with depth and location'; vg = { s, v: Engine.variogram(pts, { lag: p.lag, dir: n(p.dir), dip: n(p.dip), ratio: p.ratio }) }; $('v-out').innerHTML = varioOut();
  });
}
function calcPit() {
  work('p-st', mod ? readModel([['price', 'Gold price', 1, 1e6], ['rec', 'Plant recovery', 1, 100], ['proc', 'Processing cost', 0, 1e6], ['mine', 'Mining cost', 0.01, 1e6], ['slope', 'Wall angle', 15, 80], ['dens', 'Rock density', 1, 6]]) : 'Run the resource estimate first', () => {
    const e = pitP(modelP()), H = located(modelP().permit).holes, r = Engine.pit(mod, H, e); if (r.error) return r.error; pitR = r; pitR.e = e; sch = null; const q = [];
    for (const f of [.7, .85, 1, 1.15, 1.3]) { const x = f === 1 ? r : Engine.pit(mod, H, { ...e, price: e.price * f }); if (!x.error) q.push([f, x]); } sens = q.map(([f, x]) => [f, { ore: x.ore, waste: x.waste, gold: x.gold, value: x.value }]); $('p-out').innerHTML = pitOut(); saveCfg('model'); draw();
  });
}
function calcNpv() {
  work('n-st', pitR?.blocks.length ? readModel([['feed', 'Plant capacity', 1, 1e9], ['capex', 'Initial investment', 0, 1e13], ['rate', 'Discount rate', 0, 100]]) : 'Optimise a pit first', () => {
    const p = modelP(), e = pitR.e || pitP(p), r = Engine.schedule(pitR, { ...e, cap: p.feed, capex: p.capex, rate: p.rate / 100 }); if (r.error) return r.error; sch = { ...r, cap: p.feed, rec: e.rec }; $('n-out').innerHTML = npvOut(); saveCfg('model');
  });
}
let mapP = '';
async function readGeo(f) {
  const st = $('gj-st'); try {
    const j = JSON.parse(await f.text()), fs = j.type === 'FeatureCollection' ? j.features : [j]; let ok = 0, no = 0;
    if (!demo && (!db || !loaded.permits || !loaded.holes)) throw new Error('The database is not connected');
    for (const x of fs.slice(0, 500)) {
      const g = x.geometry || {}, name = String(x.properties?.name ?? x.properties?.Name ?? x.properties?.NAME ?? x.id ?? '').trim(), ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null, inW = c => Array.isArray(c) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;
      if (ring && name && ring.length > 3 && ring.every(inW)) { const old = D.permits.find(p => p.name === name), { id, ...v } = old || { id: uid(), name }; await put('permits', id, { ...v, corners: ring.slice(0, -1).map(c => c[1] + ', ' + c[0]).join('\n') }); ok++; }
      else if (g.type === 'Point' && name && inW(g.coordinates) && n(x.properties?.depth) > 0) { const old = D.holes.find(h => h.code === name), { id, ...v } = old || { id: uid(), code: name }; await put('holes', id, { ...v, depth: n(x.properties.depth), lon: g.coordinates[0], lat: g.coordinates[1] }); ok++; }
      else no++;
    }
    if (ok) { view === 'map' ? mapDraw(true) : body(); } toast(`${ok} imported, ${no} skipped${no ? ' (name or depth missing, or not in degrees)' : ''}`);
  } catch (e) { st.className = 'err'; st.textContent = 'The file was not fully read: ' + (e?.message || 'check your access and connection'); }
}

// ---------- other calculated pages
function qcHtml() {
  const q = quality(), iv = intervals(), tot = D.samples.length, ctl = D.samples.filter(s => !normal(s)).length; if (!tot) return empty('No samples yet', 'Enter assays together with blanks, standards and duplicates.', 'samples');
  const W = wide(), H = 220, y = z => H / 2 - Math.max(-5, Math.min(5, z)) * 20, a = q.std.slice().sort((a, b) => String(a.s.sent).localeCompare(String(b.s.sent))), x = i => 44 + (W - 60) * (i + 0.5) / a.length;
  return kpi([['Control samples', F(ctl / tot * 100), '% of all'], ['Standards passed', q.std.length ? `${F(q.std.filter(s => Math.abs(s.z) <= 3).length)} of ${F(q.std.length)}` : 'None'], ['Blanks passed', q.blk.length ? `${F(q.blk.filter(b => !b.f).length)} of ${F(q.blk.length)}` : 'None'], ['Batches rejected', F(q.badB.size)]]) +
    `<h2>Standards</h2><p class="mut">Their grade is certified. A result more than 3 standard deviations away rejects the whole batch.</p>` + (a.length ? `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distance of each standard from its certified value">${[-3, -2, 0, 2, 3].map(z => `<line x1="40" x2="${W}" y1="${y(z)}" y2="${y(z)}" stroke="${Math.abs(z) === 3 ? '#e8602c' : 'var(--line)'}" stroke-width="${z ? 1.3 : 2}"/><text x="30" y="${y(z) + 5}" text-anchor="end">${z > 0 ? '+' : ''}${z}</text>`).join('')}${a.map((s, i) => `<circle cx="${x(i)}" cy="${y(s.z)}" r="6" fill="${Math.abs(s.z) > 3 ? '#e8602c' : '#f5bd1f'}" stroke="#22130e"/>`).join('')}</svg>` : '<p class="note">Add standards with the certified value and standard deviation from their certificate.</p>') +
    `${q.badB.size ? `<p class="note">Rejected: ${[...q.badB].map(b => `<b>${esc(b)}</b>`).join(', ')}. Ask the laboratory to re-assay. The model leaves these batches out while its quality option is on.</p>` : ''}<div class="two"><section class="sec"><h2>Blanks</h2><p class="mut">They hold no gold. Above 5 times the detection limit we treat them as contaminated.</p>${q.blk.length ? table(['Sample', 'Result', 'Limit', 'Verdict'], q.blk.map(b => [esc(b.s.code), F(b.s.grade, 3), F(5 * b.s.dl, 3), b.f ? '<span class="err">Contaminated</span>' : 'Pass'])) : '<p>None yet.</p>'}</section>
<section class="sec"><h2>Duplicates</h2><p class="mut">Above ${CUT}% is worth a review. Coarse gold can cause it.</p>${q.dup.length ? table(['Original', 'Results (g/t)', 'Half relative difference'], q.dup.map(d => [esc(d.o.code), F(d.o.grade, 2) + ' / ' + F(d.s.grade, 2), d.d > CUT ? `<span class="err">${F(d.d)}%</span>` : F(d.d) + '%'])) : '<p>None yet.</p>'}</section></div>
<section class="sec"><h2>Depth checks</h2>${iv.length ? iv.slice(0, 40).map(v => `<button class="al ${v[0] ? 'r' : ''}" data-ed="${v[2]}" data-id="${esc(v[3])}"><span>${esc(v[1])}</span></button>`).join('') : '<p>No overlap and no gap.</p>'}</section>`;
}
function ganttHtml() {
  const a = D.plan.slice().sort((x, y) => x.start.localeCompare(y.start)); if (!a.length) return empty('No plan yet', 'Add a task with a start, a finish and a target in metres, tonnes or grams.', 'plan');
  const T = s => Date.parse(s), lo = Math.min(...a.map(x => T(x.start))), hi = Math.max(...a.map(x => T(x.end))) + 864e5, pc = t => (t - lo) / (hi - lo) * 100, now = pc(T(day(0)) + 432e5);
  return `<div class="row mut" style="justify-content:space-between"><span>${esc(a[0].start)}</span><span>${new Date(hi - 864e5).toISOString().slice(0, 10)}</span></div>` + a.map(r => { const p = progress(r), s = T(r.start), e = T(r.end) + 864e5, ex = expected(r), late = p.pct + 10 < ex;
    return `<div class="gt"><button class="it" style="padding:0;border:0;min-height:0" data-ed="plan" data-id="${esc(r.id)}"><b>${esc(r.name)}</b><span class="mut">${p.v != null ? `${F(p.v)} of ${F(r.target)}, ${esc(r.unit.toLowerCase())}. ` : ''}${F(p.pct, 0)}% complete${late ? `, <span class="err">expected ${F(ex, 0)}% today</span>` : ''}${r.who ? '. ' + esc(r.who) : ''}</span></button><div class="tk"><i style="left:${pc(s)}%;width:${pc(e) - pc(s)}%"><b style="width:${Math.min(100, p.pct)}%"></b></i>${now >= 0 && now <= 100 ? `<u style="left:${now}%"></u>` : ''}</div></div>`; }).join('') + '<p class="mut" style="margin:12px 0">Gold is work done, taken from your own drilling, mining and processing records. The red line is today.</p><button class="go" data-new="plan">Add task</button>';
}
function fleetHtml() {
  const t = D.trips; if (!t.length) return empty('No trips yet', 'Record trips with the truck, weights, cycle time and waiting time.', 'trips');
  const c = t.filter(x => n(x.cycle) > 0), w = sum(c, x => x.wait), tot = sum(c, x => x.cycle), l = c.filter(x => n(x.load) > 0), hv = l.length ? mean(l.map(x => x.cycle - n(x.wait))) : 0, ld = l.length ? mean(l.map(x => n(x.load))) : 0;
  const down = g => sum(D.work.filter(o => o.gear === g.id && o.date >= day(-30)), o => o.down), rows = D.gear.filter(g => t.some(x => x.truck === g.id)).map(g => { const a = t.filter(x => x.truck === g.id), cy = a.filter(x => n(x.cycle) > 0); return [esc(g.name), F(a.length), F(sum(a, net)), n(g.cap) ? F(mean(a.map(net)) / g.cap * 100, 0) + '%' : 'n/a', cy.length ? F(mean(cy.map(x => n(x.cycle))), 0) : 'n/a', F(Math.max(0, 100 - down(g) / 7.2), 0) + '%']; });
  return kpi([['Trips', F(t.length)], ['Ore hauled', F(sum(t.filter(x => x.mat !== 'Waste'), net)), 't'], ['Time spent waiting', tot ? F(w / tot * 100) : 'n/a', tot ? '%' : ''], ['Output per truck hour', tot ? F(sum(c, net) / (tot / 60)) : 'n/a', tot ? 't' : '']]) + (ld ? `<p class="note">A cycle without waiting takes ${F(hv, 0)} min and loading ${F(ld, 0)} min, so one loading machine keeps about <b>${F(hv / ld)}</b> trucks busy. With more, trucks queue. With fewer, the loader stands idle.</p>` : '<p class="note">Add loading and cycle times to calculate the right number of trucks.</p>') + (rows.length ? table(['Truck', 'Trips', 'Tonnes', 'Payload used', 'Cycle (min)', 'Availability, 30 days'], rows) + '<p class="mut">Availability is the share of 720 hours without recorded downtime.</p>' : '');
}
const PD = { tph: 20, grade: 2, grav: 25, max: 94, k: 0.2, time: 24, tanks: 6, carbon: 98, hours: 22 };
const PF = [['tph', 'Feed rate (t per hour)', 0.01, 1e5], ['grade', 'Head grade (g/t)', 0, 1000], ['hours', 'Operating hours per day', 0.1, 24], ['grav', 'Gravity recovery (%)', 0, 100], ['max', 'Highest leach extraction in test (%)', 0, 100], ['k', 'Leach rate k (per hour)', 0.001, 10], ['time', 'Residence time (hours)', 0, 500], ['tanks', 'Number of tanks', 1, 20], ['carbon', 'Recovery from solution (%)', 0, 100]];
const plantHtml = () => { const p = (P.plant = { ...PD, ...P.plant }); return `<p class="note">The starting figures are an example. Replace them with test results on your own ore.</p><div class="pn">${PF.map(([k, l]) => `<label><span>${l}</span><input id="pl-${k}" data-pl="${k}" inputmode="decimal" value="${esc(p[k])}"></label>`).join('')}</div><div id="pl-out">${plantOut()}</div>`; };
function plantOut() {
  const p = {}; for (const [k, l, lo, hi] of PF) { const v = num(P.plant[k]); if (!has(P.plant[k]) || !(v >= lo && v <= hi)) return `<p class="err">${l}: enter a number from ${lo} to ${hi}</p>`; p[k] = v; } if (!Number.isInteger(p.tanks)) return '<p class="err">Number of tanks must be a whole number</p>';
  const e = { ...p, grav: p.grav / 100, max: p.max / 100, carbon: p.carbon / 100 }, r = Engine.plant(e), g = v => F(v * p.hours, 1) + ' g', big = wide() > 940, W = big ? Math.floor((wide() - 34) / 2.7) : wide(), H = 230, M = Math.max(48, p.time * 1.6), X = t => 48 + (W - 64) * t / M, Y = v => H - 30 - (H - 50) * v, pts = Array.from({ length: 61 }, (_, i) => M * i / 60);
  const act = D.runs.filter(x => n(x.tons) * n(x.grade) > 0), aIn = sum(act, x => x.tons * x.grade), aOut = sum(act, x => x.gold), tl = act.filter(x => has(x.tail));
  return kpi([['Overall recovery', F(r.rec * 100), '%'], ['Gold per day', F(r.total * p.hours), 'g'], ['Ore per day', F(p.tph * p.hours, 0), 't'], ['Tailings grade', F((r.solid + r.liquid) / p.tph, 2), 'g/t']]) + `<div class="two"><section><h2>Where the gold goes each day</h2>${bars([['In the ore', r.feed, g(r.feed)], ['Gravity', r.grav, g(r.grav)], ['Leaching', r.out, g(r.out)], ['Left in tailings', r.solid, g(r.solid), 1], ['Lost in solution', r.liquid, g(r.liquid), 1]])}</section><section class="${big ? '' : 'sec'}"><h2>Longer residence time</h2><svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Recovery by residence time">${[0, 0.5, 1].map(v => `<line x1="48" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="40" y="${Y(v) + 5}" text-anchor="end">${v * 100}%</text>`).join('')}<path d="M${pts.map(t => X(t).toFixed(1) + ' ' + Y(r.at(t)).toFixed(1)).join('L')}" fill="none" stroke="#c8921a" stroke-width="3"/><circle cx="${X(p.time)}" cy="${Y(r.rec)}" r="7" fill="#e8602c"/>${[0, M / 2, M].map((t, i) => `<text x="${X(t)}" y="${H - 8}" text-anchor="${['start', 'middle', 'end'][i]}">${Math.round(t)} h</text>`).join('')}</svg><p class="mut">Doubling the time moves recovery from ${F(r.rec * 100)}% to ${F(r.at(p.time * 2) * 100)}%.</p></section></div>
<section class="sec"><h2>Actual plant balance</h2>${act.length ? `<p>Recorded recovery over ${F(act.length)} runs is <b>${F(aOut / aIn * 100)}%</b>.</p>` + (tl.length ? table(['Run', 'In (g)', 'Out (g)', 'Tailings (g)', 'Unexplained'], tl.map(x => { const i = x.tons * x.grade, t = x.tons * x.tail, d = (i - x.gold - t) / i * 100; return [esc(x.code), F(i), F(x.gold), F(t), Math.abs(d) > 5 ? `<span class="err">${F(d)}%</span>` : F(d) + '%']; })) + '<p class="mut">Above 5% points to a weighing or sampling error, gold held up in the plant, or theft.</p>' : '<p class="mut">Add the tailings grade of each run to close the balance.</p>') : '<p class="mut">No processing run recorded yet.</p>'}</section>`;
}
let point = '';
function trendHtml() {
  const names = [...new Set(D.readings.map(r => r.point))]; if (!names.length) return empty('No readings yet', 'Record a measuring point, such as pump pressure or tank pH, with its lower and upper limits.', 'readings'); if (!names.includes(point)) point = names[0];
  const a = D.readings.filter(r => r.point === point && r.when).sort((x, y) => x.when.localeCompare(y.when)).slice(-200), l = a.at(-1); if (!l) return '';
  const W = wide(), H = 280, T = r => Date.parse(r.when), t0 = T(a[0]), t1 = Math.max(T(l), t0 + 36e5), lim = ['low', 'high'].filter(k => has(l[k])), vs = [...a.map(r => n(r.value)), ...lim.map(k => n(l[k]))], lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo || 1) * 0.12, X = t => 54 + (W - 70) * (t - t0) / (t1 - t0), Y = v => H - 34 - (H - 56) * (v - lo + pad) / (hi - lo + 2 * pad);
  return `<div class="pn" style="grid-template-columns:minmax(0,280px)"><label><span>Measuring point</span><select id="tr-p" data-tr>${opts(names.map(x => [x, x]), point)}</select></label></div>` + kpi([['Latest', F(l.value, 2), esc(l.unit)], ['Average', F(mean(a.map(r => n(r.value))), 2), esc(l.unit)], ['Out of range', `${F(a.filter(bad).length)} of ${F(a.length)}`]]) + `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Readings over time">${lim.map(k => `<line x1="54" x2="${W}" y1="${Y(l[k])}" y2="${Y(l[k])}" stroke="#e8602c" stroke-dasharray="6 5"/><text x="46" y="${Y(l[k]) + 5}" text-anchor="end">${esc(l[k])}</text>`).join('')}<path d="M${a.map(r => X(T(r)).toFixed(1) + ' ' + Y(n(r.value)).toFixed(1)).join('L')}" fill="none" stroke="#c8921a" stroke-width="2.5"/>${a.map(r => `<circle cx="${X(T(r))}" cy="${Y(n(r.value))}" r="${bad(r) ? 6 : 3.5}" fill="${bad(r) ? '#e8602c' : '#f5bd1f'}" stroke="#22130e" stroke-width=".7"/>`).join('')}<text x="54" y="${H - 8}">${esc(a[0].when.slice(0, 10))}</text><text x="${W - 4}" y="${H - 8}" text-anchor="end">${esc(l.when.slice(0, 10))}</text></svg><p class="mut">Dashed lines are the limits. Orange points went past them.</p>`;
}
function moneyHtml() {
  const s = spend(); if (!s.total) return empty('No spend yet', 'Record expenses, purchases and work orders. This page adds them up.', 'costs');
  const m = sum(D.holes, h => h.depth), t = sum(D.runs, r => r.tons), g = sum(D.runs, r => r.gold), paid = sum(D.sales.filter(x => x.state === 'Paid'), x => x.gold * x.price), dr = n(s.s.Drilling), ms = months(12), md = ms.map(month);
  return kpi([['Total spend', F(s.total, 0), 'MAD'], ['Sales paid', F(paid, 0), 'MAD'], ['Drilling cost per metre', m && dr ? F(dr / m, 0) : 'n/a', 'MAD'], ['Spend per gram produced', g ? F(s.total / g, 0) : 'n/a', 'MAD'], ['Spend per tonne processed', t ? F(s.total / t, 0) : 'n/a', 'MAD']]) + `<h2>Monthly spend</h2>${combo(ms.map(mName), md.map(x => x.c), null, 'MAD', '', 'Spend in each of the last twelve months')}<section class="sec"><h2>By cost centre</h2>${bars(Object.entries(s.s).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, F(v, 0)]))}</section><section class="sec"><h2>Month by month</h2>` + table(['Month', 'Drilled (m)', 'Ore (t)', 'Gold (g)', 'Sales (MAD)', 'Spend (MAD)'], ms.map((k, i) => [mName(k), ...['m', 't', 'g'].map(f => F(md[i][f])), F(md[i].s, 0), F(md[i].c, 0)]).reverse()) + '<p class="mut">Internal management figures. They do not replace statutory accounts.</p></section>';
}
function traceHtml() {
  const l = get('lots', lot), pick = `<div class="pn" style="grid-template-columns:minmax(0,280px)"><label><span>Ore lot</span><select id="lotsel" data-lot>${opts([['', 'Select a lot'], ...D.lots.map(x => [x.id, x.code])], lot)}</select></label></div>`; if (!l) return (D.lots.length ? pick : '') + empty(D.lots.length ? 'Select a lot to see its path' : 'Add an ore lot first', 'You will see its licence, drillholes, haulage, processing and sale.', D.lots.length ? '' : 'lots');
  const p = get('permits', l.permit), h = p ? D.holes.filter(x => x.permit === p.id) : [], by = c => D[c].filter(x => x.lot === l.id), r = by('runs'), out = sum(r, x => x.gold), sold = sum(by('sales').filter(shipped), x => x.gold), link = (c, x) => `<button class="it" data-ed="${c}" data-id="${esc(x.id)}"><b>${esc(x[S[c].k])}</b><span class="mut">${lineOf(c, x)}</span></button>`;
  return pick + kpi([['Mined', F(l.tons), 't'], ['Hauled', F(sum(by('trips'), net)), 't'], ['Processed', F(sum(r, x => x.tons)), 't'], ['Gold produced', F(out), 'g'], ['Gold remaining', F(out - sold), 'g']]) + `<div class="tr"><section><h2>Licence</h2>${p ? link('permits', p) : '<p class="mut">Not set</p>'}</section><section><h2>Drillholes on the licence</h2><p>${h.length ? h.map(x => esc(x.code)).join(', ') : '<span class="mut">None recorded</span>'}</p></section><section><h2>Mining</h2>${link('lots', l)}</section>${['trips', 'runs', 'sales'].map(c => `<section><h2>${S[c].t}</h2>${by(c).map(x => link(c, x)).join('') || '<p class="mut">None recorded</p>'}</section>`).join('')}</div>`;
}
const studyHtml = () => `<p class="note">Based on extracts from the vendors' pages and documents in December 2026 (G2 for Micromine). We did not test the programs. This application was written from scratch with standard, published methods.</p>` + STUDY.map(s => `<section class="sec"><h2>${s.g}</h2>${s.p.map(([a, o, w, ours, out, v, u]) => `<div class="pg"><h3>${a} <span class="mut">${o}</span></h3><p>${w}</p><p><b>Here:</b> ${ours}</p><p class="mut"><b>Not covered:</b> ${out}</p><p class="row"><a href="#${v}">Open ${title(v)}</a><a href="${u}" target="_blank" rel="noopener">Source</a></p></div>`).join('')}</section>`).join('');

const TOOLS = {
  home: { t: 'Overview', d: '', html: () => homeHtml() },
  report: { t: 'Monthly report', d: 'Production, money, plan and safety for one month', html: reportHtml },
  targets: { t: 'Targets', d: '', html: () => targetsHtml(), after: () => targetsAfter() },
  map: { t: 'Map', d: '', ws: 1, html: () => mapHtml(), after: () => mapAfter(), keep: 1, refresh: () => mapDraw() },
  land: { t: '3D terrain', d: '', ws: 1, html: () => landHtml(), after: () => landAfter(), keep: 1, refresh: () => V.relist() },
  model: { t: '3D mine model', d: '', ws: 1, html: () => modelHtml(), after: () => modelAfter(), keep: 1, refresh: () => { if (!$('vp') || (!mod && !touched)) body(); else draw(); } },
  qc: { t: 'Assay quality', d: 'Can we trust the laboratory results?', html: qcHtml },
  gantt: { t: 'Schedule', d: 'Plan against actual', html: ganttHtml },
  fleet: { t: 'Fleet performance', d: 'Cycle, payload, waiting and availability', html: fleetHtml },
  trace: { t: 'Lot traceability', d: 'From licence to buyer', html: traceHtml },
  plantsim: { t: 'Plant simulator', d: 'Gold balance from ore to bullion', html: plantHtml, keep: 1, refresh: () => { if ($('pl-out')) $('pl-out').innerHTML = plantOut(); } },
  trend: { t: 'Trends', d: 'Readings over time against their limits', html: trendHtml },
  money: { t: 'Cost analysis', d: 'Totals and unit costs per metre, tonne and gram', html: moneyHtml },
  study: { t: 'Software study', d: 'Nineteen mining programs: what each does, what this application covers and what it does not', html: studyHtml },
};

// ---------- import of CSV files
const ALIAS = { holes: { holeid: 'code', hole_id: 'code', bhid: 'code', latitude: 'lat', longitude: 'lon', lng: 'lon', azimuth: 'az', maxdepth: 'depth', max_depth: 'depth', elevation: 'rl', elev: 'rl' }, samples: { sampleid: 'code', sample_id: 'code', sample: 'code', holeid: 'hole', hole_id: 'hole', bhid: 'hole', au: 'grade', au_ppm: 'grade', au_gpt: 'grade', type: 'kind' }, geo: { holeid: 'hole', hole_id: 'hole', bhid: 'hole', lith: 'rock', lithology: 'rock' } };
const KIND = { blank: 'Blank', standard: 'Standard', crm: 'Standard', duplicate: 'Duplicate', dup: 'Duplicate', normal: 'Original', dd: 'Diamond', core: 'Diamond', ddh: 'Diamond' };
function parseCsv(t) {
  t = t.replace(/^\ufeff/, ''); const f = t.split('\n')[0], sep = [';', '\t', ','].reduce((a, b) => f.split(b).length > f.split(a).length ? b : a), rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else if (x !== '\r') c += x; }
  if (c || r.length) { r.push(c); rows.push(r); } return rows.filter(r => r.some(x => x.trim()));
}
let imp = null;
function importer(c) {
  form = null; imp = { c, rows: [] }; $('dt').textContent = 'Import ' + S[c].t.toLowerCase();
  $('fm').innerHTML = `<p>The first line holds the column names. In Excel, choose Save As, then CSV UTF-8.</p><p class="mut">Accepted columns: ${S[c].f.map(f => `${f[0]}${f[4] ? ' (required)' : ''}`).join(', ')}. The labels used in the form also work${ALIAS[c] ? ', and common names such as HOLEID' : ''}.</p><input id="imp-f" type="file" accept=".csv,.txt,.tsv" aria-label="CSV file"><div id="imp-st" role="status"></div><div class="row ft"><button type="button" class="go" id="imp-go" data-act="impGo" hidden></button><button type="button" data-x>Cancel</button></div>`;
  if (!$('dlg').open) $('dlg').showModal();
}
function prepare(c, text) {
  const rows = parseCsv(text), f = S[c].f, head = (rows.shift() || []).map(h => { const k = h.trim().toLowerCase(); return f.find(x => x[0] === k || x[1].toLowerCase() === k)?.[0] || ALIAS[c]?.[k.replace(/\s+/g, '_')]; });
  const miss = f.filter(x => x[4] && !head.includes(x[0])), ok = [], er = [], seen = new Set(), maps = {}; let half = 0; if (miss.length) return { ok, er: ['Missing column: ' + miss.map(x => x[0]).join(', ')] };
  f.filter(x => x[2] === 'ref').forEach(x => maps[x[0]] = new Map(D[x[3]].map(r => [String(r[S[x[3]].k]).toLowerCase(), r.id])));
  rows.slice(0, 5000).forEach((r, i) => {
    const v = {}, line = i + 2; let e = '';
    head.forEach((k, j) => {
      if (!k) return; const d = f.find(x => x[0] === k); let x = (r[j] || '').trim(); if (!x) return;
      if (d[2] === 'ref') { const id = maps[k].get(x.toLowerCase()); if (!id) e ||= `${x} is not in ${S[d[3]].t}`; x = id; }
      else if (d[2] === 'sel') { const y = KIND[x.toLowerCase()] || x, m = d[3].find(o => o.toLowerCase().startsWith(y.toLowerCase())); if (!m) e ||= `unknown value ${x}`; x = m; }
      else if (d[2] === 'multi') x = x.split('/').map(s => s.trim()).filter(s => d[3].includes(s));
      else if (d[2] === 'date') { const m = x.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); if (m) x = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (!/^\d{4}-\d{2}-\d{2}$/.test(x) || isNaN(Date.parse(x))) e ||= `invalid date ${x}`; }
      else if (d[2] === 'datetime-local') { x = x.replace(' ', 'T').slice(0, 16); if (isNaN(Date.parse(x))) e ||= `invalid time ${x}`; }
      else if (d[2] === 'num' && /^</.test(x)) { x = String(num(x.slice(1)) / 2); half++; }
      v[k] = x;
    });
    if (!e) { const [m, o] = check(c, '', v); if (m) e = m; else { const key = String(o[S[c].k]).toLowerCase(); if (!['costs', 'safety', 'geo', 'readings', 'visits'].includes(c) && seen.has(key)) e = 'repeated in the file: ' + key; else { seen.add(key); ok.push(o); } } }
    if (e) er.push(`Line ${line}: ${e}`);
  });
  return { ok, er, half, more: rows.length > 5000 };
}
async function impRead(file) {
  const st = $('imp-st'), r = prepare(imp.c, await file.text()); imp.rows = r.ok; const b = $('imp-go'); b.hidden = !r.ok.length; b.disabled = false; b.textContent = `Import ${r.ok.length} rows`;
  st.innerHTML = `<p>${r.ok.length} rows are ready${r.er.length ? `. ${r.er.length} have a problem and will be skipped` : ''}.</p>${r.half ? `<p class="mut">${r.half} results written with &lt; are stored at half the value.</p>` : ''}${r.more ? '<p class="mut">Only the first 5,000 lines were read.</p>' : ''}${r.er.slice(0, 6).map(e => `<p class="err">${esc(e)}</p>`).join('')}`;
}
async function impGo() {
  const job = imp, st = $('imp-st'), b = $('imp-go'); if (!job.rows.length || b.disabled) return; if (!demo && (!db || !loaded[job.c])) { st.textContent = 'The database is not connected. Nothing was imported.'; return; } b.disabled = true; let k = 0;
  try {
    for (const v of job.rows) {
      for (let t = 0; ; t++) try { await put(job.c, uid(), v); break; } catch (e) { if (t > 5 || !['resource_exhausted', 'unavailable'].includes(e?.code)) throw e; await new Promise(r => setTimeout(r, 1500 * (t + 1))); }
      if (++k % 10 === 0 && imp === job && $('imp-st')) $('imp-st').textContent = `${k} of ${job.rows.length} imported. Keep this page open.`;
    }
    if (imp === job && $('imp-st')) $('dlg').close(); toast(`${k} rows imported`);
  } catch (e) { const m = `Stopped after ${k} of ${job.rows.length}. ${e?.code === 'quota_exceeded' ? 'The database is full.' : 'Check your connection and access, then import the rest.'}`; if (imp === job && $('imp-st')) $('imp-st').textContent = m; else toast(m); }
}

const files = {
  xCollar: (z, h) => ['collar', [['HOLEID', 'X', 'Y', 'Z', 'DEPTH'], ...h.map(h => [h.code, h.x.toFixed(2), h.y.toFixed(2), h.z, h.depth])]],
  xSurvey: (z, h) => ['survey', [['HOLEID', 'DEPTH', 'AZIMUTH', 'DIP'], ...h.map(h => [h.code, 0, h.az, -h.dip])]],
  xAssay: (z, h) => ['assay', [['HOLEID', 'FROM', 'TO', 'SAMPLEID', 'AU_GPT'], ...assays().filter(s => h.some(x => x.id === s.hole)).map(s => [nm('holes', s.hole), s.from, s.to, s.code, s.grade])]],
  xLith: (z, h) => ['lithology', [['HOLEID', 'FROM', 'TO', 'LITH'], ...D.geo.filter(s => h.some(x => x.id === s.hole)).map(s => [nm('holes', s.hole), s.from, s.to, s.rock])]],
  xBlock: () => ['blockmodel', [['X', 'Y', 'Z', 'DX', 'DY', 'DZ', 'AU_GPT', 'HOLES'], ...mod.blocks.map(b => [b.x, b.y, b.z, mod.dx, mod.dx, mod.dz, b.g.toFixed(3), b.nh])]],
};
const ACT = {
  calc: calcModel, pit: calcPit, vario: calcVario, npv: calcNpv, impGo, repDl: () => save(`madar-minerals-report-${repM}.html`, reportFile()),
  mt: b => { mt = b.dataset.k; document.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === mt)); $('m-pn').innerHTML = modelTab(); },
  useV: () => { const p = modelP(); p.range = +vg.v.range.toFixed(1); p.nug = vg.v.nug; p.method = 'ok'; saveCfg('model'); $('v-out').innerHTML = varioOut(); toast('Kriging selected with these values. Run the estimate again'); },
  xGeo: () => save('madar-map-geojson.json', JSON.stringify({ type: 'FeatureCollection', features: [...D.permits.filter(p => corners(p).length > 2).map(p => { const c = corners(p).map(c => [c[1], c[0]]); return { type: 'Feature', properties: { name: p.name, state: p.state || '', expiry: p.expiry || '' }, geometry: { type: 'Polygon', coordinates: [[...c, c[0]]] } }; }), ...D.holes.filter(hasPos).map(h => ({ type: 'Feature', properties: { name: h.code, depth: h.depth }, geometry: { type: 'Point', coordinates: [h.lon, h.lat] } }))] }, null, 1)),
  ...Object.fromEntries(Object.keys(files).map(k => [k, () => { const l = located(modelP().permit), [name, rows] = files[k](l.zone, l.holes); save(name + '-utm' + l.zone + '.csv', csvText(rows)); }])),
};
const GEO = ['dx', 'dz', 'r', 'ratio', 'dir', 'dip', 'minH', 'cap', 'method', 'dens', 'qc'];
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.m3) {
    modelP()[d.m3] = t.type === 'checkbox' ? t.checked : t.value; touched = true;
    if (d.m3 === 'permit') { mod = pitR = sens = sch = vg = null; $('m-pn').innerHTML = modelTab(); draw(); } else if (d.m3 === 'cut' && mod && num(t.value) >= 0) { $('m-out').innerHTML = modelOut(); V.regrade(num(t.value)); }
    else if (GEO.includes(d.m3) && mod && $('m-st')) { $('m-st').className = ''; $('m-st').textContent = 'Settings changed. Run the estimate again.'; }
  }
  else if (d.pl) { P.plant[d.pl] = t.value; $('pl-out').innerHTML = plantOut(); }
  else if ('tr' in d) { point = t.value; body(); } else if ('lot' in d) { lot = t.value; body(); } else if ('rep' in d) { repM = t.value; body(); }
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset.pl) saveCfg('plant'); if (t.id === 'gj' && t.files[0]) readGeo(t.files[0]); if (t.id === 'imp-f' && t.files[0]) impRead(t.files[0]).catch(() => $('imp-st').textContent = 'The file could not be read.'); });
let rz, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(() => { if (TOOLS[view]?.ws) { if (view === 'map') lmap?.invalidateSize(); } else if (view === 'plantsim') TOOLS.plantsim.refresh(); else if (!$('body').contains(document.activeElement)) body(); }, 200); });
