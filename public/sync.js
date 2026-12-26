// Keeps the page's state (S) and the Supabase table in step. Each order, payment, worker... is one row.
// A save becomes a small batch of changed rows, kept in localStorage until the server has it.
window.BBM = (() => {
  const LISTS = ['cash', 'extra', 'cancelled', 'labour', 'vehicles'];
  const MAPS = ['rates', 'tripRate', 'salary', 'cuts', 'cutPlan', 'paidWeeks'];
  const META = ['opening', 'salSet', 'drvSet'];
  const canon = v => Array.isArray(v) ? '[' + v.map(x => canon(x === undefined ? null : x)).join(',') + ']'
    : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'
    : JSON.stringify(v === undefined ? null : v);
  const uid = () => Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

  function flatten(S) {
    const m = new Map(), put = (c, id, d) => m.set(c + '/' + id, d);
    const list = (c, a) => (a || []).forEach(x => { if (!x._id) x._id = (c === 'labour' || c === 'vehicles') && x.std ? 'std-' + x.n : uid(); put(c, x._id, x); });
    (S.orders || []).forEach(o => put('orders', o.id, o));
    LISTS.forEach(c => list(c, S[c]));
    MAPS.forEach(c => Object.entries(S[c] || {}).forEach(([k, v]) => put(c, k, v)));
    const st = S.stock || {};
    list('stockIns', st.ins); list('stockPays', st.pays);
    Object.entries(st.open || {}).forEach(([k, v]) => put('stockOpen', k, v));
    META.forEach(k => { if (S[k] !== undefined) put('meta', k, S[k]); });
    return m;
  }
  function build(recs) {
    const S = { opening: 0, orders: [], cash: [], extra: [], cancelled: [], stock: { open: {}, ins: [], pays: [] } };
    MAPS.forEach(c => S[c] = {});
    [...recs.entries()].filter(([, r]) => !r.deleted).sort((a, b) => a[1].seq - b[1].seq).forEach(([key, r]) => {
      const i = key.indexOf('/'), c = key.slice(0, i), id = key.slice(i + 1), d = JSON.parse(JSON.stringify(r.data));
      if (c === 'orders') S.orders.push(d);
      else if (LISTS.includes(c)) (S[c] || (S[c] = [])).push(d);
      else if (MAPS.includes(c)) S[c][id] = d;
      else if (c === 'stockIns') S.stock.ins.push(d);
      else if (c === 'stockPays') S.stock.pays.push(d);
      else if (c === 'stockOpen') S.stock.open[id] = d;
      else if (c === 'meta') S[id] = d;
    });
    return S;
  }

  const OUT = 'bbm-outbox', NOS = 'bbm-bill-numbers';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  let sb, ui, role = null, user = null, ready = false, recs = new Map(), shadow = new Map(), box = [], maxVer = 0, busy = false, dirty = false, rejected = false, tmpSeq = 1e15;
  const keep = () => { try { localStorage.setItem(OUT, JSON.stringify({ user, box })); return true; } catch (e) { return false; } };
  const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const reshadow = () => { shadow = new Map(); recs.forEach((r, k) => { if (!r.deleted) shadow.set(k, canon(r.data)); }); };

  // Called by the page after every change.
  function save(S) {
    if (!ready) return;
    const now = flatten(S), ch = [];
    const one = (k, d, x) => { const i = k.indexOf('/'), r = recs.get(k); ch.push({ c: k.slice(0, i), id: k.slice(i + 1), d: x ? undefined : JSON.parse(JSON.stringify(d)), x, v: r ? r.ver : 0 }); };
    now.forEach((d, k) => { const c = canon(d); if (shadow.get(k) !== c) { one(k, d, false); shadow.set(k, c); } });
    [...shadow.keys()].forEach(k => { if (!now.has(k)) { one(k, null, true); shadow.delete(k); } });
    if (!ch.length) return;
    box.push(ch);
    ui.msg(keep() ? 'Saving…' : '⚠ This browser is out of space. Keep the page open until it says Saved.');
    sync();
  }

  async function flush() {
    while (box.length) {
      const ch = box[0], { data, error, status } = await sb.rpc('bbm_save', { ch });
      if (error) {
        if (status === 401) { needLogin(); return false; }
        if (!(status >= 400 && status < 500) || status === 408 || status === 429) return false;   // no internet or server trouble: try later
        box.shift(); keep(); rejected = true;
        ui.toast(String(error.code || '').startsWith('BBM') ? error.message : 'That change could not be saved. ' + (error.message || ''));
        continue;
      }
      box.shift();
      ch.forEach(x => {
        const k = x.c + '/' + x.id, r = recs.get(k), ver = data[k];
        if (ver === undefined) return;
        box.forEach(b => b.forEach(y => { if (y.c === x.c && y.id === x.id && y.v === x.v) y.v = ver; }));
        recs.set(k, { data: x.x ? (r ? r.data : null) : x.d, deleted: !!x.x, ver, seq: r ? r.seq : tmpSeq++ });
      });
      keep();
    }
    return true;
  }

  async function pull() {
    let changed = false, from = maxVer; const rows = [];
    for (;;) {
      const { data, error, status } = await sb.from('bbm_records').select('coll,id,data,deleted,ver,seq').gt('ver', from).order('ver').limit(500);
      if (error) { if (status === 401) needLogin(); return null; }
      if (!data.length) break;
      rows.push(...data); from = data[data.length - 1].ver;
    }
    if (ready && (box.length || dirty)) return null;    // something was typed or saved meanwhile: next round
    rows.forEach(r => {
      const k = r.coll + '/' + r.id, o = recs.get(k);
      if (!o || o.deleted !== r.deleted || (!r.deleted && canon(o.data) !== canon(r.data))) changed = true;
      recs.set(k, { data: r.data, deleted: r.deleted, ver: r.ver, seq: r.seq });
    });
    maxVer = from;
    return changed;
  }

  async function sync() {
    if (busy || !sb || !role) return;
    busy = true;
    try {
      if (!await flush()) { if (role) ui.msg('⚠ ' + box.length + ' change' + (box.length === 1 ? '' : 's') + ' waiting for internet. Kept on this device, will be sent by itself.'); return; }
      if (rejected) dirty = false;
      if (dirty) { ui.msg('✓ Saved online · ' + clock()); return; }
      const ch = await pull();
      if (ch === null) { if (!box.length && !dirty && role) ui.msg('⚠ No internet. New entries will be kept on this device.'); return; }
      if (ch || rejected) { rejected = false; reshadow(); ui.load(build(recs)); }
      ui.msg('✓ Saved online · ' + clock());
      topUp();
    } catch (e) { ui.msg('⚠ No internet. New entries will be kept on this device.'); }
    finally { busy = false; if (box.length && navigator.onLine !== false) setTimeout(sync, 3000); }
  }

  // A few bill numbers are kept ready so an order can be written during a short internet cut.
  let topping = false;
  async function topUp() {
    if (topping) return; topping = true;
    try { let a = read(NOS, []); while (a.length < 3) { const { data, error } = await sb.rpc('bbm_next_no'); if (error) break; a = read(NOS, []).concat([Number(data)]); localStorage.setItem(NOS, JSON.stringify(a)); } } catch (e) {}
    topping = false;
  }
  function billNo(S) {
    const used = new Set(S.orders.map(o => o.id).concat((S.cancelled || []).map(c => c.o.id)));
    const a = read(NOS, []).filter(n => !used.has(n) && !recs.has('orders/' + n)).sort((x, y) => x - y), n = a.shift();
    localStorage.setItem(NOS, JSON.stringify(a)); topUp();
    return n || null;
  }

  const $ = id => document.getElementById(id);
  function needLogin(t) { role = null; ready = false; ui.role('checking'); $('login').classList.remove('hidden'); $('lg-form').classList.remove('hidden'); $('lg-msg').textContent = t || 'Please log in.'; }
  async function enter(session) {
    const { data, error } = await sb.rpc('bbm_role');
    if (error) return needLogin('Could not reach the server. Check the internet and try again.');
    if (!data) { await sb.auth.signOut(); return needLogin('This login has not been added to BBM yet. Ask the owner.'); }
    const o = read(OUT, { box: [] });
    if (o.box.length && o.user && o.user !== session.user.id) { await sb.auth.signOut(); return needLogin('Another person has ' + o.box.length + ' unsent change(s) on this device. They must log in first.'); }
    user = session.user.id; box = o.box; role = data; recs = new Map(); maxVer = 0; busy = true;
    try {
      if (!await flush() || await pull() === null) { busy = false; return needLogin('Could not load the data. Check the internet and try again.'); }
    } catch (e) { busy = false; return needLogin('Could not load the data. Check the internet and try again.'); }
    busy = false; rejected = false; dirty = false; reshadow(); ready = true;
    ui.role(role); ui.load(recs.size ? build(recs) : null);
    $('login').classList.add('hidden'); ui.msg('✓ Saved online · ' + clock()); topUp(); sync();
  }

  async function start(hooks) {
    ui = hooks;
    const cfg = window.BBM_CONFIG || {};
    if (!/^https?:\/\//.test(cfg.url || '')) { $('lg-msg').textContent = 'Setup is not finished: put the Supabase URL and key in config.js.'; return; }
    if (navigator.locks) {   // two tabs would overwrite each other's unsent changes
      const t = setTimeout(() => { $('lg-msg').textContent = 'BBM is already open in another tab. Use that one, or close it.'; }, 700);
      await new Promise(go => navigator.locks.request('bbm-tab', () => { clearTimeout(t); go(); return new Promise(() => {}); }));
    }
    sb = window.supabase.createClient(cfg.url, cfg.key);
    $('lg-form').addEventListener('submit', async e => {
      e.preventDefault(); e.stopPropagation();
      $('lg-go').disabled = true; $('lg-msg').textContent = 'Logging in…';
      const { data, error } = await sb.auth.signInWithPassword({ email: $('lg-email').value.trim(), password: $('lg-pass').value });
      if (error) $('lg-msg').textContent = error.status === 400 ? 'Wrong email or password.' : 'Could not log in: ' + error.message;
      else { $('lg-pass').value = ''; await enter(data.session); }
      $('lg-go').disabled = false;
    });
    document.querySelector('main').addEventListener('input', () => { dirty = true; });
    const tick = () => { if (document.visibilityState !== 'visible') return; if (ui.newDay() && !box.length && !dirty) { location.reload(); return; } sync(); };
    setInterval(tick, 15000); document.addEventListener('visibilitychange', tick); addEventListener('online', tick);
    const { data } = await sb.auth.getSession();
    if (data.session) await enter(data.session); else needLogin();
  }
  async function logout() {
    if (box.length) { ui.toast('Wait: ' + box.length + ' change(s) are not sent yet.'); return; }
    await sb.auth.signOut({ scope: 'local' }); localStorage.removeItem(OUT); location.reload();
  }
  return { start, save, billNo, logout, clean: () => { dirty = false; }, flatten, build, canon };
})();
