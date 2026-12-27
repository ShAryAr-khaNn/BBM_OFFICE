// Every change a person can make. Each one edits S and ends with commit().
import { S, T, LAB, allOrders, amount, blockMax, byHand, cleanPhone, commit, delivered, hasRec, isMgr, labOf, lastOrder, load, oldOf, monName, nice, ordLocked, retd, salRows, toast, tripLocked, vehOf, vehRec, weekData, working } from './state.js';
import { billNo, noError, canon } from './sync.js';

const clean = s => String(s || '').trim().replace(/\s+/g, ' ');
const num = v => Number(v) || 0;
const NOT_OWNER = 'Only the owner can delete, cancel or undo entries.';
const ownerOnly = (t = NOT_OWNER) => { if (isMgr()) { toast(t); return true; } return false; };
const drop = (a, f) => { const i = a.findIndex(f); return i >= 0 ? a.splice(i, 1)[0] : null; };
// A form remembers how its record looked when it was opened. If that changed since, do not write over it.
export const snap = x => canon(x);
const stale = (x, was) => { if (x && canon(x) === was) return false; toast('Someone else changed this entry at the same time. Please check it and enter your change again.'); return true; };

/* ---------- orders ---------- */
const saleOf = o => c => c.cat === 'Cash sale' && c.name === o.name && c.date === o.date && Number(c.amt) === amount(o);
const refundOf = (o, r) => c => c.cat === 'Cement return' && c.date === r.date && c.name === refundName(o, r.q);
const refundName = (o, q) => o.name + ' · ' + q + ' ' + o.mat + ' bags';

// A name already in the register keeps its old spelling, so nobody gets two khatas.
export const spelling = n => { const same = x => x.name.toLowerCase() === n.toLowerCase(), hit = S.orders.find(same) || S.cash.find(c => same(c) && ['Khata payment', 'Khata', 'Bought for customer', 'Old balance'].includes(c.cat)); return hit ? hit.name : n; };
export function addOrder(f, date) {
  const name = clean(f.pick || f.name); if (!name) return false;
  const id = billNo(S);
  if (!id) { toast(noError ? 'Could not get a bill number: ' + noError : 'Internet is needed to write more orders. Please try again in a moment.'); return false; }
  const half = f.load.startsWith('Half n Half');
  const o = { id, date, name, mat: f.mat, mat2: half ? f.mat2 : '', load: f.load, qty: Math.max(1, Math.floor(num(f.qty)) || 1), rate: num(f.rate), kar: Math.max(0, num(f.kar)), pay: f.pay, notes: f.notes.trim(), dels: [] };
  const phone = cleanPhone(f.phone); if (phone) o.phone = phone;
  S.orders.push(o);
  if (o.pay === 'Cash') S.cash.push({ date, type: 'in', cat: 'Cash sale', name, amt: amount(o) });
  commit(); return true;
}
export function editOrder(id, f, was) {
  const o = S.orders.find(x => x.id === id); if (stale(o, was)) return true;
  if (isMgr() && ordLocked(o)) { toast('This order is delivered or old. Only the owner can change it now.'); return true; }
  const sale = o.pay === 'Cash' && S.cash.find(saleOf(o)), half = f.load.startsWith('Half n Half');
  Object.assign(o, { name: spelling(clean(f.name)) || o.name, mat: f.mat, load: f.load, mat2: half ? f.mat2 : '', qty: Math.max(1, delivered(o), Math.floor(num(f.qty)) || 1), rate: num(f.rate), kar: Math.max(0, num(f.kar)), notes: f.notes.trim() });
  if (sale) { sale.amt = amount(o); sale.name = o.name; }
  commit(); return true;
}
export function setPhone(name, v) {
  const o = lastOrder(name) || oldOf(name); if (!o) return false;
  if (isMgr() && (!o.dels || ordLocked(o))) { toast('Only the owner can change this number now. You can also write it on the next order for ' + name + '.'); return false; }
  o.phone = cleanPhone(v); commit(); toast(o.phone ? 'Number saved for ' + name : 'Number removed'); return true;
}
export function cancelOrder(o) {
  if (ownerOnly()) return;
  const cash = [];
  if (o.pay === 'Cash') [saleOf(o), ...(o.rets || []).map(r => refundOf(o, r))].forEach(f => { const c = drop(S.cash, f); if (c) cash.push(c); });
  S.orders = S.orders.filter(x => x !== o); S.cancelled.push({ o, on: T, cash }); commit();
}
export function restoreOrder(c) {
  if (ownerOnly()) return;
  S.orders.push(c.o); S.cash.push(...(c.cash || [])); S.cancelled = S.cancelled.filter(x => x !== c); commit();
}
export function switchPay(o) {
  if (isMgr() && ordLocked(o)) return;
  if (o.pay === 'Cash') { drop(S.cash, saleOf(o)); o.pay = 'Khata'; }
  else { o.pay = 'Cash'; S.cash.push({ date: o.date, type: 'in', cat: 'Cash sale', name: o.name, amt: amount(o) }); }
  commit();
}

