// Standalone edition: used only when the page is opened outside Claude. Records stay in this browser.
if (!window.claude) {
  if (!crypto.randomUUID) crypto.randomUUID = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const PRE = 'madar-minerals:', subs = {}, mem = {}; let keeps = true;
  try { localStorage.setItem(PRE + 'test', '1'); localStorage.removeItem(PRE + 'test'); } catch { keeps = false; }
  const read = c => { if (!keeps) return mem[c] || {}; try { return JSON.parse(localStorage.getItem(PRE + c)) || {}; } catch { return {}; } };
  const write = (c, v) => { if (keeps) localStorage.setItem(PRE + c, JSON.stringify(v)); else mem[c] = v; tell(c); };
  const tell = c => { const v = read(c); subs[c]?.({ metadata: { fromCache: false }, docs: Object.entries(v).map(([id, d]) => ({ id, data: () => d })) }); };
  addEventListener('storage', e => { if (e.key?.startsWith(PRE)) tell(e.key.slice(PRE.length)); });
  const db = { collection: c => ({ onSnapshot: f => { subs[c] = f; setTimeout(() => tell(c), 0); } }), doc: p => { const [c, id] = p.split('/'); return { set: async v => { const a = read(c); a[id] = v; write(c, a); }, delete: async () => { const a = read(c); delete a[id]; write(c, a); } }; } };
  const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };
  window.claude = { use: async n => ({ db, downloads })[n] || null };
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div'); bar.id = 'bkbar'; bar.style.cssText = 'border-bottom:1px solid var(--line);background:var(--soft)';
    bar.innerHTML = `<div class="tw" style="flex-wrap:wrap"><span class="${keeps ? 'mut' : 'err'}" style="flex:1 1 220px">${keeps ? 'Records are saved in this browser on this device. Back them up often.' : 'This viewer cannot save. Open the file in Chrome or Edge on a computer to keep records.'}</span><button type="button" id="bk">Back up</button><label class="row"><span class="mut">Restore</span><input id="rs" type="file" accept=".json" aria-label="Restore from a backup file" style="width:210px"></label><span id="rm" role="status"></span></div>`;
    document.getElementById('sub').after(bar); const say = t => document.getElementById('rm').textContent = t;
    document.getElementById('bk').onclick = () => { if (demo) return say('Exit the sample data first.'); downloads.save({ filename: `madar-minerals-backup-${iso(new Date())}.json`, data: JSON.stringify({ app: 'madar-minerals', data: Object.fromEntries(ALL.map(c => [c, read(c)])) }) }); };
    document.getElementById('rs').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text()), obj = x => x && typeof x === 'object' && !Array.isArray(x); if (j.app !== 'madar-minerals' || !obj(j.data)) throw 0; let k = 0;
        for (const c of ALL) if (obj(j.data[c])) { const add = Object.fromEntries(Object.entries(j.data[c]).filter(x => obj(x[1]))); k += c === 'cfg' ? 0 : Object.keys(add).length; write(c, { ...read(c), ...add }); }
        say(`${k} records restored.`);
      } catch (x) { say(x?.name === 'QuotaExceededError' ? 'The browser storage is full. Not everything was restored.' : 'This is not a Madar Minerals backup.'); }
      e.target.value = '';
    };
  });
}
