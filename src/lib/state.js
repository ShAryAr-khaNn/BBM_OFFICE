// The register's data (S), the lists worked out from it, and every calculation the screens share.
// S is changed only in actions.js, followed by commit().
import { useSyncExternalStore } from 'react';
import * as sync from './sync.js';

/* ---------- dates and text ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
const day0 = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const T = iso(new Date());
export const newDay = () => iso(new Date()) !== T;
export const nice = s => day0(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const longDay = s => day0(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDow = s => day0(s).toLocaleDateString('en-GB', { weekday: 'short' });
export const monName = m => day0(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
export const shift = (s, n) => { const x = day0(s); x.setDate(x.getDate() + n); return iso(x); };
const dow = s => day0(s).getDay();
export const isFri = s => dow(s) === 5;
export const monOf = s => shift(s, -((dow(s) + 1) % 7));   // weeks start on Saturday
export const weekStart = monOf(T);
export const daysBack = (first, max) => { const a = []; for (let d = T; d >= first && a.length < max; d = shift(d, -1)) a.push(d); return a; };
export const rs = n => 'Rs ' + Math.round(n || 0).toLocaleString('en-PK');
const sum = (a, f) => a.reduce((t, x) => t + Number(f(x) || 0), 0);
export { sum };

/* ---------- fixed lists ---------- */
export const MATS = ['Bareek rait', 'Moti rait', 'Crush', 'Mitti', 'Malba', 'Pain', 'Bestway cement', 'Cherat cement', 'Block 4x9x12', 'Block 5x9x12', 'Block 6x8x12'];
export const LOADS = ['Half Trolley', 'Full Trolley', 'Half Loader', 'Full Loader', 'Half n Half Trolley', 'Half n Half Loader', 'Bag', 'Piece'];
export const CEM = ['Bestway cement', 'Cherat cement'];
export const VTYPES = { Trolley: 'Tractor trolley', Loader: 'Loader', Dumper: 'Dumper', Other: 'Other' };
export const JOBS = { 'Driver': 'Driver', 'Bucket': 'Bucket (fills trolleys)', 'Own loader': 'Own loader (paid per trip)' };
const FILLMATS = ['Bareek rait', 'Moti rait', 'Mitti', 'Malba', 'Crush', 'Pain'];

// `std` rows get a fixed id, so two devices starting on an empty database make the same rows.
const vehDefault = () => [['Ghazi', 'Trolley', ''], ['Fiat Green', 'Trolley', ''], ['Fiat Orange', 'Trolley', ''], ['Loader', 'Loader', ''], ['Gatto', 'Trolley', 150]]
  .map(([n, type, max]) => ({ n, type, max, off: '', std: 1 }));
const labDefault = () => [['Saeed', 'Driver', 'Ghazi', 1], ['Wazir', 'Driver', 'Fiat Green', 1], ['Imran', 'Driver', 'Fiat Orange', 1], ['Zain', 'Driver', 'Loader', 1], ['Risalat', 'Bucket', '', 1], ['Salam', 'Own loader', '', 0]]
  .map(([n, job, veh, sal]) => ({ n, job, veh, sal, from: '', left: '', std: 1 }));
function rateDefault() {
  const r = {}, set = (m, a) => { r[m] = {}; LOADS.forEach((l, i) => { if (a[i]) r[m][l] = a[i]; }); };
  set('Bareek rait', [3000, 6000, 750, 1500]); set('Moti rait', [2000, 4000, 500, 1000]); set('Crush', [6500, 13000, 1625, 3250]);
  set('Mitti', [950, 1900, 250, 500]); set('Malba', [950, 1900, 250, 500]); set('Pain', [3750, 7500, 950, 1900]);
  set('Bestway cement', [0, 0, 0, 0, 0, 0, 1460]); set('Cherat cement', [0, 0, 0, 0, 0, 0, 1450]);
  set('Block 4x9x12', []); set('Block 5x9x12', [0, 0, 0, 0, 0, 0, 0, 67]); set('Block 6x8x12', [0, 0, 0, 0, 0, 0, 0, 70]);
  return r;
}

/* ---------- the data ---------- */
export const sample = () => ({ opening: 0, rates: rateDefault(), orders: [], cash: [] });
export let S;
// Worked out from S.labour and S.vehicles each time S changes:
export let OWNV = [], TROL = [], VEH = {}, DRV = [], STAFF = [], DRIVERS = [], LAB = [];

