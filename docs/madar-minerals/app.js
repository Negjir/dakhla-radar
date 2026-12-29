// Records, tables, forms, navigation and saving. Calculated pages are in tools.js, pure maths in engine.js.
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const n = v => Number(v) || 0, has = v => v !== '' && v != null, F = (v, d = 1) => n(v).toLocaleString('en-US', { maximumFractionDigits: d }), sum = (a, f) => a.reduce((t, x) => t + n(f(x)), 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, day = k => { const d = new Date(); d.setDate(d.getDate() + k); return iso(d); };
const left = s => { const p = s.split('-').map(Number), t = new Date(); return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); };
const lotRef = ['lot', 'Ore lot', 'ref', 'lots', 1], permRef = ['permit', 'Licence', 'ref', 'permits'], note = ['note', 'Notes', 'long'];
// field: [id, label, type, options, required, only when "kind" starts with]
const S = {
  permits: { t: 'Licences', one: 'licence', k: 'name', d: 'expiry', by: 'state', f: [['name', 'Licence name or number', 'text', 0, 1], ['kind', 'Type', 'sel', ['Exploration', 'Research', 'Mining']], ['zone', 'Area', 'text'], ['metal', 'Commodity', 'text'], ['area', 'Declared surface (km²)', 'num'], ['state', 'Status', 'sel', ['Active', 'Renewal in progress', 'Expired']], ['start', 'Granted on', 'date'], ['expiry', 'Expires on', 'date'], ['corners', 'Boundary corners: latitude, longitude. One corner per line', 'long'], note] },
  visits: { t: 'Field visits', one: 'field visit', k: 'target', d: 'date', by: 'result', f: [['target', 'Target or place', 'text', 0, 1], ['date', 'Visited on', 'date'], ['who', 'Geologist', 'text'], ['result', 'What was found', 'sel', ['Mineralised outcrop', 'Alteration only', 'Barren', 'Not reached']], ['count', 'Rock samples taken', 'num'], ['best', 'Best gold result (g/t)', 'num'], ['title', 'Mining title at the official register', 'sel', ['Not checked', 'Free', 'Held by another company', 'Applied for', 'Ours']], ['lat', 'Latitude (WGS84)', 'num'], ['lon', 'Longitude (WGS84)', 'num'], note] },
  holes: { t: 'Drillholes', one: 'drillhole', k: 'code', d: 'date', by: 'method', f: [['code', 'Hole ID', 'text', 0, 1], permRef, ['date', 'Drilled on', 'date'], ['method', 'Method', 'sel', ['RC', 'Diamond core', 'Trench', 'RAB']], ['depth', 'Depth (m)', 'num', 0, 1], ['rl', 'Collar elevation (m)', 'num'], ['lat', 'Latitude (WGS84)', 'num'], ['lon', 'Longitude (WGS84)', 'num'], ['az', 'Azimuth (0 to 360°)', 'num'], ['dip', 'Dip below horizontal (90 = vertical)', 'num'], ['firm', 'Drilling contractor', 'text'], note] },
  geo: { t: 'Geology log', one: 'logged interval', k: 'rock', d: '', by: '', f: [['hole', 'Drillhole', 'ref', 'holes', 1], ['rock', 'Lithology', 'text', 0, 1], ['from', 'From (m)', 'num', 0, 1], ['to', 'To (m)', 'num', 0, 1], ['alt', 'Alteration', 'text'], ['quartz', 'Quartz veining (%)', 'num'], note] },
  samples: { t: 'Assays', one: 'sample', k: 'code', d: 'sent', by: 'kind', f: [['code', 'Sample ID', 'text', 0, 1], ['kind', 'Sample type', 'sel', ['Original', 'Blank', 'Standard (CRM)', 'Duplicate']], ['hole', 'Drillhole', 'ref', 'holes'], ['grade', 'Gold grade (g/t)', 'num'], ['from', 'From (m)', 'num'], ['to', 'To (m)', 'num'], ['lab', 'Laboratory', 'text'], ['sent', 'Dispatched on', 'date'], ['batch', 'Dispatch batch', 'text'], ['cert', 'Certificate number', 'text'], ['exp', 'Certified value (g/t)', 'num', 0, 0, 'Standard'], ['sd', 'Certified standard deviation', 'num', 0, 0, 'Standard'], ['dl', 'Detection limit (g/t)', 'num', 0, 0, 'Blank'], ['orig', 'Original sample', 'ref', 'samples', 0, 'Duplicate'], note] },
  plan: { t: 'Tasks', one: 'task', k: 'name', d: 'start', by: 'unit', f: [['name', 'Task', 'text', 0, 1], permRef, ['start', 'Start', 'date', 0, 1], ['end', 'Finish', 'date', 0, 1], ['unit', 'Measured by', 'sel', ['Metres drilled', 'Tonnes of ore', 'Grams of gold', 'Manual percentage']], ['target', 'Target', 'num'], ['done', 'Manual progress (%)', 'num'], ['who', 'Owner', 'text'], note] },
  lots: { t: 'Ore lots', one: 'ore lot', k: 'code', d: 'date', by: '', f: [['code', 'Lot ID', 'text', 0, 1], permRef, ['date', 'Mined on', 'date'], ['tons', 'Ore mined (t)', 'num', 0, 1], ['waste', 'Waste mined (t)', 'num'], ['grade', 'Estimated grade (g/t)', 'num'], note] },
  trips: { t: 'Haulage', one: 'truck trip', k: 'code', d: 'date', by: 'mat', f: [['code', 'Ticket number', 'text', 0, 1], lotRef, ['date', 'Date', 'date'], ['truck', 'Truck', 'ref', 'gear'], ['mat', 'Material', 'sel', ['Ore', 'Waste']], ['driver', 'Driver', 'text'], ['gross', 'Gross weight (t)', 'num', 0, 1], ['tare', 'Empty weight (t)', 'num', 0, 1], ['got', 'Net weight on arrival (t)', 'num'], ['load', 'Loading time (min)', 'num'], ['wait', 'Waiting time (min)', 'num'], ['cycle', 'Full cycle time, waiting included (min)', 'num'], note] },
  runs: { t: 'Processing', one: 'processing run', k: 'code', d: 'date', by: '', f: [['code', 'Run ID', 'text', 0, 1], lotRef, ['date', 'Date', 'date'], ['tons', 'Ore processed (t)', 'num', 0, 1], ['grade', 'Head grade (g/t)', 'num', 0, 1], ['gold', 'Fine gold produced (g)', 'num', 0, 1], ['tail', 'Tailings grade (g/t)', 'num'], note] },
  readings: { t: 'Readings', one: 'reading', k: 'point', d: 'when', by: '', f: [['point', 'Measuring point', 'text', 0, 1], ['when', 'Time', 'datetime-local', 0, 1], ['value', 'Value', 'num', 0, 1], ['unit', 'Unit', 'text'], ['low', 'Lower limit', 'num'], ['high', 'Upper limit', 'num'], note] },
  sales: { t: 'Gold sales', one: 'sale', k: 'code', d: 'date', by: 'state', f: [['code', 'Invoice number', 'text', 0, 1], lotRef, ['buyer', 'Buyer', 'text'], ['date', 'Date', 'date'], ['gold', 'Fine gold (g)', 'num', 0, 1], ['price', 'Price (MAD per g)', 'num'], ['state', 'Status', 'sel', ['Preparing', 'Shipped', 'Paid']], ['docs', 'Documents on file', 'multi', ['Invoice', 'Assay certificate', 'Customs documents', 'Packing list']], note] },
  gear: { t: 'Equipment', one: 'machine', k: 'name', d: '', by: 'state', f: [['name', 'Machine name', 'text', 0, 1], ['kind', 'Type', 'sel', ['Excavator', 'Truck', 'Loader', 'Dozer', 'Drill rig', 'Crusher', 'Generator', 'Other']], ['state', 'Status', 'sel', ['Running', 'In maintenance', 'Down']], ['cap', 'Rated payload (t)', 'num'], ['hours', 'Engine hours now', 'num'], ['next', 'Next service at (hours)', 'num'], note] },
  work: { t: 'Work orders', one: 'work order', k: 'code', d: 'date', by: 'state', f: [['code', 'Order number', 'text', 0, 1], ['gear', 'Machine', 'ref', 'gear', 1], ['kind', 'Type', 'sel', ['Preventive', 'Breakdown repair']], ['state', 'Status', 'sel', ['Open', 'In progress', 'Closed']], ['date', 'Opened on', 'date'], ['down', 'Downtime (hours)', 'num'], ['part', 'Part used', 'ref', 'parts'], ['qty', 'Parts quantity', 'num'], ['cost', 'Labour and service cost, without parts (MAD)', 'num'], ['who', 'Technician', 'text'], note] },
  parts: { t: 'Spare parts', one: 'spare part', k: 'name', d: '', by: '', f: [['name', 'Part name or number', 'text', 0, 1], ['qty', 'Opening quantity', 'num', 0, 1], ['min', 'Reorder level', 'num'], ['unit', 'Unit', 'text'], ['place', 'Store location', 'text'], note] },
  buys: { t: 'Purchasing', one: 'purchase request', k: 'code', d: 'date', by: 'state', f: [['code', 'Request number', 'text', 0, 1], ['item', 'Item', 'text', 0, 1], ['part', 'Spare part, if it is one', 'ref', 'parts'], ['qty', 'Quantity', 'num'], ['firm', 'Supplier', 'text'], ['date', 'Date', 'date'], ['amount', 'Amount (MAD)', 'num'], ['state', 'Status', 'sel', ['Awaiting approval', 'Approved', 'Received', 'Cancelled']], note] },
  crew: { t: 'People', one: 'person', k: 'name', d: '', by: '', f: [['name', 'Name', 'text', 0, 1], ['job', 'Role', 'text'], ['site', 'Work site', 'text'], ['phone', 'Phone', 'text'], ['cert', 'Professional licence or certificate', 'text'], ['until', 'Valid until', 'date'], note] },
  safety: { t: 'Safety', one: 'safety report', k: 'title', d: 'date', by: 'state', f: [['title', 'What happened', 'text', 0, 1], ['level', 'Severity', 'sel', ['Minor', 'Moderate', 'Serious']], ['state', 'Status', 'sel', ['Open', 'Closed']], ['site', 'Location', 'text'], ['date', 'Date', 'date'], ['action', 'Action taken', 'long']] },
  costs: { t: 'Expenses', one: 'expense', k: 'label', d: 'date', by: 'stage', f: [['label', 'Description', 'text', 0, 1], ['stage', 'Cost centre', 'sel', ['Licences', 'Drilling', 'Laboratory', 'Mining', 'Haulage', 'Processing', 'Sales', 'Equipment', 'Payroll', 'Other']], permRef, ['date', 'Date', 'date'], ['amount', 'Amount (MAD)', 'num', 0, 1], note], tip: 'Do not repeat purchases or work orders here. They are counted on their own.' },
}, C = Object.keys(S), ALL = [...C, 'cfg'];