/* ---------- trips on an order ---------- */
export function deliver(o, { veh, drv, qty, withId, rideIds }, date) {
  if (veh === 'Self pickup') drv = 'Customer';
  const left = o.qty - delivered(o); if (left <= 0) return;
  const lo = withId && S.orders.find(x => x.id === withId);
  if (lo) {   // cement bags going along with a trolley or loader: one trip
    lo.dels.push({ date, veh, drv, q: 1, cem: left + ' ' + o.mat + ' bags' }); o.dels.push({ date, veh, drv, q: left, ride: lo.id }); commit(); return;
  }
  const d = { date, veh, drv, q: Math.min(Math.max(1, num(qty) || 1), left) }, cems = [];
  rideIds.forEach(id => { const c = S.orders.find(x => x.id === id), n = c ? c.qty - delivered(c) : 0; if (n > 0 && n <= 5) { c.dels.push({ date, veh, drv, q: n, ride: o.id }); cems.push(n + ' ' + c.mat + ' bags'); } });
  if (cems.length) d.cem = cems.join(', ');
  const max = blockMax(veh);
  if (max && o.load === 'Piece' && d.q > max) for (let l = d.q, first = true; l > 0; l -= max, first = false) o.dels.push(first ? { ...d, q: Math.min(max, l) } : { date, veh, drv, q: Math.min(max, l) });
  else o.dels.push(d);
  commit();
}
export function selfPick(o, date) { const n = o.qty - delivered(o); if (n > 0) { o.dels.push({ date, veh: 'Self pickup', drv: 'Customer', q: n }); commit(); } }
const riders = (o, t) => S.orders.flatMap(x => x.dels.filter(d => d.ride === o.id && d.date === t.date && d.veh === t.veh && d.drv === t.drv).map(d => ({ x, d })));
export function editTrip(o, i, veh, drv, was) {
  const t = o.dels[i]; if (stale(t, was)) return;
  if (isMgr() && tripLocked(t)) { toast('This is an old trip. Only the owner can change it.'); return; }
  if (veh === 'Self pickup') drv = 'Customer';
  const also = riders(o, t); Object.assign(t, { veh, drv }); also.forEach(({ d }) => Object.assign(d, { veh, drv })); commit();
}
export function removeTrip(o, i, was) {
  if (ownerOnly()) return; const t = o.dels[i]; if (stale(t, was)) return;
  const also = riders(o, t); o.dels.splice(i, 1); also.forEach(({ x, d }) => x.dels.splice(x.dels.indexOf(d), 1)); commit();
}
export function returnBags(o, qty, date) {
  const q = Math.min(delivered(o) - retd(o), Math.max(0, Math.floor(num(qty)))); if (q <= 0) return false;
  (o.rets || (o.rets = [])).push({ date, q });
  if (o.pay === 'Cash') S.cash.push({ date, type: 'out', cat: 'Cement return', name: refundName(o, q), amt: q * o.rate });
  commit(); return true;
}
export function removeReturn(o, r) { if (ownerOnly()) return; if (o.pay === 'Cash') drop(S.cash, refundOf(o, r)); o.rets.splice(o.rets.indexOf(r), 1); commit(); }
export function addExtra(f, date) { S.extra.push({ date, veh: f.veh, drv: f.drv, q: Math.max(1, num(f.q) || 1), note: f.note.trim() }); commit(); }
export function removeExtra(x) { if (ownerOnly()) return; S.extra = S.extra.filter(y => y !== x); commit(); }