export function setS(s) {
  S = s || sample();
  const std = rateDefault();
  S.rates = S.rates || {}; MATS.forEach(m => { if (!S.rates[m]) S.rates[m] = std[m]; });
  ['tripRate', 'salary', 'cuts', 'cutPlan', 'paidWeeks'].forEach(k => { S[k] = S[k] || {}; });
  ['extra', 'cancelled'].forEach(k => { S[k] = S[k] || []; });
  S.stock = S.stock || {}; S.stock.ins = S.stock.ins || []; S.stock.pays = S.stock.pays || [];
  S.stock.open = { ...Object.fromEntries(CEM.map(m => [m, 0])), ...S.stock.open };
  if (!Array.isArray(S.labour)) S.labour = labDefault();
  if (!Array.isArray(S.vehicles)) S.vehicles = vehDefault();
  derive();
}
function derive() {
  LAB = S.labour; const act = LAB.filter(working);
  OWNV = S.vehicles.filter(v => !v.off).map(v => v.n); TROL = S.vehicles.filter(v => v.type === 'Trolley').map(v => v.n);
  VEH = {}; OWNV.forEach(v => { const d = act.find(l => l.job === 'Driver' && l.veh === v); VEH[v] = d ? d.n : ''; });
  act.filter(l => l.job === 'Own loader').forEach(l => { VEH[l.n + "'s loader"] = l.n; }); VEH['Self pickup'] = '';
  DRV = act.map(l => l.n); STAFF = act.filter(l => l.sal).map(l => l.n); DRIVERS = act.filter(l => l.job !== 'Bucket').map(l => l.n);
  if (!S.salSet) { STAFF.forEach(n => { S.salary[n] = 12000; }); S.salSet = 1; }
  if (!S.drvSet) { LAB.filter(l => l.job === 'Driver').forEach(l => { S.tripRate[l.n] = 200; }); S.drvSet = 1; }
  LAB.filter(l => l.job === 'Bucket').forEach(l => { if (!S.tripRate[l.n]) S.tripRate[l.n] = 100; });
}

/* ---------- telling React ---------- */
export const ui = { role: 'checking', msg: 'Loading…', toast: '', login: { show: true, form: false, msg: 'Loading…' } };
let tick = 0, toastT; const subs = new Set();
const bump = () => { tick++; subs.forEach(f => f()); };
export const useStore = () => { useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => tick); return S; };
export const setUi = o => { Object.assign(ui, o); bump(); };
export const toast = t => { clearTimeout(toastT); toastT = setTimeout(() => setUi({ toast: '' }), 4500); setUi({ toast: t }); };
export const commit = () => { derive(); sync.save(S); bump(); };
export const load = s => { setS(s); commit(); };
export const isMgr = () => ui.role !== 'owner';

/* ---------- labour and vehicles ---------- */
export const labOf = n => S.labour.find(l => l.n === n);
export const vehOf = n => S.vehicles.find(v => v.n === n);
export const working = l => !l.left;
export const onDay = (l, d) => (!l.from || l.from <= d) && (!l.left || l.left >= d);
const inSpan = (l, a, b) => (!l.from || l.from <= b) && (!l.left || l.left >= a);
export const isBucket = n => (labOf(n) || {}).job === 'Bucket';
export const blockMax = n => Number((vehOf(n) || {}).max) || 0;
export const vehPick = ldr => { const a = S.vehicles.filter(v => !v.off), v = a.find(x => x.type === (ldr ? 'Loader' : 'Trolley')) || a[0]; return v ? v.n : Object.keys(VEH)[0]; };
const allOrders = () => S.orders.concat(S.cancelled.map(c => c.o));
export { allOrders };
export const vehRec = n => allOrders().some(o => o.dels.some(d => d.veh === n)) || S.extra.some(x => x.veh === n);
export const hasRec = n => S.orders.some(o => o.dels.some(d => d.drv === n)) || S.extra.some(x => x.drv === n)
  || S.cash.some(c => ['Advance', 'Salary', 'Trip pay'].includes(c.cat) && (c.name === n || c.name.startsWith(n + ' (')))
  || Object.keys(S.cuts).some(k => k.endsWith('|' + n)) || (isBucket(n) && allTrips().some(t => isFill(t) && onDay(labOf(n), t.date)));

