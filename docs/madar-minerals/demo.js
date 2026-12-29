// Invented records for the demo view. They stay in memory and are never saved.
function sample() {
  clear(); P = {}; mod = pitR = sens = sch = vg = null; mt = 'est'; point = '';
  const L = (c, ks, rows) => D[c] = rows.map((r, i) => ({ id: c + i, ...Object.fromEntries(ks.split(' ').map((k, j) => [k, r[j] ?? ''])) }));
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const la = 21.949, lo = -15.162, g0 = Site.h(la, lo) ?? 205, mLa = m => +(m / 110750).toFixed(6), mLo = m => +(m / 103350).toFixed(6);
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => (la + mLa(y)).toFixed(6) + ', ' + (lo + mLo(x)).toFixed(6)).join('\n');
  L('permits', 'name kind zone metal area corners start expiry state', [['Licence A', 'Research', 'NW Tichla', 'Gold', 16, box(-2000, -2000, 2000, 2000), day(-900), day(48), 'Active'], ['Licence B', 'Exploration', 'Tichla', 'Gold', 20, box(3000, -2500, 8000, 1500), day(-300), day(430), 'Active']]);
  const H = [], A = [], R = []; let c = 100;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    const x = i * 40 - 80, y = j * 40 - 80, k = H.length, dep = i > 2 ? 100 : 80; H.push([`BH-${String(k + 1).padStart(2, '0')}`, 'permits0', day(-90 + k), 'RC', dep, +(la + mLa(y)).toFixed(6), +(lo + mLo(x)).toFixed(6), +(Site.h(la + mLa(y), lo + mLo(x)) ?? g0 + x * 0.02 - y * 0.015).toFixed(1), 270, 60]);
    const vein = 26 + i * 13 + (j - 2) * 3; R.push(['holes' + k, 0, 12, 'Sand and weathered rock', 'Oxidised', 0], ['holes' + k, 12, vein - 5, 'Greenstone', '', 2], ['holes' + k, vein - 5, vein + 6, 'Quartz vein', 'Silica, sulphide', 65], ['holes' + k, vein + 6, dep, 'Greenstone', 'Chlorite', 3]);
    for (let d = 0; d < dep; d += 5) { const u = Math.abs(d + 2.5 - vein), g = u < 6 ? 2.2 + rnd() * 3.2 : u < 11 ? 0.4 + rnd() * 0.9 : rnd() * 0.18; A.push([`S-${++c}`, 'holes' + k, 'Original', d, d + 5, 'Sample laboratory', day(-70 + k), +g.toFixed(2), `LAB-${1 + (k / 6 | 0)}`]); }
  }
  H.push(['BH-26', 'permits1', day(-30), 'RC', 50, +(la + mLa(-400)).toFixed(6), +(lo + mLo(5200)).toFixed(6), 230, 90, 60]); A.push([`S-${++c}`, 'holes25', 'Original', 10, 30, 'Sample laboratory', day(-26), '', 'LAB-6']);
  L('holes', 'code permit date method depth lat lon rl az dip', H); L('geo', 'hole from to rock alt quartz', R);
  const q = (k, kind, g, b, o) => A.push([`Q-${k}`, '', kind, '', '', 'Sample laboratory', day(-60 + k), g, b, '', o.exp, o.sd, o.dl, o.orig]);
  [2.44, 2.58, 2.49, 2.61, 2.52, 2.36, 2.55, 2.98].forEach((g, i) => q(i + 1, 'Standard (CRM)', g, `LAB-${i < 3 ? 1 : i < 5 ? 2 : i < 7 ? 3 : 5}`, { exp: 2.5, sd: 0.08 }));
  [0.005, 0.01, 0.007, 0.012].forEach((g, i) => q(i + 11, 'Blank', g, `LAB-${1 + i % 3}`, { dl: 0.01 }));
  [[5, 1.05], [22, 0.9], [38, 1.6]].forEach(([i, f], j) => { const o = A.findIndex((a, m) => m >= i && a[7] > 1); q(j + 21, 'Duplicate', +(A[o][7] * f).toFixed(2), A[o][8], { orig: 'samples' + o }); });
  L('samples', 'code hole kind from to lab sent grade batch cert exp sd dl orig', A);
  L('visits', 'target date who result count best title lat lon', [['NW Tichla gold cluster T5', day(-6), 'Geologist', 'Alteration only', 6, '', 'Not checked', 22.0091, -15.18004]]);
  L('plan', 'name permit start end unit target done who', [['First drilling campaign', 'permits0', day(-92), day(-60), 'Metres drilled', 2200, '', 'Geologist'], ['Trial mining', 'permits0', day(-45), day(20), 'Tonnes of ore', 1500, '', 'Mine engineer'], ['Drilling on Licence B', 'permits1', day(-32), day(40), 'Metres drilled', 600, '', 'Geologist'], ['Environmental impact study', 'permits0', day(-20), day(70), 'Manual percentage', '', 30, 'Consultant']]);
  L('lots', 'code permit date tons waste grade', [['LOT-01', 'permits0', day(-40), 500, 1200, 2.4], ['LOT-02', 'permits0', day(-12), 320, 900, 2.1]]);
  L('gear', 'name kind cap hours next state', [['Excavator 1', 'Excavator', '', 2470, 2500, 'Running'], ['Generator 1', 'Generator', '', 1200, 1500, 'Running'], ['Truck 1', 'Truck', 30, 3100, 3400, 'Running'], ['Truck 2', 'Truck', 30, 2900, 3200, 'Running']]);
  L('trips', 'code lot date truck mat driver gross tare got wait load cycle', Array.from({ length: 12 }, (_, i) => { const g = +(43 + rnd() * 3).toFixed(1), l = i < 8 ? 0 : 1; return [`T-${String(i + 1).padStart(3, '0')}`, 'lots' + l, day(l ? -10 : -38), 'gear' + (2 + i % 2), 'Ore', 'Driver ' + (1 + i % 2), g, 15, i === 5 ? +(g - 16.4).toFixed(1) : +(g - 15.1).toFixed(1), Math.round(3 + rnd() * 6), 6, Math.round(30 + rnd() * 6)]; }));
  L('runs', 'code lot date tons grade gold tail', [['R-01', 'lots0', day(-30), 250, 2.4, 540, 0.21], ['R-02', 'lots0', day(-24), 150, 2.4, 304, 0.2]]);
  L('sales', 'code lot buyer date gold price state docs', [['F-01', 'lots0', 'Sample buyer', day(-15), 600, 1000, 'Paid', ['Invoice', 'Assay certificate', 'Customs documents', 'Packing list']]]);
  L('readings', 'point when value unit low high', Array.from({ length: 24 }, (_, i) => ['Pump 1 pressure', day(-12 + (i / 2 | 0)) + (i % 2 ? 'T18:00' : 'T06:00'), +(5.2 + Math.sin(i / 3) * 0.7 + (i === 17 ? 2.1 : 0) + rnd() * 0.2).toFixed(2), 'bar', 4, 7]));
  L('parts', 'name qty min unit place', [['Oil filter', 6, 4, 'pcs', 'Store A'], ['Bucket teeth', 20, 6, 'pcs', 'Store A']]);
  L('work', 'code gear kind date down part qty cost who state', [['OT-01', 'gear2', 'Preventive', day(-18), 6, 'parts0', 1, 800, 'Technician 1', 'Closed'], ['OT-02', 'gear3', 'Breakdown repair', day(-8), 40, 'parts0', 1, 3500, 'Technician 1', 'Closed'], ['OT-03', 'gear0', 'Preventive', day(-1), 0, 'parts1', 5, 0, 'Technician 2', 'Open']]);
  L('buys', 'code item part qty firm date amount state', [['DA-01', 'Oil filters', 'parts0', 10, 'Sample supplier', day(-2), 2400, 'Approved'], ['DA-02', 'Fuel', '', 3000, 'Sample supplier', day(-20), 36000, 'Received']]);
  L('crew', 'name job site cert until', [['Driver 1', 'Truck driver', 'Licence A', 'Driving licence', day(40)], ['Driver 2', 'Truck driver', 'Licence A', 'Driving licence', day(500)]]);
  L('costs', 'label stage permit date amount', [['Drilling campaign', 'Drilling', 'permits0', day(-70), 1450000], ['Assaying', 'Laboratory', 'permits0', day(-60), 98000], ['Equipment hire', 'Mining', 'permits0', day(-35), 120000], ['Salaries', 'Payroll', 'permits0', day(-25), 90000]]);
  L('safety', 'title level site date state', [['Barrier missing near the pit', 'Moderate', 'Licence A', day(-3), 'Open']]);
  P.model = { ...MD, permit: 'permits0', dir: 90, dip: 19, ratio: 0.15, price: 1000, rec: 90, proc: 350, mine: 35, feed: 250000, capex: 400000000 }; lot = 'lots0'; loadCfg();
}