/* ---------- money ---------- */
export function payKhata(name, amt, date = T, note = '') {
  if (!name || !(num(amt) > 0)) return false;
  const c = { date: date || T, type: 'in', cat: 'Khata payment', name, amt: num(amt) }; if (note.trim()) c.what = note.trim();
  S.cash.push(c); commit(); return true;
}
// Correcting an entry that was written by hand. `id` and not the entry itself, because S may have been loaded again meanwhile.
const handEntry = (id, was) => { const c = S.cash.find(x => x._id === id); return c && byHand(c) && !stale(c, was) ? c : c && byHand(c) ? null : (toast('This entry is not here any more.'), null); };
export function editCash(id, f, was) {
  if (ownerOnly('Only the owner can change a cash book entry.')) return false;
  const c = handEntry(id, was), name = clean(f.name), amt = num(f.amt); if (!c) return true; if (!name || !(amt > 0)) return false;
  Object.assign(c, { name, amt, date: f.date || c.date }); if (f.what.trim()) c.what = f.what.trim(); else delete c.what;
  commit(); toast('Entry corrected'); return true;
}
export function removeCash(id, was) { if (ownerOnly()) return; const c = handEntry(id, was); if (!c) return; S.cash = S.cash.filter(x => x !== c); commit(); toast(`Removed ${c.name}'s entry`); }
// Udhar from before BBM. Below 0 it is an advance they had with us. 0 takes it away.
export function setOld(n, amt, phone) {
  if (ownerOnly('Only the owner can write old udhar.')) return false;
  const name = spelling(clean(n)), v = num(amt); if (!name) return false;
  const c = oldOf(name);
  if (c) { if (v) c.amt = v; else S.cash = S.cash.filter(x => x !== c); } else if (v) S.cash.push({ date: T, type: 'old', cat: 'Old balance', name, amt: v });
  if (v && cleanPhone(phone)) (lastOrder(name) || oldOf(name)).phone = cleanPhone(phone);
  commit(); return true;
}
// Changes the name on everything the customer has. If the new name already exists, the two khatas become one.
export function renameCustomer(old, to) {
  if (ownerOnly('Only the owner can change a customer name.')) return ''; const n = spelling(clean(to)) === old ? clean(to) : spelling(clean(to)); if (!n || n === old) return '';
  const own = ['Cash sale', 'Khata payment', 'Khata', 'Bought for customer', 'Old balance'], a = oldOf(old), b = oldOf(n);
  const cash = c => { if (own.includes(c.cat) && c.name === old) c.name = n; else if (c.cat === 'Cement return' && c.name.startsWith(old + ' · ')) c.name = n + c.name.slice(old.length); };
  if (a && b) { b.amt = num(b.amt) + num(a.amt); S.cash = S.cash.filter(c => c !== a && (c !== b || b.amt)); }
  allOrders().forEach(o => { if (o.name === old) o.name = n; }); S.cash.forEach(cash); S.cancelled.forEach(c => (c.cash || []).forEach(cash));
  commit(); return n;
}
export function addCash(f, date) {
  const name = clean(f.name), amt = num(f.amt); if (!name || !(amt > 0)) return false;
  const e = { date, type: f.type, cat: f.cat, name, amt }; if (f.cat === 'Khata' && f.what.trim()) e.what = f.what.trim();
  S.cash.push(e); commit(); return true;
}
export function payWeek(w) {
  if (S.paidWeeks[w]) return;
  const W = weekData(w), items = W.rows.filter(r => r.pay > 0).map(r => ({ n: r.n, amt: r.pay }));
  items.forEach(i => S.cash.push({ date: T, type: 'out', cat: 'Trip pay', name: i.n + ' (week ' + nice(w) + ')', amt: i.amt }));
  S.paidWeeks[w] = { date: T, amt: W.pay, items }; commit();
}
export function unpayWeek(w) {
  if (ownerOnly()) return; const p = S.paidWeeks[w]; if (!p) return;
  p.items.forEach(i => drop(S.cash, c => c.date === p.date && c.cat === 'Trip pay' && c.name === i.n + ' (week ' + nice(w) + ')' && c.amt === i.amt));
  delete S.paidWeeks[w]; commit();
}
export function paySalary(mon, n) {
  const r = salRows(mon).find(x => x.n === n); if (!r || r.paid) return;
  S.cuts[r.key] = { cut: r.cut, net: r.net, date: T }; delete S.cutPlan[r.key];
  S.cash.push({ date: T, type: 'out', cat: 'Salary', name: n + ' (' + monName(mon) + ')', amt: r.net }); commit();
}
export function undoSalary(key) {
  if (ownerOnly()) return; const p = S.cuts[key]; if (!p) return; const [mon, n] = key.split('|');
  drop(S.cash, c => c.cat === 'Salary' && c.name === n + ' (' + monName(mon) + ')' && c.date === p.date);
  S.cutPlan[key] = p.cut || ''; delete S.cuts[key]; commit();
}
export const setIn = (part, key, v) => { S[part][key] = v; commit(); };
export const setRate = (m, l, v) => { (S.rates[m] || (S.rates[m] = {}))[l] = num(v); commit(); };
export const setOpenStock = (m, v) => { S.stock.open[m] = num(v); commit(); };