/* ---------- orders ---------- */
export const isLoad = l => !['Bag', 'Piece'].includes(l);
export const isLdr = l => /Loader$/.test(l);
export const isHalf = l => String(l).startsWith('Half n Half');
export const unit = (l, n) => l === 'Bag' ? 'bags' : l === 'Piece' ? 'pcs' : (n === 1 ? 'load' : 'loads');
export const delivered = o => sum(o.dels, d => d.q);
export const retd = o => sum(o.rets || [], r => r.q);
export const amount = o => o.qty * o.rate + Number(o.kar || 0);
export const rateOf = (m, l) => (S.rates[m] || {})[l] || '';
export const rateFor = (m, l, m2) => { if (!isHalf(l)) return rateOf(m, l); const b = l.endsWith('Loader') ? 'Full Loader' : 'Full Trolley', a = rateOf(m, b), c = rateOf(m2, b); return a && c ? Math.round((a + c) / 2) : ''; };
export const matTxt = o => o.mat2 ? `${o.mat} + ${o.mat2}` : o.mat;
export const loadTxt = o => o.load === 'Half n Half' ? `Half n Half ${o.hn || 'Trolley'}` : o.load;
// 5 cement bags or fewer can ride along with the same customer's trolley or loader.
const fewBags = c => { const n = c.qty - delivered(c); return c.load === 'Bag' && n >= 1 && n <= 5; };
export const cemFor = o => isLoad(o.load) ? S.orders.filter(c => c.name === o.name && c.id !== o.id && fewBags(c)) : [];
export const ldrFor = c => fewBags(c) ? S.orders.find(o => o.name === c.name && isLoad(o.load) && delivered(o) < o.qty) || null : null;
export const ordLocked = o => delivered(o) > 0 || o.date < T;
// A customer's number is kept on their orders; the newest order that has one counts. '' means it was removed.
const newest = (name, f) => S.orders.filter(o => o.name === name && f(o)).reduce((a, o) => !a || o.id > a.id ? o : a, null);
export const lastOrder = name => newest(name, () => true);
export const phoneOf = name => (newest(name, o => o.phone !== undefined) || oldOf(name) || {}).phone || '';
export const cleanPhone = s => { const t = String(s || '').trim(), d = t.replace(/\D/g, ''); return d && (t.startsWith('+') ? '+' : '') + d; };
export const waNo = p => p.replace(/^\+|^00/, '').replace(/^0/, '92');   // 0300... becomes 92300...
export const tripLocked = t => t.date < T;

/* ---------- khata and cash ---------- */
export const isBought = c => c.cat === 'Khata' || c.cat === 'Bought for customer';
// Udhar (or advance, below 0) from before BBM was used. It sits with the cash entries but never moves cash: its type is neither in nor out.
export const isOld = c => c.type === 'old';
export const oldOf = name => S.cash.find(c => isOld(c) && c.name === name);
// Written by hand in the Cash book, so it can be corrected there. The rest belong to an order, a salary, a week or a company payment.
export const byHand = c => ['Khata payment', 'Other wasool', 'Other kharch', 'Advance'].includes(c.cat) || isBought(c) || (['Salary', 'Trip pay'].includes(c.cat) && !/ \(.+\)$/.test(c.name));
export function khata() {
  const m = {}, of = n => m[n] || (m[n] = { taken: 0, paid: 0, pend: 0, old: 0 });
  S.orders.filter(o => o.pay === 'Khata').forEach(o => { const k = of(o.name); k.taken += amount(o) - retd(o) * o.rate; k.pend += (o.qty - delivered(o)) * o.rate; });
  S.cash.forEach(c => { if (isOld(c)) { const k = of(c.name), n = Number(c.amt); k.old = n; if (n < 0) k.paid -= n; else k.taken += n; } else if (c.cat === 'Khata payment') of(c.name).paid += Number(c.amt); else if (isBought(c)) of(c.name).taken += Number(c.amt); });
  return Object.entries(m).map(([name, v]) => ({ name, ...v, bal: v.taken - v.paid })).sort((a, b) => b.bal - a.bal);
}
// Everything on one khata, oldest first, with the udhar after each line. The last line always equals khata()'s bal.
export function ledger(name) {
  const a = [], add = (date, rank, amt, x) => a.push({ date, rank, amt, ...x }), old = oldOf(name);
  if (old) add('', 0, Number(old.amt), { c: old });
  S.orders.filter(o => o.name === name && o.pay === 'Khata').forEach(o => { add(o.date, 1, amount(o), { o }); (o.rets || []).forEach(r => add(r.date, 2, -r.q * o.rate, { o, r })); });
  S.cash.filter(c => c.name === name && (isBought(c) || c.cat === 'Khata payment')).forEach(c => add(c.date, isBought(c) ? 1 : 3, (isBought(c) ? 1 : -1) * Number(c.amt), { c }));
  let bal = 0;
  return a.sort((x, y) => x.date.localeCompare(y.date) || x.rank - y.rank).map(x => ({ ...x, bal: bal += x.amt }));
}
// The khata between two dates, both included; an empty date means no limit. `open` is the udhar just before it, `end` the udhar at its close.
export function period(name, from = '', to = '') {
  const all = ledger(name), before = from ? all.filter(x => x.date < from) : [], rows = all.filter(x => (!from || x.date >= from) && (!to || x.date <= to)), last = a => a.length ? a[a.length - 1].bal : 0;
  const open = last(before), paid = -sum(rows.filter(x => x.amt < 0 && !x.r), x => x.amt), end = rows.length ? last(rows) : open;
  return { rows, open, paid, added: end - open + paid, end };
}
export const sumCash = (t, d) => sum(S.cash.filter(c => c.type === t && c.date === d), c => c.amt);
export const openOn = d => Number(S.opening || 0) + sum(S.cash.filter(c => c.date < d && !isOld(c)), c => (c.type === 'in' ? 1 : -1) * Number(c.amt));
export function totals() {
  return {
    today: S.orders.filter(o => o.date === T).length,
    pend: sum(S.orders, o => isLoad(o.load) ? Math.max(0, o.qty - delivered(o)) : (delivered(o) < o.qty ? 1 : 0)),
    hand: openOn(T) + sumCash('in', T) - sumCash('out', T),
    udhar: sum(khata(), k => Math.max(0, k.bal))   // advances are not taken off someone else's udhar
  };
}