let D = {}, P = {}, db = null, dl = null, demo = false, view = 'home', q = '', by = '', srt = {}, lot = '', form = null, shown = 60, loaded = {}, fail = '', live = {};
const clear = () => ALL.forEach(c => D[c] = []); clear();
const get = (c, id) => D[c].find(r => r.id === id), nm = (c, id) => { const r = get(c, id); return r ? r[S[c].k] : ''; };
const net = t => n(t.gross) - n(t.tare), normal = s => !s.kind || s.kind === 'Original', shipped = s => s.state === 'Shipped' || s.state === 'Paid', rec = r => n(r.tons) * n(r.grade) ? n(r.gold) / (n(r.tons) * n(r.grade)) * 100 : 0;
const graded = s => normal(s) && has(s.grade) && n(s.to) > n(s.from);
const avg = id => { const a = D.samples.filter(s => s.hole === id && graded(s)), l = sum(a, s => s.to - s.from); return l ? sum(a, s => (s.to - s.from) * s.grade) / l : null; };
const TONE = { Active: 'g', Running: 'g', Paid: 'g', Received: 'g', Closed: 'g', Expired: 'b', Down: 'b', Serious: 'b' };
const tag = s => s ? `<span class="tag ${TONE[s] || ''}">${esc(s)}</span>` : '';