/* ---------- cement company ---------- */
export function addCement(f) {
  const bags = num(f.bags), rate = num(f.rate), paid = f.paid && rate > 0, date = f.date || T; if (!(bags > 0)) return false;
  S.stock.ins.push({ date, mat: f.mat, bags, rate, note: f.note.trim(), paid });
  if (paid) S.cash.push({ date, type: 'out', cat: 'Cement purchase', name: f.mat + ' ' + bags + ' bags', amt: bags * rate });
  commit(); return true;
}
export function removeCement(x) {
  if (ownerOnly()) return; if (x.paid) drop(S.cash, c => c.cat === 'Cement purchase' && c.date === x.date && c.amt === x.bags * x.rate);
  S.stock.ins = S.stock.ins.filter(y => y !== x); commit();
}
export function payCompany(f) {
  const amt = num(f.amt), date = f.date || T, note = f.note.trim(); if (!(amt > 0)) return false;
  S.stock.pays.push({ date, mat: f.mat, amt, note }); S.cash.push({ date, type: 'out', cat: 'Cement payment', name: f.mat + ' payment' + (note ? ' (' + note + ')' : ''), amt }); commit(); return true;
}
export function removeCompanyPay(p) {
  if (ownerOnly()) return; drop(S.cash, c => c.cat === 'Cement payment' && c.date === p.date && c.amt === p.amt && c.name.startsWith(p.mat));
  S.stock.pays = S.stock.pays.filter(y => y !== p); commit();
}

/* ---------- labour. These return { ok, msg } ---------- */
const NAME_LOCK = 'Only the owner can change a name that already has records.';
const onBucket = old => LAB.find(l => l.n !== old && l.job === 'Bucket' && working(l));
function renameLabour(a, b) {
  S.orders.forEach(o => o.dels.forEach(d => { if (d.drv === a) d.drv = b; })); S.extra.forEach(x => { if (x.drv === a) x.drv = b; });
  S.cash.forEach(c => { if (['Advance', 'Salary', 'Trip pay'].includes(c.cat)) { if (c.name === a) c.name = b; else if (c.name.startsWith(a + ' (')) c.name = b + c.name.slice(a.length); } });
  [S.tripRate, S.salary].forEach(m => { if (a in m) { m[b] = m[a]; delete m[a]; } });
  [S.cuts, S.cutPlan].forEach(m => Object.keys(m).forEach(k => { if (k.endsWith('|' + a)) { m[k.slice(0, -a.length) + b] = m[k]; delete m[k]; } }));
}
export function saveLabour(old, f, was) {
  const n = clean(f.n), job = f.job, veh = job === 'Driver' ? f.veh : '', sal = f.sal === '1' ? 1 : 0, no = msg => ({ ok: false, msg });
  let l = old ? labOf(old) : null, extra = '';
  if (!n) return no('Write the name.');
  if (old && stale(l, was)) return { ok: true, msg: '' };
  if (n !== old && LAB.some(x => x.n !== old && x.n.toLowerCase() === n.toLowerCase())) return no(`There is already a ${n}. Add something to tell them apart, e.g. ${n} 2.`);
  if (isMgr() && old && n !== old && hasRec(old)) return no(NAME_LOCK);
  if (n === 'Customer') return no('Please use a real name.');
  const w = job === 'Bucket' && onBucket(old);
  if (w) return no(`${w.n} is on the bucket now. Mark ${w.n} as left first, or change his job, so trolleys aren't paid twice.`);
  if (veh) { const h = LAB.find(x => x.n !== old && working(x) && x.job === 'Driver' && x.veh === veh); if (h) { h.veh = ''; extra = ` ${veh} taken off ${h.n}; he now has no fixed vehicle.`; } }
  if (l) { if (n !== old) renameLabour(old, n); Object.assign(l, { n, job, veh, sal, from: f.from }); }
  else S.labour.push({ n, job, veh, sal, from: f.from || T, left: '' });
  S.tripRate[n] = f.rate; if (sal) S.salary[n] = f.salary;
  commit();
  return { ok: true, msg: (old ? n + ' updated.' : n + ' added. He is now on the driver lists, Weekly trips' + (sal ? ' and Salary.' : '.')) + extra };
}
export function labourLeft(l, d) { l.left = d < (l.from || '') ? l.from : d || T; l.veh = ''; commit(); return l.n + ' marked as left on ' + nice(l.left) + '.'; }
export function labourBack(l) {
  if (l.job === 'Bucket' && onBucket(l.n)) return 'Someone else is on the bucket now. Mark him left first, or change his job.';
  l.left = ''; l.from = T; commit(); return l.n + ' is back from today. Give him a vehicle with Edit if he drives one.';
}
export function removeLabour(l) { if (ownerOnly() || hasRec(l.n)) return ''; S.labour = S.labour.filter(x => x !== l); delete S.tripRate[l.n]; delete S.salary[l.n]; commit(); return l.n + ' deleted.'; }

