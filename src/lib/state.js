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
const BASE_M = ['Bareek rait', 'Moti rait', 'Crush', 'Mitti', 'Malba', 'Pain', 'Bestway cement', 'Cherat cement', 'Block 4x9x12', 'Block 5x9x12', 'Block 6x8x12'];
export const LOADS = ['Half Trolley', 'Full Trolley', 'Half Loader', 'Full Loader', 'Half n Half Trolley', 'Half n Half Loader', 'Bag', 'Piece'];
const BASE_C = ['Bestway cement', 'Cherat cement'];
export const FUELS = ['Petrol', 'Diesel'];
export const VTYPES = { Trolley: 'Tractor trolley', Loader: 'Loader', Dumper: 'Dumper', Other: 'Other' };
export const JOBS = { 'Driver': 'Driver', 'Bucket': 'Bucket (fills trolleys)', 'Own loader': 'Own loader (gets the karaya)' };
const BASE_F = ['Bareek rait', 'Moti rait', 'Mitti', 'Malba', 'Crush', 'Pain'];
// These three also hold the materials added on the Rates page. Such a material is a row in S.rates that says how it is sold: kind loose, piece or cement.
export const MATS = [...BASE_M], CEM = [...BASE_C], FILLMATS = [...BASE_F];
export const addedMat = m => !BASE_M.includes(m) && !!(S.rates[m] || {}).kind;
export const kindOf = m => CEM.includes(m) ? 'Bag' : m.startsWith('Block') || (S.rates[m] || {}).kind === 'piece' ? 'Piece' : 'load';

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
  S.rates = S.rates || {}; BASE_M.forEach(m => { if (!S.rates[m]) S.rates[m] = std[m]; });
  // Always there, because a manager may change a rate but may not bring back one that the owner cleared away.
  ['khula|', ...FUELS.map(f => 'fuel|' + f)].forEach(k => { S.rates[k] = S.rates[k] || {}; });
  ['tripRate', 'salary', 'cuts', 'cutPlan', 'paidWeeks'].forEach(k => { S[k] = S[k] || {}; });
  ['extra', 'cancelled'].forEach(k => { S[k] = S[k] || []; });
  S.stock = S.stock || {}; S.stock.ins = S.stock.ins || []; S.stock.pays = S.stock.pays || [];
  S.stock.open = S.stock.open || {}; S.stock.opened = S.stock.opened || []; S.fuel = { ins: [], outs: [], pays: [], ...S.fuel };
  if (!Array.isArray(S.labour)) S.labour = labDefault();
  if (!Array.isArray(S.vehicles)) S.vehicles = vehDefault();
  derive();
}
let DISC = new Map();   // order number -> discount given on it
function derive() {
  const own = Object.keys(S.rates).filter(addedMat), put = (a, base, f) => a.splice(0, a.length, ...base, ...own.filter(m => f(S.rates[m])));
  put(MATS, BASE_M, () => true); put(CEM, BASE_C, r => r.kind === 'cement'); put(FILLMATS, BASE_F, r => r.kind === 'loose' && r.fill);
  CEM.forEach(m => { if (S.stock.open[m] === undefined) S.stock.open[m] = 0; });
  DISC = new Map(); S.cash.forEach(c => { if (isDisc(c) && c.oid) DISC.set(c.oid, (DISC.get(c.oid) || 0) + Number(c.amt)); });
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
// A cash order and its Cash book entry always show the same money, also when a trip or a discount changes the total.
// A manager cannot touch an older day's entry, so that one is put right when the owner next opens the register.
function matchSales() {
  const own = new Map(S.orders.filter(o => o.pay === 'Cash').map(o => [o.id, o]));
  S.cash.forEach(c => { const o = c.cat === 'Cash sale' && c.oid && own.get(c.oid); if (!o || (isMgr() && c.date !== T)) return; const d = discOf(o); if (Number(c.amt) !== amount(o)) c.amt = amount(o); if (d) c.disc = d; else delete c.disc; });
}
export const commit = () => { derive(); matchSales(); sync.save(S); bump(); };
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
export const matUsed = m => allOrders().some(o => o.mat === m || o.mat2 === m) || S.stock.ins.concat(S.stock.pays, S.stock.opened).some(x => x.mat === m) || cemOld(m).amt > 0;
export const vehRec = n => allOrders().some(o => o.dels.some(d => d.veh === n)) || S.extra.some(x => x.veh === n);
export const hasRec = n => S.orders.some(o => o.dels.some(d => d.drv === n)) || S.extra.some(x => x.drv === n) || S.fuel.outs.some(x => x.drv === n)
  || S.cash.some(c => ['Advance', 'Salary', 'Trip pay'].includes(c.cat) && (c.name === n || c.name.startsWith(n + ' (')))
  || Object.keys(S.cuts).some(k => k.endsWith('|' + n)) || (isBucket(n) && allTrips().some(t => isFill(t) && onDay(labOf(n), t.date)));

/* ---------- orders ---------- */
export const isLoad = l => !['Bag', 'Piece'].includes(l);
export const isLdr = l => /Loader$/.test(l);
export const isHalf = l => String(l).startsWith('Half n Half');
export const unit = (l, n) => l === 'Bag' ? 'bags' : l === 'Piece' ? 'pcs' : (n === 1 ? 'load' : 'loads');
export const delivered = o => sum(o.dels, d => d.q);
export const retd = o => sum(o.rets || [], r => r.q);
// Karaya is written for 1 load (= 1 trip). For bags and pieces: the trips made so far, and the trips the rest should take.
// Orders without `kl` were written before that; their karaya is for the whole order and stays so.
export const LOADCAP = { Bag: 200, Piece: 400 };
const capOf = (veh, load) => { const m = blockMax(veh); return load === 'Piece' && m ? m : TROL.includes(veh) && !m ? LOADCAP[load] || 0 : 0; };
export const estTrips = (veh, load, q) => { const c = capOf(veh, load); return c && q > 0 ? Math.ceil(q / c) : 1; };
export { capOf };
// How many karayas one delivery earns. Bags that rode along with another order earn one only if nothing of this order went by itself.
export function karD(o, d) {
  const first = o.dels.find(x => x.veh !== 'Self pickup');
  if (!o.kl) return d === (first || o.dels[0]) ? 1 : 0;
  if (d.veh === 'Self pickup') return 0;
  return isLoad(o.load) ? Number(d.q) : d.ride ? (d === first && o.dels.every(x => x.ride || x.veh === 'Self pickup') ? 1 : 0) : 1;
}
export const karN = o => { if (!o.kl) return 1; const left = Math.max(0, o.qty - delivered(o)); return sum(o.dels, d => karD(o, d)) + (isLoad(o.load) ? left : Math.ceil(left / LOADCAP[o.load])); };
export const karT = o => Number(o.kar || 0) * karN(o);
export const gross = o => o.qty * o.rate + karT(o);
// A discount is a line of its own among the cash entries, but it never moves cash. On a cash order it lowers the sale; on a khata it lowers the udhar.
export const isDisc = c => c.type === 'disc';
export const discOf = o => Math.min(DISC.get(o.id) || 0, gross(o));
export const amount = o => gross(o) - (o.pay === 'Cash' ? discOf(o) : 0);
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
export const isMoney = c => c.type === 'in' || c.type === 'out';
export const oldOf = name => S.cash.find(c => isOld(c) && c.name === name);
export const BANK = 'Deposited in BBM bank';
// Written by hand in the Cash book, so it can be corrected there. The rest belong to an order, a salary, a week or a company payment.
export const byHand = c => isDisc(c) || ['Khata payment', 'Other wasool', 'Other kharch', 'Advance', BANK].includes(c.cat) || isBought(c) || (['Salary', 'Trip pay'].includes(c.cat) && !/ \(.+\)$/.test(c.name));
// Is this discount on the khata? One given on a cash order is already in that order's total.
const khataDisc = () => { const cash = new Set(S.orders.filter(o => o.pay === 'Cash').map(o => o.id)); return c => isDisc(c) && !(c.oid && cash.has(c.oid)); };
export function khata() {
  const m = {}, of = n => m[n] || (m[n] = { taken: 0, paid: 0, pend: 0, old: 0, disc: 0 }), kd = khataDisc();
  S.orders.filter(o => o.pay === 'Khata').forEach(o => { const k = of(o.name); k.taken += amount(o) - retd(o) * o.rate; k.pend += (o.qty - delivered(o)) * o.rate; });
  S.cash.forEach(c => { if (isOld(c)) { const k = of(c.name), n = Number(c.amt); k.old = n; if (n < 0) k.paid -= n; else k.taken += n; } else if (isDisc(c)) { if (kd(c)) of(c.name).disc += Number(c.amt); } else if (c.cat === 'Khata payment') of(c.name).paid += Number(c.amt); else if (isBought(c)) of(c.name).taken += Number(c.amt); });
  return Object.entries(m).map(([name, v]) => ({ name, ...v, bal: v.taken - v.paid - v.disc })).sort((a, b) => b.bal - a.bal);
}
// Everything on one khata, oldest first, with the udhar after each line. The last line always equals khata()'s bal.
export function ledger(name) {
  const a = [], add = (date, rank, amt, x) => a.push({ date, rank, amt, ...x }), old = oldOf(name), kd = khataDisc();
  if (old) add('', 0, Number(old.amt), { c: old });
  S.orders.filter(o => o.name === name && o.pay === 'Khata').forEach(o => { add(o.date, 1, amount(o), { o }); (o.rets || []).forEach(r => add(r.date, 2, -r.q * o.rate, { o, r })); });
  S.cash.filter(c => c.name === name && (isBought(c) || c.cat === 'Khata payment')).forEach(c => add(c.date, isBought(c) ? 1 : 3, (isBought(c) ? 1 : -1) * Number(c.amt), { c }));
  S.cash.filter(c => c.name === name && kd(c)).forEach(c => add(c.date, 4, -Number(c.amt), { c }));
  let bal = 0;
  return a.sort((x, y) => x.date.localeCompare(y.date) || x.rank - y.rank).map(x => ({ ...x, bal: bal += x.amt }));
}
// The khata between two dates, both included; an empty date means no limit. `open` is the udhar just before it, `end` the udhar at its close.
export function period(name, from = '', to = '') {
  const all = ledger(name), before = from ? all.filter(x => x.date < from) : [], rows = all.filter(x => (!from || x.date >= from) && (!to || x.date <= to)), last = a => a.length ? a[a.length - 1].bal : 0;
  const open = last(before), off = -sum(rows.filter(x => x.c && isDisc(x.c)), x => x.amt), paid = -sum(rows.filter(x => x.amt < 0 && !x.r), x => x.amt) - off, end = rows.length ? last(rows) : open;
  return { rows, open, paid, off, added: end - open + paid + off, end };
}
export const sumCash = (t, d) => sum(S.cash.filter(c => c.type === t && c.date === d), c => c.amt);
export const openOn = d => Number(S.opening || 0) + sum(S.cash.filter(c => c.date < d && isMoney(c)), c => (c.type === 'in' ? 1 : -1) * Number(c.amt));
export function totals() {
  return {
    today: S.orders.filter(o => o.date === T).length,
    pend: sum(S.orders, o => isLoad(o.load) ? Math.max(0, o.qty - delivered(o)) : (delivered(o) < o.qty ? 1 : 0)),
    hand: openOn(T) + sumCash('in', T) - sumCash('out', T),
    udhar: sum(khata(), k => Math.max(0, k.bal))   // advances are not taken off someone else's udhar
  };
}

/* ---------- trips ---------- */
// Labour with their own loader earn the whole karaya of what they deliver, not a trip rate. This is the karaya of one trip, with cement that rode along.
export const isOwnL = n => (labOf(n) || {}).job === 'Own loader';
const karPaid = (o, d) => Number(o.kar || 0) * karD(o, d) + (d.cem ? sum(S.orders, x => sum(x.dels, r => r.ride === o.id && o.dels.find(y => y.cem && y.date === r.date && y.veh === r.veh && y.drv === r.drv) === d ? Number(x.kar || 0) * karD(x, r) : 0)) : 0);
// A customer may come with his own trolley while our bucket labour fills it. Who filled it is kept in the trip's driver,
// because the server lets a manager change only the vehicle and the driver of a trip. Older trips just say 'Customer'.
export const FILLED = ['Customer (filled himself)', 'Customer (bucket filled)'];
export const buckOn = d => (LAB.find(l => l.job === 'Bucket' && onDay(l, d)) || {}).n || '';
export const askFill = (o, d) => !!buckOn(d) && String(o.load).includes('Trolley') && FILLMATS.includes(o.mat) && (!o.mat2 || FILLMATS.includes(o.mat2));
export const selfDrv = (o, d, fill) => askFill(o, d) ? FILLED[Number(fill) ? 1 : 0] : 'Customer';
export const fillOf = t => t.veh === 'Self pickup' ? FILLED.indexOf(t.drv) : -1;   // 1 = bucket labour, 0 = customer, -1 = not written
export const drvTxt = t => t.veh === 'Self pickup' ? 'Customer' : t.drv;
export function allTrips() {
  const a = [];
  S.orders.forEach(o => o.dels.forEach(d => { const self = d.veh === 'Self pickup'; if (!d.ride && (!self || fillOf(d) === 1)) a.push({ ...d, drv: drvTxt(d), self, kp: karPaid(o, d), name: o.name, mat: matTxt(o) + (d.cem ? ' + ' + d.cem : ''), load: o.load, m1: o.mat, m2: o.mat2 || '' }); }));
  S.extra.forEach(x => a.push({ ...x, kp: Number(x.kar || 0) * Number(x.q), name: x.note || 'Other trip', mat: '', load: 'Full Trolley', extra: x }));
  return a;
}
export const tc = t => isLoad(t.load) ? Number(t.q) : 1;
export const tcOurs = t => t.self ? 0 : tc(t);   // a trolley the customer took is filled by us, but is not our trip
export const nTrips = (o, ds) => sum(ds, d => d.ride || d.veh === 'Self pickup' ? 0 : tc({ load: o.load, q: d.q }));
const isFill = t => (t.self || TROL.includes(t.veh)) && String(t.load).includes('Trolley') && (!t.m1 || FILLMATS.includes(t.m1)) && (!t.m2 || FILLMATS.includes(t.m2));
export const tripsFor = (n, list) => { const l = labOf(n); return list.filter(t => l && l.job === 'Bucket' ? isFill(t) && onDay(l, t.date) : t.drv === n); };
export const countFor = (n, list) => sum(tripsFor(n, list), tc);
// A worker's own rate for one material is kept in S.tripRate as 'name|material'. Without one, his usual rate counts.
const labRate = (n, m) => { const v = S.tripRate[n + '|' + m]; return Number(v === undefined || v === '' ? S.tripRate[n] || 0 : v) || 0; };
const tripPay = (n, t) => isOwnL(n) ? Number(t.kp || 0) : tc(t) * (t.m2 ? (labRate(n, t.m1) + labRate(n, t.m2)) / 2 : labRate(n, t.m1));
const drvIn = a => a.map(t => t.drv).filter(n => n && n !== 'Customer');
export const namesOn = (d, trips) => [...new Set(LAB.filter(l => onDay(l, d)).map(l => l.n).concat(drvIn(trips)))];
export function weekData(w, trips = allTrips()) {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => shift(w, i)), end = days[6], inWk = trips.filter(t => t.date >= w && t.date <= end);
  const names = [...new Set(LAB.filter(l => inSpan(l, w, end)).map(l => l.n).concat(drvIn(inWk)))], done = S.paidWeeks[w];
  const rows = names.map(n => { const per = days.map(d => countFor(n, inWk.filter(t => t.date === d))), c = sum(per, x => x), r = Number(S.tripRate[n] || 0); const pay = Math.round(sum(tripsFor(n, inWk), t => tripPay(n, t))); return { n, per, c, r, pay, ...fuelCutOf(n, w, end, pay, done) }; });
  return { days, inWk, rows, total: sum(rows, r => r.c), pay: sum(rows, r => r.pay), net: sum(rows, r => r.net) };
}
// Petroleum a worker with his own loader took is cut from his weekly pay: all of it, or as much as was written for that week.
// due = what he took and has not paid, cut = taken off this week, net = what he gets in hand, left = goes to the next week.
function fuelCutOf(n, w, end, pay, done) {
  const open = Math.max(0, fuelDue(n, end));
  if (done) { const cut = Number(((done.items || []).find(i => i.n === n) || {}).cut || 0); return { due: open + cut, cut, left: open, net: pay - cut }; }
  const plan = S.cutPlan[w + '|' + n], cut = Math.min(open, pay, plan === undefined || plan === '' ? open : Math.max(0, Number(plan) || 0));
  return { due: open, cut, left: open - cut, net: pay - cut };
}