// Table columns: [title, html, sort value, right-aligned]. Every html function escapes stored text.
const tx = (t, k) => [t, r => esc(r[k]), r => String(r[k] ?? '')], nu = (t, k, d = 1) => [t, r => has(r[k]) ? F(r[k], d) : '', r => has(r[k]) ? n(r[k]) : -1e99, 1], rf = (t, k, c) => [t, r => esc(nm(c, r[k])), r => String(nm(c, r[k]))], st = (t, k) => [t, r => tag(r[k]), r => String(r[k] ?? '')], cf = (t, f, d = 1, u = '') => [t, r => { const v = f(r); return v == null ? '' : F(v, d) + u; }, r => f(r) ?? -1e99, 1];
const COL = {
  permits: [tx('Type', 'kind'), tx('Area', 'zone'), st('Status', 'state'), nu('km²', 'area', 2), tx('Expires', 'expiry'), cf('Days left', r => r.expiry ? left(r.expiry) : null, 0), cf('Holes', r => D.holes.filter(h => h.permit === r.id).length, 0)],
  holes: [rf('Licence', 'permit', 'permits'), tx('Method', 'method'), nu('Depth (m)', 'depth'), nu('Azimuth', 'az', 0), nu('Dip', 'dip', 0), cf('Average (g/t)', r => avg(r.id), 2), tx('Drilled', 'date')],
  visits: [tx('Found', 'result'), tx('Mining title', 'title'), nu('Samples', 'count', 0), nu('Best Au (g/t)', 'best', 2), tx('Geologist', 'who'), tx('Date', 'date')],
  geo: [rf('Hole', 'hole', 'holes'), nu('From', 'from'), nu('To', 'to'), tx('Alteration', 'alt'), nu('Quartz %', 'quartz', 0)],
  samples: [rf('Hole', 'hole', 'holes'), nu('From', 'from'), nu('To', 'to'), ['Au (g/t)', r => has(r.grade) ? F(r.grade, 3) : 'Pending', r => has(r.grade) ? n(r.grade) : -1, 1], st('Type', 'kind'), tx('Batch', 'batch'), tx('Dispatched', 'sent')],
  plan: [rf('Licence', 'permit', 'permits'), tx('Start', 'start'), tx('Finish', 'end'), cf('Progress', r => progress(r).pct, 0, '%'), tx('Owner', 'who')],
  lots: [rf('Licence', 'permit', 'permits'), nu('Ore (t)', 'tons'), nu('Waste (t)', 'waste'), nu('Grade (g/t)', 'grade', 2), cf('Unprocessed (t)', r => n(r.tons) - sum(D.runs.filter(x => x.lot === r.id), x => x.tons)), tx('Mined', 'date')],
  trips: [rf('Lot', 'lot', 'lots'), rf('Truck', 'truck', 'gear'), tx('Driver', 'driver'), cf('Net (t)', net, 2), nu('Arrived (t)', 'got', 2), nu('Cycle (min)', 'cycle', 0), tx('Date', 'date')],
  runs: [rf('Lot', 'lot', 'lots'), nu('Ore (t)', 'tons'), nu('Head (g/t)', 'grade', 2), nu('Gold (g)', 'gold'), cf('Recovery', rec, 1, '%'), tx('Date', 'date')],
  readings: [nu('Value', 'value', 2), tx('Unit', 'unit'), ['Limits', r => bad(r) ? '<span class="tag b">Out of range</span>' : 'In range', r => +bad(r)], ['Time', r => esc(String(r.when || '').replace('T', ' ')), r => r.when]],
  sales: [rf('Lot', 'lot', 'lots'), tx('Buyer', 'buyer'), nu('Gold (g)', 'gold'), cf('Amount (MAD)', r => has(r.price) ? r.gold * r.price : null, 0), st('Status', 'state'), tx('Date', 'date')],
  gear: [tx('Type', 'kind'), st('Status', 'state'), nu('Hours', 'hours', 0), nu('Next service', 'next', 0), cf('Hours left', r => has(r.next) && has(r.hours) ? r.next - r.hours : null, 0)],
  work: [rf('Machine', 'gear', 'gear'), tx('Type', 'kind'), st('Status', 'state'), nu('Downtime (h)', 'down'), nu('Cost (MAD)', 'cost', 0), tx('Opened', 'date')],
  parts: [cf('In stock', stockOf, 1), nu('Reorder at', 'min', 0), tx('Unit', 'unit'), tx('Location', 'place')],
  buys: [tx('Item', 'item'), tx('Supplier', 'firm'), nu('Amount (MAD)', 'amount', 0), st('Status', 'state'), tx('Date', 'date')],
  crew: [tx('Role', 'job'), tx('Site', 'site'), tx('Certificate', 'cert'), tx('Valid until', 'until')],
  safety: [st('Severity', 'level'), st('Status', 'state'), tx('Location', 'site'), tx('Date', 'date')],
  costs: [tx('Cost centre', 'stage'), rf('Licence', 'permit', 'permits'), nu('Amount (MAD)', 'amount', 0), tx('Date', 'date')],
};
function stockOf(r) { return stock(r); }
const lineOf = (c, r) => COL[c].map(([t, h]) => { const v = h(r); return v && !v.startsWith('<') ? (/^[\d.,-]+%?$/.test(v) && !/^\d{4}-/.test(v) ? `${t} ${v}` : v) : v; }).filter(Boolean).join(' · ');