/* ---------- trips ---------- */
export function allTrips() {
  const a = [];
  S.orders.forEach(o => o.dels.forEach(d => { if (!d.ride && d.veh !== 'Self pickup') a.push({ ...d, name: o.name, mat: matTxt(o) + (d.cem ? ' + ' + d.cem : ''), load: o.load, m1: o.mat, m2: o.mat2 || '' }); }));
  S.extra.forEach(x => a.push({ ...x, name: x.note || 'Other trip', mat: '', load: 'Full Trolley', extra: x }));
  return a;
}
export const tc = t => isLoad(t.load) ? Number(t.q) : 1;
const isFill = t => TROL.includes(t.veh) && String(t.load).includes('Trolley') && (!t.m1 || FILLMATS.includes(t.m1)) && (!t.m2 || FILLMATS.includes(t.m2));
export const countFor = (n, list) => { const l = labOf(n); return sum(list.filter(t => l && l.job === 'Bucket' ? isFill(t) && onDay(l, t.date) : t.drv === n), tc); };
const drvIn = a => a.map(t => t.drv).filter(n => n && n !== 'Customer');
export const namesOn = (d, trips) => [...new Set(LAB.filter(l => onDay(l, d)).map(l => l.n).concat(drvIn(trips)))];
export function weekData(w, trips = allTrips()) {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => shift(w, i)), end = days[6], inWk = trips.filter(t => t.date >= w && t.date <= end);
  const names = [...new Set(LAB.filter(l => inSpan(l, w, end)).map(l => l.n).concat(drvIn(inWk)))];
  const rows = names.map(n => { const per = days.map(d => countFor(n, inWk.filter(t => t.date === d))), c = sum(per, x => x), r = Number(S.tripRate[n] || 0); return { n, per, c, r, pay: c * r }; });
  return { days, inWk, rows, total: sum(rows, r => r.c), pay: sum(rows, r => r.pay) };
}

/* ---------- salary ---------- */
export function salRows(mon) {
  const adv = n => sum(S.cash.filter(c => c.cat === 'Advance' && c.name === n), c => c.amt);
  const cutAll = n => sum(Object.entries(S.cuts).filter(([k]) => k.endsWith('|' + n)), ([, v]) => v.cut);
  return LAB.filter(l => l.sal).filter(l => inSpan(l, mon + '-01', mon + '-31') || S.cuts[mon + '|' + l.n] || adv(l.n) - cutAll(l.n) > 0).map(({ n }) => {
    const key = mon + '|' + n, paid = S.cuts[key], s = Number(S.salary[n] || 0);
    const owe = adv(n) - cutAll(n) + (paid ? Number(paid.cut) : 0);
    const cut = paid ? Number(paid.cut) : Math.max(0, Math.min(Number(S.cutPlan[key]) || 0, owe, s));
    return { n, key, s, owe, cut, paid, net: paid ? paid.net : s - cut, left: owe - cut };
  });
}

/* ---------- cement ---------- */
export const stockData = () => CEM.map(m => {
  const ord = S.orders.filter(o => o.mat === m), open = Number(S.stock.open[m] || 0), inn = sum(S.stock.ins.filter(x => x.mat === m), x => x.bags);
  const ret = sum(ord, retd), out = sum(ord, delivered), booked = sum(ord, o => Math.max(0, o.qty - delivered(o))), have = open + inn - out + ret;
  return { m, open, inn, out, ret, have, booked, free: have - booked };
});

setS(null);