/* ---------- salary ---------- */
export const thisMon = T.slice(0, 7);
export const monShift = (m, n) => { const d = day0(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
export const monOnly = m => monName(m).split(' ')[0];
// An older month that is paid shows the advance as it was on the day it was paid.
export function salRows(mon) {
  const adv = (n, till = '9999') => sum(S.cash.filter(c => c.cat === 'Advance' && c.name === n && c.date <= till), c => c.amt);
  const cutAll = (n, till = '9999') => sum(Object.entries(S.cuts).filter(([k, v]) => k.endsWith('|' + n) && v.date <= till), ([, v]) => v.cut);
  return LAB.filter(l => l.sal).filter(l => inSpan(l, mon + '-01', mon + '-31') || S.cuts[mon + '|' + l.n] || adv(l.n) - cutAll(l.n) > 0).map(({ n }) => {
    const key = mon + '|' + n, paid = S.cuts[key], s = Number(S.salary[n] || 0), till = paid && mon < thisMon ? paid.date : undefined;
    const owe = adv(n, till) - cutAll(n, till) + (paid ? Number(paid.cut) : 0);
    const cut = paid ? Number(paid.cut) : Math.max(0, Math.min(Number(S.cutPlan[key]) || 0, owe, s));
    return { n, key, s, owe, cut, paid, net: paid ? paid.net : s - cut, left: owe - cut };
  });
}

// Who still gets money for this month. Someone who left before it began is only listed for his advance.
export const salDue = mon => salRows(mon).filter(r => { const l = labOf(r.n) || {}; return !r.paid && r.net > 0 && !(l.left && l.left < mon + '-01'); });

/* ---------- cement ---------- */
// What we owed a cement company before this khata, and the day it was written.
export const cemOld = m => ({ amt: 0, date: T, ...S.stock.open['owe|' + m] });
export const stockData = () => CEM.map(m => {
  const ord = S.orders.filter(o => o.mat === m), open = Number(S.stock.open[m] || 0), inn = sum(S.stock.ins.filter(x => x.mat === m), x => x.bags);
  const ret = sum(ord, retd), out = sum(ord, delivered), booked = sum(ord, o => Math.max(0, o.qty - delivered(o))), opened = -sum(S.stock.opened.filter(x => x.mat === m), x => x.bags), have = open + inn - out + ret - opened;
  return { m, open, inn, out, ret, opened, have, booked, free: have - booked };
});

/* ---------- petroleum (bought from Byco) ---------- */
// The litres at the start and the old udhar sit in S.stock.open, the last rate in S.rates, each under a 'fuel|' name that no material can have.
export const r2 = n => Math.round(n * 100) / 100;
export const litres = a => r2(sum(a, x => x.lit));
export const fuelStart = k => Number(S.stock.open['fuel|' + k] || 0);
export const fuelRate = f => (S.rates['fuel|' + f] || {}).Litre || '';
export const khulaRate = () => (S.rates['khula|'] || {}).Bag || 200;
export const fuelHave = f => r2(fuelStart(f) + litres(S.fuel.ins.filter(x => x.mat === f)) - litres(S.fuel.outs.filter(x => x.mat === f)));
export const fuelOwe = () => fuelStart('owe') + sum(S.fuel.ins.filter(x => !x.paid), x => x.amt) - sum(S.fuel.pays, x => x.amt);
export const fuelCutDone = n => sum(Object.values(S.paidWeeks), p => sum((p.items || []).filter(i => i.n === n), i => i.cut));
// Only labour with their own loader pay for it, so only their entries have an `amt`.
export const fuelDue = (n, end = '9999') => sum(S.fuel.outs.filter(x => x.drv === n && x.date <= end), x => x.amt) - fuelCutDone(n);
export const fuelVeh = n => { const l = labOf(n) || {}; return l.job === 'Bucket' ? 'Bucket' : l.job === 'Own loader' ? n + "'s loader" : l.veh || ''; };
export const vehList = () => Object.keys(VEH).map(v => [v, v === 'Self pickup' ? 'Customer took it' : v]);

setS(null);