function alerts() {
  const a = [], p = (r, t, c, id) => a.push({ r, t, c, id });
  D.permits.forEach(x => { if (x.expiry && x.state !== 'Expired') { const d = left(x.expiry); if (d <= 90) p(d <= 30, d < 0 ? `${x.name}: licence is past its expiry date` : `${x.name}: licence expires in ${d} days`, 'permits', x.id); } });
  D.samples.forEach(x => { if (!has(x.grade) && x.sent && -left(x.sent) > 21) p(0, `Sample ${x.code} has been at the laboratory for ${-left(x.sent)} days`, 'samples', x.id); });
  D.trips.forEach(x => { const w = net(x); if (has(x.got) && w > 0 && (w - x.got) / w > .02) p(1, `Ticket ${x.code}: ${(w - x.got).toFixed(2)} t missing between loading and arrival`, 'trips', x.id); });
  D.runs.forEach(x => { if (rec(x) > 100) p(1, `Run ${x.code}: more gold produced than the ore contained. Check the figures`, 'runs', x.id); });
  D.lots.forEach(l => { const r = D.runs.filter(x => x.lot === l.id), o = sum(r, x => x.gold), s = sum(D.sales.filter(x => x.lot === l.id && shipped(x)), x => x.gold), t = sum(r, x => x.tons); if (s > o + .01) p(1, `Lot ${l.code}: more gold sold than produced`, 'lots', l.id); if (t > n(l.tons) + .01) p(1, `Lot ${l.code}: more ore processed than mined`, 'lots', l.id); });
  D.sales.forEach(x => { if (shipped(x) && (x.docs || []).length < 4) p(1, `Invoice ${x.code} was shipped with documents missing`, 'sales', x.id); });
  D.gear.forEach(x => { if (x.state === 'Down') p(1, `${x.name} is down`, 'gear', x.id); else if (has(x.next) && has(x.hours) && x.next - x.hours <= 50) p(x.next <= x.hours, x.next <= x.hours ? `${x.name} is overdue for service` : `${x.name} needs service in ${F(x.next - x.hours, 0)} hours`, 'gear', x.id); });
  D.safety.forEach(x => { if (x.state !== 'Closed') p(x.level === 'Serious', `Open safety report: ${x.title}`, 'safety', x.id); });
  moreAlerts(p); return a.sort((x, y) => y.r - x.r);
}
const kpi = a => `<div class="kpi">${a.map(([l, v, u]) => `<div><span class="mut">${l}</span><b>${v}${u ? ` <small>${u}</small>` : ''}</b></div>`).join('')}</div>`;
const col = g => g < .3 ? '#a8968d' : g < 1 ? '#f7df95' : g < 3 ? '#f5bd1f' : '#e8602c';
const KEY = '<div class="key"><span><i style="background:#a8968d"></i>below 0.3 g/t</span><span><i style="background:#f7df95"></i>0.3 to 1</span><span><i style="background:#f5bd1f"></i>1 to 3</span><span><i style="background:#e8602c"></i>3 and above</span></div>';
function logs() {
  const by = {}; D.samples.filter(graded).forEach(s => (by[s.hole] ||= []).push(s)); const h = D.holes.filter(h => by[h.id]).slice(0, 40); if (!h.length) return ''; const m = Math.max(...h.map(x => n(x.depth)), 1);
  return `<h3>Gold down each hole</h3>${KEY}<div class="logs">${h.map(x => `<div class="lg"><b>${esc(x.code)}</b><div class="core" style="height:${Math.max(30, n(x.depth) / m * 210)}px">${by[x.id].map(s => { const d = n(x.depth) || m; return `<i style="top:${n(s.from) / d * 100}%;height:${(s.to - s.from) / d * 100}%;background:${col(n(s.grade))}">${s.grade >= .3 && (s.to - s.from) / m * 210 > 11 ? n(s.grade).toFixed(1) : ''}</i>`; }).join('')}</div>${F(x.depth)} m</div>`).join('')}</div>`;
}
const rowsOf = c => {
  const s = S[c], t = q.trim().toLowerCase(), o = srt[c] || (s.d && c !== 'permits' ? { f: r => String(r[s.d] || ''), d: -1 } : { f: r => String(r[s.k]), d: 1 }), f = o.f || (o.i ? COL[c][o.i - 1][2] : r => String(r[s.k]));
  return D[c].filter(r => (!by || r[s.by] === by) && (!t || s.f.some(x => String(x[2] === 'ref' ? nm(x[3], r[x[0]]) : r[x[0]] ?? '').toLowerCase().includes(t)))).sort((a, b) => { const x = f(a), y = f(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true })) * o.d; });
};
function list(c) {
  const s = S[c], a = rowsOf(c), o = srt[c] || {}, big = wide() >= 640; if (!a.length) return `<div class="emp"><h3>${q || by ? 'No record matches' : 'Nothing recorded yet'}</h3><p>${q || by ? 'Clear the search or the filter to see all records.' : `The first ${s.one} you add appears here. You can also import a CSV file.`}</p></div>`;
  const top = `<p class="mut" style="margin-bottom:4px">${F(a.length, 0)} of ${F(D[c].length, 0)}</p>`, more = a.length > shown ? `<p style="margin-top:14px"><button data-more>Show more</button></p>` : '', rows = a.slice(0, shown);
  if (!big) return top + rows.map(r => `<button class="it" data-ed="${c}" data-id="${esc(r.id)}"><b>${esc(r[s.k])}</b>${tag(r.state)}<span class="mut">${lineOf(c, { ...r, state: '' })}</span></button>`).join('') + more;
  const H = [[s.f.find(f => f[0] === s.k)[1]], ...COL[c]];
  return top + `<div class="scroll"><table><thead><tr>${H.map((h, i) => `<th class="${h[3] ? 'num' : ''}" ${o.i === i ? `aria-sort="${o.d > 0 ? 'ascending' : 'descending'}"` : ''}><button data-sort="${i}">${h[0]}${o.i === i ? (o.d > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr data-ed="${c}" data-id="${esc(r.id)}"><td class="${['label', 'title', 'name', 'rock'].includes(s.k) ? 'wrap' : ''}"><button class="lk">${esc(r[s.k])}</button></td>${COL[c].map(h => `<td class="${h[3] ? 'num' : ''}">${h[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` + more;
}

async function startDemo() { try { await Site.load('tichla_nw'); } catch {} demo = true; sample(); V.stale(); bar(); render(); scrollTo(0, 0); }

// ---------- page frame
const body = () => { const t = TOOLS[view]; dockW = 0; document.body.classList.toggle('full', !!t?.ws); if (t) { $('body').innerHTML = t.html(); t.after?.(); } else $('body').innerHTML = (view === 'holes' && !q && !by ? logs() : '') + list(view); };
let rt; function refresh() { clearTimeout(rt); rt = setTimeout(() => { counts(); const t = TOOLS[view]; if (t?.keep) t.refresh?.(); else if (!t || !$('body').contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') body(); }, 120); }
function counts() { $('side').innerHTML = G.map(g => `${g.t === 'Overview' ? '' : `<h3>${g.t}</h3>`}${g.v.map(v => `<a href="#${v}" ${v === view ? 'aria-current="page"' : ''}>${title(v)}${S[v] && D[v].length ? `<span>${F(D[v].length, 0)}</span>` : ''}</a>`).join('')}`).join(''); const g = G.find(g => g.v.includes(view)); $('crumb').innerHTML = `${g.t === title(view) ? '' : `<span>${g.t}</span>`}${esc(title(view))}`; }
function render() {
  const g = G.find(g => g.v.includes(view)); counts();
  $('sub').innerHTML = g.v.map(v => `<a href="#${v}" ${v === view ? 'aria-current="page"' : ''}>${title(v)}</a>`).join(''); $('sub').hidden = g.v.length < 2;
  $('tabs').innerHTML = G.map((x, i) => `<a href="#${x.v[0]}" ${x === g ? 'aria-current="page"' : ''}><svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><use href="#${['i0', 'iX', 'i1', 'i2', 'i3', 'i4'][i]}"/></svg>${x.short || x.t}</a>`).join('');
  const t = TOOLS[view], s = S[view];
  $('head').innerHTML = t ? (t.d ? `<div class="hd"><div><h1>${t.t}</h1><p class="mut">${t.d}</p></div></div>` : '') : `<div class="hd"><div><h1>${s.t}</h1>${s.tip ? `<p class="mut">${s.tip}</p>` : ''}</div><div class="row"><button class="go" data-new="${view}">Add ${s.one}</button><button data-imp>Import CSV</button>${dl ? '<button data-csv>Export CSV</button>' : ''}</div></div><div class="flt"><input id="q" type="search" placeholder="Filter ${s.t.toLowerCase()}" aria-label="Filter ${s.t.toLowerCase()}">${s.by ? `<select id="by" aria-label="Filter by ${s.f.find(f => f[0] === s.by)[1].toLowerCase()}"><option value="">All: ${s.f.find(f => f[0] === s.by)[1].toLowerCase()}</option>${opts(s.f.find(f => f[0] === s.by)[3].map(x => [x, x]), by)}</select>` : ''}</div>`;
  if ($('q')) $('q').value = q; body();
}
function route() {
  const h = location.hash.slice(1), v = S[h] || TOOLS[h] ? h : 'home', moved = v !== view; if (moved) { view = v; q = by = ''; shown = 60; } render(); if (moved) scrollTo(0, 0);
  const w = $('sub'), a = w.querySelector('[aria-current]'); if (a) w.scrollLeft += a.getBoundingClientRect().left - w.getBoundingClientRect().left - w.clientWidth / 2 + a.offsetWidth / 2;
  const s = $('side').parentNode, b = s.querySelector('[aria-current]'); if (b && (b.offsetTop < s.scrollTop || b.offsetTop > s.scrollTop + s.clientHeight - 40)) s.scrollTop = b.offsetTop - s.clientHeight / 2;
}
function bar() {
  const m = $('msg'), b = $('mb'); m.hidden = false; b.hidden = true;
  if (demo) { $('mt').textContent = 'Sample data. The records are invented and no change is saved.'; b.hidden = false; b.textContent = 'Exit sample'; }
  else if (fail) $('mt').textContent = fail; else if (!db || ALL.some(c => !loaded[c])) $('mt').textContent = 'Loading data…'; else m.hidden = true;
}
let tm; function toast(t, undo) { $('tt').textContent = t; $('tu').hidden = !undo; $('tu').onclick = () => { $('toast').hidden = true; undo(); }; $('toast').hidden = false; clearTimeout(tm); tm = setTimeout(() => $('toast').hidden = true, undo ? 9000 : 3500); }

// ---------- search across everything
function find() {
  const t = $('gs').value.trim().toLowerCase(), r = $('gr'); if (t.length < 2) { r.hidden = true; return; } const out = G.flatMap(g => g.v).filter(v => title(v).toLowerCase().includes(t)).map(v => `<button data-go="${v}">${title(v)}<span>Page</span></button>`);
  for (const c of C) for (const x of D[c]) { if (out.length > 24) break; if (String(x[S[c].k]).toLowerCase().includes(t)) out.push(`<button data-ed="${c}" data-id="${esc(x.id)}">${esc(x[S[c].k])}<span>${S[c].t}</span></button>`); }
  r.innerHTML = out.join('') || '<p class="mut" style="padding:8px 12px">Nothing found</p>'; r.hidden = false;
}
$('gs').addEventListener('input', find); $('gs').addEventListener('focus', find);
$('gs').addEventListener('keydown', e => { if (e.key === 'Enter') $('gr').querySelector('button')?.click(); if (e.key === 'Escape') $('gr').hidden = true; if (e.key === 'ArrowDown') { e.preventDefault(); $('gr').querySelector('button')?.focus(); } });
$('gr').addEventListener('keydown', e => { const m = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]; if (m) { e.preventDefault(); document.activeElement[m]?.focus(); } if (e.key === 'Escape') { $('gr').hidden = true; $('gs').focus(); } });
document.addEventListener('keydown', e => { if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !$('dlg').open) { e.preventDefault(); $('gs').focus(); } });

// ---------- saving
const uid = () => crypto.randomUUID().replace(/-/g, '');
async function put(c, id, v) { if (c !== 'cfg') v = { ...v, _at: Date.now() }; if (demo) { D[c] = [...D[c].filter(r => r.id !== id), { ...v, id }]; refresh(); return; } if (!db) throw 0; await db.doc(c + '/' + id).set(v); }
async function drop(c, id) { if (demo) { D[c] = D[c].filter(r => r.id !== id); refresh(); return; } if (!db) throw 0; await db.doc(c + '/' + id).delete(); }
function open(c, id, vals) {
  const s = S[c], r = id ? get(c, id) : null; if (id && !r && !vals) return;
  const v = vals || (r ? { ...r } : Object.fromEntries(s.f.filter(f => ['date', 'sent'].includes(f[0])).map(f => [f[0], day(0)]))); const at = r?._at; delete v.id; delete v._at; form = { c, id: id || '', v };
  $('dt').textContent = id ? String(v[s.k] || 'Edit ' + s.one) : 'New ' + s.one;
  $('fm').innerHTML = s.f.map(([k, l, t, o, rq, when]) => {
    const a = `id="f-${k}" data-k="${k}"`, x = esc(v[k]);
    if (t === 'multi') return `<fieldset><legend style="font-weight:500">${l}</legend>${o.map((z, i) => `<label class="ck"><input type="checkbox" id="f-${k}-${i}" data-m="${k}" value="${z}" ${(v[k] || []).includes(z) ? 'checked' : ''}>${z}</label>`).join('')}</fieldset>`;
    let e; if (t === 'sel') e = `<select ${a}><option value="">Select</option>${opts(o.map(z => [z, z]), v[k])}</select>`;
    else if (t === 'ref') e = `<select ${a}><option value="">${D[o].length ? 'Select' : 'None yet. Add it in ' + S[o].t}</option>${opts(D[o].map(z => [z.id, z[S[o].k]]), v[k])}</select>`;
    else if (t === 'long') e = `<textarea ${a} rows="3">${x}</textarea>`; else e = `<input ${a} ${t === 'num' ? 'type="text" inputmode="decimal"' : `type="${t}"`} value="${x}">`;
    return `<label class="${t === 'long' ? 'fu' : ''}" ${when ? `data-if="${when}"` : ''}><span>${l}${rq ? ' (required)' : ''}</span>${e}</label>`;
  }).join('') + `<p id="fe" class="err" role="alert"></p>${at ? `<p class="mut">Last changed ${new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>` : ''}<div class="row ft"><button class="go" id="fs" type="submit">Save</button><button type="button" data-x>Cancel</button>${id ? '<button type="button" class="del" data-del>Delete</button>' : ''}</div>`;
  cond(); if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0;
}
const cond = () => document.querySelectorAll('#fm [data-if]').forEach(e => e.hidden = !String(form?.v.kind || '').startsWith(e.dataset.if));
const num = s => Number(String(s).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/^(-?\d+),(\d{1,2})$/, '$1.$2').replace(/[,٬\s]/g, ''));
function check(c, id, v) {
  const o = {};
  for (const [k, l, t, , rq] of S[c].f) { let x = v[k]; if (typeof x === 'string') x = x.trim(); if (rq && !has(x)) return ['Fill in: ' + l]; if (t === 'num' && has(x)) { x = num(x); if (!Number.isFinite(x)) return ['Not a valid number: ' + l]; if (x < 0 && !['lon', 'lat', 'rl', 'value', 'low', 'high', 'dip'].includes(k)) return ['Cannot be negative: ' + l]; } o[k] = x ?? ''; }
  const k = S[c].k; if (!['costs', 'safety', 'geo', 'readings', 'visits'].includes(c) && D[c].some(r => r.id !== id && String(r[k]).toLowerCase() === String(o[k]).toLowerCase())) return ['Already in use: ' + o[k]];
  if (c === 'holes' || c === 'visits') { if (has(o.lat) && Math.abs(o.lat) > 90 || has(o.lon) && Math.abs(o.lon) > 180) return ['Enter latitude and longitude in decimal degrees, for example 23.71 and -15.93']; if (has(o.dip) && Math.abs(o.dip) > 90) return ['Dip must be between 0 and 90']; if (has(o.az) && o.az > 360) return ['Azimuth must be between 0 and 360']; }
  if (c === 'permits' && o.corners && corners(o).length < 3) return ['A boundary needs at least three corners, two decimal numbers on each line'];
  if (c === 'permits' && o.start && o.expiry && o.expiry <= o.start) return ['The expiry date must be after the grant date'];
  if (c === 'plan' && o.end < o.start) return ['The finish date is before the start date'];
  if (c === 'trips' && o.tare >= o.gross) return ['The empty weight must be lower than the gross weight'];
  if (c === 'trips' && has(o.cycle) && n(o.wait) + n(o.load) > o.cycle) return ['The cycle time must include waiting and loading'];
  if (c === 'samples' || c === 'geo') { if (has(o.from) && has(o.to) && o.to <= o.from) return ['"To" must be deeper than "From"']; const h = get('holes', o.hole); if (h && has(o.to) && o.to > n(h.depth)) return [`The interval goes below the end of the hole (${h.depth} m)`]; }
  return [null, o];
}
const sync = e => { if (!form) return; setTimeout(cond); const t = e.target; if (t.dataset.k) form.v[t.dataset.k] = t.value; if (t.dataset.m) form.v[t.dataset.m] = [...document.querySelectorAll(`[data-m="${t.dataset.m}"]:checked`)].map(z => z.value); };
$('fm').addEventListener('input', sync); $('fm').addEventListener('change', sync); $('dlg').addEventListener('close', () => form = null);
$('dlg').addEventListener('click', e => { if (e.target === $('dlg') && !form) $('dlg').close(); });
$('fm').addEventListener('submit', async e => {
  e.preventDefault(); if (!form || $('fs').disabled) return; const f = form, [er, o] = check(f.c, f.id, f.v); if (er) { $('fe').textContent = er; return; }
  if (!demo && (!db || !loaded[f.c])) { $('fe').textContent = 'The database is not connected. Nothing was saved.'; return; }
  $('fs').disabled = true; try { await put(f.c, f.id || uid(), o); $('dlg').close(); toast('Saved'); } catch { if ($('fe')) $('fe').textContent = 'Not saved. Check your connection and that you have edit access, then try again.'; } finally { if ($('fs')) $('fs').disabled = false; }
});
async function remove() {
  const { c, id } = form, used = C.find(k => S[k].f.some(f => f[2] === 'ref' && f[3] === c && D[k].some(r => r[f[0]] === id))); if (used) { $('fe').textContent = 'Cannot delete: records in ' + S[used].t + ' are linked to it.'; return; }
  const { id: _, ...old } = get(c, id) || {}; try { await drop(c, id); $('dlg').close(); toast('Deleted', () => put(c, id, old).catch(() => toast('Could not undo'))); } catch { $('fe').textContent = 'Not deleted. Check your connection and access.'; }
}
const csvCell = x => { x = String(x ?? ''); if (/^[=+@\t]/.test(x) || (/^-/.test(x) && isNaN(x))) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
const csvText = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
async function save(name, data) { try { await dl.save({ filename: name, data: new Blob([data], { type: 'text/plain' }) }); } catch (e) { toast(e?.code === 'declined' ? 'Download cancelled' : 'The file could not be downloaded'); } }
const csv = () => save(view + '.csv', csvText([S[view].f.map(f => f[1]), ...rowsOf(view).map(r => S[view].f.map(f => f[2] === 'ref' ? nm(f[3], r[f[0]]) : Array.isArray(r[f[0]]) ? r[f[0]].join(' / ') : r[f[0]]))]));

document.addEventListener('click', e => {
  if (!e.target.closest('.top')) $('gr').hidden = true; const t = e.target.closest('button,tr[data-ed]'); if (!t) return; const d = (t.classList.contains('lk') ? t.closest('tr') : t).dataset; if (t.closest('#gr')) { $('gr').hidden = true; $('gs').value = ''; }
  if ('new' in d) open(d.new); else if ('ed' in d) open(d.ed, d.id); else if ('x' in d) $('dlg').close(); else if ('del' in d) remove(); else if ('csv' in d) csv(); else if ('imp' in d) importer(view); else if ('go' in d) location.hash = d.go;
  else if ('sort' in d) { const i = +d.sort, o = srt[view]; srt[view] = { i, d: o?.i === i ? -o.d : 1 }; body(); } else if (d.act) ACT[d.act]?.(t); else if ('more' in d) { shown += 60; body(); }
  else if ('demo' in d) { startDemo(); } else if (t.id === 'mb') { demo = false; lot = ''; P = {}; mod = pitR = null; clear(); Object.assign(D, live); loadCfg(); V.stale(); bar(); render(); }
});
$('head').addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; shown = 60; body(); } if (e.target.id === 'by') { by = e.target.value; shown = 60; body(); } });
addEventListener('hashchange', route);
async function connect() {
  const w = setTimeout(() => { if (ALL.some(c => !loaded[c])) { fail = 'The connection is slow or unavailable. Nothing can be saved until it completes.'; bar(); } }, 10000);
  try { db = await window.claude?.use?.('db'); } catch { db = null; }
  if (!db) { clearTimeout(w); fail = 'The database is not available here. Open this page while signed in to Claude.'; bar(); return; }
  for (const c of ALL) db.collection(c).onSnapshot(s => { live[c] = s.docs.map(x => ({ ...x.data(), id: x.id })); if (!s.metadata?.fromCache) loaded[c] = 1; if (ALL.every(k => loaded[k])) { clearTimeout(w); fail = ''; } if (!demo) { D[c] = live[c]; if (c === 'cfg') loadCfg(); refresh(); } bar(); }, () => { clearTimeout(w); loaded[c] = 0; fail = `Could not load ${S[c]?.t || 'settings'}. Reopen the page.`; bar(); });
}
function start(s) { s = s || {}; if (s.demo) startDemo(); if (s.P) P = s.P; lot = s.lot || lot; route(); if (s.q) { q = s.q; render(); } bar(); if (s.form && S[s.form.c]) open(s.form.c, s.form.id, s.form.v); connect(); Promise.resolve(window.claude?.use?.('downloads')).then(x => { dl = x || null; if (dl && document.activeElement?.id !== 'q') render(); }).catch(() => {}); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ demo, lot, q, form, P })); hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