/* ---------- vehicles ---------- */
export function saveVehicle(old, f, was) {
  const n = clean(f.n), low = n.toLowerCase(), max = Math.max(0, Math.floor(num(f.max))) || '', v = old ? vehOf(old) : null, no = msg => ({ ok: false, msg });
  if (!n) return no('Write the vehicle name.');
  if (old && stale(v, was)) return { ok: true, msg: '' };
  if (S.vehicles.some(x => x.n !== old && x.n.toLowerCase() === low) || low === 'self pickup' || low.endsWith("'s loader")) return no(`The name ${n} is already used. Choose another name.`);
  if (isMgr() && old && n !== old && vehRec(old)) return no(NAME_LOCK);
  if (v) {
    if (n !== old) { allOrders().forEach(o => o.dels.forEach(d => { if (d.veh === old) d.veh = n; })); S.extra.forEach(t => { if (t.veh === old) t.veh = n; }); LAB.forEach(l => { if (l.veh === old) l.veh = n; }); }
    Object.assign(v, { n, type: f.type, max });
  } else S.vehicles.push({ n, type: f.type, max, off: '' });
  LAB.forEach(l => { if (l.veh === n && l.n !== f.drv) l.veh = ''; }); const d = f.drv && labOf(f.drv); if (d) d.veh = n;
  commit(); return { ok: true, msg: old ? n + ' updated.' : n + ' added. It is now on the vehicle lists.' };
}
export function stopVehicle(v) { v.off = T; LAB.forEach(l => { if (l.veh === v.n) l.veh = ''; }); commit(); return v.n + ' is off the vehicle lists. Its old trips are kept.'; }
export function useVehicle(v) { v.off = ''; commit(); return v.n + ' is back in use. Give it a driver with Edit.'; }
export function removeVehicle(v) { if (ownerOnly() || vehRec(v.n)) return ''; S.vehicles = S.vehicles.filter(x => x !== v); commit(); return v.n + ' deleted.'; }

/* ---------- whole register ---------- */
export function clearAll() { if (!ownerOnly()) load(null); }
export async function importFile(file) {
  if (ownerOnly()) return;
  if (S.orders.length || S.cash.length) { toast('There are already entries here. Clear all data first, then import.'); return; }
  try {
    let r = JSON.parse(await file.text()); if (r && typeof r.json === 'string') r = JSON.parse(r.json);
    if (!r || !Array.isArray(r.orders) || !Array.isArray(r.cash) || !r.rates) throw new Error();
    load(r); toast('Imported ' + r.orders.length + ' orders and ' + r.cash.length + ' cash entries.');
  } catch (e) { toast('That is not a BBM backup file.'); }
}
export function saveFile(name, blob) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
export const backup = () => saveFile('BBM backup ' + T + '.json', new Blob([JSON.stringify(S)], { type: 'application/json' }));

